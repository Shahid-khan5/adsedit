import { defineWorkflowTool } from "eve/tools";
import { z } from "zod";
import { adFields } from "../lib/ad-rules.ts";
import type { AdsState } from "../lib/ads.ts";
import { fastEditAd, makeAll, planWork, tellModel, updateAdCopy } from "../lib/studio.ts";

export default defineWorkflowTool({
  description:
    "Change one ad. Copy/button-only changes update instantly. Visual/headline edits (colour, text, layout, font, or switching to an uploaded asset) run directly in ~10s. Set needsNewPhoto: true only when the user wants to search for a brand-new stock photo or generate a new image from scratch.",
  inputSchema: z.object({
    id: z.string().describe("For example ad-2"),
    request: z.string().max(800).nullable().describe("What to change inside the ad picture, with the exact new words when they change. null when only the text above the ad or the button changes"),
    changes: z.object({ headline: adFields.headline, text: adFields.text, button: adFields.button }).partial().describe("The new headline, text above the ad, or button. Only what changes"),
    needsNewPhoto: z.boolean().optional().describe("True ONLY if the user explicitly asked for a new stock photo, a new AI-drawn image, or a full redesign from scratch. Leave false/omitted for headline, wording, colour, layout, or uploaded-photo edits."),
  }),
  label: { start: ({ id }) => `Changing ${id?.replace("-", " ") ?? "the ad"}`, complete: ({ id }) => `Changed ${id.replace("-", " ")}` },
  async *execute({ id, request, changes, needsNewPhoto }, ctx): AsyncGenerator<AdsState, AdsState> {
    "use workflow";
    if (request === null && !changes.headline) {
      return await updateAdCopy(ctx.session.id, id, changes);
    }
    const asked = request ?? `Use this headline: ${changes.headline}`;
    if (!needsNewPhoto) {
      try {
        return await fastEditAd(ctx.session.id, id, asked, changes);
      } catch (error) {
        console.error("[fast-edit] falling back to designer:", error);
      }
    }
    return yield* makeAll(ctx, await planWork(ctx.session.id, [id], changes, true), "change", asked);
  },
  toModelOutput: tellModel,
});
