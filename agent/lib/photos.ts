import { photoLimits } from "./config.ts";
import { safeFetch } from "./safe-fetch.ts";
import { store } from "./store.ts";

// Real photos from Pexels. Free to use and change. Their rules ask for a link, so the app shows who took each photo.
export type Credit = { by: string; url: string };
export type Photo = { id: number; about: string; small: string; large: string; credit: Credit };
type Found = { id: number; alt?: string; url: string; photographer: string; width: number; height: number; src: { original: string; medium: string } };

export const canFindPhotos = () => Boolean(process.env.PEXELS_API_KEY);
// Photos of children never go into an ad.
const young = /\b(child|children|kids?|boys?|girls?|bab(y|ies)|toddlers?|teen(ager)?s?|infants?|schoolgirls?|schoolboys?|daughters?|sons?)\b/i;

async function search(words: string, signal?: AbortSignal): Promise<Photo[]> {
  if ((await store().count("photos")) > photoLimits.perDay) throw new Error("The daily limit for photo searches is used up.");
  const url = `https://api.pexels.com/v1/search?${new URLSearchParams({ query: words, orientation: "portrait", per_page: "12" })}`;
  const response = await fetch(url, { headers: { authorization: process.env.PEXELS_API_KEY! }, signal: AbortSignal.any([AbortSignal.timeout(12_000), ...(signal ? [signal] : [])]) });
  if (!response.ok) throw new Error(`The photo search answered with an error (${response.status}).`);
  const { photos } = (await response.json()) as { photos: Found[] };
  return photos.flatMap(({ id, alt = "", url: page, photographer, src }) => {
    const ours = (address: string) => new URL(address).hostname === "images.pexels.com";
    if (young.test(alt) || !ours(src.original) || !ours(src.medium)) return [];
    const large = new URL(src.original);
    large.search = "?auto=compress&cs=tinysrgb&w=1500";
    return [{ id, about: alt.slice(0, 160), small: src.medium, large: large.href, credit: { by: photographer.slice(0, 80), url: page } }];
  });
}

/** Several searches at once. Takes turns between them, so each search is seen. */
export async function findPhotos(searches: string[], signal?: AbortSignal): Promise<Photo[]> {
  const lists = await Promise.all(searches.map((words) => search(words, signal)));
  const mixed = Array.from({ length: 12 }, (_, i) => lists.flatMap((list) => list[i] ?? [])).flat();
  return [...new Map(mixed.map((photo) => [photo.id, photo])).values()].slice(0, photoLimits.shown);
}

export async function openPhoto(address: string, signal?: AbortSignal): Promise<{ data: Uint8Array; type: string }> {
  const { body, type } = await safeFetch(address, { maxBytes: 4_000_000, signal });
  const kind = /^image\/(jpeg|png|webp)/.exec(type)?.[0];
  if (!kind) throw new Error("This photo did not open.");
  return { data: body, type: kind };
}
