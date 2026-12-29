// The one public server. It serves the page, sets the visitor cookie, applies the
// request limits, and passes agent requests to eve, which listens only on this machine.
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { pipeline } from "node:stream";
import { fileURLToPath } from "node:url";
import { clientIp, createLimiter, personKey } from "./limits.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
// Allow many concurrent SSE/NDJSON session + subagent streams across open tabs without socket queuing.
http.globalAgent.maxSockets = 256;
const dist = path.join(root, "dist");
const port = Number(process.env.PORT ?? 8080);
const evePort = Number(process.env.EVE_PORT ?? 4100);
const maxBody = 32 * 1024;
const uploadPath = "/eve/v1/uploads";
const maxUpload = 3_000_000;

const MINUTE = 60_000;
// Per person, and a higher limit for everyone behind one internet address, such as an office.
const messagesPerMinute = createLimiter({ max: 10, windowMs: MINUTE });
const messagesPerDay = createLimiter({ max: 60, windowMs: 24 * 60 * MINUTE });
const addressPerMinute = createLimiter({ max: 60, windowMs: MINUTE });
const addressPerDay = createLimiter({ max: 600, windowMs: 24 * 60 * MINUTE });
const uploadsPerMinute = createLimiter({ max: 20, windowMs: MINUTE });
const uploadsPerDay = createLimiter({ max: 60, windowMs: 24 * 60 * MINUTE });
const readsPerMinute = createLimiter({ max: 900, windowMs: MINUTE });

const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".mp3": "audio/mpeg",
};

const eve = spawn(
  process.execPath,
  [path.join(root, "node_modules/eve/bin/eve.js"), "start", "--host", "127.0.0.1", "--port", String(evePort)],
  { cwd: root, stdio: "inherit", env: { ...process.env, PORT: String(evePort) } },
);
// The browser gets no keys and no database address, because it opens strangers' websites.
const { PATH, HOME, SystemRoot, LOCALAPPDATA, TEMP, PROGRAMFILES, CHROME_PATH, CHROME_SANDBOX, BROWSER_PORT } = process.env;
let stopping = false;
let browser;
function startBrowser() {
  browser = spawn(process.execPath, [path.join(root, "server/browser.mjs")], {
    stdio: "inherit",
    env: { PATH, HOME, SystemRoot, LOCALAPPDATA, TEMP, PROGRAMFILES, CHROME_PATH, CHROME_SANDBOX, BROWSER_PORT },
  });
  browser.on("exit", () => stopping || setTimeout(startBrowser, 1_000));
}
startBrowser();
eve.on("exit", (code) => {
  console.error(`eve stopped with code ${code}`);
  process.exit(code || 1);
});

function json(res, status, body, headers = {}) {
  res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store", ...headers });
  res.end(JSON.stringify(body));
}

function tooMany(res, seconds) {
  const wait = seconds > 90 ? `${Math.ceil(seconds / 60)} minutes` : `${seconds} seconds`;
  const message = `You sent a lot of requests. Please wait ${wait} and try again.`;
  json(res, 429, { ok: false, code: "too_many_requests", error: message }, { "retry-after": String(seconds) });
}

function proxy(req, res, limit = maxBody) {
  const isStream = (req.url ?? "").includes("/stream");
  const upstream = http.request(
    { host: "127.0.0.1", port: evePort, method: req.method, path: req.url, headers: req.headers },
    (reply) => {
      const headers = isStream
        ? { ...reply.headers, "cache-control": "no-cache, no-transform", "x-accel-buffering": "no" }
        : reply.headers;
      res.writeHead(reply.statusCode ?? 502, headers);
      res.flushHeaders();
      pipeline(reply, res, () => {});
    },
  );
  upstream.on("error", () => {
    if (res.headersSent) res.destroy();
    else json(res, 502, { ok: false, error: "The agent is starting. Please try again in a few seconds." });
  });
  res.on("close", () => upstream.destroy());

  let size = 0;
  req.on("data", (chunk) => {
    size += chunk.length;
    if (size <= limit) return;
    upstream.destroy();
    if (!res.headersSent) json(res, 413, { ok: false, error: limit === maxUpload ? "This file is too big." : "This message is too long." });
  });
  req.pipe(upstream);
}

async function file(req, res, pathname) {
  let target = path.join(dist, path.normalize(pathname));
  if (target !== dist && !target.startsWith(dist + path.sep)) return json(res, 404, { error: "Not found" });
  const found = await stat(target).catch(() => null);
  if (!found?.isFile()) {
    if (path.extname(pathname)) return json(res, 404, { error: "Not found" });
    target = path.join(dist, "index.html");
  }
  const headers = {
    "content-type": types[path.extname(target)] ?? "application/octet-stream",
    "cache-control": target.includes(`${path.sep}assets${path.sep}`) ? "public, max-age=31536000, immutable" : "no-cache",
    "x-content-type-options": "nosniff",
    "x-frame-options": "DENY",
    "referrer-policy": "strict-origin-when-cross-origin",
  };
  if (target.endsWith(".html") && !/(?:^|;\s*)visitor=[0-9a-f]{64}/.test(req.headers.cookie ?? "")) {
    const secure = req.headers["x-forwarded-proto"] === "https" ? "; Secure" : "";
    headers["set-cookie"] =
      `visitor=${randomBytes(32).toString("hex")}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000${secure}`;
  }
  res.writeHead(200, headers);
  if (req.method === "HEAD") return res.end();
  pipeline(createReadStream(target), res, () => {});
}

const server = http.createServer((req, res) => {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url ?? "/", "http://x").pathname);
  } catch {
    return json(res, 400, { error: "Bad request" });
  }
  // eve's own callbacks go straight to 127.0.0.1, so they are never public.
  if (pathname.startsWith("/eve/")) {
    const ip = clientIp(req.headers["x-forwarded-for"], req.socket.remoteAddress);
    const person = personKey(ip, req.headers.authorization);
    if (req.method === "POST" && pathname === uploadPath) {
      const wait = addressPerMinute.take(ip) || uploadsPerMinute.take(person) || uploadsPerDay.take(person);
      return wait ? tooMany(res, wait) : proxy(req, res, maxUpload);
    }
    const wait =
      req.method === "GET"
        ? readsPerMinute.take(ip)
        : addressPerMinute.take(ip) || addressPerDay.take(ip) || messagesPerMinute.take(person) || messagesPerDay.take(person);
    return wait ? tooMany(res, wait) : proxy(req, res);
  }
  if (pathname === "/oauth/client.json" && process.env.APP_URL) {
    // Our identity at services people connect, such as ElevenLabs. It is public on purpose.
    const app = process.env.APP_URL.replace(/\/+$/, "");
    return json(res, 200, {
      client_id: `${app}/oauth/client.json`,
      client_name: "AdsEdit",
      client_uri: app,
      logo_uri: `${app}/logo.png`,
      redirect_uris: [`${app}/eve/v1/accounts/callback`],
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      token_endpoint_auth_method: "none",
    });
  }
  if (pathname === "/config.json") {
    // Both values are made to be public.
    const { SUPABASE_URL: supabaseUrl = null, SUPABASE_PUBLISHABLE_KEY: supabaseKey = null, REVIEWER_EMAIL: email, REVIEWER_PASSWORD: password } = process.env;
    // A shared account that anyone may open. Without these two settings the reviewer button is hidden.
    return json(res, 200, { supabaseUrl, supabaseKey, reviewer: email && password ? { email, password } : null });
  }
  if (req.method !== "GET" && req.method !== "HEAD") return json(res, 405, { error: "Not allowed" });
  file(req, res, pathname).catch(() => (res.headersSent ? res.destroy() : json(res, 500, { error: "Server error" })));
});

// A reply can stream for a long time.
server.requestTimeout = 0;

async function eveReady() {
  for (let i = 0; i < 240; i++) {
    const ok = await fetch(`http://127.0.0.1:${evePort}/eve/v1/health`).then((r) => r.ok, () => false);
    if (ok) return;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error("eve did not start within 60 seconds");
}
// Cloud Run sends visitors only after this port opens, so open it when eve is ready.
await eveReady().catch((error) => {
  console.error(error);
  eve.kill();
  process.exit(1);
});
server.listen(port, "0.0.0.0", () => console.log(`Listening on ${port}`));

for (const signal of ["SIGTERM", "SIGINT"]) {
  process.on(signal, () => {
    stopping = true;
    browser.kill(signal);
    server.close();
    eve.removeAllListeners("exit");
    eve.on("exit", () => process.exit(0));
    eve.kill(signal);
    setTimeout(() => process.exit(0), 8_000).unref();
  });
}
