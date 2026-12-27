import { defineDynamic, defineTool } from "eve/tools";
import { z } from "zod";
import { desk, job, showModel, type Seen } from "../../../lib/desk.ts";
import { canFindPhotos, findPhotos } from "../../../lib/photos.ts";

const tool = defineTool({
  description: "Search real stock photos and see up to 9 of them, with numbers.",
  inputSchema: z.object({ searches: z.array(z.string().min(3).max(100)).min(1).max(3).describe("In English. Each one says what a camera sees: subject, action, place, light. Make them really different") }),
  label: { start: () => "Looking for a photo", complete: () => "Looked at photos" },
  async execute({ searches }, ctx): Promise<Seen> {
    const { limits } = await job(ctx);
    if (desk.get().searches >= limits.searches) return { note: "You have no searches left. Use a photo from the last search, or another way." };
    desk.update((d) => ({ ...d, searches: d.searches + 1 }));
    try {
      const photos = await findPhotos(searches, ctx.abortSignal);
      if (!photos.length) return { note: "No photos. Search again with other, simpler words." };
      desk.update((d) => ({ ...d, photos }));
      return { note: "Look at each photo. Take the best one with use_photo, or search again if none is right.", pictures: photos.map((photo, i) => ({ label: `Photo ${i + 1}: ${photo.about}`, url: photo.small })) };
    } catch (error) {
      if (ctx.abortSignal.aborted) throw error;
      return { note: `No photos: ${error instanceof Error ? error.message : "it failed"} Use another way.` };
    }
  },
  toModelOutput: showModel,
});

// Without a key for the photo service, the designer does not see this tool.
export default defineDynamic(() => (canFindPhotos() ? tool : null));
