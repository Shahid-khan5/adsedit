import { defineTool } from "eve/tools";
import { z } from "zod";
import { job, look, showModel } from "../../../lib/desk.ts";

export default defineTool({
  description: "Write the whole ad as HTML and CSS, and see it.",
  inputSchema: z.object({ plan: z.string().max(600).describe("What people see and why it works, in one or two sentences"), html: z.string().max(40_000) }),
  label: { start: () => "Setting the words and the picture", complete: () => "Looked at the result" },
  execute: async ({ html }, ctx) => look(await job(ctx), html.replace(/^\s*```(?:html)?\s*|\s*```\s*$/g, ""), ctx.abortSignal),
  toModelOutput: showModel,
});
