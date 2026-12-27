// Makes the example business in example-data/. Everything is made up. Same output every time.
// Run: node scripts/example-data.mjs
import { writeFileSync } from "node:fs";

let seed = 2026;
const random = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = (list) => list[Math.floor(random() * list.length)];
const between = (a, b) => a + Math.floor(random() * (b - a + 1));
const products = { "Gift box": [39, 16], Candle: [24, 10], Refill: [14, 5] };
const offers = [
  { id: "F1", name: "Gift box, 20% off", discount: 20, spend: 120 },
  { id: "F2", name: "25% off everything", discount: 25, spend: 260 },
  { id: "F3", name: "Refill reminder", discount: 10, spend: 60 },
];
const cities = ["Madrid", "Valencia", "Sevilla", "Bilbao", "Zaragoza"];
const day = (from, to) => new Date(Date.UTC(2026, 9, between(from, to))).toISOString().slice(0, 10);

const customers = [];
const orders = [];
// The group is only used to make the orders. It is not in the files, so the agent has to find it.
for (let i = 0; i < 36; i++) {
  const group = ["gift", "regular", "bargain"][i % 3];
  const id = `K${String(i + 1).padStart(2, "0")}`;
  const mine = [];
  const add = (date, product, quantity, offer, gift) => {
    const discount = offers.find((o) => o.id === offer)?.discount ?? 0;
    const paid = (products[product][0] * quantity * (100 - discount)) / 100;
    mine.push({ date, customer: id, product, quantity, paid, offer: offer ?? "", gift: gift ? "yes" : "no", group });
  };
  if (group === "gift") for (let n = between(1, 2); n > 0; n--) add(day(45, 85), "Gift box", between(1, 3), random() < 0.6 ? "F1" : undefined, true);
  if (group === "regular") {
    add(day(1, 20), "Candle", 1);
    for (let n = between(1, 2); n > 0; n--) add(day(35, 85), "Refill", between(1, 2), random() < 0.5 ? "F3" : undefined);
  }
  if (group === "bargain") for (let n = between(3, 4); n > 0; n--) add(day(20, 80), pick(["Candle", "Refill"]), 1, "F2");
  mine.sort((a, b) => a.date.localeCompare(b.date));
  customers.push({ id, city: pick(cities), age: pick(["25-34", "35-44", "45-54", "55+"]), first: mine[0].date });
  orders.push(...mine);
}
orders.sort((a, b) => a.date.localeCompare(b.date) || a.customer.localeCompare(b.customer));

const cell = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replaceAll('"', '""')}"` : String(v));
const save = (name, rows) => writeFileSync(new URL(`../example-data/${name}`, import.meta.url), rows.map((r) => r.map(cell).join(",")).join("\n") + "\n");
save("customers.csv", [["customer_id", "city", "age", "first_order"], ...customers.map((c) => [c.id, c.city, c.age, c.first])]);
save("orders.csv", [["order_id", "customer_id", "date", "product", "quantity", "paid_eur", "offer_id", "gift"], ...orders.map((o, i) => [`B${String(i + 1).padStart(3, "0")}`, o.customer, o.date, o.product, o.quantity, o.paid.toFixed(2), o.offer, o.gift])]);
save("offers.csv", [["offer_id", "offer", "discount_percent", "ad_spend_eur"], ...offers.map((o) => [o.id, o.name, o.discount, o.spend])]);

const round = (n) => Math.round(n * 100) / 100;
const result = (rows, spend) => {
  const paid = rows.reduce((sum, o) => sum + o.paid, 0);
  const profit = paid - rows.reduce((sum, o) => sum + products[o.product][1] * o.quantity, 0);
  return { customers: new Set(rows.map((o) => o.customer)).size, orders: rows.length, paid: round(paid), profit: round(profit), margin: `${round((profit / paid) * 100)}%`, adSpend: spend, afterAds: round(profit - spend), afterAdsPerCustomer: round((profit - spend) / 12) };
};
console.table({ gift: result(orders.filter((o) => o.group === "gift"), 120), regular: result(orders.filter((o) => o.group === "regular"), 60), bargain: result(orders.filter((o) => o.group === "bargain"), 260) });
console.table(Object.fromEntries(Object.entries(products).map(([name, [price, cost]]) => [name, Object.fromEntries([0, 10, 15, 20, 25].map((d) => [`${d}% off`, `${round((1 - cost / (price * (1 - d / 100))) * 100)}%`]))])));
