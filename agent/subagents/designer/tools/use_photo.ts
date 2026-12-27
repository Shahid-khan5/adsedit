import { defineDynamic, defineTool } from "eve/tools";
import { z } from "zod";
import { addPicture, desk, job, showModel, type Seen } from "../../../lib/desk.ts";
import { canFindPhotos, openPhoto } from "../../../lib/photos.ts";

const tool = defineTool({
  description: "Take one of the photos from the last search, in full size, for the ad.",
  inputSchema: z.object({ number: z.number().int().min(1).max(9), why: z.string().max(300).describe("Why this one, and where the headline will stand") }),
  label: { start: () => "Taking the best photo", complete: () => "Took a photo" },
  async execute({ number }, ctx): Promise<Seen> {
    const photo = desk.get().photos[number - 1];
    if (!photo) return { note: "There is no photo with this number. Call find_photos first." };
    try {
      const file = await openPhoto(photo.large, ctx.abortSignal);
      const { name, id } = await addPicture(await job(ctx), "photo", file.type, file.data, `Stock photo, not the owner's product: ${photo.about}`, photo.credit);
      return { note: `Saved as asset:${name}. It is about 1500 px wide and taller than wide.`, pictures: [{ label: `asset:${name}`, id }] };
    } catch (error) {
      if (ctx.abortSignal.aborted) throw error;
      return { note: "This photo did not open. Take another one." };
    }
  },
  toModelOutput: showModel,
});

export default defineDynamic(() => (canFindPhotos() ? tool : null));
