import { createVertex } from "@ai-sdk/google-vertex";
import { generateSpeech } from "ai";
import { models } from "./config.ts";
import { withAnyModel } from "./retry.ts";

const vertex = createVertex({ project: process.env.GOOGLE_CLOUD_PROJECT, location: models.location });
export const voices = ["Kore", "Puck", "Charon", "Aoede", "Fenrir", "Leda", "Orus", "Zephyr"] as const;

/** Returns a WAV file. */
export async function speak(script: string, style: string, voice: string, signal?: AbortSignal): Promise<Uint8Array> {
  const say = (model: string) => async () => {
    const { audio } = await generateSpeech({
      model: vertex.speech(model),
      // The package's own "instructions" setting makes the voice read the style aloud. This wording does not.
      text: `Say the following in this style (${style}):\n"${script}"`,
      voice,
      outputFormat: "wav",
      maxRetries: 0,
      abortSignal: AbortSignal.any([AbortSignal.timeout(60_000), ...(signal ? [signal] : [])]),
    });
    return audio.uint8Array;
  };
  return await withAnyModel({ models: models.voices.map(say), waitsMs: [3_000, 8_000], signal });
}
