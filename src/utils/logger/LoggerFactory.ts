import pino, { Logger } from "pino";
import defaultConfig from "../../config/logger";

export class LoggerFactory {
    static instance: LoggerFactory;
    private static logger:Logger | undefined;

    constructor() {
        if(LoggerFactory.instance){
            return LoggerFactory.instance
        }
        LoggerFactory.instance = this;
    }

    public static getLogger(options = {}){
        const env: string = process.env.NODE_ENV || "development";
        const baseConfig = defaultConfig[env];

        try{
            this.logger = pino ({
                ...baseConfig,
                ...options
            })
            this.logger.info({
                env,
                nodeVersion: process.version,
                pid: process.pid
            })
        }catch(error){
            console.error("Error initializing logger: ", error);
            this.logger = pino({
                level: "info",
                timestamp: true
            });
        }
        return this.logger;
    }

    createChildLogger(bidings: {}){
        const logger = LoggerFactory.getLogger();
        return logger?.child(bidings);
    }
}