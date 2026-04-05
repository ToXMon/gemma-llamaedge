import type { Mode } from '../lib/types';

const modes: { key: Mode; icon: string; label: string; sub: string }[] = [
  { key: 'local', icon: '⚡', label: 'Local', sub: 'SmolLM2 135M' },
  { key: 'server', icon: '☁️', label: 'Server', sub: 'Gemma 4 4B' },
  { key: 'auto', icon: '🔄', label: 'Auto', sub: 'Local → Server' },
];

export default function ModeToggle({ mode, onChange }: { mode: Mode; onChange: (m: Mode) => void }) {
  return (
    <div className="flex gap-1 p-1 rounded-xl bg-[var(--bg-card)]">
      {modes.map((m) => (
        <button
          key={m.key}
          onClick={() => onChange(m.key)}
          className={`flex-1 py-2 px-2 rounded-lg text-xs transition-colors ${
            mode === m.key
              ? 'bg-[var(--accent-purple)] text-white'
              : 'text-[var(--text-muted)] hover:text-[var(--text)]'
          }`}
        >
          <span className="block text-base leading-none">{m.icon}</span>
          <span className="block font-medium mt-0.5">{m.label}</span>
          <span className="block text-[10px] opacity-70">{m.sub}</span>
        </button>
      ))}
    </div>
  );
}
