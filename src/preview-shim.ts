// Preview builds run inside sandboxed frames (for example a hosted artifact viewer) where
// localStorage, sessionStorage or BroadcastChannel can be missing or throw. Swap in
// in-memory stand-ins so the local sandbox backend still works for one session.
class MemoryStorage implements Storage {
  private data = new Map<string, string>();
  get length(): number { return this.data.size; }
  clear(): void { this.data.clear(); }
  getItem(key: string): string | null { return this.data.has(key) ? this.data.get(key)! : null; }
  key(i: number): string | null { return [...this.data.keys()][i] ?? null; }
  removeItem(key: string): void { this.data.delete(key); }
  setItem(key: string, value: string): void { this.data.set(key, String(value)); }
}

function usable(name: 'localStorage' | 'sessionStorage'): boolean {
  try {
    const s = window[name];
    s.setItem('__tw_probe', '1');
    s.removeItem('__tw_probe');
    return true;
  } catch {
    return false;
  }
}

for (const name of ['localStorage', 'sessionStorage'] as const) {
  if (!usable(name)) Object.defineProperty(window, name, { value: new MemoryStorage(), configurable: true });
}

try {
  new BroadcastChannel('__tw_probe').close();
} catch {
  Object.defineProperty(window, 'BroadcastChannel', { value: undefined, configurable: true });
}
