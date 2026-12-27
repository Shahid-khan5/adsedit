import { defineTool } from "eve/tools";
import { always } from "eve/tools/approval";
import { z } from "zod";

export default defineTool({
  description: "Save the daily ad budget and the number of days. Test only: nothing is sent to Meta.",
  label: { start: () => "Saving the budget", complete: () => "Saved the budget" },
  inputSchema: z.object({
    dailyBudgetEur: z.number().positive().max(1000).describe("Euros per day"),
    days: z.number().int().positive().max(90),
  }),
  approval: {
    request: always(),
    prompt: ({ input }) =>
      `Save €${input.dailyBudgetEur} a day for ${input.days} days? That is €${(input.dailyBudgetEur * input.days).toFixed(2)} in total.`,
  },
  async execute({ dailyBudgetEur, days }) {
    return { saved: true, dailyBudgetEur, days, totalEur: Number((dailyBudgetEur * days).toFixed(2)) };
  },
});
