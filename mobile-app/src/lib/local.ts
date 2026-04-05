import { Wllama } from '@wllama/wllama';
import type { Message, LocalProgress } from './types';

const MODEL_URL = 'https://huggingface.co/bartowski/SmolLM2-135M-Instruct-GGUF/resolve/main/SmolLM2-135M-Instruct-Q4_K_M.gguf';
let wllama: Wllama | null = null;

export async function initLocal(progressCb: (p: LocalProgress) => void): Promise<void> {
  if (typeof SharedArrayBuffer === 'undefined') {
    progressCb({ status: 'error', error: 'SharedArrayBuffer unavailable. Need COOP/COEP headers.' });
    return;
  }
  try {
    progressCb({ status: 'downloading', loaded: 0, total: 100.6 * 1024 * 1024 });
    wllama = new Wllama({}, {
      allowOffline: true,
    });
    await wllama.loadModelFromUrl(MODEL_URL, {
      progressCallback: (_loaded: number, _total: number) => {
        progressCb({ status: 'downloading', loaded: _loaded, total: _total });
      },
    } as any);
    progressCb({ status: 'ready' });
  } catch (err) {
    progressCb({ status: 'error', error: err instanceof Error ? err.message : 'Failed to load local model' });
  }
}

export async function generateLocal(messages: Message[], onToken: (t: string) => void): Promise<string> {
  if (!wllama) throw new Error('Local model not loaded');
  const prompt = messages.map(m => m.role + ': ' + m.content).join('\n') + '\nassistant:';
  let result = '';
  const stream = await wllama.createCompletion(prompt, { nPredict: 256, stream: true } as any);
  for await (const chunk of stream) {
    const text = typeof chunk === 'string' ? chunk : (chunk?.token ?? '');
    if (text) { result += text; onToken(String(text)); }
  }
  return result;
}

export function isLocalReady(): boolean { return wllama !== null; }
