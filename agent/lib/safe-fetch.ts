import { lookup } from "node:dns/promises";
import http from "node:http";
import https from "node:https";
import { BlockList, isIP } from "node:net";

// Addresses inside a network or on this machine. A visitor must never reach them through us.
const blocked = new BlockList();
for (const [net, bits] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12],
  ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.88.99.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15],
  ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4],
] as const) blocked.addSubnet(net, bits, "ipv4");
// Only normal public IPv6 (2000::/3) is allowed, without the ranges that can hide an IPv4 address.
const publicV6 = new BlockList();
publicV6.addSubnet("2000::", 3, "ipv6");
for (const [net, bits] of [["2001::", 23], ["2001:db8::", 32], ["2002::", 16]] as const) blocked.addSubnet(net, bits, "ipv6");

export function isPublicAddress(address: string): boolean {
  const family = isIP(address);
  if (family === 4) return !blocked.check(address, "ipv4");
  if (family === 6) return publicV6.check(address, "ipv6") && !blocked.check(address, "ipv6");
  return false;
}

export class UnsafeUrlError extends Error {}

export function checkUrl(input: string): URL {
  let url: URL;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(input) ? input : `https://${input}`);
  } catch {
    throw new UnsafeUrlError("That is not a web address.");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new UnsafeUrlError("Only http and https addresses work.");
  if (url.username || url.password) throw new UnsafeUrlError("Remove the login from the address.");
  if (url.port && url.port !== "80" && url.port !== "443") throw new UnsafeUrlError("Only normal web ports work.");
  return url;
}

type Page = { url: string; type: string; body: Buffer };
type Options = { maxBytes: number; signal?: AbortSignal | undefined };

async function once(url: URL, { maxBytes, signal }: Options): Promise<Page | URL> {
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const found = isIP(host) ? [{ address: host, family: isIP(host) }] : await lookup(host, { all: true }).catch(() => []);
  if (!found.length) throw new UnsafeUrlError("I could not find that website.");
  if (!found.every((entry) => isPublicAddress(entry.address))) throw new UnsafeUrlError("That address is private, so I cannot open it.");
  // Connect to the address we just checked, so a second DNS answer cannot change it.
  const target = found[0]!;
  return await new Promise((resolve, reject) => {
    const request = (url.protocol === "https:" ? https : http).get(
      url,
      {
        signal: AbortSignal.any([AbortSignal.timeout(12_000), ...(signal ? [signal] : [])]),
        headers: { "user-agent": "Mozilla/5.0 (compatible; AdsEdit/0.1)", accept: "text/html,image/*;q=0.9,*/*;q=0.5", "accept-encoding": "identity" },
        lookup: (_host, options, done) =>
          options.all ? done(null, [target] as never) : (done as (e: null, a: string, f: number) => void)(null, target.address, target.family),
      },
      (response) => {
        const status = response.statusCode ?? 0;
        if (status >= 300 && status < 400 && response.headers.location) {
          response.resume();
          try {
            return resolve(checkUrl(new URL(response.headers.location, url).href));
          } catch (error) {
            return reject(error);
          }
        }
        if (status !== 200) {
          response.resume();
          return reject(new UnsafeUrlError(`The website answered with an error (${status}).`));
        }
        const chunks: Buffer[] = [];
        let size = 0;
        response.on("data", (chunk: Buffer) => {
          size += chunk.length;
          if (size > maxBytes) request.destroy(new UnsafeUrlError("That page is too big."));
          else chunks.push(chunk);
        });
        response.on("end", () => resolve({ url: url.href, type: response.headers["content-type"] ?? "", body: Buffer.concat(chunks) }));
        response.on("error", reject);
      },
    );
    request.on("error", reject);
  });
}

/** Fetches a public web address. Every redirect is checked again. */
export async function safeFetch(input: string, options: Options): Promise<Page> {
  let url = checkUrl(input);
  for (let hop = 0; hop < 5; hop++) {
    const result = await once(url, options);
    if (!(result instanceof URL)) return result;
    url = result;
  }
  throw new UnsafeUrlError("The website redirects too many times.");
}
