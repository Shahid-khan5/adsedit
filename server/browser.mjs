// A real browser, for two jobs: open a customer's website, and turn ad code into a picture.
// It runs as its own process with no keys and no database address in its environment.
// Chrome itself has no network: every request is answered here, through safeFetch.
import http from "node:http";
import { canRunPython, runPython } from "./python.mjs";
import { chromium } from "playwright-core";
import { readPage } from "../agent/lib/page.ts";
import { checkUrl, safeFetch } from "../agent/lib/safe-fetch.ts";
import { extraLinks, fontFaces, inspectAd, lookAtSite, measureWords } from "./in-page.mjs";

const port = Number(process.env.BROWSER_PORT ?? 4102);
const AD = { width: 1080, height: 1350 };

let starting;
function browser() {
  starting ??= chromium
    .launch({
      ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: "chrome" }),
      chromiumSandbox: process.env.CHROME_SANDBOX !== "off",
      args: [
        // Anything that gets past our request handler goes to a closed port.
        "--proxy-server=http://127.0.0.1:9",
        "--proxy-bypass-list=<-loopback>",
        "--force-webrtc-ip-handling-policy=disable_non_proxied_udp",
        "--disable-dev-shm-usage",
        "--disable-gpu",
        "--hide-scrollbars",
      ],
    })
    .then((found) => {
      found.on("disconnected", () => (starting = undefined));
      return found;
    });
  starting.catch(() => (starting = undefined));
  return starting;
}

/** Runs a job in a fresh private window and always closes it. */
async function withWindow(options, job) {
  const context = await (await browser()).newContext({ serviceWorkers: "block", acceptDownloads: false, ...options });
  try {
    context.setDefaultTimeout(20_000);
    return await job(context);
  } finally {
    await context.close().catch(() => {});
  }
}

const allowedTypes = new Set(["document", "stylesheet", "image", "font", "script", "fetch", "xhr"]);

/** Answers a page's requests with safeFetch, and keeps the style sheets, pictures and fonts it saw. */
async function connect(context, seen) {
  let left = 250;
  let bytes = 60_000_000;
  await context.routeWebSocket(/.*/, (socket) => socket.close());
  await context.route("**/*", async (route) => {
    const request = route.request();
    if (request.method() !== "GET" || !allowedTypes.has(request.resourceType()) || left-- <= 0 || bytes <= 0) return route.abort();
    try {
      const file = await safeFetch(request.url(), { maxBytes: 8_000_000 });
      bytes -= file.body.length;
      const type = file.type || "application/octet-stream";
      if (request.resourceType() === "stylesheet") seen.css.push({ url: file.url, text: file.body.toString("utf8") });
      if (/^image\//.test(type)) seen.files.set(request.url(), { type: type.split(";")[0], body: file.body });
      await route.fulfill({ status: 200, headers: { "content-type": type, "access-control-allow-origin": "*" }, body: file.body });
    } catch {
      await route.abort().catch(() => {});
    }
  });
}

const base64 = (body) => Buffer.from(body).toString("base64");

async function mobileShot(url) {
  return await withWindow({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, async (context) => {
    await connect(context, { css: [], files: new Map() });
    const page = await context.newPage();
    await page.goto(url, { waitUntil: "domcontentloaded" });
    await page.waitForLoadState("networkidle", { timeout: 5_000 }).catch(() => {});
    await page.evaluate(lookAtSite, { onlyClean: true });
    return await page.screenshot({ type: "jpeg", quality: 85 });
  });
}

/** Real pictures from the other pages, such as past work or products. The home page often has none. */
async function morePictures(pages, known, assets) {
  const wanted = new Map();
  for (let i = 0; i < 8; i++) for (const page of pages) if (page.images[i] && !known.includes(page.images[i])) wanted.set(page.images[i], page.title);
  const files = await Promise.allSettled(
    [...wanted].slice(0, 14).map(async ([url, title]) => {
      const file = await safeFetch(url, { maxBytes: 2_500_000 });
      const type = /^image\/(png|jpe?g|webp|avif)/.exec(file.type)?.[0];
      // A small file is an icon or a badge.
      if (!type || file.body.length < 12_000) throw new Error("not a useful picture");
      return { type, title, data: base64(file.body) };
    }),
  );
  const good = files.flatMap((file) => (file.status === "fulfilled" ? [file.value] : []));
  if (!good.length) return [];
  const sizes = await withWindow({ viewport: { width: 400, height: 300 } }, async (context) => {
    await context.route("**/*", (route) => route.abort());
    const tab = await context.newPage();
    return await tab.evaluate(
      (list) => Promise.all(list.map(async ({ type, data }) => {
        const image = new Image();
        image.src = `data:${type};base64,${data}`;
        await image.decode().catch(() => {});
        return [image.naturalWidth, image.naturalHeight];
      })),
      good,
    );
  }).catch(() => []);
  const first = assets.filter((a) => a.name.startsWith("picture")).length + 1;
  return good
    .map((file, i) => ({ ...file, width: sizes[i]?.[0] ?? 0, height: sizes[i]?.[1] ?? 0 }))
    .filter(({ width, height }) => width >= 500 && height >= 350)
    .slice(0, Math.max(0, 9 - first))
    .map(({ type, data, title, width, height }, i) => ({ name: `picture-${first + i}`, type, data, width, height, about: `From the page "${title.slice(0, 90)}"` }));
}

/** Opens the home page and the pages that matter most, and takes the brand from them. */
async function readSite(input) {
  const start = checkUrl(input).href;
  // A clear message now is better than a browser error page later.
  const first = await safeFetch(start, { maxBytes: 5_000_000 });
  if (!/html/i.test(first.type)) throw new Error("That address is not a web page.");
  const phone = mobileShot(first.url).catch(() => undefined);

  const site = await withWindow({ viewport: { width: 1440, height: 900 } }, async (context) => {
    const seen = { css: [], files: new Map() };
    await connect(context, seen);
    const page = await context.newPage();
    await page.goto(first.url, { waitUntil: "domcontentloaded" });
    await page.waitForLoadState("networkidle", { timeout: 6_000 }).catch(() => {});
    const look = await page.evaluate(lookAtSite, {});
    await page.waitForLoadState("networkidle", { timeout: 2_500 }).catch(() => {});
    const html = await page.content();
    const desktop = await page.screenshot({ type: "jpeg", quality: 85 });
    const height = Math.min(4_500, await page.evaluate(() => document.documentElement.scrollHeight));
    const whole = await page.screenshot({ type: "jpeg", quality: 60, fullPage: true, clip: { x: 0, y: 0, width: 1440, height } });

    const assets = [];
    if (look.logoSvg) assets.push({ name: "logo", type: "image/svg+xml", data: base64(look.logoSvg), ...look.logoSize, about: "The logo" });
    const logo = await page.$("[data-adsedit-logo]");
    const logoPicture = logo && (await logo.screenshot({ type: "png" }).catch(() => undefined));
    for (const picture of look.pictures) {
      const file = seen.files.get(picture.src);
      if (!file || file.body.length > 2_500_000 || !/^image\/(png|jpe?g|webp|svg\+xml|avif)$/.test(file.type)) continue;
      const name = picture.logo ? "logo" : `picture-${assets.filter((a) => a.name.startsWith("picture")).length + 1}`;
      if (assets.some((a) => a.name === name) || assets.length >= 10) continue;
      assets.push({ name, type: file.type, data: base64(file.body), width: picture.width, height: picture.height, about: picture.about });
    }
    if (logoPicture && !assets.some((a) => a.name === "logo"))
      assets.push({ name: "logo", type: "image/png", data: base64(logoPicture), ...look.logoSize, about: "The logo as it looks on the website, with the website's background behind it" });
    assets.push({ name: "website-desktop", type: "image/jpeg", data: base64(desktop), width: 1440, height: 900, about: "Screenshot of the home page on a computer" });

    const fonts = [];
    for (const face of fontFaces(html, first.url, seen.css, look.fonts)) {
      try {
        const file = await safeFetch(face.url, { maxBytes: 400_000 });
        fonts.push({ ...face, data: base64(file.body) });
      } catch {
        // The ad falls back to another font.
      }
    }
    return { html, look, desktop, whole, assets, fonts };
  });

  const phoneShot = await phone;
  if (phoneShot) site.assets.push({ name: "website-phone", type: "image/jpeg", data: base64(phoneShot), width: 780, height: 1688, about: "Screenshot of the home page on a phone" });

  const home = readPage(first.url, site.html);
  const more = await Promise.allSettled(
    extraLinks(site.html, first.url).map(async (url) => {
      const file = await safeFetch(url, { maxBytes: 3_000_000 });
      if (!/html/i.test(file.type)) throw new Error("not a page");
      const { title, text, images, share } = readPage(file.url, file.body.toString("utf8"));
      return { url: file.url, title, text: text.slice(0, 5_000), images: images.filter((image) => image !== share) };
    }),
  );
  const pages = more.flatMap((page) => (page.status === "fulfilled" ? [page.value] : []));
  site.assets.push(...(await morePictures(pages, home.images, site.assets)));
  return {
    url: home.url,
    title: home.title,
    description: home.description,
    text: home.text,
    pages: pages.filter((page) => page.text.length > 100).map(({ url, title, text }) => ({ url, title, text })),
    brand: { colours: site.look.colours, fonts: site.look.fonts, buttons: site.look.buttons, corners: site.look.corners },
    assets: site.assets,
    fonts: site.fonts,
    whole: base64(site.whole),
  };
}

// The ad's own code never runs scripts, and it can only load its own files and Google Fonts.
const adPolicy =
  "default-src 'none'; img-src https://files.adsedit.internal data:; font-src https://files.adsedit.internal https://fonts.gstatic.com data:; style-src 'unsafe-inline' https://fonts.googleapis.com";

/** Compares the colour of the words with what is behind them, point by point. */
async function hardToRead(behind, areas) {
  if (!areas.length) return [];
  return await withWindow({ viewport: { width: 200, height: 200 } }, async (context) => {
    await context.route("**/*", (route) => route.abort());
    const tab = await context.newPage();
    return await tab.evaluate(measureWords, { picture: base64(behind), areas });
  });
}

/** final: only the finished picture. Otherwise a small one, and everything that is wrong with it. */
async function drawAd({ html, files, final }) {
  const byName = new Map(files.map((file) => [file.name, file]));
  const faces = files
    .filter((file) => file.font)
    .map((file) => `@font-face{font-family:"${file.font.family}";font-weight:${file.font.weight};font-style:${file.font.style};src:url("https://files.adsedit.internal/${file.name}")}`)
    .join("");
  const code = html.replace(/\basset:([a-z0-9-]+)/gi, "https://files.adsedit.internal/$1");
  const page = `<!doctype html><html><head><meta charset="utf-8"><style>${faces}
*{box-sizing:border-box}html,body{margin:0;width:${AD.width}px;height:${AD.height}px;overflow:hidden;background:#fff}</style></head><body>${code}</body></html>`;
  const missing = new Set();
  // Scripts are off for the ad. Our own check below still works, because it runs from outside.
  return await withWindow({ viewport: AD, javaScriptEnabled: false }, async (context) => {
    await context.route("**/*", async (route) => {
      const url = new URL(route.request().url());
      if (url.href === "https://ad.adsedit.internal/")
        return route.fulfill({ status: 200, headers: { "content-type": "text/html; charset=utf-8", "content-security-policy": adPolicy }, body: page });
      if (url.hostname === "files.adsedit.internal") {
        const file = byName.get(url.pathname.slice(1));
        if (file) return route.fulfill({ status: 200, headers: { "content-type": file.type, "access-control-allow-origin": "*" }, body: Buffer.from(file.data, "base64") });
        missing.add(url.pathname.slice(1));
      }
      if (url.protocol === "https:" && (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com")) {
        const file = await safeFetch(url.href, { maxBytes: 2_000_000 }).catch(() => undefined);
        if (file) return route.fulfill({ status: 200, headers: { "content-type": file.type, "access-control-allow-origin": "*" }, body: file.body });
      }
      return route.abort();
    });
    const tab = await context.newPage();
    await tab.goto("https://ad.adsedit.internal/", { waitUntil: "load" });
    const { areas, ...report } = await tab.evaluate(inspectAd, AD);
    if (final) return { png: base64(await tab.screenshot({ type: "png" })) };
    const small = await tab.screenshot({ type: "jpeg", quality: 80 });
    // addStyleTag waits for a script, and scripts are off here.
    await tab.evaluate(() => {
      const style = document.createElement("style");
      style.textContent = "*,*::before,*::after{color:transparent!important;text-shadow:none!important;-webkit-text-fill-color:transparent!important}";
      document.head.append(style);
    });
    const behind = await tab.screenshot({ type: "jpeg", quality: 60 });
    report.problems.push(...(await hardToRead(behind, areas).catch(() => [])));
    for (const name of missing) report.problems.push(`There is no file called asset:${name}.`);
    return { ...report, jpeg: base64(small) };
  });
}

/** A small line, so a busy moment never opens more windows than the memory can hold. */
let running = 0;
const waiting = [];
async function inTurn(job) {
  if (running >= 2) await new Promise((next) => waiting.push(next));
  running++;
  try {
    return await job();
  } finally {
    running--;
    waiting.shift()?.();
  }
}

/** On a busy machine a tab can crash. A second try is enough. */
const twice = (job) => async (input) => {
  try {
    return await job(input);
  } catch (error) {
    if (!/crashed|closed/i.test(String(error))) throw error;
    return await job(input);
  }
};

const jobs = { "/site": ({ url }) => readSite(url), "/ad": twice(drawAd), "/python": runPython };

http
  .createServer(async (req, res) => {
    const answer = (status, body) => {
      res.writeHead(status, { "content-type": "application/json" });
      res.end(JSON.stringify(body));
    };
    const job = jobs[req.url];
    if (req.method === "GET") return answer(200, { ok: true, python: canRunPython });
    if (!job) return answer(404, { error: "Not found" });
    try {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const input = JSON.parse(Buffer.concat(chunks).toString("utf8"));
      answer(200, await inTurn(() => job(input)));
    } catch (error) {
      console.error("[browser]", error);
      answer(500, { error: error instanceof Error ? error.message.split("\n")[0] : "The browser failed." });
    }
  })
  .listen(port, "127.0.0.1", () => console.log(`Browser on ${port}`));

for (const signal of ["SIGTERM", "SIGINT"])
  process.on(signal, async () => {
    await (await starting?.catch(() => undefined))?.close().catch(() => {});
    process.exit(0);
  });
