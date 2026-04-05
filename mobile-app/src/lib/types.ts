export interface Message {
  role: 'user' | 'assistant';
  content: string;
}

export type Mode = 'local' | 'server' | 'auto';

export interface LocalProgress {
  status: 'idle' | 'downloading' | 'loading' | 'ready' | 'error';
  loaded?: number;
  total?: number;
  error?: string;
}
