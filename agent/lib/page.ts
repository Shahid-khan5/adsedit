import type { Brand } from "./browser.ts";
import type { CampaignPlan } from "./campaign-plan.ts";

export type Asset = { name: string; id: string; width?: number | undefined; height?: number | undefined; about: string; /** The person added it themselves. */ own?: true; /** Made or chosen for this ad only. */ ad?: string; /** Who took a stock photo. */ credit?: { by: string; url: string } };
export type SitePage = {
  url: string;
  title: string;
  description: string;
  text: string;
  images: string[];
  /** The picture this page uses when someone shares its link. */
  share?: string;
  colours: string[];
  /** Other pages of the same website. */
  pages?: { url: string; title: string; text: string }[];
  brand?: Brand;
  /** Pictures an ad may use. The id opens the saved file. */
  assets?: Asset[];
  fonts?: { family: string; weight: string; style: string; id: string }[];
  /** Text from documents the person added. */
  documents?: { id: string; name: string; text: string }[];
  /** Everything the person wrote or picked in the chat, with the lines of their files. */
  said?: string;
  /** They answered at least one question. */
  asked?: true;
  /** Files that could not be opened any more. */
  gone?: string[];
  /** The id of a picture of the whole home page. */
  whole?: string;
  /** The latest deterministic campaign plan calculated from uploaded data files. */
  campaignPlan?: CampaignPlan;
};

const entities: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", euro: "€" };
const decode = (s: string) =>
  s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (all, code: string) => {
    if (code[0] !== "#") return entities[code.toLowerCase()] ?? all;
    const n = code[1]?.toLowerCase() === "x" ? parseInt(code.slice(2), 16) : Number(code.slice(1));
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : "";
  });
const attribute = (tag: string, name: string) => {
  const found = new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, "i").exec(tag);
  return found ? decode(found[2] ?? found[3] ?? "") : "";
};

/** The part of a page that differs from the other pages. Menus and footers say the same everywhere and push out the real facts. */
export function mainPart(html: string): string {
  const main = /<main\b[^>]*>([\s\S]*)<\/main\s*>/i.exec(html)?.[1];
  const rest = (main ?? html).replace(/<(nav|footer|dialog)\b[\s\S]*?<\/\1\s*>/gi, " ");
  const words = rest.replace(/<(script|style|svg)\b[\s\S]*?<\/\1\s*>/gi, " ").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  // Some pages keep everything outside <main>, or put it all in one <nav>.
  return words.length > 200 ? rest : html;
}

/** Pulls the parts an ad needs out of a page: text, pictures and colours. */
export function readPage(url: string, html: string, css = ""): SitePage {
  const tags = html.match(/<(?:meta|img)\b[^>]{0,2000}>/gi) ?? [];
  const meta = (key: string) => {
    const tag = tags.find((t) => [attribute(t, "property"), attribute(t, "name")].includes(key));
    return tag ? attribute(tag, "content") : "";
  };
  const text = decode(
    mainPart(html)
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<(script|style|noscript|svg|template)\b[\s\S]*?<\/\1\s*>/gi, " ")
      .replace(/<\/?(p|div|li|h[1-6]|br|section|tr|button)\b[^>]*>/gi, "\n")
      .replace(/<[^>]*>/g, " "),
  )
    .replace(/[^\S\n]+/g, " ")
    .replace(/ *\n\s*/g, "\n")
    .trim()
    .slice(0, 9000);

  // The first one is the picture for links. Other pages often have one with only words on it.
  const images = [meta("og:image"), ...tags.filter((t) => /^<img/i.test(t)).map((t) => attribute(t, "src"))].flatMap((src) => {
    try {
      const full = src && new URL(src, url);
      return full && /^https?:$/.test(full.protocol) && !/\.(svg|gif|ico)$/i.test(full.pathname) ? [full.href] : [];
    } catch {
      return [];
    }
  });

  // Drawings inside the page are often payment or social logos, so their colours do not count.
  const own = html.replace(/<svg\b[\s\S]*?<\/svg\s*>/gi, " ");
  const counts = new Map<string, number>();
  for (const [, hex] of `${own}\n${css}`.matchAll(/#([0-9a-f]{6}|[0-9a-f]{3})\b(?![\w-])/gi)) {
    const full = `#${hex!.length === 3 ? [...hex!].map((c) => c + c).join("") : hex}`.toLowerCase();
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(full.slice(i, i + 2), 16)) as [number, number, number];
    // Greys, near white and near black say nothing about a brand.
    if (Math.max(r, g, b) - Math.min(r, g, b) > 40) counts.set(full, (counts.get(full) ?? 0) + 1);
  }
  return {
    url,
    title: decode(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? "").trim().slice(0, 200),
    description: (meta("description") || meta("og:description")).slice(0, 400),
    text,
    images: [...new Set(images)].slice(0, 8),
    share: images[0] && meta("og:image") ? images[0] : "",
    colours: [...counts].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([hex]) => hex),
  };
}

const plain = (s: string) => s.normalize("NFKC").toLowerCase().replace(/\s+/g, "");
/** True when the page really says this, ignoring spaces and capitals. */
export const pageSays = (page: SitePage, claim: string) =>
  plain(knownFacts(page)).includes(plain(claim));

/** Everything the website and the person's own files say. */
export const knownFacts = (page: SitePage) =>
  [page.title, page.description, ...(page.documents ?? []).map((d) => d.text), ...(page.assets ?? []).filter((a) => a.own).map((a) => a.about), page.text, ...(page.pages ?? []).map((p) => p.text)].join("\n");
