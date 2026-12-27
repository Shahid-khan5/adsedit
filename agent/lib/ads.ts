import { randomBytes } from "node:crypto";
import type { SiteReading } from "./browser.ts";
import type { Brief } from "./brief.ts";
import type { SitePage } from "./page.ts";
import type { Credit } from "./photos.ts";
import { store } from "./store.ts";

export type Ad = Brief & {
  id: string;
  version: number;
  /** The finished picture. */
  image: string;
  /** The code the picture is made from. */
  html: string;
  /** The stock photos in it, and who took them. */
  photos?: Credit[];
  /** A quick first version. The person has not picked it yet. */
  sketch?: boolean;
  /** The best version of the designer who works on it now. checked: every claim in it is true. */
  draft?: { html: string; problems: string[]; words: string; picture: string; checked?: boolean };
  /** The newest code of that designer, good or not. */
  now?: string;
};
/** Ads made before ads were code. Only shown, never changed. */
export type OldAd = Omit<Ad, "html" | "concept"> & { price: string | null; deadline: string | null; colour: string; layout: "photo" | "poster" | "panel"; html?: undefined };
export type AdProgress = { id: string; idea: string; steps: string[]; draft: string | null };
/** What the page shows while ads are made, and at the end. */
export type AdsState = { ads: Ad[]; progress: AdProgress[]; failed: { id: string; why: string }[] };

export async function project(sessionId: string): Promise<SitePage> {
  const page = await store().page(sessionId);
  if (!page) throw new Error("Call read_website or start_without_website first.");
  return page;
}

const newId = () => randomBytes(16).toString("hex");
export const pictureUrl = (id: string) => `/eve/v1/pictures/${id}`;

export async function keep(sessionId: string, data: string | Uint8Array, type: string): Promise<string> {
  const id = newId();
  await store().savePicture(sessionId, id, { data: typeof data === "string" ? Buffer.from(data, "base64") : data, type });
  return id;
}

export type Media = { url: string; type: string; about: string };
/** Keeps a voice or a video, so the chat can play it. */
export async function keepMedia(sessionId: string, data: Uint8Array, type: string, about: string): Promise<Media> {
  return { url: pictureUrl(await keep(sessionId, data, type)), type, about };
}

/** Saves what the browser found, so every ad and every later change can use it. */
export async function saveSite(sessionId: string, userId: string, site: SiteReading, said: string): Promise<SitePage> {
  const page: SitePage = { url: site.url, title: site.title, description: site.description, text: site.text, pages: site.pages, brand: site.brand, images: [], colours: [] };
  // The files point at the project, so it has to exist first.
  await updatePage(sessionId, userId, (now) => ({ ...page, ...ownFiles(now), said }));
  const [assets, fonts, whole] = await Promise.all([
    Promise.all(site.assets.map(async ({ name, type, data, width, height, about }) => ({ name, id: await keep(sessionId, data, type), width, height, about }))),
    Promise.all(site.fonts.map(async ({ family, weight, style, data }) => ({ family, weight, style, id: await keep(sessionId, data, "font/woff2") }))),
    keep(sessionId, site.whole, "image/jpeg"),
  ]);
  return await updatePage(sessionId, userId, (now) => {
    const own = ownFiles(now);
    return { ...page, ...own, assets: [...own.assets, ...assets], fonts, whole };
  });
}

/** What came from the person. It stays when a website is read later. */
export const ownFiles = (page: SitePage | undefined) => ({
  assets: (page?.assets ?? []).filter((a) => a.own), documents: page?.documents ?? [],
  ...(page?.said ? { said: page.said } : {}), ...(page?.asked ? { asked: true as const } : {}), ...(page?.gone ? { gone: page.gone } : {}), ...(page?.campaignPlan ? { campaignPlan: page.campaignPlan } : {}),
});

const blank: SitePage = { url: "", title: "", description: "", text: "", images: [], colours: [] };
/** Changes what is known about the business. Six designers can do this at the same moment, so the store does one after the other. */
export const updatePage = (sessionId: string, userId: string, change: (now: SitePage) => SitePage): Promise<SitePage> => store().changePage(sessionId, userId, (now) => change(now ?? blank));

export const credits = (page: SitePage, html: string) => (page.assets ?? []).flatMap(({ name, credit }) => (credit && html.includes(`asset:${name}`) ? [credit] : []));

/** Ids for new ads that follow the ones already there. */
export async function nextIds(sessionId: string, count: number): Promise<string[]> {
  const last = Math.max(0, ...(await store().ads(sessionId)).map((ad) => Number(ad.id.slice(3))));
  return Array.from({ length: count }, (_, i) => `ad-${last + i + 1}`);
}
