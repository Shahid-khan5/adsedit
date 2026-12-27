import { createVertex } from "@ai-sdk/google-vertex";
import { wrapLanguageModel } from "ai";
import { modelLimits, models } from "./config.ts";
import { withBackup, withSpare } from "./retry.ts";

// Uses Application Default Credentials: your gcloud login here, the service account on Cloud Run.
const vertex = createVertex({
  project: process.env.GOOGLE_CLOUD_PROJECT,
  location: models.location,
});

const main = vertex(models.main);
const backup = vertex(models.backup);
type Params = Parameters<typeof main.doStream>[0];

async function ask<T>(params: Params, call: (model: typeof main, params: Params) => PromiseLike<T>, afterMs: number): Promise<T> {
  const start = Date.now();
  const timed = (model: typeof main) => async (signal?: AbortSignal) => {
    const result = await call(model, signal ? { ...params, abortSignal: signal } : params);
    // Shows up in the Cloud Run logs, so a slow reply can be explained later.
    console.log(`[model] ${model.modelId} answered after ${((Date.now() - start) / 1000).toFixed(1)}s`);
    return result;
  };
  return await withSpare({
    first: (signal) =>
      withBackup({ main: () => timed(main)(signal), backup: () => timed(backup)(signal), waitsMs: modelLimits.retryWaitsMs, signal }),
    spare: timed(backup),
    afterMs,
    signal: params.abortSignal,
  });
}

export const gemini = wrapLanguageModel({
  model: main,
  middleware: {
    // A whole answer takes longer than a first word, so this one waits longer.
    wrapGenerate: ({ params }) => ask(params, (model, p) => model.doGenerate(p), modelLimits.slowMs * 4),
    wrapStream: ({ params }) => ask(params, (model, p) => model.doStream(p), modelLimits.slowMs),
  },
});
