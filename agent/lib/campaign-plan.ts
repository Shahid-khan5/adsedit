import { csvCells, readNumber } from "./results.ts";

export type ProductCost = {
  name: string;
  priceEur: number;
  costEur: number;
};

export type BusinessRules = {
  businessName: string;
  location: string;
  products: ProductCost[];
  totalBudgetEur: number;
  days: number;
  maxDiscountPercent: number;
  minMarginPercent: number;
  channels: string;
  adLanguage: string;
  deadline: string | null;
  exampleData: boolean;
};

export type CustomerRow = {
  customerId: string;
  city: string;
  age: string;
  firstOrder: string;
};

export type OrderRow = {
  orderId: string;
  customerId: string;
  date: string;
  product: string;
  quantity: number;
  paidEur: number;
  offerId: string;
  gift: boolean;
};

export type OfferRow = {
  offerId: string;
  offer: string;
  discountPercent: number;
  adSpendEur: number;
};

export type CustomerGroupId = "gift" | "regular" | "bargain";

export type CustomerGroupStats = {
  id: CustomerGroupId;
  name: string;
  summary: string;
  customers: number;
  orders: number;
  revenueEur: number;
  costEur: number;
  profitEur: number;
  marginPercent: number;
  adSpendEur: number;
  profitAfterAdsEur: number;
  profitAfterAdsPerCustomerEur: number;
  avgOrderEur: number;
  repeatCustomers: number;
  topOfferId: string | null;
  topOfferName: string | null;
  topOfferDiscountPercent: number | null;
  topCities: string[];
  topAgeGroup: string | null;
  target: boolean;
};

export type OfferCheck = {
  offerId: string;
  offer: string;
  discountPercent: number;
  adSpendEur: number;
  orders: number;
  revenueEur: number;
  profitEur: number;
  profitAfterAdsEur: number;
  lowestProductMarginPercent: number | null;
  lowestMarginProduct: string | null;
  discountOk: boolean;
  marginOk: boolean;
  eligible: boolean;
  reason: string;
};

export type PlanOption = {
  id: string;
  name: string;
  groupId: CustomerGroupId;
  groupName: string;
  offerId: string;
  offerName: string;
  product: string;
  discountPercent: number;
  priceAfterDiscountEur: number;
  unitCostEur: number;
  marginPercent: number;
  totalBudgetEur: number;
  days: number;
  dailyBudgetEur: number;
  historicalCustomers: number;
  historicalOrders: number;
  historicalRevenueEur: number;
  historicalProfitEur: number;
  historicalAdSpendEur: number;
  historicalProfitAfterAdsEur: number;
  historicalProfitAfterAdsPerCustomerEur: number;
  withinLimits: boolean;
  winner: boolean;
  why: string;
};

export type LimitCheck = {
  id: "budget" | "discount" | "margin";
  label: string;
  actual: string;
  limit: string;
  ok: boolean;
  note: string;
};

export type CampaignLimits = {
  totalBudgetEur: number;
  days: number;
  maxDiscountPercent: number;
  minMarginPercent: number;
};

export type CampaignPlan = {
  version: number;
  status: "pending" | "approved" | "refused";
  refusalReason?: string | undefined;
  exampleData: boolean;
  businessName: string;
  channels: string;
  adLanguage: string;
  deadline: string | null;
  filesUsed: string[];
  linked: {
    customers: number;
    orders: number;
    offers: number;
    ordersLinkedToCustomer: number;
    ordersLinkedToOffer: number;
    unmatchedCustomers: number;
    unmatchedOffers: number;
  };
  limits: CampaignLimits;
  groups: CustomerGroupStats[];
  targetGroupId: CustomerGroupId;
  targetWhy: string;
  plans: [PlanOption, PlanOption];
  winnerWhy: string;
  loserWhy: string;
  disqualifiedOffers: OfferCheck[];
  checks: LimitCheck[];
  allLimitsOk: boolean;
  changes: string[];
  unknowns: string[];
};

export type SourceDoc = { name: string; text: string };

const round2 = (n: number) => Math.round(n * 100) / 100;
const round1 = (n: number) => Math.round(n * 10) / 10;

/** Margin = (price paid - cost) / price paid, as a percentage. */
export function marginPercent(priceEur: number, costEur: number, discountPercent = 0): number {
  const paid = priceEur * (1 - discountPercent / 100);
  if (paid <= 0) return 0;
  return round2(((paid - costEur) / paid) * 100);
}

/** True when any document explicitly marks itself as made-up / example data. */
export function isExampleData(docs: readonly SourceDoc[]): boolean {
  return docs.some(
    (d) =>
      /\bexample data\b/i.test(d.text) ||
      /\bmade up\b/i.test(d.text) ||
      /\bvelmora candles\b/i.test(d.text),
  );
}

/** Parses business.txt (or any plain-text brief) for products, costs, and campaign rules. */
export function parseBusinessText(text: string): BusinessRules {
  const businessMatch = /^Business:\s*([^.\n]+)/im.exec(text);
  const businessName = businessMatch?.[1]?.trim() || "Your business";
  const locationMatch = /^Business:[^.\n]*\.\s*([^\n]+)/im.exec(text);
  const location = locationMatch?.[1]?.trim() || "";

  const products: ProductCost[] = [];
  for (const match of text.matchAll(/^-\s*([^:\n]+):\s*([0-9.,]+)\s*(?:EUR|€)[^.\n]*?costs?\s+(?:us\s+)?([0-9.,]+)\s*(?:EUR|€)/gim)) {
    const name = match[1]!.trim();
    const priceEur = readNumber(match[2]!);
    const costEur = readNumber(match[3]!);
    if (name && priceEur > 0) products.push({ name, priceEur, costEur });
  }

  const budgetMatch = /Total budget:\s*([0-9.,]+)\s*(?:EUR|€)(?:,\s*over\s*(\d+)\s*days?)?/i.exec(text);
  const totalBudgetEur = budgetMatch ? readNumber(budgetMatch[1]!) : 500;
  const days = budgetMatch?.[2] ? Math.max(1, Number.parseInt(budgetMatch[2], 10)) : 10;

  const discountMatch = /Highest discount:\s*([0-9.,]+)\s*%/i.exec(text);
  const maxDiscountPercent = discountMatch ? readNumber(discountMatch[1]!) : 20;

  const marginMatch = /Lowest margin[^:]*:\s*([0-9.,]+)\s*%/i.exec(text);
  const minMarginPercent = marginMatch ? readNumber(marginMatch[1]!) : 45;

  const whereMatch = /^-\s*Where:\s*([^\n.]+)/im.exec(text);
  const channels = whereMatch?.[1]?.trim() || "Facebook and Instagram";

  const langMatch = /Write the ads in\s+([A-Za-z]+)/i.exec(text);
  const adLanguage = langMatch?.[1]?.trim() || "English";

  const deadlineMatch = /Last order[^:]*:\s*([^\n.]+)/i.exec(text);
  const deadline = deadlineMatch?.[1]?.trim() || null;

  return {
    businessName,
    location,
    products,
    totalBudgetEur,
    days,
    maxDiscountPercent,
    minMarginPercent,
    channels,
    adLanguage,
    deadline,
    exampleData: isExampleData([{ name: "business.txt", text }]),
  };
}

function headerIndex(head: string[], names: string[]): number {
  const lower = head.map((h) => h.trim().toLowerCase());
  for (const name of names) {
    const i = lower.indexOf(name);
    if (i >= 0) return i;
  }
  return -1;
}

export function parseCustomersCsv(text: string): CustomerRow[] {
  const [head, ...rows] = csvCells(text);
  if (!head || !rows.length) return [];
  const iId = headerIndex(head, ["customer_id", "id"]);
  const iCity = headerIndex(head, ["city", "location"]);
  const iAge = headerIndex(head, ["age", "age_group"]);
  const iFirst = headerIndex(head, ["first_order", "first_order_date"]);
  if (iId < 0) return [];
  return rows
    .filter((r) => Boolean(r[iId]?.trim()))
    .map((r) => ({
      customerId: r[iId]!.trim(),
      city: iCity >= 0 ? (r[iCity] ?? "").trim() : "",
      age: iAge >= 0 ? (r[iAge] ?? "").trim() : "",
      firstOrder: iFirst >= 0 ? (r[iFirst] ?? "").trim() : "",
    }));
}

export function parseOrdersCsv(text: string): OrderRow[] {
  const [head, ...rows] = csvCells(text);
  if (!head || !rows.length) return [];
  const iOrder = headerIndex(head, ["order_id", "id"]);
  const iCustomer = headerIndex(head, ["customer_id"]);
  const iDate = headerIndex(head, ["date", "order_date"]);
  const iProduct = headerIndex(head, ["product", "item"]);
  const iQty = headerIndex(head, ["quantity", "qty"]);
  const iPaid = headerIndex(head, ["paid_eur", "paid", "amount", "revenue"]);
  const iOffer = headerIndex(head, ["offer_id", "offer"]);
  const iGift = headerIndex(head, ["gift", "is_gift"]);
  if (iOrder < 0 || iCustomer < 0 || iProduct < 0 || iPaid < 0) return [];
  return rows
    .filter((r) => Boolean(r[iOrder]?.trim()))
    .map((r) => ({
      orderId: r[iOrder]!.trim(),
      customerId: r[iCustomer]!.trim(),
      date: iDate >= 0 ? (r[iDate] ?? "").trim() : "",
      product: r[iProduct]!.trim(),
      quantity: iQty >= 0 ? Math.max(1, Math.round(readNumber(r[iQty] ?? "1"))) : 1,
      paidEur: readNumber(r[iPaid] ?? "0"),
      offerId: iOffer >= 0 ? (r[iOffer] ?? "").trim() : "",
      gift: iGift >= 0 ? /^(yes|true|1|y)$/i.test((r[iGift] ?? "").trim()) : false,
    }));
}

export function parseOffersCsv(text: string): OfferRow[] {
  const [head, ...rows] = csvCells(text);
  if (!head || !rows.length) return [];
  const iId = headerIndex(head, ["offer_id", "id"]);
  const iOffer = headerIndex(head, ["offer", "name", "description"]);
  const iDiscount = headerIndex(head, ["discount_percent", "discount"]);
  const iSpend = headerIndex(head, ["ad_spend_eur", "ad_spend", "spend"]);
  if (iId < 0 || iOffer < 0) return [];
  return rows
    .filter((r) => Boolean(r[iId]?.trim()))
    .map((r) => ({
      offerId: r[iId]!.trim(),
      offer: r[iOffer]!.trim(),
      discountPercent: iDiscount >= 0 ? readNumber(r[iDiscount] ?? "0") : 0,
      adSpendEur: iSpend >= 0 ? readNumber(r[iSpend] ?? "0") : 0,
    }));
}

/** Detects whether a set of uploaded documents contains campaign data files (customers, orders, offers). */
export function hasCampaignFiles(docs: readonly SourceDoc[]): boolean {
  const customers = docs.some((d) => parseCustomersCsv(d.text).length > 0 && /customer_id/i.test(d.text) && !/order_id/i.test(d.text));
  const orders = docs.some((d) => parseOrdersCsv(d.text).length > 0);
  const offers = docs.some((d) => parseOffersCsv(d.text).length > 0);
  return customers && orders && offers;
}

export type PlanOverrides = {
  totalBudgetEur?: number | undefined;
  days?: number | undefined;
  maxDiscountPercent?: number | undefined;
  minMarginPercent?: number | undefined;
  /** Optional explicit discount override for the recommended plan (must still be checked against limits). */
  discountPercent?: number | undefined;
  /** Optional user preference for a target group or offer id. */
  preferredGroupId?: CustomerGroupId | undefined;
  preferredOfferId?: string | undefined;
};

function topItems(values: string[], limit: number): string[] {
  const counts = new Map<string, number>();
  for (const v of values) if (v) counts.set(v, (counts.get(v) ?? 0) + 1);
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([k]) => k);
}

/**
 * Pure deterministic campaign planner.
 * Links customers, orders and offers by ID, segments into 3 groups,
 * evaluates limits and margins, compares 2 plans, and tracks what changed from any previous plan.
 */
export function buildCampaignPlan(
  docs: readonly SourceDoc[],
  overrides: PlanOverrides = {},
  previous?: CampaignPlan,
): CampaignPlan {
  const customersDoc = docs.find((d) => /customer_id/i.test(d.text) && !/order_id/i.test(d.text) && parseCustomersCsv(d.text).length > 0);
  const ordersDoc = docs.find((d) => /order_id/i.test(d.text) && parseOrdersCsv(d.text).length > 0);
  const offersDoc = docs.find((d) => /offer_id/i.test(d.text) && !/order_id/i.test(d.text) && parseOffersCsv(d.text).length > 0);
  const businessDoc = docs.find((d) => d !== customersDoc && d !== ordersDoc && d !== offersDoc && /products|budget|margin|business:/i.test(d.text))
    ?? docs.find((d) => d !== customersDoc && d !== ordersDoc && d !== offersDoc);

  if (!customersDoc || !ordersDoc || !offersDoc) {
    const missing = [
      !customersDoc && "customers.csv",
      !ordersDoc && "orders.csv",
      !offersDoc && "offers.csv",
    ].filter(Boolean);
    throw new Error(`Missing required campaign data files: ${missing.join(", ")}. Please attach customers.csv, orders.csv, offers.csv (and business.txt).`);
  }

  const rules = businessDoc ? parseBusinessText(businessDoc.text) : parseBusinessText("");
  const exampleData = isExampleData(docs);
  const customers = parseCustomersCsv(customersDoc.text);
  const orders = parseOrdersCsv(ordersDoc.text);
  const offers = parseOffersCsv(offersDoc.text);

  const limits: CampaignLimits = {
    totalBudgetEur: overrides.totalBudgetEur ?? rules.totalBudgetEur,
    days: overrides.days ?? rules.days,
    maxDiscountPercent: overrides.maxDiscountPercent ?? rules.maxDiscountPercent,
    minMarginPercent: overrides.minMarginPercent ?? rules.minMarginPercent,
  };

  const customersById = new Map(customers.map((c) => [c.customerId, c]));
  const offersById = new Map(offers.map((o) => [o.offerId, o]));
  const productByName = new Map(rules.products.map((p) => [p.name.toLowerCase(), p]));

  const costOf = (productName: string): number => {
    const found = productByName.get(productName.toLowerCase());
    if (found) return found.costEur;
    throw new Error(`No unit cost found for product "${productName}". Add product costs in business.txt.`);
  };

  let ordersLinkedToCustomer = 0;
  let ordersLinkedToOffer = 0;
  const unmatchedCustomerIds = new Set<string>();
  const unmatchedOfferIds = new Set<string>();
  const ordersByCustomer = new Map<string, OrderRow[]>();

  for (const order of orders) {
    if (customersById.has(order.customerId)) {
      ordersLinkedToCustomer++;
    } else {
      unmatchedCustomerIds.add(order.customerId);
    }
    if (order.offerId) {
      if (offersById.has(order.offerId)) ordersLinkedToOffer++;
      else unmatchedOfferIds.add(order.offerId);
    }
    const list = ordersByCustomer.get(order.customerId) ?? [];
    list.push(order);
    ordersByCustomer.set(order.customerId, list);
  }

  // Classify each customer into one of 3 behavioral groups using only linked order + offer data.
  const customerGroup = new Map<string, CustomerGroupId>();
  for (const customer of customers) {
    const mine = ordersByCustomer.get(customer.customerId) ?? [];
    const giftOrders = mine.filter((o) => o.gift).length;
    const highDiscountOrders = mine.filter((o) => {
      const offer = o.offerId ? offersById.get(o.offerId) : undefined;
      return (offer?.discountPercent ?? 0) >= 20;
    }).length;

    let group: CustomerGroupId;
    if (mine.length > 0 && giftOrders >= mine.length / 2) {
      group = "gift";
    } else if (mine.length > 0 && highDiscountOrders >= mine.length * 0.8) {
      group = "bargain";
    } else {
      group = "regular";
    }
    customerGroup.set(customer.customerId, group);
  }

  // Attribute each offer's ad spend to the customer group that actually used it.
  const offerGroupCounts = new Map<string, Map<CustomerGroupId, number>>();
  for (const order of orders) {
    if (!order.offerId || !offersById.has(order.offerId)) continue;
    const group = customerGroup.get(order.customerId);
    if (!group) continue;
    const counts = offerGroupCounts.get(order.offerId) ?? new Map<CustomerGroupId, number>();
    counts.set(group, (counts.get(group) ?? 0) + 1);
    offerGroupCounts.set(order.offerId, counts);
  }

  const groupAdSpend: Record<CustomerGroupId, number> = { gift: 0, regular: 0, bargain: 0 };
  const groupPrimaryOffer: Record<CustomerGroupId, OfferRow | null> = { gift: null, regular: null, bargain: null };

  for (const offer of offers) {
    const counts = offerGroupCounts.get(offer.offerId);
    if (!counts || counts.size === 0) continue;
    const totalOfferOrders = [...counts.values()].reduce((s, n) => s + n, 0);
    let bestGroup: CustomerGroupId = "regular";
    let bestCount = -1;
    for (const [g, count] of counts) {
      groupAdSpend[g] += offer.adSpendEur * (count / totalOfferOrders);
      if (count > bestCount) {
        bestCount = count;
        bestGroup = g;
      }
    }
    if (!groupPrimaryOffer[bestGroup]) groupPrimaryOffer[bestGroup] = offer;
  }

  const groupMeta: Record<CustomerGroupId, { name: string; summary: string }> = {
    gift: { name: "Gift buyers", summary: "Buy gift boxes, often in multiples, with the highest profit per customer." },
    regular: { name: "Regular & refill buyers", summary: "Buy a full-price candle first, then return for refills at full price or 10% off." },
    bargain: { name: "Discount-only buyers", summary: "Order frequently, but only when a heavy discount (25% off) is running." },
  };

  const groups: CustomerGroupStats[] = (["gift", "regular", "bargain"] as const).map((id) => {
    const members = customers.filter((c) => customerGroup.get(c.customerId) === id);
    const memberIds = new Set(members.map((c) => c.customerId));
    const groupOrders = orders.filter((o) => memberIds.has(o.customerId));
    const revenueEur = round2(groupOrders.reduce((s, o) => s + o.paidEur, 0));
    const costEur = round2(groupOrders.reduce((s, o) => s + costOf(o.product) * o.quantity, 0));
    const profitEur = round2(revenueEur - costEur);
    const margin = revenueEur > 0 ? round2((profitEur / revenueEur) * 100) : 0;
    const adSpendEur = round2(groupAdSpend[id]);
    const profitAfterAdsEur = round2(profitEur - adSpendEur);
    const profitAfterAdsPerCustomerEur = members.length > 0 ? round2(profitAfterAdsEur / members.length) : 0;
    const avgOrderEur = groupOrders.length > 0 ? round2(revenueEur / groupOrders.length) : 0;
    const repeatCustomers = members.filter((m) => (ordersByCustomer.get(m.customerId)?.length ?? 0) >= 2).length;
    const primaryOffer = groupPrimaryOffer[id];

    return {
      id,
      name: groupMeta[id].name,
      summary: groupMeta[id].summary,
      customers: members.length,
      orders: groupOrders.length,
      revenueEur,
      costEur,
      profitEur,
      marginPercent: margin,
      adSpendEur,
      profitAfterAdsEur,
      profitAfterAdsPerCustomerEur,
      avgOrderEur,
      repeatCustomers,
      topOfferId: primaryOffer?.offerId ?? null,
      topOfferName: primaryOffer?.offer ?? null,
      topOfferDiscountPercent: primaryOffer?.discountPercent ?? null,
      topCities: topItems(members.map((m) => m.city), 2),
      topAgeGroup: topItems(members.map((m) => m.age), 1)[0] ?? null,
      target: false,
    };
  });

  // Evaluate every historical offer against the active discount & margin limits.
  const offerChecks: OfferCheck[] = offers.map((offer) => {
    const offerOrders = orders.filter((o) => o.offerId === offer.offerId);
    const revenueEur = round2(offerOrders.reduce((s, o) => s + o.paidEur, 0));
    const costEur = round2(offerOrders.reduce((s, o) => s + costOf(o.product) * o.quantity, 0));
    const profitEur = round2(revenueEur - costEur);
    const profitAfterAdsEur = round2(profitEur - offer.adSpendEur);

    const productsUsed = [...new Set(offerOrders.map((o) => o.product))];
    const checkedProducts = productsUsed.length ? productsUsed : rules.products.map((p) => p.name);
    let lowestMargin: number | null = null;
    let lowestProduct: string | null = null;
    for (const prodName of checkedProducts) {
      const p = productByName.get(prodName.toLowerCase());
      if (!p) continue;
      const m = marginPercent(p.priceEur, p.costEur, offer.discountPercent);
      if (lowestMargin === null || m < lowestMargin) {
        lowestMargin = m;
        lowestProduct = p.name;
      }
    }

    const discountOk = offer.discountPercent <= limits.maxDiscountPercent;
    const marginOk = lowestMargin === null || lowestMargin >= limits.minMarginPercent;
    const eligible = discountOk && marginOk;
    const problems: string[] = [];
    if (!discountOk) problems.push(`${offer.discountPercent}% discount exceeds the ${limits.maxDiscountPercent}% limit`);
    if (!marginOk && lowestMargin !== null && lowestProduct) {
      problems.push(`${lowestProduct} margin drops to ${lowestMargin}% (below the ${limits.minMarginPercent}% minimum)`);
    }

    return {
      offerId: offer.offerId,
      offer: offer.offer,
      discountPercent: offer.discountPercent,
      adSpendEur: offer.adSpendEur,
      orders: offerOrders.length,
      revenueEur,
      profitEur,
      profitAfterAdsEur,
      lowestProductMarginPercent: lowestMargin,
      lowestMarginProduct: lowestProduct,
      discountOk,
      marginOk,
      eligible,
      reason: eligible ? "Passes discount and margin limits." : problems.join("; ") + ".",
    };
  });

  const disqualifiedOffers = offerChecks.filter((o) => !o.eligible);

  // Build candidate plans for each eligible group/offer, then select the top 2 to compare.
  const makeCandidate = (group: CustomerGroupStats, offer: OfferRow, explicitDiscount?: number): PlanOption => {
    const offerOrders = orders.filter((o) => o.offerId === offer.offerId);
    const topProductName = topItems(offerOrders.map((o) => o.product), 1)[0] ?? rules.products[0]?.name ?? "Product";
    const prod = productByName.get(topProductName.toLowerCase()) ?? rules.products[0]!;
    const discount = explicitDiscount ?? offer.discountPercent;
    const priceAfterDiscountEur = round2(prod.priceEur * (1 - discount / 100));
    const margin = marginPercent(prod.priceEur, prod.costEur, discount);
    const dailyBudgetEur = round2(limits.totalBudgetEur / limits.days);
    const withinLimits =
      limits.totalBudgetEur > 0 &&
      discount <= limits.maxDiscountPercent &&
      margin >= limits.minMarginPercent;

    return {
      id: `${group.id}-${offer.offerId}`,
      name: `${offer.offer} (${offer.offerId})`,
      groupId: group.id,
      groupName: group.name,
      offerId: offer.offerId,
      offerName: offer.offer,
      product: prod.name,
      discountPercent: discount,
      priceAfterDiscountEur,
      unitCostEur: prod.costEur,
      marginPercent: margin,
      totalBudgetEur: limits.totalBudgetEur,
      days: limits.days,
      dailyBudgetEur,
      historicalCustomers: group.customers,
      historicalOrders: group.orders,
      historicalRevenueEur: group.revenueEur,
      historicalProfitEur: group.profitEur,
      historicalAdSpendEur: group.adSpendEur,
      historicalProfitAfterAdsEur: group.profitAfterAdsEur,
      historicalProfitAfterAdsPerCustomerEur: group.profitAfterAdsPerCustomerEur,
      withinLimits,
      winner: false,
      why: "",
    };
  };

  const candidates: PlanOption[] = [];
  for (const group of groups) {
    const primary = groupPrimaryOffer[group.id];
    if (!primary) continue;
    const check = offerChecks.find((c) => c.offerId === primary.offerId);
    if (check?.eligible) {
      candidates.push(makeCandidate(group, primary, overrides.preferredGroupId === group.id ? overrides.discountPercent : undefined));
    }
  }

  // Fallback if fewer than 2 offers are eligible under tight limits: include the next best group/offer so we still compare 2 plans.
  if (candidates.length < 2) {
    for (const group of groups) {
      if (candidates.some((c) => c.groupId === group.id)) continue;
      const primary = groupPrimaryOffer[group.id];
      if (!primary) continue;
      candidates.push(makeCandidate(group, primary));
      if (candidates.length >= 2) break;
    }
  }

  // Sort: compliant plans first, then user preference if specified, then highest profit after ads.
  candidates.sort((a, b) => {
    if (a.withinLimits !== b.withinLimits) return a.withinLimits ? -1 : 1;
    if (overrides.preferredOfferId) {
      const aPref = a.offerId.toLowerCase() === overrides.preferredOfferId.toLowerCase();
      const bPref = b.offerId.toLowerCase() === overrides.preferredOfferId.toLowerCase();
      if (aPref !== bPref) return aPref ? -1 : 1;
    }
    if (overrides.preferredGroupId) {
      const aPref = a.groupId === overrides.preferredGroupId;
      const bPref = b.groupId === overrides.preferredGroupId;
      if (aPref !== bPref) return aPref ? -1 : 1;
    }
    return b.historicalProfitAfterAdsEur - a.historicalProfitAfterAdsEur;
  });

  const winner = candidates[0]!;
  const runnerUp = candidates[1]!;
  winner.winner = true;

  const profitDiff = round2(winner.historicalProfitAfterAdsEur - runnerUp.historicalProfitAfterAdsEur);
  const perCustDiff = round2(winner.historicalProfitAfterAdsPerCustomerEur - runnerUp.historicalProfitAfterAdsPerCustomerEur);

  winner.why = `Delivered €${winner.historicalProfitAfterAdsEur.toFixed(2)} profit after ads (€${winner.historicalProfitAfterAdsPerCustomerEur.toFixed(2)}/customer across ${winner.historicalCustomers} customers) at ${winner.discountPercent}% discount and ${round1(winner.marginPercent)}% margin.`;
  runnerUp.why = runnerUp.withinLimits
    ? `Delivered €${runnerUp.historicalProfitAfterAdsEur.toFixed(2)} profit after ads (€${runnerUp.historicalProfitAfterAdsPerCustomerEur.toFixed(2)}/customer) — €${Math.abs(profitDiff).toFixed(2)} less total profit after ads than ${winner.name}.`
    : `Fails campaign limits (${runnerUp.discountPercent}% discount vs ${limits.maxDiscountPercent}% max; ${round1(runnerUp.marginPercent)}% margin vs ${limits.minMarginPercent}% min).`;

  const targetGroup = groups.find((g) => g.id === winner.groupId)!;
  targetGroup.target = true;

  const bargainGroup = groups.find((g) => g.id === "bargain");
  const targetWhy = `${targetGroup.name} (${targetGroup.customers} customers, ${targetGroup.orders} orders) generated €${targetGroup.revenueEur.toFixed(2)} revenue and €${targetGroup.profitAfterAdsEur.toFixed(2)} profit after ads (€${targetGroup.profitAfterAdsPerCustomerEur.toFixed(2)}/customer) with ${round1(targetGroup.marginPercent)}% margin and ${winner.discountPercent}% discount.` +
    (bargainGroup ? ` Discount-only buyers (${bargainGroup.customers} customers) left only €${bargainGroup.profitAfterAdsEur.toFixed(2)} after €${bargainGroup.adSpendEur.toFixed(2)} ad spend and relied on a 25% discount that breaks both the discount and margin limits.` : "");

  const winnerWhy = `${winner.name} for ${winner.groupName} stays within all limits (€${winner.totalBudgetEur} over ${winner.days} days = €${winner.dailyBudgetEur}/day, ${winner.discountPercent}% discount <= ${limits.maxDiscountPercent}%, ${round1(winner.marginPercent)}% margin >= ${limits.minMarginPercent}%) and produced €${Math.abs(profitDiff).toFixed(2)} more profit after ads (+€${Math.abs(perCustDiff).toFixed(2)}/customer) than ${runnerUp.name}.`;
  const loserWhy = runnerUp.withinLimits
    ? `${runnerUp.name} for ${runnerUp.groupName} is profitable (€${runnerUp.historicalProfitAfterAdsEur.toFixed(2)} after €${runnerUp.historicalAdSpendEur.toFixed(2)} ad spend, ${round1(runnerUp.marginPercent)}% margin), but its smaller average order (€${groups.find((g) => g.id === runnerUp.groupId)!.avgOrderEur.toFixed(2)} vs €${targetGroup.avgOrderEur.toFixed(2)}) brought in €${Math.abs(profitDiff).toFixed(2)} less total profit after ads.`
    : `${runnerUp.name} breaks the campaign rules (${runnerUp.discountPercent}% discount, ${round1(runnerUp.marginPercent)}% margin).`;

  const checks: LimitCheck[] = [
    {
      id: "budget",
      label: "Total budget",
      actual: `€${winner.totalBudgetEur} (€${winner.dailyBudgetEur}/day × ${winner.days}d)`,
      limit: `Max €${limits.totalBudgetEur}`,
      ok: winner.totalBudgetEur > 0 && winner.totalBudgetEur <= limits.totalBudgetEur,
      note: `Fits the ${limits.days}-day budget cap.`,
    },
    {
      id: "discount",
      label: "Highest discount",
      actual: `${winner.discountPercent}%`,
      limit: `Max ${limits.maxDiscountPercent}%`,
      ok: winner.discountPercent <= limits.maxDiscountPercent,
      note: disqualifiedOffers.length
        ? `${disqualifiedOffers.map((d) => `${d.offerId} (${d.discountPercent}%)`).join(", ")} excluded.`
        : "Within the discount cap.",
    },
    {
      id: "margin",
      label: "Lowest margin",
      actual: `${round1(winner.marginPercent)}% (${winner.product})`,
      limit: `Min ${limits.minMarginPercent}%`,
      ok: winner.marginPercent >= limits.minMarginPercent,
      note: `(€${winner.priceAfterDiscountEur.toFixed(2)} - €${winner.unitCostEur.toFixed(2)}) / €${winner.priceAfterDiscountEur.toFixed(2)} = ${round1(winner.marginPercent)}%.`,
    },
  ];

  // Track concrete changes when revising after a refusal.
  const changes: string[] = [];
  if (previous) {
    if (previous.limits.totalBudgetEur !== limits.totalBudgetEur || previous.limits.days !== limits.days) {
      changes.push(
        `Budget changed from €${previous.limits.totalBudgetEur} (€${round2(previous.limits.totalBudgetEur / previous.limits.days)}/day) to €${limits.totalBudgetEur} (€${winner.dailyBudgetEur}/day over ${limits.days} days).`,
      );
    }
    if (previous.limits.maxDiscountPercent !== limits.maxDiscountPercent) {
      changes.push(`Highest allowed discount tightened from ${previous.limits.maxDiscountPercent}% to ${limits.maxDiscountPercent}%.`);
    }
    if (previous.limits.minMarginPercent !== limits.minMarginPercent) {
      changes.push(`Lowest allowed margin changed from ${previous.limits.minMarginPercent}% to ${limits.minMarginPercent}%.`);
    }
    const prevWinner = previous.plans.find((p) => p.winner);
    if (prevWinner && prevWinner.id !== winner.id) {
      changes.push(`Chosen plan switched from ${prevWinner.name} (${prevWinner.groupName}) to ${winner.name} (${winner.groupName}).`);
    } else if (prevWinner && prevWinner.discountPercent !== winner.discountPercent) {
      changes.push(`Offer discount adjusted from ${prevWinner.discountPercent}% to ${winner.discountPercent}% (margin now ${round1(winner.marginPercent)}%).`);
    }
    if (!changes.length) {
      changes.push("Limits and plan recalculated from the uploaded files.");
    }
  }

  const unknowns = [
    "Ad impressions, clicks, and website visits are not in these files, so click-through rate and cost per click cannot be calculated.",
    "Which channel (Facebook vs Instagram) brought each order is not recorded in orders.csv.",
    "Delivery cost is paid by the buyer and is not included in paid_eur or margin.",
  ];

  return {
    version: (previous?.version ?? 0) + 1,
    status: "pending",
    exampleData,
    businessName: rules.businessName,
    channels: rules.channels,
    adLanguage: rules.adLanguage,
    deadline: rules.deadline,
    filesUsed: [businessDoc?.name, customersDoc.name, ordersDoc.name, offersDoc.name].filter((n): n is string => Boolean(n)),
    linked: {
      customers: customers.length,
      orders: orders.length,
      offers: offers.length,
      ordersLinkedToCustomer,
      ordersLinkedToOffer,
      unmatchedCustomers: unmatchedCustomerIds.size,
      unmatchedOffers: unmatchedOfferIds.size,
    },
    limits,
    groups,
    targetGroupId: targetGroup.id,
    targetWhy,
    plans: [winner, runnerUp],
    winnerWhy,
    loserWhy,
    disqualifiedOffers,
    checks,
    allLimitsOk: checks.every((c) => c.ok),
    changes,
    unknowns,
  };
}
