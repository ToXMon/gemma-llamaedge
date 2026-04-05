import { useState, useEffect, useRef } from 'react';
import type { Message, Mode, LocalProgress } from './lib/types';
import { initLocal, generateLocal } from './lib/local';
import { generateServer } from './lib/server';
import ChatMessage from './components/ChatMessage';
import ModeToggle from './components/ModeToggle';
import LoadScreen from './components/LoadScreen';
import PrivacyBadge from './components/PrivacyBadge';

export default function App() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [mode, setMode] = useState<Mode>('auto');
  const [isGenerating, setIsGenerating] = useState(false);
  const [inputText, setInputText] = useState('');
  const [localProgress, setLocalProgress] = useState<LocalProgress>({ status: 'idle' });
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => { initLocal(setLocalProgress); }, []);
  useEffect(() => { scrollRef.current?.scrollTo(0, scrollRef.current.scrollHeight); }, [messages]);

  const append = (role: Message['role'], content: string) =>
    setMessages((prev) => [...prev, { role, content }]);

  const handleSend = async () => {
    const text = inputText.trim();
    if (!text || isGenerating) return;
    setInputText('');
    append('user', text);
    append('assistant', '');
    setIsGenerating(true);
    const onToken = (t: string) =>
      setMessages((prev) => {
        const last = prev[prev.length - 1];
        return [...prev.slice(0, -1), { ...last, content: last.content + t }];
      });

    try {
      if (mode === 'server') {
        abortRef.current = new AbortController();
        await generateServer(messages.concat({ role: 'user', content: text }), onToken, abortRef.current.signal);
      } else {
        try {
          await generateLocal(messages.concat({ role: 'user', content: text }), onToken);
        } catch {
          if (mode === 'auto') {
            setMessages((prev) => [...prev.slice(0, -1), { role: 'assistant', content: '⚠️ Switching to server…' }]);
            abortRef.current = new AbortController();
            await generateServer(messages.concat({ role: 'user', content: text }), onToken, abortRef.current.signal);
          } else {
            setMessages((prev) => [...prev.slice(0, -1), { role: 'assistant', content: '❌ Local model failed.' }]);
          }
        }
      }
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return;
      setMessages((prev) => [...prev.slice(0, -1), { role: 'assistant', content: `❌ ${e instanceof Error ? e.message : 'Error'}` }]);
    } finally {
      setIsGenerating(false);
      abortRef.current = null;
    }
  };

  if (localProgress.status !== 'ready' && localProgress.status !== 'error')
    return <div className="h-dvh flex flex-col bg-[var(--bg-dark)]"><LoadScreen progress={localProgress} /></div>;

  return (
    <div className="h-dvh flex flex-col bg-[var(--bg-dark)] safe-area-inset">
      <header className="p-3 pb-2 flex items-center justify-between">
        <h1 className="text-base font-bold text-[var(--accent-purple)]">Gemma 4 Hybrid</h1>
        {mode === 'local' && <PrivacyBadge />}
      </header>
      <div className="px-3 pb-2"><ModeToggle mode={mode} onChange={setMode} /></div>
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-3 py-2">
        {messages.length === 0 && <p className="text-center text-[var(--text-muted)] text-sm mt-12">Ask me anything</p>}
        {messages.map((m, i) => <ChatMessage key={i} msg={m} />)}
      </div>
      <div className="p-3 pt-2 flex gap-2">
        <input
          value={inputText} onChange={(e) => setInputText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && handleSend()}
          placeholder={isGenerating ? 'Generating…' : 'Type a message…'}
          disabled={isGenerating}
          className="flex-1 bg-[var(--bg-card)] text-[var(--text)] rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-1 focus:ring-[var(--accent-purple)] disabled:opacity-50"
        />
        <button onClick={handleSend} disabled={isGenerating}
          className="bg-[var(--accent-purple)] text-white rounded-xl px-4 py-2.5 text-sm font-medium disabled:opacity-50">Send</button>
      </div>
    </div>
  );
}
