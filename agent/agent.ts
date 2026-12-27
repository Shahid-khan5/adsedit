import { defineAgent } from "eve";
import { gemini } from "./lib/gemini.ts";

export default defineAgent({
  model: gemini,
  modelContextWindowTokens: 1_048_576,
  // Chats and open approvals live in Postgres, so they survive a restart.
  // Keep retention at "default" so private sessions never auto-delete transcripts on end/redeploy.
  experimental: {
    workflow: {
      retention: "default",
      ...(process.env.WORKFLOW_POSTGRES_URL ? { world: "@workflow/world-postgres" } : {}),
    },
  },
  // The chat only plans. The designers do the rest, see agent/subagents/designer.
  reasoning: "low",
  // No shell, file or web tools, and no copies of itself. Only the files in agent/tools exist.
  tool: false,
  defaultTools: false,
  limits: {
    // Ask before exceeding a large window instead of permanently killing a long-lived project.
    sessionUsage: {
      limit: ({ window }) => window.inputTokens - window.cacheReadTokens >= 12_000_000 || window.outputTokens >= 600_000,
      onExceed: "ask",
    },
    // Never expire idle project sessions.
    sessionTimeoutMs: false,
  },
});
