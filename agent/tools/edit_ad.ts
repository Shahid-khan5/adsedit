import { defineWorkflowTool } from "eve/tools";
import { z } from "zod";
import { adFields } from "../lib/ad-rules.ts";
import { makeAll, planWork, tellModel } from "../lib/studio.ts";

export default defineWorkflowTool({
  description: "Change one ad. The designer edits the ad's code and checks the result.",
  inputSchema: z.object({
    id: z.string().describe("For example ad-2"),
    request: z.string().max(800).nullable().describe("What to change inside the ad picture, in clear words for the designer, with the exact new words when they change. null when only the text above the ad or the button changes"),
    changes: z.object({ headline: adFields.headline, text: adFields.text, button: adFields.button }).partial().describe("The new headline, text above the ad, or button. Only what changes"),
  }),
  label: { start: ({ id }) => `Changing ${id?.replace("-", " ") ?? "the ad"}`, complete: ({ id }) => `Changed ${id.replace("-", " ")}` },
  async *execute({ id, request, changes }, ctx) {
    "use workflow";
    const asked = request ?? (changes.headline ? `Use this headline: ${changes.headline}` : "Nothing in the picture changes. Hand it in as it is.");
    return yield* makeAll(ctx, await planWork(ctx.session.id, [id], changes, true), "change", asked);
  },
  toModelOutput: tellModel,
});
