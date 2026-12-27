import { defineWorkflowTool } from "eve/tools";
import { z } from "zod";
import { adFields } from "../lib/ad-rules.ts";
import type { AdsState } from "../lib/ads.ts";
import { hasAds, makeAll, planIdeas, refused } from "../lib/studio.ts";

export default defineWorkflowTool({
  description:
    "Create 1 to 9 ready-to-download Facebook/Instagram ads as 1080x1350 pictures. Choose the right number of ads for what the user asked (e.g. 1 if they asked for one ad, 3-6 for a normal campaign, up to 9 for a larger set). Do not describe the ads in text.",
  inputSchema: z.object({
    ideas: z
      .array(z.object(adFields))
      .min(1)
      .max(9)
      .refine((ideas) => new Set(ideas.map((idea) => idea.format)).size >= Math.min(3, ideas.length), "Use different visual formats across ads.")
      .refine((ideas) => new Set(ideas.map((idea) => idea.headline.toLowerCase())).size === ideas.length, "Give each ad its own headline."),
  }),
  label: {
    start: ({ ideas }) => {
      const n = ideas?.length;
      return n === 1 ? "Making 1 ad" : `Making ${n ?? ""} ads`.replace("  ", " ");
    },
    complete: (_input, out) => {
      const n = (out as AdsState).ads.length;
      return n === 1 ? "Made 1 ad" : `Made ${n} ads`;
    },
  },
  async *execute({ ideas }, ctx) {
    "use workflow";
    return yield* makeAll(ctx, await planIdeas(ctx.session.id, ideas), "sketch", "");
  },
  toModelOutput: (out) => {
    if (!hasAds(out)) return refused(out);
    const { ads, failed } = out;
    return {
      type: "json",
      value: {
        shownToUser: true,
        ads: ads.map(({ id, idea, headline }) => ({ id, idea, headline })),
        ...(failed.length ? { failed: failed.map((f) => f.id) } : {}),
        note: "The ready-to-download ads are shown. Mention in one or two short sentences which ad you would run first and why. The user can click any ad to preview, copy text, or download, or ask you to edit any ad.",
      },
    };
  },
});
