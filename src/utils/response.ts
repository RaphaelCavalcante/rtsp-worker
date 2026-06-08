import { unknown } from "zod";

export function success(res: any, data: unknown, status=200){
    return res.status(status).json({
        data, meta: {requestId: res.req.id}
    })
}
export function error(res: any, message: string, status=500, code='ERROR'){
    return res.status(status).json({
        error: {code, message},
        meta: { requestID: res.req.id }
    })
}