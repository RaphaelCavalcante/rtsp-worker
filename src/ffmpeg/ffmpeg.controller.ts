import { Request, Response } from "express";
import { FFmpegService } from "./streaming.service";

const ffmpegService = new FFmpegService();

export class StreamController {
  public start = async (req: Request, res: Response): Promise<void> => {
    try {
      const { streamId, rtspUrl } = req.body;
      ffmpegService.startStream(streamId, rtspUrl);

      res.status(201).json({ message: "Stream started", streamId });
    } catch (err) {
      res.status(500).json({
        error: (err as Error).message,
      });
    }
  };
  public stop = async (req: Request, res: Response): Promise<void> => {
    try {
      const { streamId } = req.params;
      ffmpegService.stopStream(streamId);
      res.status(200).json({ message: "Stream Stopped" });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  };

  public stream = async (req: Request, res: Response): Promise<void> => {
    try {
      const { streamId } = req.params;
      const ffmpegProcess = ffmpegService.getStream(streamId);

      if (!ffmpegProcess) {
        res.status(404).json({ message: "Stream not found" });
        return;
      }
      res.writeHead(200, {
        "Content-Type": "video/mp4",
        "Transfer-Encoding": "chunked",
      });
      ffmpegProcess.stdout.pipe(res);
      req.on("close", () => {
        ffmpegProcess.stdout.unpipe(res);
      });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  };
}
