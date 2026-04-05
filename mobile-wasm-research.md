# Mobile WASM LLM Research Report

**Date**: 2026-04-04
**Scope**: Feasibility of running Gemma models locally on mobile phone browsers via WASM
**Status**: RESEARCH COMPLETE

---

## 1. Executive Summary

**Feasibility: NO for Gemma, PARTIAL for ultra-tiny models**

Running ANY Gemma variant (3, 4, or future) on mobile browsers via WASM is **not feasible** due to fundamental memory constraints. The smallest Gemma model (Gemma 3 1B IQ2_M at 638.8 MB) is more than 2x the reliable WASM allocation limit on mobile browsers (~300 MB).

However, a **hybrid approach** is viable: run SmolLM2-135M (100.6 MB, Q4_K_M) locally via wllama for offline/quick tasks, with server-side Gemma 4 (already deployed on Akash via LlamaEdge) for quality-critical responses.

### Decision Matrix

| Model | Size | Mobile WASM | Quality | Verdict |
|-------|------|-------------|---------|---------|
| Gemma 4 E2B Q4 | 3,200 MB | FAIL (proven) | High | ABANDONED |
| Gemma 3 4B Q2_K | 657.9 MB | FAIL | Medium | ELIMINATED |
| Gemma 3 1B IQ2_M | 638.8 MB | FAIL | Low-Med | ELIMINATED |
| Qwen2.5-0.5B Q2_K | 395.9 MB | FAIL | Low-Med | ELIMINATED |
| TinyLlama 1.1B Q2_K | 460.7 MB | FAIL | Low | ELIMINATED |
| SmolLM2-360M Q8 | 368.5 MB | BORDERLINE | Low | RISKY |
| **SmolLM2-135M Q4_K_M** | **100.6 MB** | **WORKS** | **Very Low** | **RECOMMENDED** |
| SmolLM2-135M Q2_K | 84.1 MB | WORKS | Terrible | Too degraded |

---

## 2. Model Size Analysis

### 2.1 Gemma 4 Variants (ALL eliminated)

The Gemma 4 E2B ONNX model we already tested breaks down as:
- decoder_model_merged_q4f16: ~1,450 MB
- embed_tokens_q4f16: ~1,520 MB
- vision_encoder_q4f16: ~95 MB
- audio_encoder_q4f16: ~163 MB
- tokenizer.json: ~18.5 MB
- **Total: ~3,246 MB**

No smaller Gemma 4 ONNX quantizations exist. The Q4 is the most aggressive available from onnx-community.

### 2.2 Gemma 3 Variants (ALL eliminated)

Gemma 3 4B GGUF quantizations (bartowski, imatrix):

| Quant | Size |
|-------|------|
| Q2_K | 657.9 MB |
| Q3_K_M | 688.9 MB |
| Q4_K_M | 768.7 MB |
| Q8_0 | 1,019.8 MB |

Source: https://huggingface.co/bartowski/google_gemma-3-4b-it-GGUF

Gemma 3 1B GGUF quantizations (bartowski, imatrix):

| Quant | Size |
|-------|------|
| IQ2_M | 638.8 MB |
| Q2_K | 657.9 MB |
| Q3_K_M | 688.9 MB |
| Q4_K_M | 768.7 MB |
| Q8_0 | 1,019.8 MB |

Source: https://huggingface.co/bartowski/google_gemma-3-1b-it-GGUF

**Key insight**: Even the absolute smallest Gemma (3 1B IQ2_M at 638.8 MB) is more than 2x the mobile WASM allocation limit. There is NO Q1 quantization of any Gemma variant in GGUF format. The IQ2_M is already the most aggressive quantization available.

### 2.3 Non-Gemma Alternatives

| Model | Quant | Size | Fits Mobile? |
|-------|-------|------|-------------|
| Qwen2.5-0.5B-Instruct | Q2_K | 395.9 MB | NO |
| Qwen2.5-0.5B-Instruct | Q4_K_M | 468.6 MB | NO |
| TinyLlama-1.1B-Chat | Q2_K | 460.7 MB | NO |
| TinyLlama-1.1B-Chat | Q4_K_M | 637.8 MB | NO |
| SmolLM2-360M-Instruct | Q8_0 | 368.5 MB | BORDERLINE |
| SmolLM2-135M-Instruct | Q2_K | 84.1 MB | YES |
| SmolLM2-135M-Instruct | Q4_K_M | 100.6 MB | YES |
| SmolLM2-135M-Instruct | Q8_0 | 138.1 MB | YES |

Sources:
- https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF
- https://huggingface.co/TheBloke/TinyLlama-1.1B-Chat-v1.0-GGUF
- https://huggingface.co/bartowski/SmolLM2-135M-Instruct-GGUF

### 2.4 What Quantization Fits in 1-1.5 GB?

For desktop browsers, 1-1.5 GB is realistic. For mobile, the effective limit after browser overhead is ~250 MB (conservative) to ~300 MB (optimistic). Only models under 200 MB should be targeted to leave headroom for KV cache, tokenizer, and WASM runtime overhead.

---

## 3. Framework Comparison

### 3.1 transformers.js (ELIMINATED for mobile)

**Pros:**
- Native ONNX Runtime WASM backend
- Familiar HuggingFace API
- Good desktop WebGPU support

**Cons (mobile-specific):**
- WebGPU `requestAdapter()` crashes mobile GPU process BEFORE try/catch fires (proven in our BrowserGemma project)
- WASM fallback still requires loading entire model into JS-accessible memory
- No ONNX conversions exist for SmolLM2 or other sub-300MB models
- 3.2 GB Gemma 4 download crashes mobile tabs (proven failure)
- Larger WASM binary overhead than llama.cpp WASM

**Verdict**: Eliminated. Cannot run any useful model on mobile.

### 3.2 wllama - llama.cpp WASM binding (RECOMMENDED)

**Pros:**
- Direct llama.cpp WASM compilation - battle-tested C++ inference engine
- Chunked model loading (512 MB max per chunk) prevents OOM during download
- Multi-threading via SharedArrayBuffer (when COOP/COEP headers set)
- Web Worker inference (does not block UI)
- Loads GGUF directly from HuggingFace Hub
- Active development (v2.3.6, Jan 2026, 987 GitHub stars)
- FOSDEM 2025 talk: https://fosdem.org/2025/schedule/event/fosdem-2025-5154-wllama-bringing-llama-cpp-to-the-web/
- No IQ quant recommendation (IQ = slow inference + low quality in WASM)

**Cons:**
- No WebGPU support (WASM-only, slower than GPU)
- No documented mobile benchmarks
- Requires COOP/COEP headers (cross-origin isolation) for multi-threading
- Single-threaded fallback if headers not set (much slower)

**npm**: `@wllama/wllama` (v2.3.6)
**GitHub**: https://github.com/ngxson/wllama

### 3.3 WebLLM / MLC-LLM (ELIMINATED)

**Why eliminated**: Requires WebGPU for all inference. WebGPU is not available on mobile Chrome (falls back to nothing - no WASM path). WebGPU crashes GPU process on mobile. Dead end for mobile.

Source: https://webllm.mlc.ai/

### 3.4 llama-cpp-wasm by TangledGroup (ALTERNATIVE)

Similar to wllama but less mature. Fewer stars, less documentation, no chunked loading mentioned.

Source: https://llama-cpp-wasm.tangledgroup.com/

---

## 4. Mobile Browser Memory Constraints

### 4.1 The Critical Constraint: WASM Memory is NOT Separate

**This is the most important finding of this research.**

WebAssembly linear memory shares the SAME address space as the JavaScript heap within the browser. A large WASM allocation consumes address space that JavaScript needs. This is NOT a separate memory pool.

Source: https://github.com/WebAssembly/design/issues/1397

> "A large WebAssembly allocation can consume all the available address space for the web page, which risks the rest of the browser/JS losing its address space."

### 4.2 Hard Limits on Mobile

| Platform | JS Heap Limit | WASM Allocation Reliability |
|----------|--------------|---------------------------|
| iOS Safari | 200-400 MB | >300 MB unreliable |
| Chrome Android | Varies by device | >300 MB unreliable |
| Desktop Chrome | ~4 GB | Up to 4 GB (V8 blog) |
| Desktop Safari | ~4 GB | Up to 4 GB |

**Failure modes when exceeding limits on mobile:**
1. Browser kills the page immediately (Safari)
2. Chrome GPU thread crashes
3. OS kills app during task switching (Android)
4. Subsequent JS memory allocations fail silently

### 4.3 V8 4GB WASM Limit - Desktop Only

Chrome M83+ supports up to 4 GB WASM memory, but this is a theoretical maximum. On mobile devices with 4-8 GB total RAM, the browser cannot allocate 4 GB to a single tab. The V8 blog explicitly warns: "2-4 GB is a large amount of memory that many users' machines might not have available."

Mobile Safari (Jan 2026) is confirmed still "severely limited by memory."

Source: https://v8.dev/blog/4gb-wasm-memory

### 4.4 SharedArrayBuffer on Mobile

| Feature | iOS Safari | Chrome Android |
|---------|-----------|----------------|
| SharedArrayBuffer | 15.2+ (supported) | 146+ (supported) |
| Global support | ~96.6% | ~96.6% |
| Requires COOP+COEP | YES | YES |

**Caveats:**
- Opera Mini: NOT supported
- iOS Safari 10.3-15.1: disabled by default
- Some conflicting data for QQ Browser, Baidu Browser

Source: https://caniuse.com/sharedarraybuffer

### 4.5 COOP/COEP Headers on Mobile

Cross-Origin-Embedder-Policy and Cross-Origin-Opener-Policy are supported on modern mobile browsers (iOS Safari 15.2+, Chrome Android 92+). These headers are REQUIRED for SharedArrayBuffer, which enables multi-threaded WASM execution.

**Without these headers**: wllama falls back to single-threaded mode (significantly slower).

---

## 5. Proven Mobile LLM Examples

### 5.1 What Actually Exists

| Project | Model | Framework | Mobile Proven? |
|---------|-------|-----------|---------------|
| wllama HuggingFace Space | TinyLlama stories260K | wllama | Demo only, not mobile-tested |
| WASM Labs TinyLlama | TinyLlama 1.1B | llama2.c WASM | Desktop demo |
| WebLLM | Various 3-8B | WebGPU | Desktop only (no mobile WebGPU) |
| BrowserGemma (ours) | Gemma 4 E2B | transformers.js | FAILED on mobile |

### 5.2 What Does NOT Exist

- No documented, verified example of a 4B+ parameter model running via WASM on a mobile phone browser
- No documented example of ANY Gemma variant running on mobile WASM
- No benchmark data for wllama on actual mobile devices
- No proof that the 300 MB mobile WASM limit has been meaningfully raised in 2025-2026

### 5.3 Realistic Token Speed Expectations

Based on llama.cpp WASM benchmarks on desktop (extrapolated to mobile):

| Model | Desktop WASM (est.) | Mobile WASM (est.) |
|-------|-------------------|-------------------|
| SmolLM2-135M Q4 | ~15-30 tok/s | ~1-3 tok/s |
| SmolLM2-135M Q2 | ~20-40 tok/s | ~2-5 tok/s |
| TinyLlama 1.1B Q4 | ~5-10 tok/s | ~0.3-1 tok/s (if it loaded) |

Mobile estimates assume single-threaded WASM on a mid-range 2024 phone (Snapdragon 7-series or A16 chip). Multi-threaded could be 2-4x faster but requires COOP/COEP headers.

**Note**: These are estimates. No verified mobile benchmarks exist for wllama. Actual testing is required.

---

## 6. Recommended Approach

### 6.1 Primary Recommendation: Hybrid Architecture

```
Mobile Browser
    |
    +-- SmolLM2-135M (wllama WASM, 100.6 MB)
    |   - Instant responses for simple queries
    |   - Works offline after first download
    |   - Fallback when server unreachable
    |
    +-- Server Gemma 4 (LlamaEdge on Akash GPU)
        - Quality responses for complex queries
        - OpenAI-compatible API
        - Already deployed and working
```

### 6.2 Exact Model Specification

**Model**: SmolLM2-135M-Instruct Q4_K_M

| Property | Value |
|----------|-------|
| HuggingFace URL | https://huggingface.co/bartowski/SmolLM2-135M-Instruct-GGUF |
| File | SmolLM2-135M-Instruct-Q4_K_M.gguf |
| Size | 100.6 MB |
| Parameters | 135M |
| Context length | 2,048 tokens |
| Direct download | https://huggingface.co/bartowski/SmolLM2-135M-Instruct-GGUF/resolve/main/SmolLM2-135M-Instruct-Q4_K_M.gguf |

**Why Q4_K_M over Q2_K**: Q2_K (84.1 MB) saves only 16.5 MB but significantly degrades output quality. At 135M parameters, every bit of quantization quality matters. The 100.6 MB Q4_K_M still fits comfortably under the 300 MB mobile limit with ~200 MB headroom for KV cache, tokenizer, and runtime.

**Quality expectation**: SmolLM2-135M is a "toy" model. It can handle simple Q&A, basic summarization, and template-based responses. It CANNOT match Gemma 3/4 quality. Think of it as a smart autocomplete, not a reasoning engine.

### 6.3 Exact Framework

**wllama** (`@wllama/wllama` v2.3.6)

Installation:
~~~bash
npm install @wllama/wllama
~~~

WASM files can be loaded from CDN or bundled locally.

### 6.4 Exact Inference Code Pattern

~~~javascript
import { Wllama } from '@wllama/wllama';

// Initialize wllama with WASM backend
const wllama = new Wllama({
  'single-thread/wllama.wasm': '/wasm/single-thread/wllama.wasm',
  'multi-thread/wllama.wasm': '/wasm/multi-thread/wllama.wasm',
  'multi-thread/wllama.worker.mjs': '/wasm/multi-thread/wllama.worker.mjs',
}, {
  // Use multi-thread if SharedArrayBuffer available (requires COOP/COEP)
  allowOffload: true,
});

// Load model from HuggingFace Hub (auto-cached in browser)
await wllama.loadModelFromHF(
  'bartowski/SmolLM2-135M-Instruct-GGUF',
  'SmolLM2-135M-Instruct-Q4_K_M.gguf',
  {
    progressCallback: ({ loaded, total }) => {
      const pct = Math.round((loaded / total) * 100);
      console.log(`Loading: ${pct}%`);
    },
  }
);

// Create chat session
await wllama.createChatSession({
  chatTemplate: 'smollm2',
});

// Send message and stream response
const outputText = await wllama.sendMessage(
  'Hello! How can I help you today?',
  {
    onNewToken: (token) => {
      // Append token to UI in real-time
      process.stdout.write(token);
    },
    maxTokens: 256,
    temperature: 0.7,
    topP: 0.9,
  }
);

console.log('\nDone:', outputText);
~~~

**Important notes:**
- wllama automatically detects SharedArrayBuffer availability. If COOP/COEP headers are missing, it falls back to single-threaded mode silently.
- The `chatTemplate: 'smollm2'` may need to be verified. Check wllama docs for the correct template name. If not available, use a custom chat template or raw completion.
- WASM files can be copied from `node_modules/@wllama/wllama/esm/` to your public directory.

### 6.5 Alternative: Raw Completion (if chat template unavailable)

~~~javascript
const outputText = await wllama.createCompletion(
  '<|im_start|>user\nHello!<|im_end|>\n<|im_start|>assistant\n',
  {
    nPredict: 256,
    sampling: {
      temp: 0.7,
      top_k: 40,
      top_p: 0.9,
    },
  }
);
~~~

---

## 7. Deployment Considerations for Akash Static Hosting

### 7.1 Required HTTP Headers (COOP/COEP)

These headers are REQUIRED for multi-threaded WASM (SharedArrayBuffer). Without them, wllama runs single-threaded (2-4x slower).

```
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp
```

**Alternative (Chrome 96+, easier CORS handling):**
```
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: credentialless
```

### 7.2 Akash Deployment Configuration

For static hosting on Akash with nginx:

**nginx.conf:**
~~~nginx
server {
    listen 8080;
    server_name _;
    root /usr/share/nginx/html;
    index index.html;

    # CRITICAL: Enable multi-threaded WASM
    add_header Cross-Origin-Opener-Policy "same-origin" always;
    add_header Cross-Origin-Embedder-Policy "credentialless" always;

    # WASM MIME type
    types {
        application/wasm wasm;
    }

    # Cache GGUF model files aggressively
    location ~* \.gguf$ {
        add_header Cache-Control "public, max-age=31536000, immutable";
        add_header Cross-Origin-Opener-Policy "same-origin" always;
        add_header Cross-Origin-Embedder-Policy "credentialless" always;
    }

    # Cache WASM files
    location ~* \.wasm$ {
        add_header Cache-Control "public, max-age=31536000, immutable";
        add_header Cross-Origin-Opener-Policy "same-origin" always;
        add_header Cross-Origin-Embedder-Policy "credentialless" always;
    }

    # SPA fallback
    location / {
        try_files $uri $uri/ /index.html;
    }
}
~~~

### 7.3 COEP Impact on External Resources

With `require-corp`, ALL cross-origin resources (images, fonts, scripts) must have `Cross-Origin-Resource-Policy: cross-origin` header, OR be loaded via CORS (`crossorigin` attribute).

With `credentialless` (recommended), cross-origin requests are sent without credentials, which is more permissive and less likely to break existing resources.

**If hosting the GGUF on HuggingFace**: HuggingFace CDN sets appropriate CORS headers. No issues expected.

### 7.4 Mobile Compatibility of COOP/COEP

| Browser | COOP | COEP | SAB Works |
|---------|------|------|----------|
| iOS Safari 15.2+ | YES | YES | YES |
| Chrome Android 92+ | YES | YES | YES |
| Firefox Android | YES | YES | YES |
| Opera Mini | NO | NO | NO |

**Impact on Akash hosting**: No issues. Akash serves static files via nginx. COOP/COEP are simple response headers that work on any HTTP server.

---

## 8. Why Gemma on Mobile WASM is Fundamentally Impossible

### The Math

```
Mobile WASM reliable allocation limit:  ~300 MB
Smallest Gemma (3 1B IQ2_M):            638.8 MB
Deficit:                                  338.8 MB (113% over limit)
```

Even if the limit were raised to 700 MB (unlikely on mobile), Gemma 3 1B IQ2_M would leave zero headroom for:
- KV cache (context window memory): ~50-100 MB for 2048 tokens
- Tokenizer: ~1-5 MB
- WASM runtime overhead: ~20-50 MB
- Browser chrome + JS: ~100-200 MB

### The Architecture Problem

Gemma models use a vocabulary size of 256,128 tokens (Gemma 3/4). The embedding table alone at Q2 quantization is ~200+ MB. This is a fixed cost that cannot be reduced below a certain threshold, regardless of how aggressively the transformer layers are quantized.

SmolLM2 uses a 49,152 vocabulary size - 5x smaller embeddings. This is why SmolLM2-135M can be 100 MB while Gemma 3 1B cannot go below 638 MB.

### No Future Path

Even hypothetical Q1 quantization of Gemma 3 1B would likely be ~500 MB - still over the mobile limit. The vocabulary/embedding overhead is the floor, and Gemma's 256K vocab is inherently too large for mobile WASM.

---

## 9. Hybrid Architecture Design

### 9.1 Client-Side (SmolLM2 via wllama)

- Purpose: Offline capability, instant simple responses, server fallback
- Model: SmolLM2-135M-Instruct Q4_K_M (100.6 MB)
- Framework: wllama WASM
- First-load: Download model + WASM files (~110 MB total)
- Subsequent: Loaded from browser Cache API / Service Worker
- Expected speed: 1-3 tok/s (single-thread), 3-8 tok/s (multi-thread)

### 9.2 Server-Side (Gemma 4 via LlamaEdge on Akash)

- Purpose: Quality responses, complex reasoning, multimodal
- Model: medgemma-4b-it-Q4_K_M (2.49 GB)
- Framework: LlamaEdge + WasmEdge + CUDA
- API: OpenAI-compatible at `/v1/chat/completions`
- Cost: ~$0.22/month on RTX 4090
- Already deployed and proven working

### 9.3 Routing Logic

~~~javascript
async function chat(message) {
  // Try local first for simple queries
  if (isSimpleQuery(message) && isModelLoaded()) {
    try {
      const localResult = await wllama.sendMessage(message, {
        maxTokens: 128,
        onNewToken: appendToUI,
      });
      return { source: 'local', text: localResult };
    } catch (e) {
      // Fall through to server
    }
  }

  // Server fallback
  try {
    const response = await fetch('https://your-akash-gemma.example.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'gemma-3',
        messages: [{ role: 'user', content: message }],
        max_tokens: 512,
        stream: true,
      }),
    });
    // Handle SSE stream...
    return { source: 'server', text: '...' };
  } catch (e) {
    // Last resort: try local even for complex queries
    if (isModelLoaded()) {
      return wllama.sendMessage(message, { maxTokens: 256 });
    }
    return { source: 'error', text: 'No model available' };
  }
}
~~~

### 9.4 `isSimpleQuery` Heuristics

```javascript
function isSimpleQuery(message) {
  const simple = [
    /^hi/i, /^hello/i, /^hey/i,
    /^what is \w+$/i,
    /^define \w+$/i,
    /^translate/i,
  ];
  return message.length < 100 && simple.some(r => r.test(message));
}
```

---

## 10. Sources and References

### Model Repositories
- bartowski/google_gemma-3-4b-it-GGUF: https://huggingface.co/bartowski/google_gemma-3-4b-it-GGUF
- bartowski/google_gemma-3-1b-it-GGUF: https://huggingface.co/bartowski/google_gemma-3-1b-it-GGUF
- bartowski/SmolLM2-135M-Instruct-GGUF: https://huggingface.co/bartowski/SmolLM2-135M-Instruct-GGUF
- Qwen/Qwen2.5-0.5B-Instruct-GGUF: https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF
- TheBloke/TinyLlama-1.1B-Chat-v1.0-GGUF: https://huggingface.co/TheBloke/TinyLlama-1.1B-Chat-v1.0-GGUF
- egemengulpinar/gemma-3-4b-it-Q2_K-GGUF: https://huggingface.co/egemengulpinar/gemma-3-4b-it-Q2_K-GGUF

### Framework Documentation
- wllama GitHub: https://github.com/ngxson/wllama
- wllama npm: https://www.npmjs.com/package/@wllama/wllama
- wllama docs: https://github.ngxson.com/wllama/docs/
- llama-cpp-wasm: https://llama-cpp-wasm.tangledgroup.com/
- WebLLM: https://webllm.mlc.ai/

### Memory and Browser Constraints
- WASM memory design issue (#1397): https://github.com/WebAssembly/design/issues/1397
- V8 4GB WASM blog: https://v8.dev/blog/4gb-wasm-memory
- iOS Safari memory limits (Jan 2026): https://lapcatsoftware.com/articles/2026/1/7.html
- SharedArrayBuffer caniuse: https://caniuse.com/sharedarraybuffer
- COEP caniuse: https://caniuse.com/mdn-http_headers_cross-origin-embedder-policy
- Cross-origin isolation guide: https://web.dev/articles/cross-origin-isolation-guide
- WASM Memory MDN: https://developer.mozilla.org/en-US/docs/WebAssembly/Reference/JavaScript_interface/Memory

### Mobile LLM References
- Awesome Mobile LLM: https://github.com/stevelaskaridis/awesome-mobile-llm
- WASM Labs TinyLlama demo: https://inference.wasmlabs.dev/
- Best Free LLM Models for Mobile 2025: https://www.techswill.com/2025/08/03/best-free-llm-models-for-mobile-edge-devices-in-2025/

### WebAssembly State
- State of WebAssembly 2025-2026: https://platform.uno/blog/the-state-of-webassembly-2025-2026/
- Wasm 3.0 announcement: https://webassembly.org/news/2025-09-17-wasm-3.0/
- Memory64 proposal: https://jsschools.com/web_dev/webassemblys-memory64-smashing-the-4gb-barrier-f/

---

## 11. Appendix: Complete GGUF Size Reference

### Gemma 3 1B (bartowski, imatrix)
```
  638.8 MB  google_gemma-3-1b-it-IQ2_M.gguf
  648.6 MB  google_gemma-3-1b-it-IQ3_XXS.gguf
  656.9 MB  google_gemma-3-1b-it-Q3_K_S.gguf
  657.9 MB  google_gemma-3-1b-it-IQ3_XS.gguf
  657.9 MB  google_gemma-3-1b-it-Q2_K.gguf
  657.9 MB  google_gemma-3-1b-it-Q2_K_L.gguf
  664.8 MB  google_gemma-3-1b-it-IQ3_M.gguf
  681.3 MB  google_gemma-3-1b-it-IQ4_XS.gguf
  688.4 MB  google_gemma-3-1b-it-IQ4_NL.gguf
  688.5 MB  google_gemma-3-1b-it-Q4_0.gguf
  688.9 MB  google_gemma-3-1b-it-Q3_K_M.gguf
  716.8 MB  google_gemma-3-1b-it-Q3_K_L.gguf
  716.8 MB  google_gemma-3-1b-it-Q3_K_XL.gguf
  728.6 MB  google_gemma-3-1b-it-Q4_1.gguf
  744.8 MB  google_gemma-3-1b-it-Q4_K_S.gguf
  768.7 MB  google_gemma-3-1b-it-Q4_K_L.gguf
  768.7 MB  google_gemma-3-1b-it-Q4_K_M.gguf
  797.7 MB  google_gemma-3-1b-it-Q5_K_S.gguf
  811.9 MB  google_gemma-3-1b-it-Q5_K_L.gguf
  811.9 MB  google_gemma-3-1b-it-Q5_K_M.gguf
  964.9 MB  google_gemma-3-1b-it-Q6_K.gguf
  964.9 MB  google_gemma-3-1b-it-Q6_K_L.gguf
 1019.8 MB  google_gemma-3-1b-it-Q8_0.gguf
 1913.6 MB  google_gemma-3-1b-it-bf16.gguf
```

### SmolLM2-135M (bartowski, imatrix)
```
  84.1 MB  SmolLM2-135M-Instruct-IQ3_XS.gguf
  84.1 MB  SmolLM2-135M-Instruct-Q2_K.gguf
  84.1 MB  SmolLM2-135M-Instruct-Q2_K_L.gguf
  84.1 MB  SmolLM2-135M-Instruct-Q3_K_S.gguf
  86.0 MB  SmolLM2-135M-Instruct-IQ3_M.gguf
  86.7 MB  SmolLM2-135M-Instruct-IQ4_XS.gguf
  87.5 MB  SmolLM2-135M-Instruct-Q4_0_4_4.gguf
  87.5 MB  SmolLM2-135M-Instruct-Q4_0_4_8.gguf
  87.5 MB  SmolLM2-135M-Instruct-Q4_0_8_8.gguf
  87.6 MB  SmolLM2-135M-Instruct-Q4_0.gguf
  89.2 MB  SmolLM2-135M-Instruct-Q3_K_M.gguf
  93.0 MB  SmolLM2-135M-Instruct-Q3_K_L.gguf
  93.0 MB  SmolLM2-135M-Instruct-Q3_K_XL.gguf
  97.3 MB  SmolLM2-135M-Instruct-Q4_K_S.gguf
 100.6 MB  SmolLM2-135M-Instruct-Q4_K_M.gguf  <-- RECOMMENDED
 100.6 MB  SmolLM2-135M-Instruct-Q4_K_L.gguf
 104.9 MB  SmolLM2-135M-Instruct-Q5_K_S.gguf
 106.9 MB  SmolLM2-135M-Instruct-Q5_K_L.gguf
 106.9 MB  SmolLM2-135M-Instruct-Q5_K_M.gguf
 132.0 MB  SmolLM2-135M-Instruct-Q6_K.gguf
 132.0 MB  SmolLM2-135M-Instruct-Q6_K_L.gguf
 138.1 MB  SmolLM2-135M-Instruct-Q8_0.gguf
 258.3 MB  SmolLM2-135M-Instruct-f16.gguf
```

### Qwen2.5-0.5B (official)
```
  395.9 MB  qwen2.5-0.5b-instruct-q2_k.gguf
  408.9 MB  qwen2.5-0.5b-instruct-q4_0.gguf
  412.0 MB  qwen2.5-0.5b-instruct-q3_k_m.gguf
  467.8 MB  qwen2.5-0.5b-instruct-q5_0.gguf
  468.6 MB  qwen2.5-0.5b-instruct-q4_k_m.gguf
  498.0 MB  qwen2.5-0.5b-instruct-q5_k_m.gguf
  620.2 MB  qwen2.5-0.5b-instruct-q6_k.gguf
  644.4 MB  qwen2.5-0.5b-instruct-q8_0.gguf
 1207.8 MB  qwen2.5-0.5b-instruct-fp16.gguf
```

### TinyLlama-1.1B-Chat (TheBloke)
```
  460.7 MB  tinyllama-1.1b-chat-v1.0.Q2_K.gguf
  477.1 MB  tinyllama-1.1b-chat-v1.0.Q3_K_S.gguf
  525.3 MB  tinyllama-1.1b-chat-v1.0.Q3_K_M.gguf
  565.1 MB  tinyllama-1.1b-chat-v1.0.Q3_K_L.gguf
  608.2 MB  tinyllama-1.1b-chat-v1.0.Q4_0.gguf
  613.9 MB  tinyllama-1.1b-chat-v1.0.Q4_K_S.gguf
  637.8 MB  tinyllama-1.1b-chat-v1.0.Q4_K_M.gguf
  731.5 MB  tinyllama-1.1b-chat-v1.0.Q5_0.gguf
  731.5 MB  tinyllama-1.1b-chat-v1.0.Q5_K_S.gguf
  746.7 MB  tinyllama-1.1b-chat-v1.0.Q5_K_M.gguf
  862.5 MB  tinyllama-1.1b-chat-v1.0.Q6_K.gguf
 1116.5 MB  tinyllama-1.1b-chat-v1.0.Q8_0.gguf
```
