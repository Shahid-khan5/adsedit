import { generateText, Output } from "ai";
import { FatalError, sleep } from "eve/workflow";
import type { WorkflowToolContext } from "eve/tools";
import { z } from "zod";
import { broken, copied, missingNumbers } from "./ad-rules.ts";
import { credits, keep, nextIds, pictureUrl, project, type Ad, type AdsState } from "./ads.ts";
import { allFacts, type Brief } from "./brief.ts";
import { hasCampaignFiles } from "./campaign-plan.ts";
import { drawFinal } from "./browser.ts";
import { filesFor, type Order } from "./desk.ts";
import { splitFiles } from "./files.ts";
import { gemini } from "./gemini.ts";
import { wrongClaims } from "./judges.ts";
import type { SitePage } from "./page.ts";
import { store } from "./store.ts";

// The parts that show_ideas, finish_ads and edit_ad share. Functions with "use step" are saved by eve:
// after a restart they are not run again. Everything else replays, so it must not touch the outside world.
export type Planned = { id: string; idea: string };

/** Files the agent has not opened yet. */
function forgotten(page: SitePage): string | undefined {
  const known = new Set([...(page.assets ?? []).map((a) => a.id), ...(page.documents ?? []).map((d) => d.id), ...(page.gone ?? [])]);
  const ids = splitFiles(page.said ?? "").files.map((f) => f.id).filter((id) => !known.has(id));
  return ids.length ? `The user added files you have not opened. Call read_files first with these IDs: ${ids.join(", ")}.` : undefined;
}

/** Checks the ideas and saves them as empty sketches. */
export async function planIdeas(projectId: string, ideas: Brief[]): Promise<Planned[]> {
  "use step";
  const page = await project(projectId).catch((error: Error) => { throw new FatalError(error.message); });
  const unread = forgotten(page);
  if (unread) throw new FatalError(unread);
  // With only files, there is a project but no business yet.
  if (!page.title && !page.url) throw new FatalError("Call read_website or start_without_website first.");
  if (hasCampaignFiles(page.documents ?? []) && page.campaignPlan?.status !== "approved") {
    throw new FatalError("Call plan_campaign and get the user's approval on the campaign plan before making ads.");
  }
  if (!page.asked && page.campaignPlan?.status !== "approved") {
    throw new FatalError("Ask the user 1 to 3 short questions with ask_question first, all in one step. Then call this again.");
  }
  if (page.campaignPlan?.status === "approved") {
    const maxDiscount = page.campaignPlan.limits.maxDiscountPercent;
    const allCopy = ideas.map((idea) => `${idea.headline} ${idea.text}`).join("\n");
    for (const match of allCopy.matchAll(/(\d+(?:[.,]\d+)?)\s*%/g)) {
      const pct = Number(match[1]!.replace(",", "."));
      if (Number.isFinite(pct) && pct > maxDiscount) {
        throw new FatalError(`Ad copy mentions ${pct}%, which exceeds the approved maximum discount of ${maxDiscount}%.`);
      }
    }
  }
  const found = missingNumbers(allFacts(page), ideas.map((idea) => `${idea.headline} ${idea.text}`).join("\n"));
  if (found.length) throw new FatalError(`These numbers are not on the website or in the files, and the user did not write them: ${found.join(", ")}. Leave them out.`);
  const same = copied(ideas.map((idea) => idea.headline));
  if (same.length) throw new FatalError(`These headlines are from the examples in your instructions: ${same.join(" | ")}. Find your own, from what is special about this business.`);
  const ids = await nextIds(projectId, ideas.length);
  await Promise.all(ideas.map((idea, i) => store().saveAd(projectId, { ...idea, id: ids[i]!, version: 1, image: "", html: "" })));
  return ideas.map(({ idea }, i) => ({ id: ids[i]!, idea }));
}

/** Finds the ads the user means, and makes them ready for a new round. */
export async function planWork(projectId: string, ids: string[], changes: Partial<Pick<Brief, "headline" | "text" | "button">>, next: boolean): Promise<Planned[]> {
  "use step";
  const page = await project(projectId).catch((error: Error) => { throw new FatalError(error.message); });
  const unread = forgotten(page);
  if (unread) throw new FatalError(unread);
  const all = await store().ads(projectId);
  const picked = [...new Set(ids)].map((id) => {
    const ad = all.find((one) => one.id === id);
    if (!ad) throw new FatalError(`There is no ${id}. The ads are: ${all.map((one) => one.id).join(", ") || "none yet"}.`);
    if (!ad.html) throw new FatalError(ad.html === undefined ? "This ad is from an older version of the app. Make a new one instead." : `${id} was never drawn. Pick another one, or make new ideas.`);
    return ad as Ad;
  });
  const found = missingNumbers(allFacts(page), Object.values(changes).join("\n"));
  if (found.length) throw new FatalError(`The user did not give these numbers: ${found.join(", ")}. Leave them out.`);
  await Promise.all(picked.map(({ draft: _draft, now: _now, ...ad }) => store().saveAd(projectId, { ...ad, ...changes, version: ad.version + (next ? 1 : 0) })));
  return picked.map(({ id, idea }) => ({ id, idea }));
}

type Settled = { ad: Ad } | { why: string };
/** Takes the best draft of a designer, checks it once more and turns it into the ad. */
export async function settle(projectId: string, id: string, kind: Order["kind"]): Promise<Settled> {
  "use step";
  try {
    const [page, ads] = await Promise.all([project(projectId), store().ads(projectId)]);
    const ad = ads.find((one) => one.id === id) as Ad | undefined;
    if (!ad?.draft) return { why: "The designer made no ad. Try again." };
    if (broken(ad.draft.problems)) return { why: "The words in this one could not be read." };
    const { draft, now: _now, sketch: _sketch, ...rest } = ad;
    // A sketch is checked when it is finished. Its numbers were checked already.
    const wrong = kind === "sketch" || draft.checked ? [] : await wrongClaims(allFacts(page), draft.words);
    if (wrong.length) return { why: `The design said something the website does not say: ${wrong.join(" ")}` };
    const { png } = await drawFinal(draft.html, await filesFor(page, draft.html));
    const done: Ad = { ...rest, html: draft.html, photos: credits(page, draft.html), image: pictureUrl(await keep(projectId, png, "image/png")) };
    await store().saveAd(projectId, done);
    return { ad: done };
  } catch (error) {
    console.error("[ads]", error);
    return { why: error instanceof Error ? error.message : "It failed." };
  }
}

/** Fast path for text-above-ad or button-only edits: updates the saved ad directly without spawning a designer. */
export async function updateAdCopy(
  projectId: string,
  id: string,
  changes: Partial<Pick<Brief, "text" | "button">>,
): Promise<AdsState> {
  "use step";
  const page = await project(projectId).catch((error: Error) => { throw new FatalError(error.message); });
  const unread = forgotten(page);
  if (unread) throw new FatalError(unread);
  const all = await store().ads(projectId);
  const ad = all.find((one) => one.id === id);
  if (!ad || ad.html === undefined) {
    throw new FatalError(ad ? "This ad is from an older version of the app. Make a new one instead." : `There is no ${id}.`);
  }
  const found = missingNumbers(allFacts(page), Object.values(changes).join("\n"));
  if (found.length) throw new FatalError(`The user did not give these numbers: ${found.join(", ")}. Leave them out.`);
  const { draft: _draft, now: _now, ...rest } = ad as Ad;
  const updated: Ad = { ...rest, ...changes, version: ad.version + 1 };
  await store().saveAd(projectId, updated);
  return { ads: [updated], progress: [{ id: updated.id, idea: updated.idea, steps: ["Updated copy"], draft: null }], failed: [] };
}

/** Fast direct single-shot visual edit (~8-12s): patches the ad's HTML in one Gemini call and renders once, with no subagent overhead. */
export async function fastEditAd(
  projectId: string,
  id: string,
  request: string,
  changes: Partial<Pick<Brief, "headline" | "text" | "button">>,
): Promise<AdsState> {
  "use step";
  const page = await project(projectId).catch((error: Error) => { throw new FatalError(error.message); });
  const unread = forgotten(page);
  if (unread) throw new FatalError(unread);
  const all = await store().ads(projectId);
  const ad = all.find((one) => one.id === id);
  if (!ad || ad.html === undefined) {
    throw new FatalError(ad ? "This ad is from an older version of the app. Make a new one instead." : `There is no ${id}.`);
  }
  const found = missingNumbers(allFacts(page), Object.values(changes).join("\n"));
  if (found.length) throw new FatalError(`The user did not give these numbers: ${found.join(", ")}. Leave them out.`);

  const assets = (page.assets ?? []).map((a) => `asset:${a.name} (${a.about})`).join("\n");
  const thinking = { thinkingConfig: { thinkingLevel: "low" } };
  const { output } = await generateText({
    model: gemini,
    output: Output.object({
      schema: z.object({
        html: z.string().min(40).describe("The complete updated 1080x1350 HTML/CSS fragment (<style> + one root element)."),
      }),
    }),
    messages: [
      {
        role: "user",
        content: [
          "Edit this 1080x1350 Facebook/Instagram ad HTML fragment to apply ONLY the user's requested change. Keep everything else identical.",
          "Rules: return one HTML fragment (<style> + one root 1080x1350 element with overflow:hidden; no <html>/<head>/<body>/<script>). Never invent prices, discounts, reviews, or numbers not in the request or original ad. Only use asset:NAME URLs from the original ad or the available assets list.",
          assets ? `<available-assets>\n${assets}\n</available-assets>` : "",
          `<edit-request>\n${request}\n</edit-request>`,
          `<current-html>\n${ad.html}\n</current-html>`,
        ].filter(Boolean).join("\n\n"),
      },
    ],
    maxRetries: 0,
    providerOptions: { googleVertex: thinking, vertex: thinking, google: thinking },
    abortSignal: AbortSignal.timeout(45_000),
  });

  const html = output.html.trim();
  const { png } = await drawFinal(html, await filesFor(page, html));
  const { draft: _draft, now: _now, ...rest } = ad as Ad;
  const updated: Ad = {
    ...rest,
    ...changes,
    html,
    photos: credits(page, html),
    image: pictureUrl(await keep(projectId, png, "image/png")),
    version: ad.version + 1,
  };
  await store().saveAd(projectId, updated);
  return { ads: [updated], progress: [{ id: updated.id, idea: updated.idea, steps: ["Updated ad"], draft: null }], failed: [] };
}

/** One designer makes one ad. When it needs too long, its best draft so far counts. */
async function design(ctx: WorkflowToolContext, order: Order, patience: "2m" | "4m" | "9m"): Promise<{ id: string } & Settled> {
  const timeout = new AbortController();
  const signal = ctx.abortSignal ? AbortSignal.any([ctx.abortSignal, timeout.signal]) : timeout.signal;
  try {
    const answer = await ctx.agent("designer", order.kind === "change" ? { reasoning: "low" } : undefined).send(JSON.stringify(order), { signal });
    const timedOut = Symbol("timedOut");
    const outcome = await Promise.race([answer.result(), sleep(patience).then(() => timedOut)]);
    if (outcome === timedOut) timeout.abort();
  } catch {
    // The draft that is there still counts.
  }
  return { id: order.ad, ...(await settle(ctx.session.id, order.ad, order.kind)) };
}

/** Opens one designer per ad, all at the same time, and shows each ad as soon as it is ready. */
export async function* makeAll(ctx: WorkflowToolContext, planned: Planned[], kind: Order["kind"], request: string): AsyncGenerator<AdsState, AdsState> {
  const state: AdsState = { ads: [], progress: planned.map(({ id, idea }) => ({ id, idea, steps: [], draft: null })), failed: [] };
  yield state;
  const patience = kind === "change" ? "2m" : kind === "sketch" ? "4m" : "9m";
  const open = new Map(planned.map(({ id }) => [id, design(ctx, { ad: id, kind, request }, patience)]));
  while (open.size) {
    const done = await Promise.race(open.values());
    open.delete(done.id);
    if ("ad" in done) state.ads.push(done.ad);
    else state.failed.push({ id: done.id, why: done.why });
    yield { ads: [...state.ads], progress: state.progress, failed: [...state.failed] };
  }
  if (!state.ads.length) throw new Error(state.failed[0]?.why ?? "No ad was made.");
  return state;
}

/** A refused call has no ads. eve still asks what to tell the model, and its own answer has the reason in it. */
export const hasAds = (out: unknown): out is AdsState => Array.isArray((out as Partial<AdsState> | undefined)?.ads);
export const refused = (out: unknown) => {
  const why = out instanceof Error ? out.message : typeof out === "string" ? out : (out as { message?: string; error?: unknown } | undefined)?.message ?? JSON.stringify((out as { error?: unknown } | undefined)?.error ?? out ?? "It did not work.");
  return { type: "error-text" as const, value: why };
};
export const tellModel = (out: unknown) => {
  if (!hasAds(out)) return refused(out);
  const { ads, failed } = out;
  return {
    type: "json" as const,
    value: { shownToUser: true, ads: ads.map(({ id, idea, headline, text }) => ({ id, idea, headline, text })), ...(failed.length ? { failed, note: "Tell the user which ads are missing and that they can ask for them again." } : {}) },
  };
};
