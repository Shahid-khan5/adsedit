import { mkdir, writeFile } from "node:fs/promises";

type Made = { ads?: { id: string; image: string; headline: string }[] };

/** Saves the ads of a tool call, so a person can look at them. A number cannot tell if an ad is good. */
export async function savePictures(base: string, folder: string, output: unknown): Promise<string[]> {
  const ads = (output as Made | undefined)?.ads ?? [];
  const where = `.eve/pictures/${folder}`;
  await mkdir(where, { recursive: true });
  await Promise.all(ads.map(async (ad) => writeFile(`${where}/${ad.id}.png`, Buffer.from(await (await fetch(new URL(ad.image, base))).arrayBuffer()))));
  return ads.map((ad) => `${ad.id}: ${ad.headline}`);
}
