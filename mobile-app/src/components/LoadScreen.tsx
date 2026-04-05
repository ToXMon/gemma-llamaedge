import type { LocalProgress } from '../lib/types';

export default function LoadScreen({ progress }: { progress: LocalProgress }) {
  if (progress.status === 'error') {
    return (
      <div className="flex-1 flex items-center justify-center p-6 text-center">
        <div className="bg-red-900/30 border border-red-700 rounded-xl p-5 max-w-sm">
          <p className="text-red-300 text-sm font-medium mb-1">Local model unavailable</p>
          <p className="text-red-400/80 text-xs">{progress.error}</p>
        </div>
      </div>
    );
  }
  const mb = (b: number) => (b / 1024 / 1024).toFixed(1);
  const pct = progress.total ? (progress.loaded! / progress.total) * 100 : 0;
  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-4 p-6">
      <p className="text-[var(--text-muted)] text-sm">
        {progress.status === 'downloading' ? 'Downloading SmolLM2...' : 'Loading model...'}
      </p>
      <div className="w-64 h-2 bg-[var(--bg-card)] rounded-full overflow-hidden">
        <div className="h-full bg-[var(--accent-purple)] rounded-full transition-all" style={{ width: `${pct}%` }} />
      </div>
      {progress.total && <p className="text-xs text-[var(--text-muted)]">{mb(progress.loaded!)} MB / {mb(progress.total)} MB</p>}
    </div>
  );
}
