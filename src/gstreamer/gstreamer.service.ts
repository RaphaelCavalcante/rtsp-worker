import { ChildProcessWithoutNullStreams, spawn } from "node:child_process";
import { Request, Response } from "express";
import { logger } from "../utils/logger/logger";

export class GStreamerService {
  private processMap: Map<string, ChildProcessWithoutNullStreams>;

  constructor() {
    this.processMap = new Map();
  }

  public startStream(streamId: string, rtspUrl: string) {
    if (this.processMap.has(streamId)) {
      throw new Error(`Stream ${streamId} is already running`);
    }

    const pipelineArgs = [
      "rtspsrc",
      `location=${rtspUrl}`,
      "protocols=tcp",
      "latency=200",
      "!",
      "rtph264depay",
      "!",
      "h264parse",
      "!",
      "avdec_h264",
      "!",
      "videoconvert",
      "!",
      "video/x-raw,format=RGB",
      "!",
      "fakesink",
      "sync=true",
    ];

    logger.info(`Starting GStreamer stream: ${streamId}`);

    const gstProcess: any = spawn("gst-launch-1.0", pipelineArgs, {
      stdio: ["ignore", "pipe", "pipe"],
    });

    gstProcess.stderr.on("data", (data: Buffer) => {
      logger.info(`GStreamer stderr [${streamId}]: ${data.toString()}`);
    });

    gstProcess.on("close", (code: any) => {
      logger.info(`GStreamer process closed [${streamId}] code=${code}`);
      this.processMap.delete(streamId);
    });

    gstProcess.on("error", (error: { message: any }) => {
      logger.error(`GStreamer process error [${streamId}]: ${error.message}`);
    });

    this.processMap.set(streamId, gstProcess);
    return gstProcess;
  }

  /**
   * Start a GStreamer pipeline that sends the encoded stream directly to AWS Kinesis Video Streams
   * using the `kvssink` element. `streamName` is the target KVS stream name.
   * Credentials are picked up via the default AWS credential provider chain (env, role, etc.).
   */
  public startKinesisStream(
    streamId: string,
    rtspUrl: string,
    streamName: string,
    region?: string,
  ) {
    if (this.processMap.has(streamId)) {
      throw new Error(`Stream ${streamId} is already running`);
    }

    const pipelineArgs: string[] = [
      "rtspsrc",
      `location=${rtspUrl}`,
      "latency=200",
      "protocols=tcp",
      "!",
      "rtph264depay",
      "!",
      "queue",
      "!",
      "h264parse",
      "config-interval=-1",
      "!",
      "video/x-h264,stream-format=avc,alignment=au",
      "!",
      // kvssink will package and send the stream to Kinesis Video Streams
      "kvssink",
      "fragment-duration=1000",
      "key-frame-fragmentation=true",
      `stream-name=${streamName}`,
      `aws-region=${process.env.AWS_DEFAULT_REGION}`,
      "storage-size=1024",
    ];
    console.log(pipelineArgs);
    if (region) {
      pipelineArgs.push(`aws-region=${region}`);
    }

    logger.info(
      `Starting GStreamer -> Kinesis stream: ${streamId} -> ${streamName}`,
    );

    const gstProcess: any = spawn("gst-launch-1.0", pipelineArgs, {
      stdio: ["ignore", "pipe", "pipe"],
    });

    gstProcess.stderr.on("data", (data: Buffer) => {
      console.log("---------------data----------------");
      console.log(data.toString(), "GStreamer process error");
      logger.info(
        `GStreamer(kinesis) stderr [${streamId}]: ${data.toString()}`,
      );
      
    });
    
    gstProcess.on("close", (code: any) => {
      console.log("---------------data----------------");
      console.log(code, "GStreamer process error");
      logger.info(
        `GStreamer(kinesis) process closed [${streamId}] code=${code}`,
      );
      //logger.info(
      //  `\n\n\nRestarting GStreamer(kinesis) [${streamId}]: ${data.toString()}\n\n\n`,
     // );
      //this.startKinesisStream(streamId, rtspUrl, streamName, region);
      //this.processMap.delete(streamId);
    });

    gstProcess.on("error", (error: { message: any }) => {
      logger.error(
        `GStreamer(kinesis) process error [${streamId}]: ${error.message}`,
      );
    });

    this.processMap.set(streamId, gstProcess);
    return gstProcess;
  }

  public stopStream(streamId: any): void {
    const process = this.processMap.get(streamId);
    if (!process) {
      throw new Error(`Stream ${streamId} not found`);
    }

    logger.info(`Stopping GStreamer stream ${streamId}`);
    process.kill("SIGTERM");
    this.processMap.delete(streamId);
  }

  public getStream(streamId: any) {
    return this.processMap.get(streamId);
  }

  /**
   * Spawn a temporary GStreamer pipeline that writes to stdout and pipe it to the HTTP response.
   * This does not store the spawned process in the permanent process map (it's per-connection).
   */
  public streamToResponse(
    streamId: any,
    rtspUrl: string,
    req: Request,
    res: Response,
  ): ChildProcessWithoutNullStreams {
    const pipelineArgs = [
      "rtspsrc",
      `location=${rtspUrl}`,
      `protocols=tcp`, // force TCP to avoid packet loss which causes ffmpeg to fail when reading the streaml
      "latency=100",
      "!",
      "rtph264depay",
      "!",
      "h264parse",
      "!",
      "mpegtsmux",
      "!",
      "fdsink",
      "fd=1",
    ];

    const pipelineArgs2 = [
      "rtspsrc",
      `location=${rtspUrl}`,
      `protocols=tcp`,
      "latency=100",
      "!",
      "rtph264depay",
      "!",
      "h264parse",
      "!",
      "mpegtsmux",
      "!",
      "fdsink",
      "fd=1",
      `stream-name=${"SAMPLE-01"}`,
      `aws-region=${process.env.AWS_REGION}`,
    ];

    logger.info(`Starting GStreamer stdout stream: ${streamId}`);

    const gstProcess = spawn("gst-launch-1.0", pipelineArgs2, {
      stdio: ["ignore", "pipe", "pipe"],
    });

    gstProcess.stderr.on("data", (data: Buffer) => {
      logger.info(`GStreamer stderr [${streamId}]: ${data.toString()}`);
    });

    gstProcess.on("error", (error) => {
      logger.error(`GStreamer process error [${streamId}]: ${error.message}`);
    });

    // Stream stdout to response
    res.writeHead(200, {
      "Content-Type": "video/mp4",
      "Transfer-Encoding": "chunked",
    });
    gstProcess.stdout.pipe(res);

    req.on("close", () => {
      try {
        gstProcess.stdout.unpipe(res);
      } catch (e) {
        // ignore
      }
      try {
        gstProcess.kill("SIGTERM");
      } catch (e) {
        // ignore
      }
    });

    gstProcess.on("close", (code) => {
      logger.info(`GStreamer stdout process closed [${streamId}] code=${code}`);
      try {
        res.end();
      } catch (e) {
        // ignore
      }
    });

    return gstProcess as unknown as ChildProcessWithoutNullStreams;
  }
}
