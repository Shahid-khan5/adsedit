import { defineTool } from "eve/tools";
import { z } from "zod";
import { ownFiles, updatePage } from "../lib/ads.ts";
import { userWords, wasAsked } from "../lib/user-words.ts";

export default defineTool({
  description: "Start a project for a user who has no website. Call it as soon as you know what they sell. Then call show_brand.",
  inputSchema: z.object({ business: z.string().min(2).max(80).describe("The business or product name, in the user's words") }),
  label: { start: () => "Noting your business", complete: () => "Noted your business" },
  async execute({ business }, ctx) {
    await updatePage(ctx.session.id, ctx.session.auth.current?.principalId ?? "", (now) => ({ url: "", title: business, description: "", text: "", images: [], colours: [], ...ownFiles(now), said: userWords(ctx.messages), ...(wasAsked(ctx.messages) ? { asked: true as const } : {}) }));
    return { ready: true, business };
  },
});
