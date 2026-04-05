# Gemma 4 Hybrid Mobile App — Root Agent Context

## What This Does
Hybrid AI chat app: runs SmolLM2-135M (100.6 MB) locally via WASM on mobile, with one-tap fallback to Gemma 4 via LlamaEdge server on Akash GPU. Zero setup, works on any device.

## Why Hybrid (Not Pure Local)
Gemma 4 CANNOT run locally on mobile. Research confirmed:
- Smallest Gemma (3 1B IQ2_M) = 638.8 MB — 2x mobile WASM memory limit (~300 MB)
- Gemma's 256K vocabulary creates ~200 MB embedding floor — no quantization can break through
- WASM linear memory shares JS heap address space — allocating >300 MB kills the tab
- No Q1 quantization exists for any Gemma variant

Full research: `/a0/usr/workdir/gemma-llamaedge/mobile-wasm-research.md`

## Architecture

```
Mobile Browser
├── SmolLM2-135M Q4_K_M (100.6 MB) — LOCAL via wllama (llama.cpp WASM)
│   └── 1-8 tok/s, simple Q&A only, "toy" quality
├── Gemma 4 medgemma-4b — SERVER via LlamaEdge API on Akash GPU
│   └── ~60 tok/s, full reasoning, requires internet
└── Auto-switch: local for speed, server for quality

Akash Deployment (2 services)
├── Service 1: nginx (static frontend) — port 80
│   ├── COOP/COEP headers for SharedArrayBuffer (required by wllama)
│   └── Vite React build with wllama WASM
└── Service 2: LlamaEdge GPU (existing) — port 8080 internal
    ├── medgemma-4b-it-Q4_K_M.gguf (2.49 GB)
    └── OpenAI-compatible API at /v1/chat/completions
```

## Local Model Details
- Model: SmolLM2-135M-Instruct Q4_K_M
- Download: https://huggingface.co/bartowski/SmolLM2-135M-Instruct-GGUF/resolve/main/SmolLM2-135M-Instruct-Q4_K_M.gguf
- Size: 100.6 MB
- Framework: @wllama/wllama (v2.3.6, llama.cpp WASM wrapper)
- Speed: 1-8 tok/s on mobile (varies by device)
- Quality: Simple Q&A only, no reasoning capability
- Chat template: smolLM2 (built into wllama)

## Server Model Details (existing LlamaEdge deployment)
- Model: medgemma-4b-it Q4_K_M (2.49 GB)
- API: OpenAI-compatible at /v1/chat/completions
- Prompt template: gemma-3
- Context: 128000 tokens
- Endpoint: http://gemma-api:8080 (internal Akash DNS)

## Frontend Tech Stack
- Vite + React + TypeScript + Tailwind CSS v4
- @wllama/wllama for local WASM inference
- Fetch API for server inference (OpenAI-compatible)
- PWA manifest for installability

## CRITICAL: wllama Inference Pattern
```typescript
import { Wllama } from '@wllama/wllama';

const wllama = new Wllama({
  'SmolLM2-135M': {
    mf: 'https://huggingface.co/bartowski/SmolLM2-135M-Instruct-GGUF/resolve/main/SmolLM2-135M-Instruct-Q4_K_M.gguf',
  },
}, {
  allowOffline: true,
  progressCallback: (loaded, total) => { /* progress */ },
});

await wllama.loadModel('SmolLM2-135M');
const reply = await wllama.createCompletion(prompt, { nPredict: 256 });
```

## CRITICAL: Server Inference Pattern (OpenAI-compatible)
```typescript
const res = await fetch('/api/chat', {  // proxied to gemma-api:8080
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    model: 'medgemma-4b',
    messages: [{ role: 'user', content: text }],
    max_tokens: 512,
  }),
});
```

## CRITICAL: nginx COOP/COEP Headers
wllama REQUIRES SharedArrayBuffer which REQUIRES cross-origin isolation:
```nginx
add_header Cross-Origin-Opener-Policy "same-origin" always;
add_header Cross-Origin-Embedder-Policy "credentialless" always;
```
Use `credentialless` NOT `require-corp` — `require-corp` breaks external resources (fonts, CDN).

## CRITICAL: Mobile Safety
- NEVER use WebGPU on mobile — pre-detect via userAgent and skip entirely
- wllama uses WASM threads (SharedArrayBuffer) — works on iOS Safari 15.2+, Chrome Android 92+
- Model download (100.6 MB) should show progress with MB counter
- Auto-detect: if wllama fails to load, fall back to server-only mode

## Akash SDL Pattern (2 services)
- version: '2.0'
- Service `web`: nginx serving static frontend on port 80 globally
  - http_options with COOP/COEP headers, max_body_size 10485760
  - env: SERVER_URL=http://gemma-api:8080 (internal DNS)
- Service `gemma-api`: existing LlamaEdge GPU container on port 8080 (internal only, NOT global)
  - env: WASMEDGE_PLUGIN_PATH=/opt/wasmedge/plugin
- GPU compute for gemma-api: nvidia vendor, a100/h100/rtx4090/rtx4080/rtx3090/v100
- CPU compute for web: 0.5 CPU, 512Mi memory, 1Gi storage
- denom: uact (user-confirmed, NOT uakt from skill template)
- Image for web: ghcr.io/toxmon/gemma-llamaedge:mobile-wasm (after CI build)
- Image for gemma-api: ghcr.io/toxmon/gemma-llamaedge:ccc38e6 (existing)

## Key Warnings
- wllama model URL must be exact HuggingFace resolve link
- COEP `credentialless` not `require-corp` — critical for fonts/CDN
- gemma-api service is INTERNAL only (no global expose) — frontend reaches it via Akash internal DNS
- SmolLM2 quality is "toy" — set user expectations in UI
- First load downloads 100.6 MB model — show progress prominently

## File Structure
```
mobile-app/
├── src/
│   ├── App.tsx              # Main app with mode toggle
│   ├── lib/
│   │   ├── local.ts         # wllama SmolLM2 inference
│   │   ├── server.ts        # LlamaEdge API calls
│   │   └── types.ts         # Shared types
│   ├── components/
│   │   ├── ChatMessage.tsx
│   │   ├── ModeToggle.tsx   # Local / Server / Auto switch
│   │   ├── LoadScreen.tsx   # Model download progress
│   │   └── PrivacyBadge.tsx
│   ├── index.css            # Tailwind v4
│   └── main.tsx
├── nginx.conf               # COOP/COEP + try_files
├── Dockerfile                # Multi-stage: node → nginx
├── deploy-hybrid.yaml        # 2-service SDL
└── package.json
```

## Deployment
- GitHub: ToXMon/gemma-llamaedge, branch: mobile-wasm
- CI: GitHub Actions → GHCR (linux/amd64)
- Akash: deploy-hybrid.yaml with 2 services (web + gemma-api)
- Wallet: deployer (akash199g9c5cmfpa70pnkq0m4j9dem43wsnrn253efn)