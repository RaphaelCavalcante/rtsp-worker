import { ChildProcessWithoutNullStreams, spawn } from "node:child_process";
import { ffmpegConfig } from "../config/ffmpeg.config";
import { logger } from "../utils/logger/logger";

export class FFmpegService{
    private processMap: Map<string, any>;
    constructor() {
        this.processMap = new Map();
    }
    public startStream(streamId: string, rtspUrl: string) {
        if(this.processMap.has(streamId)){
            throw new Error(`Stream ${streamId} is already running`);
        }
        const ffmpegArgs2 = [
            '-rtsp_transport', ffmpegConfig.defaultTransport,
            '-i', rtspUrl, // e.g., an RTSP link or file path
            '-f', 'mpegts',
            '-codec:v', 'mpeg1video',
            '-pix_fmt', 'yuv420p',
            '-r', '30',
            '-bf', '0',
            '-an',
            'pipe:1',
          ]
        logger.info(`\nStarting FFmpeg stream: ${streamId}\n`);
        
        const ffmpegProcess = spawn(ffmpegConfig.ffmpegPath, ffmpegArgs2, {stdio: ['ignore', 'pipe', 'pipe']})
        
        ffmpegProcess.stderr.on('data', (data: Buffer)=> {
            logger.info(`FFmpeg stderr [${streamId}]: ${data.toString()}`)
        });
        ffmpegProcess.on('close', (code)=>{
            logger.info(`FFmpeg process closed [${streamId}] code=${code}`);
            this.processMap.delete(streamId);
        });

        ffmpegProcess.on('error', (error)=> {
            logger.error(`FFmpeg process error [${streamId}]: ${error.message}`)
        });
        this.processMap.set(streamId, ffmpegProcess);
        return ffmpegProcess;
    }
    public stopStream(streamId: any): void{
        const process = this.processMap.get(streamId);
        if(!process){
            throw new Error(`Stream ${streamId} not found`);
        }
        logger.info(`Stopping stream ${streamId}`);
        process.kill('SIGTERM');
        this.processMap.delete(streamId);
    }
    public getStream(streamId: any){
        return this.processMap.get(streamId);
    }
}