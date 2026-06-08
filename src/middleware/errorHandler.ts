import { request, Response, NextFunction } from "express"
import { logger } from "../utils/logger/logger";

export function errorHandler(err: Error, req:any, res: any, _next: NextFunction){
    const statusCode = (err as any).statusCOde || 500;

    logger.error(`[${req.method} ${req.path}] ${err.message}`, {
    stack: err.stack,
    requestId: req.id,
  });

  res.status(statusCode).json(({
    error: {
        code: (err as any).code || 'INTERNAL_ERROR',
        message: statusCode === 500 && process.env.NODE_ENV === 'production'
          ? 'Internal server error'
          : err.message,
        ...(process.env.NODE_ENV !== 'production' && { stack: err.stack }),
      },
      meta: { requestId: req.id },
  }))
}