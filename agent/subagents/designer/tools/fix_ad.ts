import { defineTool } from "eve/tools";
import { z } from "zod";
import { job, look, showModel, type Seen } from "../../../lib/desk.ts";

export default defineTool({
  description: "Replace parts of the ad's code, and see it again. Each find must appear exactly once in the code.",
  inputSchema: z.object({ faults: z.string().max(600).describe("What is wrong now"), edits: z.array(z.object({ find: z.string().min(1), replace: z.string() })).min(1).max(20) }),
  label: { start: () => "Fixing what is not good yet", complete: () => "Fixed it" },
  async execute({ edits }, ctx): Promise<Seen> {
    const work = await job(ctx);
    let html = work.ad.now ?? work.ad.html;
    for (const { find, replace } of edits) {
      const found = html.split(find).length - 1;
      if (found !== 1) return { note: `Nothing changed. This text appears ${found} times, not once: ${find.slice(0, 120)}` };
      html = html.replace(find, () => replace);
    }
    return await look(work, html, ctx.abortSignal);
  },
  toModelOutput: showModel,
});
