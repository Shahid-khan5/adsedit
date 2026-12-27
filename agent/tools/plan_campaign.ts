import { defineWorkflowTool } from "eve/tools";
import { FatalError } from "eve/workflow";
import { z } from "zod";
import { updatePage } from "../lib/ads.ts";
import { buildCampaignPlan, type CampaignPlan, type PlanOverrides } from "../lib/campaign-plan.ts";
import { store } from "../lib/store.ts";

export type CampaignPlanOutput = {
  plan: CampaignPlan;
  decision?: "approved" | "refused" | "cancelled" | "unavailable";
  reason?: string;
};

async function computeAndSavePlan(
  sessionId: string,
  userId: string,
  overrides: PlanOverrides,
): Promise<CampaignPlan> {
  "use step";
  const page = await store().page(sessionId);
  const docs = page?.documents ?? [];
  if (!docs.length) {
    throw new FatalError("No uploaded data files found yet. Call read_files first with all attached file IDs.");
  }
  const plan = buildCampaignPlan(docs, overrides, page?.campaignPlan);
  await updatePage(sessionId, userId, (now) => ({
    ...now,
    title: now.title || plan.businessName,
    campaignPlan: plan,
  }));
  return plan;
}

async function recordDecision(
  sessionId: string,
  userId: string,
  plan: CampaignPlan,
  decision: "approved" | "refused",
  reason?: string,
): Promise<CampaignPlan> {
  "use step";
  const updated: CampaignPlan = {
    ...plan,
    status: decision,
    ...(reason ? { refusalReason: reason } : {}),
  };
  await updatePage(sessionId, userId, (now) => ({
    ...now,
    ...(decision === "approved" ? { asked: true as const } : {}),
    campaignPlan: updated,
  }));
  return updated;
}

export default defineWorkflowTool({
  description:
    "Calculate a deterministic campaign plan from the uploaded business, customer, order and offer files, show it to the user as an approval card, and wait for Approve or Refuse. Always call this after read_files when the user provides customer/order/offer CSVs, before show_ideas. If the user refused with a reason (such as a lower budget or lower max discount), call this again with the new limits.",
  inputSchema: z.object({
    totalBudgetEur: z.number().positive().max(100_000).optional().describe("Override total budget in EUR when the user changes it (e.g. 400). Omit to use the file's rule."),
    days: z.number().int().positive().max(365).optional().describe("Override campaign duration in days. Omit to use the file's rule."),
    maxDiscountPercent: z.number().min(0).max(90).optional().describe("Override highest allowed discount % when the user changes it (e.g. 15). Omit to use the file's rule."),
    minMarginPercent: z.number().min(0).max(95).optional().describe("Override lowest allowed margin %. Omit to use the file's rule."),
    preferredGroupId: z.enum(["gift", "regular", "bargain"]).optional().describe("Optional target group override if the user explicitly asked for a different group."),
    preferredOfferId: z.string().max(20).optional().describe("Optional offer ID override if the user explicitly asked for a specific offer."),
  }),
  label: {
    start: () => "Building your campaign plan",
    delta: (_input, out) => `Waiting for approval on plan v${(out as CampaignPlanOutput).plan.version}`,
    complete: (_input, out) => {
      const res = out as CampaignPlanOutput;
      if (res.decision === "approved") return `Campaign plan v${res.plan.version} approved`;
      if (res.decision === "refused") return `Campaign plan v${res.plan.version} refused`;
      return `Campaign plan v${res.plan.version}`;
    },
  },
  async *execute(input, ctx): AsyncGenerator<CampaignPlanOutput, CampaignPlanOutput> {
    "use workflow";
    const sessionId = ctx.session.id;
    const userId = ctx.session.auth.current?.principalId ?? "";
    const plan = await computeAndSavePlan(sessionId, userId, input);
    // Stream the calculated plan card to the UI immediately so the user sees all numbers before deciding.
    yield { plan };

    const winner = plan.plans[0];
    const answer = await ctx.ask({
      title: `Approve campaign plan${plan.version > 1 ? ` (v${plan.version})` : ""}`,
      prompt: `Approve ${winner.name} for ${winner.groupName} (€${winner.totalBudgetEur} over ${winner.days} days, ${winner.discountPercent}% discount, ${winner.marginPercent}% margin)?`,
      options: [
        { id: "approve", label: "Approve" },
        { id: "refuse", label: "Refuse" },
      ],
      allowFreeform: true,
    });

    if (answer.status !== "answered") {
      return { plan, decision: answer.status };
    }

    const freeText = answer.text?.trim() ?? "";
    const approved =
      answer.optionId === "approve" ||
      (!answer.optionId && /^\s*(approve|approved|yes|ok|okay|looks good|go ahead)\b/i.test(freeText));

    if (approved) {
      const updated = await recordDecision(sessionId, userId, plan, "approved");
      return { plan: updated, decision: "approved" };
    }

    const reason = freeText || "The user refused this plan.";
    const updated = await recordDecision(sessionId, userId, plan, "refused", reason);
    return { plan: updated, decision: "refused", reason };
  },
  toModelOutput: ({ plan, decision, reason }) => {
    const winner = plan.plans[0];
    const runnerUp = plan.plans[1];
    return {
      type: "json",
      value: {
        decision,
        ...(reason ? { refusalReason: reason } : {}),
        version: plan.version,
        exampleData: plan.exampleData,
        businessName: plan.businessName,
        channels: plan.channels,
        adLanguage: plan.adLanguage,
        deadline: plan.deadline,
        limits: plan.limits,
        targetGroup: {
          id: winner.groupId,
          name: winner.groupName,
          customers: winner.historicalCustomers,
          orders: winner.historicalOrders,
          profitAfterAdsEur: winner.historicalProfitAfterAdsEur,
          marginPercent: winner.marginPercent,
        },
        chosenOffer: {
          offerId: winner.offerId,
          offerName: winner.offerName,
          product: winner.product,
          discountPercent: winner.discountPercent,
          priceAfterDiscountEur: winner.priceAfterDiscountEur,
          totalBudgetEur: winner.totalBudgetEur,
          days: winner.days,
          dailyBudgetEur: winner.dailyBudgetEur,
        },
        runnerUp: {
          offerId: runnerUp.offerId,
          offerName: runnerUp.offerName,
          groupName: runnerUp.groupName,
          whyLost: plan.loserWhy,
        },
        changes: plan.changes,
        unknowns: plan.unknowns,
        nextStep:
          decision === "approved"
            ? `Approved! Now call show_ideas to make ads for ${winner.groupName} with ${winner.offerName} (${winner.product}, €${winner.priceAfterDiscountEur}, ${winner.discountPercent}% discount, budget €${winner.totalBudgetEur} over ${winner.days} days, in ${plan.adLanguage}). Never exceed ${plan.limits.maxDiscountPercent}% discount or invent facts not in the files.`
            : decision === "refused"
              ? `Refused with reason: "${reason}". Do NOT call show_ideas. Read the user's reason, extract any new limits (such as totalBudgetEur or maxDiscountPercent), and immediately call plan_campaign again so the user sees what changed and can approve or refuse.`
              : "Waiting for the user.",
      },
    };
  },
});
