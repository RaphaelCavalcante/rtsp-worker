import { Router } from "express";
import { StreamController } from "./ffmpeg.controller";

const streamRoutes = Router()
const controller = new StreamController();
streamRoutes.post('/start', controller.start);
streamRoutes.post('/stop/:streamId', controller.stop);
streamRoutes.get('/live/:streamId', controller.stream);

export default streamRoutes;