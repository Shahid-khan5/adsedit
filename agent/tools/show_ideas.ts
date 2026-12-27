import { defineWorkflowTool } from "eve/tools";
import { z } from "zod";
import { adFields } from "../lib/ad-rules.ts";
import type { AdsState } from "../lib/ads.ts";
import { hasAds, makeAll, planIdeas, refused } from "../lib/studio.ts";

export default defineWorkflowTool({
  description:
    "Show the user six quick sketches of six different ideas, as pictures. Do not describe the ideas in text and do not tell the user how many to pick. Takes one to two minutes.",
  inputSchema: z.object({
    ideas: z
      .array(z.object(adFields))
      .min(3)
      .max(6)
      .refine((ideas) => new Set(ideas.map((idea) => idea.format)).size >= Math.min(4, ideas.length), "Use at least 4 different formats.")
      .refine((ideas) => new Set(ideas.map((idea) => idea.headline.toLowerCase())).size === ideas.length, "Give each idea its own headline."),
  }),
  label: { start: ({ ideas }) => `Sketching ${ideas?.length ?? ""} ideas`.replace("  ", " "), complete: (_input, out) => `Sketched ${(out as AdsState).ads.length} ideas` },
  async *execute({ ideas }, ctx) {
    "use workflow";
    return yield* makeAll(ctx, await planIdeas(ctx.session.id, ideas), "sketch", "");
  },
  toModelOutput: (out) => {
    if (!hasAds(out)) return refused(out);
    const { ads, failed } = out;
    return { type: "json", value: { shownToUser: true, sketches: ads.map(({ id, idea, headline }) => ({ id, idea, headline })), ...(failed.length ? { failed: failed.map((f) => f.id) } : {}), note: "The sketches are shown. Wait for the user to select ads or tell you what to do next. Do not ask them to pick a specific number." } };
  },
});
