import { APICallError } from "ai";
import { setModelState, takeModelCall } from "./model-status.ts";

export class DailyLimitError extends Error {
  constructor() {
    super("The free daily limit for this demo is used up. Please come back tomorrow.");
    this.name = "DailyLimitError";
  }
}

const isBusy = (error: unknown) =>
  APICallError.isInstance(error) && (error.statusCode === 429 || error.statusCode === 503);

async function call<T>(run: () => PromiseLike<T>): Promise<T> {
  if (!takeModelCall()) {
    const error = new DailyLimitError();
    setModelState("daily-limit", error.message);
    throw error;
  }
  return await run();
}

function wait(ms: number, signal?: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);
    const stop = () => {
      clearTimeout(timer);
      reject(signal?.reason);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", stop);
      resolve();
    }, ms);
    signal?.addEventListener("abort", stop, { once: true });
  });
}

/** Main model, then growing waits on 429 or 503, then one try on the backup model. */
export async function withBackup<T>(options: {
  main: () => PromiseLike<T>;
  backup: () => PromiseLike<T>;
  waitsMs: readonly number[];
  signal?: AbortSignal | undefined;
}): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      const result = await call(options.main);
      setModelState("ok");
      return result;
    } catch (error) {
      if (!isBusy(error)) throw error;
      const waitMs = options.waitsMs[attempt];
      if (waitMs === undefined) break;
      // Up to 25% extra, so many visitors do not all retry at the same moment.
      const ms = Math.round(waitMs * (1 + Math.random() * 0.25));
      setModelState(
        "waiting",
        `Google's AI is busy. Trying again in ${Math.max(2, Math.round(ms / 1000))} seconds (try ${attempt + 2} of ${options.waitsMs.length + 1}).`,
      );
      await wait(ms, options.signal);
    }
  }
  setModelState("backup", "Google's main AI model is still busy, so I am using the backup model.");
  try {
    return await call(options.backup);
  } catch (error) {
    if (!isBusy(error)) throw error;
    const message = "Both AI models are busy right now. Nothing was lost. Please try again in a few minutes.";
    setModelState("failed", message);
    // A plain Error is not retryable, so eve does not start the whole chain again.
    throw new Error(message, { cause: error });
  }
}

/** Starts the second job when the first gives no sign of life in time. The first one to answer wins, the other is stopped. */
export async function withSpare<T>(options: {
  first: (signal: AbortSignal) => PromiseLike<T>;
  spare: (signal: AbortSignal) => PromiseLike<T>;
  afterMs: number;
  signal?: AbortSignal | undefined;
}): Promise<T> {
  const stops = [new AbortController(), new AbortController()] as const;
  const outer = options.signal ? [options.signal] : [];
  const start = (job: (signal: AbortSignal) => PromiseLike<T>, i: 0 | 1) =>
    Promise.resolve(job(AbortSignal.any([stops[i].signal, ...outer]))).then((value) => ({ value, i }));
  const first = start(options.first, 0);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const slow = new Promise<"slow">((resolve) => (timer = setTimeout(() => resolve("slow"), options.afterMs)));
  try {
    const early = await Promise.race([first, slow]);
    if (early !== "slow") return early.value;
  } finally {
    clearTimeout(timer);
  }
  const winner = await Promise.any([first, start(options.spare, 1)]).catch((error: unknown) => {
    throw error instanceof AggregateError ? error.errors[0] : error;
  });
  stops[winner.i === 0 ? 1 : 0].abort();
  return winner.value;
}

/** Lets a few jobs run at once. The others wait in line. */
export function createQueue(atOnce: number) {
  let running = 0;
  const line: (() => void)[] = [];
  return async function run<T>(job: () => Promise<T>, signal?: AbortSignal): Promise<T> {
    if (running >= atOnce) await new Promise<void>((resolve) => line.push(resolve));
    else running += 1;
    try {
      signal?.throwIfAborted();
      return await job();
    } finally {
      const next = line.shift();
      // Hand this place to the next in line, so the count never goes over the limit.
      if (next) next();
      else running -= 1;
    }
  };
}

/** Tries each model in turn. When all are busy, waits and starts again. */
export async function withAnyModel<T>(options: {
  models: readonly (() => PromiseLike<T>)[];
  waitsMs: readonly number[];
  signal?: AbortSignal | undefined;
}): Promise<T> {
  for (let round = 0; ; round++) {
    for (const model of options.models) {
      try {
        const result = await call(model);
        setModelState("ok");
        return result;
      } catch (error) {
        if (!isBusy(error)) throw error;
      }
    }
    const waitMs = options.waitsMs[round];
    if (waitMs === undefined) break;
    setModelState("waiting", "Google's picture service is busy. Your pictures are in the queue and will come. Please keep this page open.");
    await wait(Math.round(waitMs * (1 + Math.random() * 0.25)), options.signal);
  }
  const message = "Google's picture service is too busy right now. Please try again in a few minutes.";
  setModelState("failed", message);
  throw new Error(message);
}
