import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { X } from 'lucide-react';
import type { PlayerColor } from '@tidewheel/engine';
import { PLAYER_HEX } from './art';

// ── toasts ──────────────────────────────────────────────────────────────────
interface Toast {
  id: number;
  text: string;
  kind: 'info' | 'error' | 'success';
}
let toasts: Toast[] = [];
const toastListeners = new Set<() => void>();
let toastId = 0;
export function toast(text: string, kind: Toast['kind'] = 'info'): void {
  const t = { id: ++toastId, text, kind };
  toasts = [...toasts, t].slice(-4);
  toastListeners.forEach((l) => l());
  setTimeout(() => {
    toasts = toasts.filter((x) => x.id !== t.id);
    toastListeners.forEach((l) => l());
  }, kind === 'error' ? 5000 : 3200);
}
export function Toasts(): React.ReactElement {
  const list = useSyncExternalStore(
    (cb) => {
      toastListeners.add(cb);
      return () => toastListeners.delete(cb);
    },
    () => toasts
  );
  return (
    <div className="pointer-events-none fixed bottom-4 left-1/2 z-[100] flex -translate-x-1/2 flex-col items-center gap-2">
      {list.map((t) => (
        <div
          key={t.id}
          role="status"
          className={`float-in pointer-events-auto rounded-xl px-4 py-2.5 text-sm font-medium shadow-xl ${t.kind === 'error' ? 'bg-[#3b1410] text-[#ffc2a8] ring-1 ring-ember/50' : t.kind === 'success' ? 'bg-[#0f3a33] text-emerald-100 ring-1 ring-seaglass/50' : 'bg-navy text-foam ring-1 ring-white/10'}`}
        >
          {t.text}
        </div>
      ))}
    </div>
  );
}

/** Run an async action, toasting any error. Returns a [run, busy] pair. */
export function useAction(): [(fn: () => Promise<unknown>, success?: string) => Promise<boolean>, boolean] {
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<unknown>, success?: string) => {
    setBusy(true);
    try {
      await fn();
      if (success) toast(success, 'success');
      return true;
    } catch (err) {
      toast(err instanceof Error ? err.message.replace(/^Firebase:\s*/, '') : String(err), 'error');
      return false;
    } finally {
      setBusy(false);
    }
  };
  return [run, busy];
}

export function Modal({ open, onClose, title, children, wide = false }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; wide?: boolean }): React.ReactElement | null {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className={`panel float-in max-h-[90vh] w-full overflow-auto p-5 ${wide ? 'max-w-3xl' : 'max-w-md'}`} onClick={(e) => e.stopPropagation()} role="dialog" aria-label={title}>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-xl font-bold">{title}</h2>
          <button className="rounded-lg p-1 text-mist hover:bg-white/10" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Avatar({ name, color, size = 32, online }: { name: string; color?: PlayerColor | string; size?: number; online?: boolean }): React.ReactElement {
  const hex = color && color in PLAYER_HEX ? PLAYER_HEX[color as PlayerColor] : color || hashColor(name);
  const initials = name
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  return (
    <span className="relative inline-grid shrink-0 place-items-center rounded-full font-bold text-[#07101f]" style={{ width: size, height: size, background: hex, fontSize: size * 0.38 }}>
      {initials}
      {online !== undefined && (
        <span className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-navy ${online ? 'bg-emerald-400' : 'bg-slate-500'}`} />
      )}
    </span>
  );
}

function hashColor(s: string): string {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return `hsl(${h % 360} 65% 62%)`;
}

export function Spinner({ label }: { label?: string }): React.ReactElement {
  return (
    <div className="flex flex-col items-center gap-3 p-10 text-mist">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-lamp border-t-transparent" />
      {label && <span className="text-sm">{label}</span>}
    </div>
  );
}

export function timeAgo(t: number): string {
  const s = Math.max(0, Math.floor((Date.now() - t) / 1000));
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

/** A <form> that never relies on native submission. Sandboxed frames without `allow-forms`
 * block submission before the submit event fires, so submit buttons and Enter in a field
 * call `onSubmit` directly (after the browser's own field validation). */
export function Form({ onSubmit, children, ...rest }: Omit<React.FormHTMLAttributes<HTMLFormElement>, 'onSubmit'> & { onSubmit: (e: React.FormEvent) => void }): React.ReactElement {
  const fire = (e: React.SyntheticEvent, form: HTMLFormElement) => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    onSubmit(e as unknown as React.FormEvent);
  };
  return (
    <form
      {...rest}
      noValidate
      onSubmit={(e) => fire(e, e.currentTarget)}
      onClickCapture={(e) => {
        const btn = (e.target as HTMLElement).closest('button');
        if (btn && btn.type === 'submit' && !btn.disabled) fire(e, e.currentTarget);
      }}
      onKeyDown={(e) => {
        const t = e.target as HTMLElement;
        if (e.key === 'Enter' && t.tagName === 'INPUT' && !e.nativeEvent.isComposing) fire(e, e.currentTarget);
      }}
    >
      {children}
    </form>
  );
}
