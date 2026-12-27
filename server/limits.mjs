/** Counts hits per key in a fixed window. Memory only, which is enough for one instance. */
export function createLimiter({ max, windowMs, now = Date.now }) {
  const hits = new Map();
  return {
    /** Returns 0 when allowed, or the seconds to wait. */
    take(key) {
      const time = now();
      const entry = hits.get(key);
      if (!entry || entry.until <= time) {
        if (hits.size > 10_000) for (const [k, v] of hits) if (v.until <= time) hits.delete(k);
        hits.set(key, { count: 1, until: time + windowMs });
        return 0;
      }
      if (entry.count >= max) return Math.ceil((entry.until - time) / 1000);
      entry.count += 1;
      return 0;
    },
  };
}

/**
 * One key per person, so people on the same wifi do not share a limit. The token is not checked here:
 * eve refuses a fake one. The address stays in the key, so nobody can use up another person's limit.
 */
export function personKey(ip, authorization) {
  try {
    const { sub } = JSON.parse(Buffer.from(authorization.split(".")[1], "base64url").toString("utf8"));
    return typeof sub === "string" ? `${ip} ${sub.slice(0, 64)}` : ip;
  } catch {
    return ip;
  }
}

/** Cloud Run adds the real client address as the last item. Earlier items can be faked. */
export function clientIp(forwardedFor, socketAddress) {
  return forwardedFor?.split(",").at(-1)?.trim() || socketAddress || "unknown";
}
