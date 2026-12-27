import { defineTool } from "eve/tools";
import { z } from "zod";
import { keepMedia, project } from "../lib/ads.ts";
import { speak, voices } from "../lib/voice.ts";

export default defineTool({
  description: "Make a spoken voice for an ad with Google's voices. Included in the app, needs no other account. Use it when the user wants a voice-over.",
  inputSchema: z.object({
    script: z.string().min(5).max(600).describe("The exact words, in the customers' language. About 2.5 words per second"),
    style: z.string().max(200).describe("How to say it, for example 'warm and calm, like a friend'"),
    voice: z.enum(voices).describe("Kore: firm. Puck: lively. Charon: informative. Aoede: light. Fenrir: excited. Leda: young. Orus: firm, deeper. Zephyr: bright"),
  }),
  label: { start: () => "Recording the voice", complete: () => "Recorded the voice" },
  async execute({ script, style, voice }, ctx) {
    await project(ctx.session.id);
    const media = await keepMedia(ctx.session.id, await speak(script, style, voice, ctx.abortSignal), "audio/wav", `${voice}: ${script}`);
    return { media };
  },
  toModelOutput: ({ media }) => ({ type: "json", value: { shownToUser: true, about: media.about } }),
});
