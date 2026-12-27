import { defineTool } from "eve/tools";
import { z } from "zod";
import { keepMedia, project } from "../lib/ads.ts";
import { safeFetch } from "../lib/safe-fetch.ts";

export default defineTool({
  description: "Show and keep a finished picture, video or sound that a connected service made. Call it with the file's https address from that service's result, so the user sees it in the chat.",
  inputSchema: z.object({ url: z.string().max(4000), about: z.string().max(200).describe("What it is, in a few words") }),
  label: { start: () => "Saving the file", complete: () => "Saved the file" },
  async execute({ url, about }, ctx) {
    await project(ctx.session.id);
    const file = await safeFetch(url, { maxBytes: 40_000_000, signal: ctx.abortSignal });
    const type = /^(video\/(mp4|webm|quicktime)|audio\/(mpeg|mp3|wav|x-wav|mp4|ogg)|image\/(png|jpeg|webp))/.exec(file.type)?.[0];
    if (!type) throw new Error("That address is not a finished picture, video or sound.");
    const media = await keepMedia(ctx.session.id, file.body, type, about);
    return { media };
  },
  toModelOutput: ({ media }) => ({ type: "json", value: { shownToUser: true, about: media.about } }),
});
