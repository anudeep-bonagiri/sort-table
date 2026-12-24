// A per-visitor limit kept in memory. Each server copy counts on its own, so it slows abuse and does not replace a spending cap on the key.
export function makeLimiter(max: number, windowMs: number) {
  const seen = new Map<string, number[]>();
  return (who: string, now = Date.now()) => {
    for (const [k, t] of seen) if (now - t[t.length - 1] >= windowMs) seen.delete(k);
    const times = (seen.get(who) ?? []).filter((t) => now - t < windowMs);
    if (times.length >= max) return false;
    seen.set(who, [...times, now]);
    return true;
  };
}
