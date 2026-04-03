# Gemma 4 LlamaEdge — Root Agent Context

## What This Does
Gemma 4 (medgemma-4b-it) running server-side on Akash GPU via LlamaEdge.
OpenAI-compatible API on port 8080. Bundled Chatbot UI. Zero client-side downloads.

## Architecture

```
Akash GPU Container (nvidia/cuda:12.2.0)
├── WasmEdge 0.14.1 runtime
├── wasi_nn-ggml CUDA plugin
├── medgemma-4b-it-Q4_K_M.gguf (2.49 GB, text-only)
├── llama-api-server.wasm (OpenAI-compatible API)
├── chatbot-ui/ (bundled web UI)
└── Port 8080 → API + Web UI
```

## Reference Pattern
Based on https://github.com/ToXMon/phi-3-mini-4k-llamaedge.git
- Dockerfile.cuda12: multi-stage build, nvidia/cuda:12.2.0 base
- WasmEdge 0.14.1 (NOT 0.15.0 — ABI mismatch with LlamaEdge 0.29.0)
- LlamaEdge 0.29.0 API server WASM
- Chatbot UI from LlamaEdge releases

## Model Details
- Model: second-state/medgemma-4b-it-GGUF on HuggingFace
- Quantization: Q4_K_M (2.49 GB) — good quality/size balance
- Prompt template: gemma-3
- Context size: 128000
- TRADE-OFF: This is TEXT-ONLY (no vision). The mmproj-f16.gguf exists but LlamaEdge multimodal support is unconfirmed.

## CRITICAL: Exact LlamaEdge Command

```
wasmedge --dir .:. --dir chatbot-ui:/app/chatbot-ui \
  --nn-preload default:GGML:AUTO:medgemma-4b-it-Q4_K_M.gguf \
  llama-api-server.wasm \
  --model-name medgemma-4b \
  --prompt-template gemma-3 \
  --ctx-size 128000 \
  --port 8080 \
  --web-ui chatbot-ui
```

## Dockerfile Pattern (from reference)
1. FROM nvidia/cuda:12.2.0-runtime-ubuntu22.04 AS builder
2. Install curl, ca-certificates
3. Download WasmEdge 0.14.1 manylinux tarball → extract to /opt/wasmedge/bin + /opt/wasmedge/lib
4. Download wasi_nn-ggml CUDA plugin → extract to /opt/wasmedge/plugin
5. Download GGUF model from HuggingFace → /app/
6. Download llama-api-server.wasm → /app/
7. Download chatbot-ui.tar.gz → extract to /app/chatbot-ui/
8. FROM nvidia/cuda:12.2.0-runtime-ubuntu22.04 (runtime stage)
9. Install libgomp1, ca-certificates
10. COPY --from=builder /opt/wasmedge /opt/wasmedge
11. COPY --from=builder /app /app
12. ENV PATH, LD_LIBRARY_PATH, WASMEDGE_PLUGIN_PATH
13. WORKDIR /app, EXPOSE 8080
14. ENTRYPOINT with exact command above

## Akash SDL Pattern (from reference deploy-gpu.yaml)
- version: '2.0'
- GPU section: vendor nvidia, models: a100/h100/rtx4090/rtx4080/rtx3090/v100
- Resources: 2 CPU, 8Gi memory, 1Gi storage, 1 GPU
- denom: uact (user-confirmed, NOT uakt from skill template)
- Port 8080 exposed as 80 globally
- http_options: max_body_size 10485760
- env: WASMEDGE_PLUGIN_PATH=/opt/wasmedge/plugin

## Key Warnings
- WasmEdge 0.15.0 has ABI mismatch with LlamaEdge 0.29.0 → MUST use 0.14.1
- Plugin .so name: libwasmedgePluginWasiNN.so (same in 0.14.1 and 0.15.0)
- Always verify wasmedge binary and plugin .so exist after download (|| exit 1)
- GGUF model URL must be exact: https://huggingface.co/second-state/medgemma-4b-it-GGUF/resolve/main/medgemma-4b-it-Q4_K_M.gguf

## Deployment
- GitHub: ToXMon/gemma-llamaedge
- CI: GitHub Actions → GHCR (linux/amd64, NO cross-build — CUDA images are amd64 only)
- Akash: deploy-gpu.yaml with uact denom, GPU compute
- Manifest: provider-services v0.11.1 with --auth-type jwt
- Wallet: deployer (akash199g9c5cmfpa70pnkq0m4j9dem43wsnrn253efn)
