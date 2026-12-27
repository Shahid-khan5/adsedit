import { defineAgent } from "eve";
import { gemini } from "../../lib/gemini.ts";

export default defineAgent({
  description: "Designs one ad: finds a photo, sets the words, looks at the result and fixes it.",
  model: gemini,
  modelContextWindowTokens: 1_048_576,
  // Only show_ideas, finish_ads and edit_ad open a designer. The chat cannot.
  tool: false,
  // The idea and the crop need thought.
  reasoning: "medium",
  defaultTools: false,
  limits: {
    // The best draft is saved, so a designer that runs out has still made something.
    sessionUsage: { limit: ({ total }) => total.inputTokens >= 700_000 || total.outputTokens >= 60_000, onExceed: "fail" },
  },
});
