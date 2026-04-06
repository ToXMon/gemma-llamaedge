# Gemma 4 (medgemma-4b-it) LlamaEdge — CUDA 12 GPU
# WasmEdge 0.14.1 + wasi_nn-ggml CUDA plugin b6399 + LlamaEdge 0.29.0
# Multimodal vision inference with Gemma 4
FROM nvidia/cuda:12.2.0-runtime-ubuntu22.04 AS builder

ARG WASMEDGE_VERSION=0.14.1
ARG LLAMAEDGE_VERSION=0.29.0

RUN apt-get update && apt-get install -y \
    curl ca-certificates \
    && rm -rf /var/lib/apt/lists/*

# ── WasmEdge runtime ──
RUN tmpdir=$(mktemp -d) \
    && curl -sL -o /tmp/wasmedge.tar.gz \
    "https://github.com/WasmEdge/WasmEdge/releases/download/${WASMEDGE_VERSION}/WasmEdge-${WASMEDGE_VERSION}-manylinux_2_28_x86_64.tar.gz" \
    && tar xzf /tmp/wasmedge.tar.gz -C "$tmpdir" \
    && rm /tmp/wasmedge.tar.gz \
    && mkdir -p /opt/wasmedge/bin /opt/wasmedge/lib \
    && find "$tmpdir" -type f -name "wasmedge" -exec cp {} /opt/wasmedge/bin/ \; \
    && find "$tmpdir" \( -type f -o -type l \) -name "libwasmedge*.so*" -exec cp -a {} /opt/wasmedge/lib/ \; \
    && rm -rf "$tmpdir" \
    && test -f /opt/wasmedge/bin/wasmedge \
    || { echo "FATAL: wasmedge binary not found"; exit 1; }

# ── wasi_nn-ggml CUDA plugin (b6399 — Gemma 3/4 vision support) ──
RUN tmpdir=$(mktemp -d) \
    && curl -sL -o /tmp/nn_plugin.tar.gz \
    "https://github.com/second-state/WASI-NN-GGML-PLUGIN-REGISTRY/releases/download/b6399/WasmEdge-plugin-wasi_nn-ggml-cuda-0.14.1-ubuntu20.04_x86_64.tar.gz" \
    && tar xzf /tmp/nn_plugin.tar.gz -C "$tmpdir" \
    && rm /tmp/nn_plugin.tar.gz \
    && mkdir -p /opt/wasmedge/plugin \
    && find "$tmpdir" \( -type f -o -type l \) -name "*.so*" -exec cp -a {} /opt/wasmedge/plugin/ \; \
    && rm -rf "$tmpdir" \
    && test -f /opt/wasmedge/plugin/libwasmedgePluginWasiNN.so \
    || { echo "FATAL: CUDA plugin .so not found"; exit 1; }

# ── medgemma-4b-it Q4_K_M (2.49 GiB) ──
RUN mkdir -p /app \
    && curl -sL \
    "https://huggingface.co/second-state/medgemma-4b-it-GGUF/resolve/main/medgemma-4b-it-Q4_K_M.gguf" \
    -o /app/medgemma-4b-it-Q4_K_M.gguf

# ── mmproj vision encoder (SigLIP, 851 MiB) ──
RUN curl -sL \
    "https://huggingface.co/second-state/medgemma-4b-it-GGUF/resolve/main/medgemma-4b-it-mmproj-f16.gguf" \
    -o /app/medgemma-4b-it-mmproj-f16.gguf

# ── LlamaEdge API server WASM ──
RUN curl -sL \
    "https://github.com/second-state/LlamaEdge/releases/download/${LLAMAEDGE_VERSION}/llama-api-server.wasm" \
    -o /app/llama-api-server.wasm

# ── Chatbot UI ──
RUN curl -sL \
    "https://github.com/LlamaEdge/chatbot-ui/releases/latest/download/chatbot-ui.tar.gz" \
    -o /tmp/chatbot-ui.tar.gz \
    && mkdir -p /app/chatbot-ui \
    && tar xzf /tmp/chatbot-ui.tar.gz -C /app/chatbot-ui --strip-components=1 \
    && rm /tmp/chatbot-ui.tar.gz

# ─────────────────────────────────────────────
# Runtime stage
# ─────────────────────────────────────────────
FROM nvidia/cuda:12.2.0-runtime-ubuntu22.04

RUN apt-get update && apt-get install -y \
    libgomp1 ca-certificates \
    && rm -rf /var/lib/apt/lists/* \
    && ldconfig

COPY --from=builder /opt/wasmedge /opt/wasmedge
COPY --from=builder /app /app

ENV PATH="/opt/wasmedge/bin:${PATH}"
ENV LD_LIBRARY_PATH="/opt/wasmedge/lib"
ENV WASMEDGE_PLUGIN_PATH="/opt/wasmedge/plugin"

WORKDIR /app
EXPOSE 8080

ENTRYPOINT ["/opt/wasmedge/bin/wasmedge", \
    "--dir", ".:/app", \
    "--dir", "chatbot-ui:/app/chatbot-ui", \
    "--nn-preload", "default:GGML:AUTO:medgemma-4b-it-Q4_K_M.gguf", \
    "llama-api-server.wasm", \
    "--model-name", "medgemma-4b", \
    "--prompt-template", "gemma-3", \
    "--llava-mmproj", "medgemma-4b-it-mmproj-f16.gguf", \
    "--ctx-size", "128000", \
    "--port", "8080", \
    "--web-ui", "chatbot-ui"]
