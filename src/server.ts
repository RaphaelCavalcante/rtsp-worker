
import app from "./app";
import {logger} from "./utils/logger/logger";

const PORT = parseInt(process.env.PORT || '3000', 10);
const server = app.listen(PORT, () => {
    logger.info(`Server running on: ${PORT} (${process.env.NODE_ENV})`);
})
function shutdown(signal: string){
    logger.info(`${signal} received. Shutting down gracefully....`);
    server.close(()=> {
        logger.info("Http server closed");
        process.exit(0);
    })
}
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINIT", () => shutdown("SIGINIT"))
