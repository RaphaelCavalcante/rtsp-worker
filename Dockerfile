FROM node:22-bookworm

# ------------------------------------------------------------
# Environment
# ------------------------------------------------------------

ENV DEBIAN_FRONTEND=noninteractive

# AWS / KVS defaults
ENV AWS_DEFAULT_REGION=us-east-1
ENV GST_PLUGIN_PATH=/opt/kvs/plugins
ENV LD_LIBRARY_PATH=/opt/kvs/lib:${LD_LIBRARY_PATH}

# ------------------------------------------------------------
# Install build tools
# ------------------------------------------------------------

RUN apt-get update && apt-get install -y \
    git \
    cmake \
    build-essential \
    pkg-config \
    m4 \
    curl \
    ca-certificates \
    libssl-dev \
    libcurl4-openssl-dev \
    liblog4cplus-dev \
    libgstreamer1.0-dev \
    libgstreamer-plugins-base1.0-dev \
    gstreamer1.0-tools \
    gstreamer1.0-plugins-base \
    gstreamer1.0-plugins-good \
    gstreamer1.0-plugins-bad \
    gstreamer1.0-plugins-ugly \
    gstreamer1.0-libav \
    && rm -rf /var/lib/apt/lists/*

# ------------------------------------------------------------
# Build KVS Producer SDK
# ------------------------------------------------------------

WORKDIR /tmp

RUN git clone \
    https://github.com/awslabs/amazon-kinesis-video-streams-producer-sdk-cpp.git \
    kvs-producer-sdk

WORKDIR /tmp/kvs-producer-sdk

RUN mkdir build

WORKDIR /tmp/kvs-producer-sdk/build

RUN cmake .. \
    -DBUILD_GSTREAMER_PLUGIN=ON

RUN make -j"$(nproc)"

# ------------------------------------------------------------
# Create stable plugin location
# ------------------------------------------------------------

RUN mkdir -p /opt/kvs/plugins
RUN mkdir -p /opt/kvs/lib

# Copy kvssink plugin
RUN find . -name "libgstkvssink.so" \
    -exec cp {} /opt/kvs/plugins/ \;

# Copy generated libraries
RUN find .. -type f \( \
    -name "*.so" -o \
    -name "*.so.*" \
    \) -exec cp {} /opt/kvs/lib/ \; || true

# Verify plugin exists
RUN gst-inspect-1.0 --gst-plugin-path=/opt/kvs/plugins kvssink || true

# ------------------------------------------------------------
# Application
# ------------------------------------------------------------

WORKDIR /app

COPY package*.json ./

RUN npm ci

COPY . .

RUN npm run build

# ------------------------------------------------------------
# Runtime variables
# ------------------------------------------------------------

ENV AWS_ACCESS_KEY_ID=""
ENV AWS_SECRET_ACCESS_KEY=""
ENV AWS_SESSION_TOKEN=""
ENV KVS_STREAM_NAME=""

EXPOSE 3000

CMD ["node", "dist/server.js"]