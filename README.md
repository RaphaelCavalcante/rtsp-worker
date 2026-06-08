# rtsp-worker

A small Express/TypeScript service that ingests RTSP streams (via `ffmpeg` or `gstreamer`) and exposes them for downstream consumers.

The app can:

- Start/stop native `ffmpeg` processes and serve their stdout as a chunked HTTP video stream
- Start/stop `gstreamer` pipelines (via `gst-launch-1.0`) and manage their lifecycle
- Provide a mounted Swagger UI (`/api-docs`) using a static OpenAPI spec (`src/config/openapi.ts`)

## Features

- Start RTSP ingestion by `streamId` (FFmpeg)
- Stop a running FFmpeg stream by `streamId`
- Serve FFmpeg live output over HTTP (`/streams/live/:streamId`)
- Start/stop GStreamer pipelines and query status
- Minimal TypeScript + Express architecture, with pluggable consumer integration points

## How it works

### FFmpeg flow

1. Client calls `POST /streams/start` with `{ streamId, rtspUrl }` to start an FFmpeg process.
2. The app spawns `ffmpeg` and keeps the ChildProcess in memory keyed by `streamId`.
3. The running stream can be accessed via `GET /streams/live/:streamId`, which pipes FFmpeg stdout as a chunked `video/mp4` response.
4. Client calls `POST /streams/stop/:streamId` to terminate the FFmpeg process and remove it from memory.

### GStreamer flow

1. Client can call `POST /gstreamer/start` with `{ streamId, rtspUrl }` to start a managed GStreamer pipeline.
2. The app spawns `gst-launch-1.0` and stores the pipeline process keyed by `streamId`.
3. Client can query pipeline health with `GET /gstreamer/status/:streamId`.
4. A separate route `GET /gstreamer/stream/:streamId?rtspUrl=...` spawns a transient GStreamer pipeline that writes to stdout and streams the output directly over HTTP.
5. For Kinesis ingestion, client calls `POST /gstreamer/start/kinesis` with `{ streamId, rtspUrl, streamName, region? }`, and the app starts a GStreamer pipeline using `kvssink` to send video directly to AWS Kinesis Video Streams.
6. Client calls `POST /gstreamer/stop/:streamId` to stop the GStreamer pipeline and remove it from memory.

## Prerequisites

- Node.js 18+ (or compatible runtime)
- `npm` or `pnpm`
- `ffmpeg` installed and available on `PATH` (for FFmpeg-based ingestion)
- `gstreamer` (`gst-launch-1.0`) installed if you plan to use the GStreamer module

## Install

```bash
npm install
```

## Run

```bash
npm run start:dev
```

By default the app listens on `PORT` or `3000`.

## API docs (Swagger)

The project mounts Swagger UI at `/api-docs`. A static OpenAPI spec is provided in `src/config/openapi.ts` so the UI lists the available endpoints immediately without requiring JSDoc annotations.

Open: http://localhost:3000/api-docs

## Environment

Supported environment variables:

- `PORT` — HTTP port to listen on (default: `3000`)
- `NODE_ENV` — application environment
- `CORS_ORIGINS` — comma-separated list of allowed origins for CORS

## API (summary)

### FFmpeg endpoints

- `POST /streams/start` — Start FFmpeg ingestion. Body: `{ streamId, rtspUrl }`
- `POST /streams/stop/:streamId` — Stop FFmpeg ingestion.
- `GET /streams/live/:streamId` — Stream FFmpeg stdout as `video/mp4` (chunked).

### GStreamer endpoints

- `POST /gstreamer/start` — Start a GStreamer pipeline. Body: `{ streamId, rtspUrl }`
- `POST /gstreamer/stop/:streamId` — Stop the GStreamer pipeline.
- `GET /gstreamer/status/:streamId` — Get running status for the pipeline.
 - `GET /gstreamer/stream/:streamId?rtspUrl=...` — Spawn a per-connection GStreamer pipeline and stream its stdout over HTTP.
 - `POST /gstreamer/start/kinesis` — Start a GStreamer pipeline that sends the stream to AWS Kinesis Video Streams. Body: `{ streamId, rtspUrl, streamName, region? }`

Examples

- Start an FFmpeg stream:

```bash
curl -X POST http://localhost:3000/streams/start \
	-H 'Content-Type: application/json' \
	-d '{"streamId":"camera-01","rtspUrl":"rtsp://user:pass@host/stream"}'
```

- Stream FFmpeg live output (save to file):

```bash
curl http://localhost:3000/streams/live/camera-01 --output camera.mp4
```

- Stream via GStreamer (per-connection pipeline):

```bash
curl "http://localhost:3000/gstreamer/stream/camera-01?rtspUrl=rtsp://user:pass@host/stream" --output camera.raw
```
- stream via GStreamer (per-connection pipeline) using docker container simulation environment (no internet required):
```bash
curl -X 'GET' \
  'http://localhost:3000/gstreamer/stream/camera1?rtspUrl=rtsp://localhost:8554/camera1' \
  -H 'accept: */*' | ffplay -fflags nobuffer -i -
```

Note: the `gstreamer/stream` endpoint requires the `rtspUrl` query parameter. The service spawns a temporary `gst-launch-1.0` pipeline that writes to stdout (uses `fdsink fd=1`) and pipes that into the HTTP response. The pipeline is terminated when the client disconnects.

### GStreamer -> Kinesis (KVS)

The project supports starting a GStreamer pipeline that writes directly to AWS Kinesis Video Streams using `kvssink`.

Requirements:

- `gst-launch-1.0` with the Amazon KVS GStreamer plugin installed (`kvssink`).
- AWS credentials available to the container or host (environment variables, IAM role, or AWS profile).
- IAM permissions to create/write to the specified KVS stream.

Example request to start streaming to Kinesis:

```bash
curl -X POST http://localhost:3000/gstreamer/start/kinesis \
	-H 'Content-Type: application/json' \
	-d '{"streamId":"camera-01","rtspUrl":"rtsp://user:pass@host/stream","streamName":"my-kvs-stream","region":"us-east-1"}'
```

Notes:

- `kvssink` will handle packaging and sending to Kinesis Video Streams. The service stores the spawned process in memory under `streamId` so you can stop it later with `POST /gstreamer/stop/:streamId`.
- If you prefer to ingest frames in Node.js and push them to another AWS service (S3, Kinesis Data Streams, Rekognition Image API), consider using `appsink` or extracting frames via `ffmpeg`.

See the full API at `/api-docs` or inspect `src/config/openapi.ts` for request/response examples.

## Integration with consumer services

This service exposes live stream outputs that can be consumed by downstream systems:

- For AWS Kinesis, a consumer can GET `/streams/live/:streamId` and forward chunks into Kinesis.
- For Kafka or WebSocket, a connector can read the endpoint and publish into the target system.
- To bind directly inside the app, extend `src/ffmpeg/streaming.service.ts` or `src/gstreamer/gstreamer.service.ts` to pipe process stdout into your service SDK.

## Notes

- Processes/pipelines are kept in memory; if the app restarts, active streams are lost. Consider a supervisor or persistent process manager for production.
- FFmpeg config: `src/config/ffmpeg.config.ts` (default `ffmpeg` path and `tcp` transport).
- GStreamer pipeline args live in `src/gstreamer/gstreamer.service.ts` and use `fakesink` by default. Replace with `appsink` to access frames in JS.

## Project structure

- `src/server.ts` — starts the Express server
- `src/app.ts` — middleware, routes, Swagger UI mounting
- `src/ffmpeg/streaming.service.ts` — FFmpeg process management
- `src/ffmpeg/ffmpeg.controller.ts` — FFmpeg request handlers
- `src/ffmpeg/ffmpeg.routes.ts` — FFmpeg routes
- `src/gstreamer/gstreamer.service.ts` — GStreamer process management
- `src/gstreamer/gstreamer.controller.ts` — GStreamer request handlers
- `src/gstreamer/gstreamer.routes.ts` — GStreamer routes
- `src/config/openapi.ts` — static OpenAPI spec used by Swagger UI
- `src/config/ffmpeg.config.ts` — FFmpeg settings
- `src/utils/logger/logger.ts` — lightweight logger

## TODO / Next improvements

- Add JSDoc/OpenAPI annotations to controllers and re-enable `swagger-jsdoc` if you prefer generated docs from comments.
- Add persistent process supervision (so started streams survive restarts) or a shared-worker manager for GStreamer pipelines.
- Switch `gstreamer` pipeline from `fakesink` to `appsink` when you need to access decoded frames in Node.js.
- Provide containerized images (Dockerfile) and a `docker-compose` example for local testing with `ffmpeg` and `gstreamer` installed.
- Add authentication/authorization on control endpoints (`/streams/start`, `/gstreamer/start`).
- Add health checks, graceful restart hooks, and better error propagation from child processes.
- Add integration examples for AWS Kinesis / Kafka producers that forward the chunked stream data.
- Add automated tests for controllers and end-to-end streaming behavior (mock processes or use small test RTSP source).



