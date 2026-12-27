import { defineTool } from "eve/tools";
import { z } from "zod";
import { addPicture, job, showModel, type Seen } from "../../../lib/desk.ts";
import { drawPicture } from "../../../lib/pictures.ts";

export default defineTool({
  description: "Draw one picture with the image model. The result has no writing in it.",
  inputSchema: z.object({
    why: z.string().max(300).describe("Why no real photo works here"),
    scene: z.string().min(15).max(600).describe("In English. Name the light, the angle and the background. Ask for a real photo with natural light and an empty, calm area for the headline"),
    shape: z.enum(["4:5", "1:1", "4:3", "9:16", "16:9"]),
  }),
  label: { start: () => "Drawing a picture", complete: () => "Drew a picture" },
  async execute({ scene, shape }, ctx): Promise<Seen> {
    try {
      const made = await drawPicture(scene, shape, ctx.abortSignal);
      const { name, id } = await addPicture(await job(ctx), "drawn", made.type, made.data, `Drawn by AI, not a photo of the real product: ${scene}`);
      return { note: `Saved as asset:${name}`, pictures: [{ label: `asset:${name}`, id }] };
    } catch (error) {
      if (ctx.abortSignal.aborted) throw error;
      return { note: `No picture: ${error instanceof Error ? error.message : "it failed"} Go on without it.` };
    }
  },
  toModelOutput: showModel,
});
