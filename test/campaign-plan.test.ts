import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  buildCampaignPlan,
  hasCampaignFiles,
  isExampleData,
  marginPercent,
  parseBusinessText,
  type SourceDoc,
} from "../agent/lib/campaign-plan.ts";

const readExample = (name: string): SourceDoc => ({
  name,
  text: readFileSync(new URL(`../example-data/${name}`, import.meta.url), "utf8"),
});

const exampleDocs = (): SourceDoc[] => [
  readExample("business.txt"),
  readExample("customers.csv"),
  readExample("orders.csv"),
  readExample("offers.csv"),
];

test("marginPercent calculates (price paid - cost) / price paid accurately", () => {
  // Gift box: 39 EUR, cost 16 EUR -> 58.97% at 0% off, 48.72% at 20% off
  assert.equal(marginPercent(39, 16, 0), 58.97);
  assert.equal(marginPercent(39, 16, 20), 48.72);
  // Candle: 24 EUR, cost 10 EUR -> 44.44% at 25% off (below 45% rule!)
  assert.equal(marginPercent(24, 10, 25), 44.44);
  // Candle at 15% off: paid 20.40 EUR -> (20.40 - 10) / 20.40 = 50.98%
  assert.equal(marginPercent(24, 10, 15), 50.98);
  // Refill: 14 EUR, cost 5 EUR -> 60.32% at 10% off (12.60 EUR)
  assert.equal(marginPercent(14, 5, 10), 60.32);
});

test("parseBusinessText reads products, costs, limits, channels and example-data flag", () => {
  const rules = parseBusinessText(readExample("business.txt").text);
  assert.equal(rules.businessName, "Velmora Candles");
  assert.equal(rules.products.length, 3);
  assert.deepEqual(
    rules.products.map((p) => [p.name, p.priceEur, p.costEur]),
    [
      ["Gift box", 39, 16],
      ["Candle", 24, 10],
      ["Refill", 14, 5],
    ],
  );
  assert.equal(rules.totalBudgetEur, 500);
  assert.equal(rules.days, 10);
  assert.equal(rules.maxDiscountPercent, 20);
  assert.equal(rules.minMarginPercent, 45);
  assert.equal(rules.adLanguage, "English");
  assert.equal(rules.exampleData, true);
});

test("detects example-data files and requires customers, orders, and offers CSVs", () => {
  const docs = exampleDocs();
  assert.equal(isExampleData(docs), true);
  assert.equal(hasCampaignFiles(docs), true);
  assert.equal(hasCampaignFiles([readExample("business.txt")]), false);
  assert.throws(() => buildCampaignPlan([readExample("business.txt")]), /Missing required campaign data files/);
});

test("links customers, orders and offers by ID and computes exact group profit after ads (613.20 / 323 / 15)", () => {
  const plan = buildCampaignPlan(exampleDocs());

  assert.equal(plan.exampleData, true);
  assert.equal(plan.version, 1);
  assert.equal(plan.linked.customers, 36);
  assert.equal(plan.linked.orders, 88);
  assert.equal(plan.linked.offers, 3);
  assert.equal(plan.linked.ordersLinkedToCustomer, 88);
  assert.equal(plan.linked.unmatchedCustomers, 0);
  assert.equal(plan.linked.unmatchedOffers, 0);

  // 3 groups of 12 customers each with exact profit after ads
  assert.equal(plan.groups.length, 3);
  const gift = plan.groups.find((g) => g.id === "gift")!;
  const regular = plan.groups.find((g) => g.id === "regular")!;
  const bargain = plan.groups.find((g) => g.id === "bargain")!;

  assert.equal(gift.customers, 12);
  assert.equal(gift.orders, 19);
  assert.equal(gift.revenueEur, 1357.2);
  assert.equal(gift.profitEur, 733.2);
  assert.equal(gift.marginPercent, 54.02);
  assert.equal(gift.adSpendEur, 120);
  assert.equal(gift.profitAfterAdsEur, 613.2);
  assert.equal(gift.profitAfterAdsPerCustomerEur, 51.1);

  assert.equal(regular.customers, 12);
  assert.equal(regular.orders, 29);
  assert.equal(regular.revenueEur, 638);
  assert.equal(regular.profitEur, 383);
  assert.equal(regular.marginPercent, 60.03);
  assert.equal(regular.adSpendEur, 60);
  assert.equal(regular.profitAfterAdsEur, 323);
  assert.equal(regular.profitAfterAdsPerCustomerEur, 26.92);

  assert.equal(bargain.customers, 12);
  assert.equal(bargain.orders, 40);
  assert.equal(bargain.revenueEur, 585);
  assert.equal(bargain.profitEur, 275);
  assert.equal(bargain.marginPercent, 47.01);
  assert.equal(bargain.adSpendEur, 260);
  assert.equal(bargain.profitAfterAdsEur, 15);
  assert.equal(bargain.profitAfterAdsPerCustomerEur, 1.25);

  // Initial plan targets gift buyers
  assert.equal(plan.targetGroupId, "gift");
  assert.equal(gift.target, true);
});

test("initial plan chooses F1 (Gift box, 20% off) at 500 EUR, compares with F3, and disqualifies F2", () => {
  const plan = buildCampaignPlan(exampleDocs());

  // F2 is disqualified because 25% > 20% and Candle margin is 44.44% < 45%
  assert.equal(plan.disqualifiedOffers.length, 1);
  assert.equal(plan.disqualifiedOffers[0]!.offerId, "F2");
  assert.equal(plan.disqualifiedOffers[0]!.discountOk, false);
  assert.equal(plan.disqualifiedOffers[0]!.marginOk, false);
  assert.equal(plan.disqualifiedOffers[0]!.lowestProductMarginPercent, 44.44);

  // Compares F1 (winner, 20% off, 500 EUR) vs F3 (runner-up, 10% off)
  assert.equal(plan.plans.length, 2);
  const [winner, runnerUp] = plan.plans;
  assert.equal(winner.winner, true);
  assert.equal(winner.offerId, "F1");
  assert.equal(winner.offerName, "Gift box, 20% off");
  assert.equal(winner.discountPercent, 20);
  assert.equal(winner.priceAfterDiscountEur, 31.2);
  assert.equal(winner.marginPercent, 48.72);
  assert.equal(winner.totalBudgetEur, 500);
  assert.equal(winner.dailyBudgetEur, 50);
  assert.equal(winner.withinLimits, true);

  assert.equal(runnerUp.winner, false);
  assert.equal(runnerUp.offerId, "F3");
  assert.equal(runnerUp.discountPercent, 10);
  assert.equal(runnerUp.withinLimits, true);

  assert.equal(plan.allLimitsOk, true);
});

test("revision after refusal (max 15% discount, 400 EUR budget) switches to F3 Refill reminder at 10% off with 400 EUR", () => {
  const docs = exampleDocs();
  const first = buildCampaignPlan(docs);
  const revised = buildCampaignPlan(
    docs,
    { maxDiscountPercent: 15, totalBudgetEur: 400 },
    first,
  );

  assert.equal(revised.version, 2);
  assert.equal(revised.limits.maxDiscountPercent, 15);
  assert.equal(revised.limits.totalBudgetEur, 400);
  assert.equal(revised.targetGroupId, "regular");

  // Both F1 (20% > 15%) and F2 (25% > 15%) are now disqualified
  assert.deepEqual(
    revised.disqualifiedOffers.map((d) => d.offerId).sort(),
    ["F1", "F2"],
  );

  // Winner switches to F3 Refill reminder at 10% off with 400 EUR (40 EUR/day)
  const [winner, runnerUp] = revised.plans;
  assert.equal(winner.winner, true);
  assert.equal(winner.offerId, "F3");
  assert.equal(winner.offerName, "Refill reminder");
  assert.equal(winner.groupId, "regular");
  assert.equal(winner.discountPercent, 10);
  assert.equal(winner.priceAfterDiscountEur, 12.6);
  assert.equal(winner.marginPercent, 60.32);
  assert.equal(winner.totalBudgetEur, 400);
  assert.equal(winner.dailyBudgetEur, 40);
  assert.equal(winner.withinLimits, true);

  assert.equal(runnerUp.winner, false);
  assert.equal(runnerUp.offerId, "F1");
  assert.equal(runnerUp.withinLimits, false);
  assert.equal(revised.allLimitsOk, true);

  // What changed lists budget cut, discount cap tightening, and plan switch
  assert.ok(revised.changes.some((line) => line.includes("€500") && line.includes("€400")));
  assert.ok(revised.changes.some((line) => line.includes("20%") && line.includes("15%")));
  assert.ok(revised.changes.some((line) => line.includes("F1") && line.includes("F3")));
});
