import { defineState } from "eve/context";
import { toolOutput, toolOutputPart, type ToolContext } from "eve/tools";
import { missingNumbers } from "./ad-rules.ts";
import { keep, pictureUrl, project, updatePage, type Ad } from "./ads.ts";
import { allFacts } from "./brief.ts";
import { drawCode } from "./browser.ts";
import { designLimits } from "./config.ts";
import type { SitePage } from "./page.ts";
import { openPhoto, type Credit, type Photo } from "./photos.ts";
import { store } from "./store.ts";

// The desk of one designer. A designer is an eve subagent (agent/subagents/designer) and works on one ad.
// Its drafts are saved with the ad, so nothing is lost when it runs out of time or the server restarts.

export type Order = { ad: string; kind: "sketch" | "finish" | "change"; request: string };

/** What this designer has used up. eve saves it with the designer's session. */
export const desk = defineState("adsedit.desk", () => ({ calls: 0, failures: 0, looks: 0, searches: 0, runs: 0, reviews: 0, refused: 0, photos: [] as Photo[] }));

type Message = { role: string; content: string | readonly { text?: string }[] };
/** The first message is the order. Our own workflow wrote it, and the model cannot change it. */
export function orderOf(messages: readonly unknown[]): Order {
  const first = (messages as Message[]).find((m) => m.role === "user");
  const text = typeof first?.content === "string" ? first.content : (first?.content ?? []).map((p) => p.text ?? "").join("");
  const found = /\{.*\}/s.exec(text)?.[0];
  if (!found) throw new Error("This designer has no order.");
  return JSON.parse(found) as Order;
}

export type Job = { order: Order; projectId: string; userId: string; page: SitePage; ad: Ad; limits: { looks: number; searches: number; runs: number } };
export async function job(ctx: Pick<ToolContext, "messages" | "session">): Promise<Job> {
  const order = orderOf(ctx.messages);
  const projectId = ctx.session.parent?.rootSessionId;
  if (!projectId) throw new Error("A designer works only for a project.");
  const [all, ads] = await Promise.all([project(projectId), store().ads(projectId)]);
  // Pictures of other ads stay hidden, so two ads never use the same photo.
  const page = { ...all, assets: (all.assets ?? []).filter((a) => !a.ad || a.ad === order.ad) };
  const ad = ads.find((one) => one.id === order.ad);
  if (!ad || ad.html === undefined) throw new Error(`There is no ${order.ad}.`);
  return { order, projectId, userId: ctx.session.auth.current?.principalId ?? "", page, ad, limits: designLimits[order.kind === "sketch" ? "sketch" : "full"] };
}

const base64 = (data: Uint8Array) => Buffer.from(data).toString("base64");
/** The files that this code uses, and all fonts. */
export async function filesFor(page: SitePage, html?: string) {
  const assets = (page.assets ?? []).filter((a) => html === undefined || html.includes(`asset:${a.name}`));
  const [files, fonts] = await Promise.all([
    Promise.all(assets.map(async ({ name, id }) => ({ name, file: await store().picture(id) }))),
    html === undefined ? [] : Promise.all((page.fonts ?? []).map(async (font, i) => ({ name: `font-${i + 1}`, font, file: await store().picture(font.id) }))),
  ]);
  return [
    ...files.flatMap(({ name, file }) => (file ? [{ name, type: file.type, data: base64(file.data) }] : [])),
    ...fonts.flatMap(({ name, font, file }) => (file ? [{ name, type: file.type, data: base64(file.data), font: { family: font.family, weight: font.weight, style: font.style } }] : [])),
  ];
}

/** What a tool of the designer returns. Pictures are only named here, so the event stream stays small. */
export type Seen = { note: string; pictures?: { label: string; id?: string; url?: string }[]; draft?: string; done?: boolean };

/** The note with its pictures, for the model. */
export const showModel = async (seen: Seen) => toolOutput.content(await showParts(seen));
export async function showParts({ note, pictures = [] }: Seen) {
  const opened = await Promise.all(
    pictures.map(async ({ label, id, url }) => {
      const file = await (id ? store().picture(id) : url ? openPhoto(url) : undefined)?.catch(() => undefined);
      return file && /^image\/(png|jpeg|webp)$/.test(file.type) ? [toolOutputPart.text(label), toolOutputPart.file(base64(file.data), { mediaType: file.type })] : [];
    }),
  );
  return [toolOutputPart.text(note), ...opened.flat()];
}

/** Saves a picture for the ad, so it can be used as asset:NAME. */
export async function addPicture({ projectId, userId, ad }: Job, kind: string, type: string, data: Uint8Array, about: string, credit?: Credit): Promise<{ name: string; id: string }> {
  const id = await keep(projectId, data, type);
  const name = `${kind}-${id.slice(0, 6)}`;
  await updatePage(projectId, userId, (now) => ({ ...now, assets: [...(now.assets ?? []), { name, id, about, ad: ad.id, ...(credit ? { credit } : {}) }] }));
  return { name, id };
}

/** Draws the code, measures it, and saves it as the draft unless the one before was better. */
export async function look(work: Job, html: string, signal: AbortSignal): Promise<Seen> {
  const { projectId, page, ad, order, limits } = work;
  // No looks left. The best draft counts, and hooks/stop.ts ends the work.
  if (desk.get().looks >= limits.looks) return { done: true, note: "You have no looks left. Your best version counts." };
  const drawing = await drawCode(html, await filesFor(page, html), signal);
  const { problems } = drawing;
  for (const n of missingNumbers([allFacts(page), ...(page.assets ?? []).map((a) => a.about)].join("\n"), drawing.words)) problems.push(`The number ${n} is not in the facts. Remove it or use a real one.`);
  const count = drawing.words.split(/\s+/).filter((w) => /[\p{L}\d]/u.test(w)).length;
  if (count > designLimits.words) problems.push(`The ad has ${count} words. Use 14 or fewer: keep the one idea and cut the rest.`);
  if (count < 2) problems.push("The ad has no words that people can see. Add the headline.");
  const id = await keep(projectId, drawing.jpeg, "image/jpeg");
  // Later versions are better, unless a fix breaks more than it repairs.
  const better = !ad.draft || problems.length <= ad.draft.problems.length;
  await store().saveAd(projectId, { ...ad, draft: better ? { html, problems, words: drawing.words, picture: id } : ad.draft!, now: html });
  desk.update((d) => ({ ...d, looks: d.looks + 1 }));
  const last = desk.get().looks >= limits.looks;
  // A clean sketch is ready.
  const done = order.kind === "sketch" && (last || !problems.length);
  const faults = problems.length ? `Measured faults:\n- ${problems.join("\n- ")}` : "No measured faults. The measurements only catch simple mistakes, so judge the picture yourself.";
  return {
    done,
    draft: pictureUrl(id),
    note: `This is your ad now. ${faults}\nLook at it small. Do you get it in one second? Is the picture strong enough to stop you? Is the headline easy to read where it stands? What can you take away?${last ? "\nThis was your last look. Call hand_in now." : ""}`,
    pictures: [{ label: "Your ad:", id }],
  };
}
