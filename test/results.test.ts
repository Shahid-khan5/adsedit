import assert from "node:assert/strict";
import { test } from "node:test";
import { advise, csvCells, exampleResults, findAd, guessLimit, rates, readNumber, readReport, resultsSchema, total, weakSpot, type Row } from "../agent/lib/results.ts";

const money = (n: number) => `€${n.toFixed(2)}`;
const row = (r: Partial<Row>): Row => ({ name: "Ad 1", spend: 0, shown: 0, clicks: 0, sales: 0, earned: null, ...r });

test("reads CSV with quotes, and other signs between the cells", () => {
  assert.deepEqual(csvCells('\uFEFFa,b\r\n"x, ""y""\nz",2\n\n'), [["a", "b"], ['x, "y"\nz', "2"]]);
  assert.deepEqual(csvCells("a;b\n1,5;2"), [["a", "b"], ["1,5", "2"]]);
});

test("reads numbers the way different countries write them", () => {
  for (const [text, n] of [["1,234.56", 1234.56], ["1.234,56", 1234.56], ["12,5", 12.5], ["12.5", 12.5], ["1,234", 1234], ["1.234.567", 1234567], ["0,125", 0.125], ["€ 9", 9], ["", 0], ["-", 0]] as const) assert.equal(readNumber(text), n, text);
});

test("reads a Meta report, adds up days and skips the totals line", () => {
  const { currency, rows } = readReport(
    "Reporting starts,Ad name,Amount spent (GBP),Impressions,Link clicks,Results,Purchases,Purchases conversion value\n2027-01-01,Ad 1,10.50,1000,20,99,1,39\n2027-01-02,Ad 1,9.50,1000,10,99,2,78\n2027-01-01,Ad 2,5,500,5,99,,\n,,25,2500,35,297,3,117",
  );
  assert.equal(currency, "GBP");
  assert.deepEqual(rows, [{ name: "Ad 1", spend: 20, shown: 2000, clicks: 30, sales: 3, earned: 117 }, { name: "Ad 2", spend: 5, shown: 500, clicks: 5, sales: 0, earned: 0 }]);
});

test("reads a Spanish report, and says which columns are missing", () => {
  const { currency, rows } = readReport("Nombre del anuncio;Importe gastado (EUR);Impresiones;Clics en el enlace;Compras\nRamo;1.234,50;10.000;100;4");
  assert.deepEqual([currency, rows[0]], ["EUR", { name: "Ramo", spend: 1234.5, shown: 10000, clicks: 100, sales: 4, earned: null }]);
  assert.throws(() => readReport("Ad name,Impressions\nA,1"), /Amount spent, Link clicks, Purchases/);
  assert.throws(() => readReport("hello"), /no lines/);
});

test("gives the right advice at each edge", () => {
  const say = (r: Partial<Row>) => advise(row(r), 10, money).say;
  assert.equal(say({ spend: 29.99 }), "early");
  assert.equal(say({ spend: 30 }), "stop");
  assert.equal(say({ spend: 20, sales: 2 }), "early");
  assert.equal(say({ spend: 90, sales: 2 }), "stop");
  assert.equal(say({ spend: 30, sales: 3 }), "keep");
  assert.equal(say({ spend: 39, sales: 3 }), "watch");
  assert.equal(say({ spend: 39.3, sales: 3 }), "stop");
  assert.equal(say({}), "early");
});

test("calculates rates, and never divides by zero", () => {
  assert.deepEqual(rates(row({ spend: 50, shown: 10_000, clicks: 100, sales: 5, earned: 200 })), { perSale: 10, perClick: 0.5, perThousand: 5, clicked: 0.01, bought: 0.05, back: 4 });
  assert.deepEqual(rates(row({})), { perSale: null, perClick: null, perThousand: null, clicked: null, bought: null, back: null });
  assert.equal(guessLimit([row({ sales: 4, earned: 160 })]), 12);
  assert.equal(guessLimit([row({ sales: 4 })]), null);
});

test("the example shows one ad that sells, one to stop and one that is too new", () => {
  const example = exampleResults(["Ad 1", "Ad 2", "Ad 3"]);
  assert.ok(resultsSchema.safeParse(example).success);
  assert.deepEqual(example.rows.map((r) => advise(r, example.most!, money).say), ["keep", "stop", "early"]);
  assert.match(weakSpot(example.rows[1]!, example.rows) ?? "", /do not buy/);
  assert.equal(total(example.rows).sales, 14);
});

test("finds the ad a line is about", () => {
  const ads = [{ id: "ad-1", headline: "Fresh at 6am" }, { id: "ad-12", headline: "Warm loaf" }];
  assert.equal(findAd("ad-12-v3.png", ads)?.id, "ad-12");
  assert.equal(findAd("Ad 1", ads)?.id, "ad-1");
  assert.equal(findAd("Spring / warm loaf", ads)?.id, "ad-12");
  assert.equal(findAd("Something else", ads), undefined);
});
