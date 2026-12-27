/** Seconds since the person typed their password for this token. Infinity when the token does not say. */
export function signedInAgo(token: string): number {
  try {
    const { amr } = JSON.parse(Buffer.from(token.split(".")[1] ?? "", "base64url").toString("utf8")) as { amr?: { method: string; timestamp: number }[] };
    const times = (amr ?? []).filter((entry) => entry.method === "password").map((entry) => entry.timestamp);
    return times.length ? Date.now() / 1000 - Math.max(...times) : Infinity;
  } catch {
    return Infinity;
  }
}
