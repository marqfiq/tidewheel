import React, { useEffect, useRef, useState } from 'react';
import { Send } from 'lucide-react';
import type { PlayerColor } from '@tidewheel/engine';
import { backend, useChat, useSession } from '../backend';
import { PLAYER_HEX } from './art';
import { toast, Form } from './ui';

export const Chat: React.FC<{ roomId: string; colors?: Record<string, PlayerColor>; className?: string; canChat?: boolean }> = ({
  roomId,
  colors = {},
  className = '',
  canChat = true,
}) => {
  const msgs = useChat(roomId);
  const { uid } = useSession();
  const [text, setText] = useState('');
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [msgs.length]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    setText('');
    try {
      await backend.sendChat(roomId, t);
    } catch (err) {
      setText(t);
      toast(err instanceof Error ? err.message : String(err), 'error');
    }
  };

  return (
    <div className={`flex min-h-0 flex-col ${className}`}>
      <div ref={listRef} className="scroll-thin min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-1" data-testid="chat-log">
        {msgs.length === 0 && <div className="py-6 text-center text-xs text-mist">No messages yet. Say ahoy!</div>}
        {msgs.map((m) =>
          m.system ? (
            <div key={m.id} className="text-center text-[0.72rem] italic text-mist">
              🔔 {m.text}
            </div>
          ) : (
            <div key={m.id} className={`text-sm leading-snug ${m.uid === uid ? 'text-right' : ''}`}>
              <span className="mr-1 font-semibold" style={{ color: colors[m.uid] ? PLAYER_HEX[colors[m.uid]] : '#8aa4bf' }}>
                {m.name}
              </span>
              <span className="break-words text-foam/90">{m.text}</span>
            </div>
          )
        )}
      </div>
      {canChat && (
        <Form onSubmit={send} className="mt-2 flex gap-2">
          <input className="input !py-2 text-sm" value={text} onChange={(e) => setText(e.target.value)} placeholder="Message the table…" maxLength={300} aria-label="Chat message" />
          <button className="btn btn-ghost !px-3" type="submit" aria-label="Send">
            <Send size={16} />
          </button>
        </Form>
      )}
    </div>
  );
};
