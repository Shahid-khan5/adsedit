import { defineTool } from "eve/tools";
import { z } from "zod";
import { readSpec, uiPrompt } from "../lib/ui-catalog.ts";

export default defineTool({
  description: `Show the user a comparison, a breakdown or numbers as a small interface instead of text.\n\n${uiPrompt}`,
  label: { start: () => "Drawing the answer", complete: () => "Drew the answer" },
  inputSchema: z.object({ ui: z.string().max(20_000).describe("The interface, as JSONL patch lines") }),
  execute: ({ ui }) => readSpec(ui),
  // The model wrote the layout, so it does not need to read it back.
  toModelOutput: () => ({ type: "text", value: "Shown to the user." }),
});
