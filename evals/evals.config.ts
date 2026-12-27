import { spawn, type ChildProcess } from "node:child_process";
import { defineEvalConfig } from "eve/evals";

// Runs against the real Gemini, so it costs a little: about 80 model calls for one full set of ads.
//   pnpm eval            everything
//   pnpm eval bakery     one of them
export default defineEvalConfig({
  maxConcurrency: 2,
  timeoutMs: 15 * 60_000,
  // The browser that reads websites and draws ads is its own process. In the real app, server/front.mjs starts it.
  setup(): { browser: ChildProcess } {
    return { browser: spawn(process.execPath, ["server/browser.mjs"], { stdio: "inherit" }) };
  },
  teardown(context) {
    context?.browser.kill();
  },
});
