import { Router } from "express";
import { GStreamerController } from "./gstreamer.controller";

const gstreamerRoutes = Router();
const controller = new GStreamerController();

gstreamerRoutes.post("/start", controller.start);
gstreamerRoutes.post("/stop/:streamId", controller.stop);
gstreamerRoutes.get("/status/:streamId", controller.status);
gstreamerRoutes.get("/stream/:streamId", controller.stream);
gstreamerRoutes.post("/start/kinesis", controller.startKinesis);

export default gstreamerRoutes;
