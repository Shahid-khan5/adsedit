import { defineHook } from "eve/hooks";
import { designLimits } from "../../../lib/config.ts";
import { desk } from "../../../lib/desk.ts";

// Stops a designer as soon as its ad is ready. eve ignores endsTurn in subagents, because they should answer their
// caller. Our caller reads the saved draft, so an answer would only cost one more model call.
// The count is a safety stop: whatever the model does, a designer never takes more steps than this.
export default defineHook({
  events: {
    "call.settled"(event, ctx) {
      const worked = event.data.outcome === "completed";
      desk.update((d) => ({ ...d, calls: d.calls + 1, failures: worked ? 0 : d.failures + 1 }));
      const { calls, failures } = desk.get();
      if (worked && (event.data.output as { done?: boolean } | undefined)?.done === true) ctx.cancel("The ad is ready.");
      else if (calls >= designLimits.calls) ctx.cancel("Too many steps.");
      // For example when the person deleted the project meanwhile.
      else if (failures >= 3) ctx.cancel("Nothing works.");
    },
  },
});
