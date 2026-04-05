import type { Message } from '../lib/types';

function formatText(text: string): string {
  return text
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\n/g, '<br/>');
}

export default function ChatMessage({ msg }: { msg: Message }) {
  const isUser = msg.role === 'user';
  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'} mb-3`}>
      <div
        className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
          isUser
            ? 'bg-[var(--accent-purple)] text-white rounded-br-md'
            : 'bg-[var(--bg-card)] text-[var(--text)] rounded-bl-md'
        }`}
        dangerouslySetInnerHTML={{ __html: formatText(msg.content) }}
      />
    </div>
  );
}
