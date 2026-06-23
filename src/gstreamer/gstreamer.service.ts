import { ChildProcessWithoutNullStreams, spawn } from "node:child_process";
import { Request, Response } from "express";
import { logger } from "../utils/logger/logger";

export class GStreamerService {
  private processMap: Map<string, ChildProcessWithoutNullStreams>;
  private stderrBuffers: Map<string, string[]>;

  constructor() {
    this.processMap = new Map();
    this.stderrBuffers = new Map();
  }

  private captureStderr(
    streamId: string,
    label: string,
    data: Buffer,
  ): void {
    const text = data.toString();
    const lines = text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);

    if (lines.length === 0) {
      return;
    }

    const existing = this.stderrBuffers.get(streamId) ?? [];
    const next = existing.concat(lines);
    this.stderrBuffers.set(
      streamId,
      next.length > 200 ? next.slice(next.length - 200) : next,
    );

    for (const line of lines) {
      logger.error(`${label} stderr [${streamId}]: ${line}`);
    }
  }

  private logCloseSummary(
    streamId: string,
    label: string,
    code: number | null,
    signal?: NodeJS.Signals | null,
  ): void {
    const recent = (this.stderrBuffers.get(streamId) ?? []).slice(-20);
    const suffix = recent.length > 0 ? `\nLast stderr lines:\n${recent.join("\n")}` : "";
    logger.error(
      `${label} process closed [${streamId}] code=${code}${signal ? ` signal=${signal}` : ""}${suffix}`,
    );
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
      this.captureStderr(streamId, "GStreamer", data);
    });

    gstProcess.on("close", (code: any, signal: NodeJS.Signals) => {
      this.logCloseSummary(streamId, "GStreamer", code, signal);
      this.processMap.delete(streamId);
      this.stderrBuffers.delete(streamId);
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

    const awsRegion = region || process.env.AWS_REGION || process.env.AWS_DEFAULT_REGION;
    if (!awsRegion) {
      throw new Error(
        "AWS region is required. Set AWS_REGION or AWS_DEFAULT_REGION, or pass the region in the request body.",
      );
    }


const pipelineArgs2 = [
  "rtspsrc",
  `location=${rtspUrl}`,
  "protocols=tcp",
  "latency=1000",
  "is-live=true",
  "!",
  "rtph264depay",
  "!",
  "h264parse",
  "config-interval=-1",
  "!",
  "video/x-h264,stream-format=byte-stream,alignment=au",
  "!",
  "kvssink",
  "fragment-duration=2000",
  "key-frame-fragmentation=true",
  `stream-name=${streamName}`,
  `aws-region=${awsRegion}`,
  "storage-size=1024",
];

    const pipelineArgs: string[] = [
      "rtspsrc",
      `location=${rtspUrl}`,
      "protocols=tcp",
      "latency=1000",
      "!",
      "x264enc",
      "key-int-max=60",
      "bframes=0",
      "speed-preset=ultrafast",
      "tune=zerolatency",
      //"is-live=true",
      "!",
      "rtph264depay",
      "!",
      "h264parse",
      "config-interval=-1",
      //"!",
     // "video/x-h264,stream-format=byte-stream,alignment=au",
      "!",
      // kvssink will package and send the stream to Kinesis Video Streams
      "kvssink",
      "fragment-duration=2000",
      "key-frame-fragmentation=true",
      `stream-name=${streamName}`,
      `aws-region=${awsRegion}`,
      "storage-size=1024",
    ];

    logger.info(
      `Starting GStreamer -> Kinesis stream: ${streamId} -> ${streamName}`,
    );
    logger.info(`About to spawn gst-launch-1.0 for [${streamId}]`);
    const gstProcess: any = spawn("gst-launch-1.0", pipelineArgs, {
      stdio: ["ignore", "pipe", "pipe"],
    });

    logger.info(`Spawn call returned for [${streamId}]`);

    gstProcess.on("spawn", () => {
      logger.info(
        `GStreamer(kinesis) spawned [${streamId}] for ${streamName}`,
      );
    });

    gstProcess.stderr.on("data", (data: Buffer) => {
      this.captureStderr(
        streamId,
        "GStreamer(kinesis)",
        data,
      );
    });

    gstProcess.on("close", (code: any, signal: NodeJS.Signals) => {
      this.logCloseSummary(
        streamId,
        "GStreamer(kinesis)",
        code,
        signal,
      );
      this.processMap.delete(streamId);
      this.stderrBuffers.delete(streamId);
      //this.startKinesisStream(streamId, rtspUrl, streamName, region);
    });

    gstProcess.on("error", (error: { message: any }) => {
      logger.error(
        `GStreamer(kinesis) process error [${streamId}]: ${error.message}`,
      );
      //this.processMap.delete(streamId);
      //logger.info(
      //  `\n\n\nRestarting GStreamer(kinesis) [${streamId}]:\n\n\n`,
      //);
      //this.startKinesisStream(streamId, rtspUrl, streamName, region);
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

    logger.info(`Starting GStreamer stdout stream: ${streamId}`);

    const gstProcess = spawn("gst-launch-1.0", pipelineArgs, {
      stdio: ["ignore", "pipe", "pipe"],
    });

    gstProcess.stderr.on("data", (data: Buffer) => {
      this.captureStderr(streamId, "GStreamer", data);
    });

    gstProcess.on("error", (error) => {
      logger.error(`GStreamer process error [${streamId}]: ${error.message}`);
    });

    // Stream stdout to response
    res.writeHead(200, {
      "Content-Type": "video/mp4",
      "Transfer-Encoding": "chunked",
    });
    res.flushHeaders?.();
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
      if (!res.writableEnded) {
        try {
          res.end();
        } catch (e) {
          // ignore
        }
      }
    });

    return gstProcess as unknown as ChildProcessWithoutNullStreams;
  }
}
