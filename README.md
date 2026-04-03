<p align="center">
  <img src="https://img.shields.io/badge/WasmEdge-0.14.1-blue?logo=wasm&logoColor=white" alt="WasmEdge" />
  <img src="https://img.shields.io/badge/LlamaEdge-0.29.0-green?logo=data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCI+PHBhdGggZmlsbD0id2hpdGUiIGQ9Ik0xMiAyTDIgN2wxMCA1IDEwLTV6Ii8+PC9zdmc+" alt="LlamaEdge" />
  <img src="https://img.shields.io/badge/Gemma%204-4B%20params-orange" alt="Model" />
  <img src="https://img.shields.io/badge/Akash%20Network-GPU%20deployed-purple?logo=akash&logoColor=white" alt="Akash" />
  <img src="https://img.shields.io/badge/GHCR-published-24292f?logo=github&logoColor=white" alt="GHCR" />
  <img src="https://img.shields.io/badge/License-MIT-brightgreen" alt="License" />
</p>

<h1 align="center">Gemma 4 LlamaEdge — Server-Side AI on Akash GPU</h1>

<p align="center">
  Gemma 4 (medgemma-4b-it) running via LlamaEdge on Akash Network GPU.<br/>
  OpenAI-compatible API · Built-in Chatbot UI · Zero client downloads.
</p>

---

## What Is This?

A Docker image that runs [Gemma 4](https://ai.google.dev/gemma) (medgemma-4b-it) through [LlamaEdge](https://github.com/second-state/LlamaEdge) on [Akash Network](https://akash.network) GPU providers. The model serves chat completions through a standard OpenAI-compatible REST API with a built-in chatbot web UI — no API keys, no vendor lock-in, no client-side model downloads.

| Component | Version / Details |
|---|---|
| WasmEdge Runtime | 0.14.1 (pinned — ABI mismatch with 0.15.0) |
| wasi_nn-ggml Plugin | 0.14.1 CUDA |
| LlamaEdge Server | 0.29.0 `llama-api-server.wasm` |
| Chat Model | medgemma-4b-it-Q4_K_M (2.49 GiB, 4B params) |
| Prompt Template | gemma-3 |
| Context Size | 128,000 tokens |
| API | OpenAI-compatible on port 8080 |
| Base Image | `nvidia/cuda:12.2.0-runtime-ubuntu22.04` |

> **Trade-off:** This is **text-only** inference. Gemma 4 supports vision natively, but LlamaEdge's multimodal support is unconfirmed. The mmproj weights exist but are not included here. You get a 128k context window and zero client-side requirements.

---

## Quick Deploy on Akash

1. Go to [Akash Console](https://console.akash.network)
2. Click **Deploy** → paste the contents of `deploy-gpu.yaml`
3. Select a GPU provider with NVIDIA A100, H100, RTX 4090, or similar
4. Deploy — your endpoint is live in ~2 minutes

### Run Locally (requires NVIDIA GPU)

```bash
docker run --gpus all -p 8080:8080 ghcr.io/toxmon/gemma-llamaedge:cuda12-latest
```

Then open `http://localhost:8080` for the chatbot UI, or hit the API:

---

## Architecture

```
┌───────────────────────────────────────────────────┐
│               Akash GPU Lease                     │
│  ┌─────────────────────────────────────────────┐  │
│  │         Docker Container (:8080)            │  │
│  │                                             │  │
│  │  ┌──────────┐  ┌────────────────────────┐  │  │
│  │  │ WasmEdge │  │ llama-api-server.wasm │  │  │
│  │  │  0.14.1  │─▶│   (LlamaEdge 0.29.0)  │  │  │
│  │  └────┬─────┘  └──────────┬─────────────┘  │  │
│  │       │                   │                 │  │
│  │  ┌────▼───────────────────▼──────────────┐  │  │
│  │  │     wasi_nn-ggml CUDA Plugin          │  │  │
│  │  │     medgemma-4b-it-Q4_K_M.gguf       │  │  │
│  │  │     (2.49 GiB, 128k context)          │  │  │
│  │  └───────────────────────────────────────┘  │  │
│  │                                             │  │
│  │  REST API (OpenAI) + Chatbot UI on :8080   │  │
│  └─────────────────────────────────────────────┘  │
└───────────────────────────────────────────────────┘
```

---

## API Usage

All endpoints on port **8080**. Fully OpenAI-compatible.

### Chat Completions

```bash
curl http://localhost:8080/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{
    "model": "medgemma-4b",
    "messages": [
      {"role": "system", "content": "You are a helpful medical assistant."},
      {"role": "user", "content": "What are the common symptoms of migraines?"}
    ],
    "temperature": 0.7,
    "max_tokens": 512
  }'
```

### List Models

```bash
curl http://localhost:8080/v1/models
```

### Chatbot UI

Open `http://localhost:8080` in a browser — no setup required.

---

## Build from Source

```bash
docker build -t gemma-llamaedge .
docker run --gpus all -p 8080:8080 gemma-llamaedge
```

---

## Key Technical Notes

- **WasmEdge 0.14.1 only** — 0.15.0 has ABI mismatch with LlamaEdge 0.29.0 (`free(): invalid pointer`)
- **Plugin name:** `libwasmedgePluginWasiNN.so` (verified in tarball)
- **No embedding model** — text-only; no RAG embedding endpoint
- **CUDA 12.2 base** — requires NVIDIA GPU with container toolkit

---

## License

MIT
