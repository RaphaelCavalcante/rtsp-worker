import express from "express";
import helmet from "helmet";
import cors from "cors";
import morgan from "morgan";
import swaggerUI from "swagger-ui-express"
import { errorHandler } from "./middleware/errorHandler";
import requestLogger from "./middleware/requestLogger";
import streamRoutes from "./ffmpeg/ffmpeg.routes";
import gstreamerRoutes from "./gstreamer/gstreamer.routes";
import OPENAPI_SPEC from "./config/openapi";
import { KinesisVideoClient } from "@aws-sdk/client-kinesis-video";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const swaggerSpec = OPENAPI_SPEC;
const kinesisClient = new KinesisVideoClient({region: "us-east-1"})
app.set('trust proxy', 1);
app.use(helmet());
app.use(cors({origin: process.env.CORS_ORIGINS?.split(',') || false}));

app.use(express.json({limit: '10kb'}));
app.use(express.urlencoded({extended: true, limit: '10kb'}));

if(process.env.NODE_ENV !== 'test'){
    app.use(morgan('combined'));
}

app.use(errorHandler);  
app.use('/api-docs', swaggerUI.serve, swaggerUI.setup(swaggerSpec));
app.use('/streams', streamRoutes);
app.use('/gstreamer', gstreamerRoutes);
app.use(requestLogger());

export default app;