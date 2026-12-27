import { createVertex } from "@ai-sdk/google-vertex";
import { generateText } from "ai";
import { imageLimits, models } from "./config.ts";
import { createQueue, withAnyModel } from "./retry.ts";
import { store } from "./store.ts";

const queue = createQueue(imageLimits.atOnce);
const vertex = createVertex({ project: process.env.GOOGLE_CLOUD_PROJECT, location: models.location });

/** Draws one picture with the image model. */
export async function drawPicture(scene: string, shape: string, signal?: AbortSignal): Promise<{ data: Uint8Array; type: string }> {
  if ((await store().count("pictures")) > imageLimits.perDay) throw new Error("The free daily limit for new pictures is used up.");
  const prompt = [
    `Picture for an advert: ${scene}`,
    "Never show a realistic child or teenager.",
    "One clear subject, fully inside the picture. One single picture, never a collage.",
    "No writing anywhere: no letters, numbers, labels or logos. No borders.",
  ].join("\n");
  const draw = (model: string) => async () => {
    const options = { responseModalities: ["TEXT", "IMAGE"], imageConfig: { aspectRatio: shape } };
    const result = await generateText({
      model: vertex(model),
      maxRetries: 0,
      prompt,
      providerOptions: { googleVertex: options, vertex: options, google: options },
      abortSignal: AbortSignal.any([AbortSignal.timeout(90_000), ...(signal ? [signal] : [])]),
    });
    const file = result.files.find((f) => f.mediaType.startsWith("image/"));
    if (!file) throw new Error("Google did not return a picture. Try a simpler scene.");
    return { data: file.uint8Array, type: file.mediaType };
  };
  return await queue(() => withAnyModel({ models: models.pictures.map(draw), waitsMs: imageLimits.waitsMs, signal }), signal);
}
