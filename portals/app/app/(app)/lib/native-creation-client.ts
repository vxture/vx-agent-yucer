const handoffs = new Map<string, { text: string; at: number }>();
export function nativeCreationHandoff(route: string) {
  return {
    stage(scope: string, text: string, query: Record<string, string> = {}, now = Date.now()) {
      for (const [key, seed] of handoffs) if (now - seed.at > 600000) handoffs.delete(key);
      while (handoffs.size >= 24) handoffs.delete(handoffs.keys().next().value!);
      const id = crypto.randomUUID();
      handoffs.set(`${route}:${scope}:${id}`, { text, at: now });
      return `${route}?${new URLSearchParams({ ...query, start: id })}`;
    },
    read(scope: string, id: string | null, now = Date.now()) {
      const value = id ? handoffs.get(`${route}:${scope}:${id}`) : undefined;
      return value && now - value.at <= 600000 ? value : null;
    },
    clear(scope: string, id: string | null) { if (id) handoffs.delete(`${route}:${scope}:${id}`); },
  };
}
/** Aborting extraction never occupies or cancels a native business save. */
export async function requestNativeDraft<T>(url: string, input: unknown, signal?: AbortSignal): Promise<T | { ok: false; error: string }> {
  const timed = new AbortController(), abort = () => timed.abort(signal?.reason);
  if (signal?.aborted) abort(); else signal?.addEventListener("abort", abort, { once: true });
  const timer = setTimeout(() => timed.abort(), 8000);
  try {
    const response = await fetch(url, { method: "POST", signal: timed.signal, headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) });
    return response.ok ? await response.json() as T : { ok: false, error: "unavailable" };
  } finally { clearTimeout(timer); signal?.removeEventListener("abort", abort); }
}
