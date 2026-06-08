export const OPENAPI_SPEC = {
  openapi: "3.0.0",
  info: {
    title: "RTSP Worker API",
    version: "1.0.0",
    description: "API for starting/stopping RTSP ingestion (FFmpeg & GStreamer)",
  },
  servers: [{ url: "http://localhost:3000", description: "Local" }],
  paths: {
    "/streams/start": {
      post: {
        summary: "Start FFmpeg stream",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  streamId: { type: "string" },
                  rtspUrl: { type: "string" }
                },
                required: ["streamId", "rtspUrl"]
              }
            }
          }
        },
        responses: { "201": { description: "Stream started" } }
      }
    },
    "/streams/stop/{streamId}": {
      post: {
        summary: "Stop FFmpeg stream",
        parameters: [{ name: "streamId", in: "path", required: true, schema: { type: "string" } }],
        responses: { "200": { description: "Stream stopped" } }
      }
    },
    "/streams/live/{streamId}": {
      get: {
        summary: "Live FFmpeg stream (chunked response)",
        parameters: [{ name: "streamId", in: "path", required: true, schema: { type: "string" } }],
        responses: { "200": { description: "Chunked video stream" }, "404": { description: "Not found" } }
      }
    },
    "/gstreamer/start": {
      post: {
        summary: "Start GStreamer stream",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: { streamId: { type: "string" }, rtspUrl: { type: "string" } },
                required: ["streamId", "rtspUrl"]
              }
            }
          }
        },
        responses: { "201": { description: "GStreamer stream started" } }
      }
    },
    "/gstreamer/stop/{streamId}": {
      post: {
        summary: "Stop GStreamer stream",
        parameters: [{ name: "streamId", in: "path", required: true, schema: { type: "string" } }],
        responses: { "200": { description: "GStreamer stream stopped" } }
      }
    },
    "/gstreamer/status/{streamId}": {
      get: {
        summary: "GStreamer stream status",
        parameters: [{ name: "streamId", in: "path", required: true, schema: { type: "string" } }],
        responses: { "200": { description: "Status" }, "404": { description: "Not found" } }
      }
    },
    "/gstreamer/stream/{streamId}": {
      get: {
        summary: "Stream GStreamer stdout over HTTP",
        parameters: [
          { name: "streamId", in: "path", required: true, schema: { type: "string" } },
          { name: "rtspUrl", in: "query", required: true, schema: { type: "string" }, description: "RTSP URL to ingest" }
        ],
        responses: {
          "200": { description: "Chunked GStreamer stream output" },
          "400": { description: "Missing or invalid rtspUrl" },
          "404": { description: "Not found" }
        }
      }
    },
    "/gstreamer/start/kinesis": {
      post: {
        summary: "Start GStreamer -> Kinesis Video Stream",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  streamId: { type: "string" },
                  rtspUrl: { type: "string" },
                  streamName: { type: "string" },
                  region: { type: "string" }
                },
                required: ["streamId", "rtspUrl", "streamName"]
              }
            }
          }
        },
        responses: { "201": { description: "GStreamer -> Kinesis stream started" } }
      }
    }
  }
};

export default OPENAPI_SPEC;
