import { defineWorkflowTool } from "eve/tools";
import { z } from "zod";
import type { AdsState } from "../lib/ads.ts";
import { makeAll, planWork, tellModel } from "../lib/studio.ts";

export default defineWorkflowTool({
  description: "Finish the sketches the user chose. A designer works on each one until a strict reviewer accepts it. Takes two to six minutes. Call it once with all the requested ids.",
  inputSchema: z.object({ ids: z.array(z.string().regex(/^ad-\d+$/)).min(1).max(6), wish: z.string().max(400).nullable().describe("What the user wants to be different, or null") }),
  label: { start: ({ ids }) => `Finishing ${ids?.length === 1 ? "your ad" : `${ids?.length ?? ""} ads`}`, complete: (_input, out) => ((out as AdsState).ads.length === 1 ? "Finished your ad" : `Finished ${(out as AdsState).ads.length} ads`) },
  async *execute({ ids, wish }, ctx) {
    "use workflow";
    return yield* makeAll(ctx, await planWork(ctx.session.id, ids, {}, false), "finish", wish ?? "");
  },
  toModelOutput: tellModel,
});
