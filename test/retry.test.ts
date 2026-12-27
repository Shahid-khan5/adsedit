import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { APICallError } from "ai";
import { modelLimits } from "../agent/lib/config.ts";
import { modelStatus } from "../agent/lib/model-status.ts";
import { createQueue, DailyLimitError, withAnyModel, withBackup, withSpare } from "../agent/lib/retry.ts";

const httpError = (statusCode: number) =>
  new APICallError({ message: `HTTP ${statusCode}`, url: "https://x", requestBodyValues: {}, statusCode });

/** Fails with the given codes in order, then returns `name`. */
function model(name: string, failures: number[]) {
  const run = async () => {
    run.calls += 1;
    const code = failures.shift();
    if (code) throw httpError(code);
    return name;
  };
  run.calls = 0;
  return run;
}

beforeEach(() => Object.assign(modelStatus(), { state: "ok", message: "", callsToday: 0 }));

test("uses the main model when it works", async () => {
  const main = model("main", []);
  const backup = model("backup", []);
  assert.equal(await withBackup({ main, backup, waitsMs: [1, 2] }), "main");
  assert.equal(backup.calls, 0);
  assert.equal(modelStatus().state, "ok");
});

test("waits and tries again on 429, then clears the notice", async () => {
  const main = model("main", [429, 503]);
  const result = withBackup({ main, backup: model("backup", []), waitsMs: [30, 30] });
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(modelStatus().state, "waiting");
  assert.match(modelStatus().message, /Google's AI is busy/);
  assert.equal(await result, "main");
  assert.equal(main.calls, 3);
  assert.equal(modelStatus().state, "ok");
});

test("uses the backup after the last wait", async () => {
  const main = model("main", [429, 429, 429]);
  assert.equal(await withBackup({ main, backup: model("backup", []), waitsMs: [1, 1] }), "backup");
  assert.equal(main.calls, 3);
  assert.equal(modelStatus().state, "backup");
});

test("says so plainly when both models are busy, and is not retried again", async () => {
  const run = withBackup({ main: model("m", [429]), backup: model("b", [429]), waitsMs: [] });
  await assert.rejects(run, (e: Error) => !APICallError.isInstance(e) && /Both AI models are busy/.test(e.message));
  assert.equal(modelStatus().state, "failed");
});

test("does not retry other errors", async () => {
  const main = model("main", [400]);
  const backup = model("backup", []);
  await assert.rejects(withBackup({ main, backup, waitsMs: [1] }), /HTTP 400/);
  assert.equal(main.calls + backup.calls, 1);
});

test("stops before calling Google when the daily limit is used up", async () => {
  modelStatus().callsToday = modelLimits.callsPerDay;
  const main = model("main", []);
  await assert.rejects(withBackup({ main, backup: main, waitsMs: [] }), DailyLimitError);
  assert.equal(main.calls, 0);
  assert.equal(modelStatus().state, "daily-limit");
});

test("stops waiting when the user cancels", async () => {
  const stop = new AbortController();
  const run = withBackup({ main: model("m", [429]), backup: model("b", []), waitsMs: [60_000], signal: stop.signal });
  setTimeout(() => stop.abort(new Error("cancelled")), 5);
  await assert.rejects(run, /cancelled/);
});

test("pictures: tries the next model at once, then waits and tries all again", async () => {
  const a = model("a", [429, 429]);
  const b = model("b", [429]);
  assert.equal(await withAnyModel({ models: [a, b], waitsMs: [1] }), "b");
  assert.deepEqual([a.calls, b.calls], [2, 2]);
  await assert.rejects(withAnyModel({ models: [model("c", [429, 429])], waitsMs: [1] }), /too busy/);
  const broken = model("d", [400]);
  await assert.rejects(withAnyModel({ models: [broken, b], waitsMs: [1] }), /HTTP 400/);
});

test("the queue never runs more jobs than allowed, and goes on after a failure", async () => {
  const run = createQueue(2);
  let now = 0;
  let most = 0;
  const job = (fail: boolean) => async () => {
    most = Math.max(most, ++now);
    await new Promise((r) => setTimeout(r, 5));
    now -= 1;
    if (fail) throw new Error("no");
    return "done";
  };
  const results = await Promise.allSettled([0, 1, 2, 3, 4, 5].map((i) => run(job(i === 1))));
  assert.equal(most, 2);
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 5);
  assert.equal(await run(job(false)), "done");
});

test("asks the spare when the first is slow, and stops the loser", async () => {
  let stopped = false;
  const slow = (signal: AbortSignal) =>
    new Promise<string>((_resolve, reject) => signal.addEventListener("abort", () => ((stopped = true), reject(signal.reason)), { once: true }));
  assert.equal(await withSpare({ first: slow, spare: async () => "spare", afterMs: 5 }), "spare");
  assert.equal(stopped, true);
  let asked = false;
  assert.equal(await withSpare({ first: async () => "first", spare: async () => ((asked = true), "spare"), afterMs: 50 }), "first");
  assert.equal(asked, false);
  await assert.rejects(withSpare({ first: async () => Promise.reject(new Error("broken")), spare: async () => "spare", afterMs: 50 }), /broken/);
});
