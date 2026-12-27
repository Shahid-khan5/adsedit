// lookAtSite and inspectAd run inside the browser page, so each one must stand alone.

/** Cleans up the page, then finds the logo, the real colours, the fonts and the best pictures. */
export async function lookAtSite({ onlyClean = false } = {}) {
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));
  // Cookie boxes and chat bubbles must not end up in a screenshot.
  for (const el of document.querySelectorAll("body *")) {
    const style = getComputedStyle(el);
    if (style.position !== "fixed" && style.position !== "sticky") continue;
    const words = `${el.id} ${el.getAttribute("class") ?? ""} ${el.textContent?.slice(0, 600) ?? ""}`;
    if (/cookie|consent|gdpr|intercom|crisp|chat-widget/i.test(words) && !el.querySelector("nav")) el.remove();
  }
  // Fade-in effects hide parts of the page until someone scrolls there.
  const total = Math.min(document.documentElement.scrollHeight, 9000);
  for (let y = 0; y < total; y += 700) {
    scrollTo(0, y);
    await wait(70);
  }
  scrollTo(0, 0);
  await Promise.race([document.fonts.ready, wait(1500)]);
  await wait(400);
  if (onlyClean) return;

  const pixel = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  const hex = (colour) => {
    pixel.clearRect(0, 0, 1, 1);
    pixel.fillStyle = "#000";
    pixel.fillStyle = colour;
    pixel.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = pixel.getImageData(0, 0, 1, 1).data;
    return a < 200 ? undefined : `#${[r, g, b].map((n) => n.toString(16).padStart(2, "0")).join("")}`;
  };
  const visible = (el) => {
    const box = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    return box.width > 0 && box.height > 0 && style.visibility !== "hidden" && Number(style.opacity) > 0.1;
  };

  const areas = new Map();
  const words = new Map();
  const add = (map, key, n) => key && map.set(key, (map.get(key) ?? 0) + n);
  const all = [...document.querySelectorAll("body, body *")].slice(0, 6000).filter(visible);
  for (const el of all) {
    const box = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    add(areas, hex(style.backgroundColor), Math.min(box.width, 1440) * Math.min(box.height, 3000));
    const own = [...el.childNodes].filter((n) => n.nodeType === 3).reduce((n, t) => n + t.data.trim().length, 0);
    if (own) add(words, hex(style.color), own * parseFloat(style.fontSize));
  }
  const top = (map, n) => [...map].sort((a, b) => b[1] - a[1]).slice(0, n).map(([key]) => key);

  const buttons = [...document.querySelectorAll("a, button")]
    .filter(visible)
    .map((el) => ({ el, background: hex(getComputedStyle(el).backgroundColor) }))
    .filter(({ el, background }) => background && el.textContent.trim().length > 1 && el.getBoundingClientRect().height > 28)
    .slice(0, 60)
    .map(({ el, background }) => ({ background, text: hex(getComputedStyle(el).color), corners: getComputedStyle(el).borderTopLeftRadius }));
  const buttonKinds = [...new Map(buttons.map((b) => [`${b.background}${b.text}`, b])).values()].slice(0, 3);

  const family = (el) => el && getComputedStyle(el).fontFamily.split(",")[0].replace(/["']/g, "").trim();
  const heading = [...document.querySelectorAll("h1, h2")].find(visible);
  const fonts = {
    headings: family(heading) ?? family(document.body),
    headingWeight: heading ? getComputedStyle(heading).fontWeight : "700",
    text: family([...document.querySelectorAll("p")].find(visible)) ?? family(document.body),
  };

  // The logo: the first link to the home page near the top, or something that calls itself a logo.
  const near = (el) => visible(el) && el.getBoundingClientRect().top < 220;
  const homeLinks = [...document.querySelectorAll("a[href]")].filter((a) => near(a) && a.origin === location.origin && a.pathname === "/" && !a.hash);
  const named = [...document.querySelectorAll('[class*="logo" i], [id*="logo" i], img[alt*="logo" i], img[src*="logo" i]')].filter(near);
  const logo = homeLinks.find((a) => a.querySelector("img, svg")) ?? named[0] ?? homeLinks[0];
  let logoSvg;
  let logoSize = {};
  let logoSrc;
  if (logo) {
    logo.setAttribute("data-adsedit-logo", "");
    const box = logo.getBoundingClientRect();
    logoSize = { width: Math.round(box.width), height: Math.round(box.height) };
    const picture = logo.matches("img") ? logo : logo.querySelector("img");
    const svg = logo.matches("svg") ? logo : logo.querySelector("svg");
    if (picture) logoSrc = picture.currentSrc || picture.src;
    // A drawing next to real text is only half the logo, so then the screenshot is used.
    else if (svg && !logo.textContent.replace(svg.textContent, "").trim()) {
      const copy = svg.cloneNode(true);
      const from = [svg, ...svg.querySelectorAll("*")];
      [copy, ...copy.querySelectorAll("*")].forEach((el, i) => {
        const style = getComputedStyle(from[i]);
        for (const name of ["fill", "stroke"]) {
          const value = style[name];
          if (value === "none") el.setAttribute(name, "none");
          else if (!value.startsWith("url")) el.setAttribute(name, hex(value) ?? "none");
        }
      });
      for (const use of svg.querySelectorAll("use")) {
        const target = document.querySelector((use.getAttribute("href") ?? use.getAttribute("xlink:href") ?? "").replace(/^#(.*)$/, (_all, id) => `#${CSS.escape(id)}`) || "none");
        if (target) copy.append(target.cloneNode(true));
      }
      const size = svg.getBoundingClientRect();
      copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
      copy.setAttribute("width", String(Math.round(size.width * 4)));
      copy.setAttribute("height", String(Math.round(size.height * 4)));
      if (!copy.getAttribute("viewBox")) copy.setAttribute("viewBox", `0 0 ${size.width} ${size.height}`);
      logoSvg = new XMLSerializer().serializeToString(copy);
      logoSize = { width: Math.round(size.width), height: Math.round(size.height) };
    }
  }

  const pictures = [...document.querySelectorAll("img")]
    .filter((img) => (img.currentSrc || img.src).startsWith("http") && (visible(img) || img.currentSrc === logoSrc))
    .map((img) => ({
      src: img.currentSrc || img.src,
      logo: (img.currentSrc || img.src) === logoSrc,
      width: img.naturalWidth,
      height: img.naturalHeight,
      shown: img.getBoundingClientRect().width * img.getBoundingClientRect().height,
      about: (img.alt || img.closest("figure, article, section, li")?.querySelector("h1, h2, h3, figcaption")?.textContent || "").trim().slice(0, 120),
    }))
    .filter((p) => p.logo || (p.width >= 300 && p.height >= 200))
    .sort((a, b) => Number(b.logo) - Number(a.logo) || b.shown - a.shown);
  const once = [...new Map(pictures.map((p) => [p.src, p])).values()].slice(0, 12);

  return {
    colours: { backgrounds: top(areas, 5), words: top(words, 4) },
    buttons: buttonKinds,
    corners: buttonKinds[0]?.corners ?? "0px",
    fonts,
    logoSvg,
    logoSize,
    pictures: once,
  };
}

/** Finds the font files for the two families the website uses. */
export function fontFaces(html, pageUrl, sheets, { headings, text }) {
  const inline = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => ({ url: pageUrl, text: m[1] }));
  const wanted = new Set([headings, text].filter(Boolean).map((f) => f.toLowerCase()));
  const found = [];
  for (const sheet of [...inline, ...sheets])
    for (const [, body] of sheet.text.matchAll(/@font-face\s*\{([^}]*)\}/gi)) {
      const get = (name) => new RegExp(`(?:^|;|\\s)${name}\\s*:\\s*([^;]+)`, "i").exec(body)?.[1]?.trim();
      const family = get("font-family")?.replace(/["']/g, "");
      const src = /url\(\s*["']?([^"')]+\.woff2[^"')]*)["']?\s*\)/i.exec(body)?.[1];
      if (!family || !src || !wanted.has(family.toLowerCase()) || !/^[\w .-]{1,80}$/.test(family)) continue;
      const range = get("unicode-range");
      // Files for other alphabets are left out. The Latin one covers A to Z.
      if (range && !/U\+0{0,4}(-0{0,2}ff|0?20|41)/i.test(range)) continue;
      const weight = get("font-weight") ?? "400";
      if (!/^(normal|bold|\d{3,4}(\s+\d{3,4})?)$/.test(weight)) continue;
      found.push({ family, weight, style: /italic/.test(get("font-style") ?? "") ? "italic" : "normal", url: new URL(src, sheet.url).href });
    }
  const once = [...new Map(found.filter((f) => f.style === "normal").map((f) => [`${f.family} ${f.weight}`, f])).values()];
  return once.slice(0, 6);
}

const useful = /pric|precio|tarif|plan|service|servicio|product|shop|store|tienda|menu|carta|about|sobre|nosotros|work|case|portfolio|project|proyecto|feature|solution|review|opinion|faq|como-funciona|how/i;
const useless = /login|signin|sign-in|signup|register|privacy|privacidad|terms|legal|cookie|cart|carrito|account|blog\/|\/tag\/|\.(pdf|jpe?g|png|zip|xml)$/i;

/** The pages on the same site that say the most about what is sold. */
export function extraLinks(html, home) {
  const start = new URL(home);
  const seen = new Set([start.pathname.replace(/\/$/, "")]);
  const links = [];
  for (const [, href, label] of html.matchAll(/<a\b[^>]*?href=["']([^"'#]+)[^>]*>([\s\S]*?)<\/a>/gi)) {
    let url;
    try {
      url = new URL(href.replace(/&amp;/g, "&"), home);
    } catch {
      continue;
    }
    const path = url.pathname.replace(/\/$/, "");
    if (url.host !== start.host || seen.has(path) || useless.test(path)) continue;
    seen.add(path);
    const words = `${path} ${label.replace(/<[^>]*>/g, " ")}`;
    const order = links.length;
    links.push({ url: url.origin + url.pathname + url.search, score: (useful.test(words) ? 100 : 0) - path.split("/").length * 10 - order * 0.5 });
  }
  return links.sort((a, b) => b.score - a.score).slice(0, 5).map((link) => link.url);
}

/** Looks for the mistakes a person would notice: cut words, tiny words, words over the edge. */
export async function inspectAd({ width, height }) {
  await Promise.race([document.fonts.ready, new Promise((done) => setTimeout(done, 3000))]);
  const problems = [];
  const said = [];
  const boxes = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const text = node.data.replace(/\s+/g, " ").trim();
    const el = node.parentElement;
    if (!text || !el || el.closest("style, title, desc")) continue;
    const style = getComputedStyle(el);
    if (style.visibility === "hidden" || style.display === "none" || Number(style.opacity) === 0) continue;
    said.push(text);
    if (el.closest('[aria-hidden="true"]')) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    const box = range.getBoundingClientRect();
    if (!box.width) continue;
    const short = `"${text.slice(0, 40)}"`;
    if (box.left < 24 || box.top < 24 || box.right > width - 24 || box.bottom > height - 24) problems.push(`${short} is cut off or closer than 24px to the edge.`);
    const size = box.height && el.closest("svg") ? box.height / 1.2 : parseFloat(style.fontSize);
    if (size < 26) problems.push(`${short} is only ${Math.round(size)}px high. Use 28px or more, or remove it.`);
    for (let up = el; up && up !== document.body; up = up.parentElement) {
      const around = up.getBoundingClientRect();
      if (getComputedStyle(up).overflow !== "visible" && (box.right > around.right + 3 || box.bottom > around.bottom + 6 || box.left < around.left - 3 || box.top < around.top - 6)) {
        problems.push(`${short} is cut by its box.`);
        break;
      }
    }
    // A long word that is broken over two lines looks like a mistake.
    for (const { 0: word, index } of node.data.matchAll(/[\p{L}\p{N}]{4,}/gu)) {
      const letters = document.createRange();
      letters.setStart(node, index);
      letters.setEnd(node, index + word.length);
      const tops = [...letters.getClientRects()].filter((r) => r.width > 1).map((r) => r.top);
      if (tops.length && Math.max(...tops) - Math.min(...tops) > size * 0.5) problems.push(`The word "${word}" is broken over two lines. Make the headline smaller or use another word.`);
    }
    boxes.push({ short, el, box, size, colour: style.color, lines: [...range.getClientRects()].slice(0, 8).map((r) => [r.left, r.top, r.width, r.height]) });
  }
  for (let i = 0; i < boxes.length; i++)
    for (let j = i + 1; j < boxes.length; j++) {
      const [a, b] = [boxes[i], boxes[j]];
      if (a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el)) continue;
      const w = Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left);
      const h = Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top);
      if (w > 12 && h > 0.35 * Math.min(a.box.height, b.box.height)) problems.push(`${a.short} and ${b.short} lie on top of each other.`);
    }
  for (const img of document.images) if (!img.complete || !img.naturalWidth) problems.push(`The picture ${img.getAttribute("src")?.split("/").pop()?.slice(0, 40)} did not load.`);
  const areas = boxes.filter((b) => !b.el.closest("svg")).map(({ short, size, colour, lines }) => ({ short, size, colour, lines }));
  return { problems: [...new Set(problems)].slice(0, 12), words: said.join("\n"), areas };
}

/** Runs in an empty page. A headline fails when more than 12% of what is behind it is too close to its own colour. */
export async function measureWords({ picture, areas }) {
  const image = new Image();
  image.src = `data:image/jpeg;base64,${picture}`;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  pen.drawImage(image, 0, 0);
  const light = (r, g, b) => [r, g, b].map((n) => (n / 255 <= 0.03928 ? n / 255 / 12.92 : ((n / 255 + 0.055) / 1.055) ** 2.4)).reduce((sum, n, i) => sum + n * [0.2126, 0.7152, 0.0722][i], 0);
  const problems = [];
  for (const { short, size, colour, lines } of areas) {
    const [r, g, b, a = 1] = colour.match(/[\d.]+/g)?.map(Number) ?? [];
    if (r === undefined || a < 0.3 || !/^rgb/.test(colour)) continue;
    const own = light(r, g, b);
    const need = size >= 60 ? 2.6 : 3.6;
    let bad = 0;
    let all = 0;
    for (const [x, y, w, h] of lines) {
      const left = Math.max(0, Math.round(x));
      // Capital letters and tails do not fill the whole line, so its edges do not count.
      const top = Math.max(0, Math.round(y + h * 0.18));
      const width = Math.min(canvas.width - left, Math.round(w));
      const height = Math.min(canvas.height - top, Math.round(h * 0.64));
      if (width < 4 || height < 4) continue;
      const { data } = pen.getImageData(left, top, width, height);
      for (let i = 0; i < data.length; i += 4 * 23) {
        const other = light(data[i], data[i + 1], data[i + 2]);
        all++;
        if ((Math.max(own, other) + 0.05) / (Math.min(own, other) + 0.05) < need) bad++;
      }
    }
    if (all > 20 && bad / all > 0.12) problems.push(`${short} is hard to read: ${Math.round((bad / all) * 100)}% of what is behind it has almost the same brightness. Move it to a calmer part, crop the photo differently, or put a soft gradient or a flat colour behind it.`);
  }
  return problems;
}
