import type { ClientSessionState, SessionStreamEvent } from "eve/client";

export type CachedChat = {
  session: ClientSessionState;
  events: readonly SessionStreamEvent[];
  savedAt: number;
};

const PREFIX = "adsedit:chat:";
const INDEX_KEY = "adsedit:chat:index";
const MAX_CACHED = 10;
const MAX_BYTES = 500_000;

export function loadCachedChat(id: string | undefined): CachedChat | undefined {
  if (!id) return undefined;
  try {
    const raw = localStorage.getItem(PREFIX + id);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as Partial<CachedChat>;
    if (!parsed?.session?.sessionId || !Array.isArray(parsed.events)) return undefined;
    return parsed as CachedChat;
  } catch {
    return undefined;
  }
}

export function saveCachedChat(id: string, session: ClientSessionState, events: readonly SessionStreamEvent[]) {
  if (!id || !events.length) return;
  try {
    const payload: CachedChat = { session, events, savedAt: Date.now() };
    const serialized = JSON.stringify(payload);
    if (serialized.length > MAX_BYTES) return;
    localStorage.setItem(PREFIX + id, serialized);
    const list = (JSON.parse(localStorage.getItem(INDEX_KEY) ?? "[]") as string[]).filter((x) => x !== id);
    list.unshift(id);
    while (list.length > MAX_CACHED) {
      const old = list.pop();
      if (old) localStorage.removeItem(PREFIX + old);
    }
    localStorage.setItem(INDEX_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota or private-mode errors.
  }
}

export function removeCachedChat(id: string) {
  try {
    localStorage.removeItem(PREFIX + id);
    const list = (JSON.parse(localStorage.getItem(INDEX_KEY) ?? "[]") as string[]).filter((x) => x !== id);
    localStorage.setItem(INDEX_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage errors.
  }
}
