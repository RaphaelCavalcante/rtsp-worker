import { Request, Response } from "express";
import { GStreamerService } from "./gstreamer.service";
import { logger } from "../utils/logger/logger";

const gstreamerService = new GStreamerService();

export class GStreamerController {
  public start = async (req: Request, res: Response): Promise<void> => {
    try {
      const { streamId, rtspUrl } = req.body;
      gstreamerService.startStream(streamId, rtspUrl);

      res.status(201).json({ message: "GStreamer stream started", streamId });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  };

  public stop = async (req: Request, res: Response): Promise<void> => {
    try {
      const { streamId } = req.params;
      gstreamerService.stopStream(streamId);
      res.status(200).json({ message: "GStreamer stream stopped" });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  };

  public status = async (req: Request, res: Response): Promise<void> => {
    try {
      const { streamId } = req.params;
      const process = gstreamerService.getStream(streamId);

      if (!process) {
        res.status(404).json({ message: "Stream not found" });
        return;
      }

      res.status(200).json({ streamId, running: true });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  };

  public stream = async (req: Request, res: Response): Promise<void> => {
    try {
      const { streamId } = req.params;
      // Allow rtspUrl to be provided as a query parameter when streaming directly to HTTP
      const rtspUrl = (req.query.rtspUrl as string) || '';
      if (!rtspUrl) {
        res.status(400).json({ message: 'Missing rtspUrl query parameter' });
        return;
      }
      gstreamerService.streamToResponse(streamId, rtspUrl, req, res);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  };

  public startKinesis = async (req: Request, res: Response): Promise<void> => {
    try {
      const { streamId, rtspUrl, streamName, region } = req.body;
      logger.info(
        `startKinesis request received [${streamId}] rtsp=${rtspUrl} streamName=${streamName} region=${region}`,
      );
      if (!streamId || !rtspUrl || !streamName) {
        res.status(400).json({ message: 'Missing required fields: streamId, rtspUrl, streamName' });
        return;
      }
      gstreamerService.startKinesisStream(streamId, rtspUrl, streamName, region);
      logger.info(`startKinesis service call completed [${streamId}]`);
      res.status(201).json({ message: 'GStreamer -> Kinesis stream started', streamId, streamName });
    } catch (err) {
      logger.error(`startKinesis failed [${req.body?.streamId}]: ${(err as Error).message}`);
      res.status(500).json({ error: (err as Error).message });
    }
  };
}
