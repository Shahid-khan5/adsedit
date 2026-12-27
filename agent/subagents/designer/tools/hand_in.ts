import { defineTool } from "eve/tools";
import { z } from "zod";
import { allFacts } from "../../../lib/brief.ts";
import { designLimits } from "../../../lib/config.ts";
import { desk, job } from "../../../lib/desk.ts";
import { weakPoints, wrongClaims } from "../../../lib/judges.ts";
import { store } from "../../../lib/store.ts";

export default defineTool({
  description: "Give the ad to the reviewer. Only when you have looked at the last version and would sign it.",
  inputSchema: z.object({ why: z.string().max(400).describe("Why this ad will stop the right person") }),
  label: { start: () => "Checking the facts and the design", complete: (_input, out) => ((out as { done: boolean }).done ? "Finished" : "The reviewer wants it better") },
  async execute(_input, ctx): Promise<{ done: boolean; fixFirst?: string[] }> {
    const { page, ad, order, projectId, limits } = await job(ctx);
    const { draft } = ad;
    if (!draft) return { done: false, fixFirst: ["There is no ad yet. Call write_ad."] };
    const { refused, reviews, looks } = desk.get();
    const out = looks >= limits.looks;
    if (draft.problems.length && !out && refused < 2) {
      desk.update((d) => ({ ...d, refused: d.refused + 1 }));
      return { done: false, fixFirst: draft.problems };
    }
    const judge = order.kind !== "change" && !out && reviews < designLimits.reviews;
    desk.update((d) => ({ ...d, reviews: d.reviews + 1 }));
    const picture = judge ? await store().picture(draft.picture) : undefined;
    const [wrong, weak] = await Promise.all([
      wrongClaims(allFacts(page), draft.words, ctx.abortSignal),
      // A broken review must not cost the person their ad.
      picture ? weakPoints(Buffer.from(picture.data).toString("base64"), ad, ctx.abortSignal).catch((error: unknown) => (ctx.abortSignal.aborted ? Promise.reject(error) : [])) : [],
    ]);
    // A draft with a wrong claim never goes out, so the next one replaces it.
    const { draft: _bad, ...rest } = ad;
    await store().saveAd(projectId, wrong.length ? rest : { ...ad, draft: { ...draft, checked: true } });
    const fixFirst = [...wrong, ...weak];
    return fixFirst.length && !out ? { done: false, fixFirst } : { done: true };
  },
});
