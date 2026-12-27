import { z } from "zod";

// Everything on the results page is calculated here, by code. No model sees or writes these numbers.
const amount = z.number().min(0).max(1e9);
export const rowSchema = z.object({ name: z.string().min(1).max(120), spend: amount, shown: amount, clicks: amount, sales: amount, earned: amount.nullable() });
export const resultsSchema = z.object({
  example: z.boolean(),
  currency: z.string().regex(/^[A-Z]{3}$/),
  /** The most the owner can pay for one sale. null: not known yet. */
  most: z.number().positive().max(1e6).nullable(),
  rows: z.array(rowSchema).min(1).max(40),
});
export type Row = z.infer<typeof rowSchema>;
export type Results = z.infer<typeof resultsSchema>;

/** Splits CSV text into cells. Understands quotes, and commas, semicolons or tabs between the cells. */
export function csvCells(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, "");
  const first = clean.split("\n", 1)[0]!.replace(/"[^"]*"/g, "");
  const between = [",", ";", "\t"].sort((a, b) => first.split(b).length - first.split(a).length)[0];
  const lines: string[][] = [];
  let line: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i <= clean.length; i++) {
    const c = clean[i];
    if (quoted && c !== undefined) {
      if (c !== '"') cell += c;
      else if (clean[i + 1] === '"') cell += clean[++i];
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === between || c === "\n" || c === undefined) {
      line.push(cell.trim());
      cell = "";
      if (c !== between) {
        if (line.some(Boolean)) lines.push(line);
        line = [];
      }
    } else if (c !== "\r") cell += c;
  }
  return lines;
}

/** Reads 1,234.56 and 1.234,56 and 12 €. */
export function readNumber(text: string): number {
  let s = text.replace(/[^\d.,-]/g, "");
  if (!s) return 0;
  const [dot, comma] = [s.lastIndexOf("."), s.lastIndexOf(",")];
  if (dot >= 0 && comma >= 0) s = dot > comma ? s.replaceAll(",", "") : s.replaceAll(".", "").replace(",", ".");
  // One kind of sign only: three digits after each one means thousands.
  else if (/^-?\d{1,3}([.,]\d{3})+$/.test(s) && !/^-?0/.test(s)) s = s.replace(/[.,]/g, "");
  else s = s.replace(",", ".");
  const n = Number(s);
  return Number.isFinite(n) ? Math.max(0, n) : 0;
}

// Column names from Meta's export, in English, Spanish, French, German, Italian and Portuguese.
const columns = {
  name: [/^ad name$/, /^nombre del anuncio$/, /^nom de la publicit/, /^anzeigenname$/, /^nome (dell.inserzione|do an[uú]ncio)$/, /^(ad|name|anuncio)$/],
  spend: [/^amount spent/, /^importe gastado/, /^montant d[ée]pens/, /^ausgegebener betrag/, /^importo speso/, /^(valor|montante) (gasto|usado)/, /^(spend|spent|cost)$/],
  shown: [/^impressions$/, /^impresiones$/, /^impressionen$/, /^impression$/, /^impress[õo]es$/, /^visualizzazioni$/],
  clicks: [/^link clicks$/, /^clics en el enlace$/, /^clics sur (un|le) lien$/, /^link-klicks$/, /^clic sul link$/, /^cliques n[oa] link/, /^clicks( \(all\))?$/, /^clics( \(todos\))?$/],
  sales: [/^(website )?purchases$/, /^compras( en el sitio web)?$/, /^achats/, /^k[äa]ufe/, /^acquisti/, /^sales$/, /^results?$/, /^resultados?$/, /^r[ée]sultats?$/, /^ergebnisse$/, /^risultati$/],
  earned: [/^(website )?purchases? conversion value$/, /^valor de conversi[óo]n de compras?/, /^valeur de conversion des achats/, /^conversion-wert/, /^valore di conversione/, /^valor de convers[ãa]o/, /^(revenue|earned)$/],
} as const;

export class ReportProblem extends Error {}

/** Reads an ad report. Several lines for one ad, such as one per day, are added up. */
export function readReport(text: string): Pick<Results, "currency" | "rows"> {
  const [head, ...lines] = csvCells(text);
  if (!head || !lines.length) throw new ReportProblem("This file has no lines I can read. Export it from Meta as .csv.");
  const names = head.map((h) => h.normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim());
  // The first pattern is the best one, so an exact "Purchases" wins from "Results".
  const at = (key: keyof typeof columns) => {
    for (const pattern of columns[key]) {
      const i = names.findIndex((n) => pattern.test(n));
      if (i >= 0) return i;
    }
    return -1;
  };
  const where = { name: at("name"), spend: at("spend"), shown: at("shown"), clicks: at("clicks"), sales: at("sales"), earned: at("earned") };
  const words = { name: "Ad name", spend: "Amount spent", shown: "Impressions", clicks: "Link clicks", sales: "Purchases" };
  const missing = (Object.keys(words) as (keyof typeof words)[]).filter((key) => where[key] < 0).map((key) => words[key]);
  if (missing.length) throw new ReportProblem(`I cannot find ${missing.length === 1 ? "this column" : "these columns"}: ${missing.join(", ")}. Add ${missing.length === 1 ? "it" : "them"} in Meta and export again.`);
  const found = new Map<string, Row>();
  for (const line of lines) {
    const name = line[where.name]?.slice(0, 120);
    // Meta adds a line with totals. It has no ad name.
    if (!name) continue;
    const row = found.get(name) ?? { name, spend: 0, shown: 0, clicks: 0, sales: 0, earned: where.earned < 0 ? null : 0 };
    for (const key of ["spend", "shown", "clicks", "sales"] as const) row[key] += readNumber(line[where[key]] ?? "");
    if (row.earned !== null) row.earned += readNumber(line[where.earned] ?? "");
    found.set(name, row);
  }
  if (!found.size) throw new ReportProblem("I found no ads in this file. Export the Ads tab, not the Campaigns tab.");
  const currency = /\b([A-Z]{3})\b/.exec(head[where.spend]!.replace(/^[^(]*/, ""))?.[1] ?? "EUR";
  return { currency, rows: [...found.values()].sort((a, b) => b.spend - a.spend).slice(0, 40) };
}

const per = (a: number, b: number) => (b > 0 ? a / b : null);
export const rates = (row: Omit<Row, "name">) => ({
  perSale: per(row.spend, row.sales),
  perClick: per(row.spend, row.clicks),
  perThousand: per(row.spend * 1000, row.shown),
  clicked: per(row.clicks, row.shown),
  bought: per(row.sales, row.clicks),
  back: row.earned === null ? null : per(row.earned, row.spend),
});

export const total = (rows: Row[]): Omit<Row, "name"> => ({
  spend: rows.reduce((n, r) => n + r.spend, 0),
  shown: rows.reduce((n, r) => n + r.shown, 0),
  clicks: rows.reduce((n, r) => n + r.clicks, 0),
  sales: rows.reduce((n, r) => n + r.sales, 0),
  earned: rows.some((r) => r.earned === null) ? null : rows.reduce((n, r) => n + (r.earned ?? 0), 0),
});

export type Advice = { say: "keep" | "watch" | "stop" | "early"; why: string };
/** An ad that sells at the limit gets no sale in this many limits of spending only about 1 time in 20. So it is not just bad luck. */
const patience = 3;
const enoughSales = 3;

/** Keep, watch, stop, or too early to say. */
export function advise(row: Row, most: number, money: (n: number) => string): Advice {
  const cost = rates(row).perSale;
  if (cost === null)
    return row.spend >= most * patience
      ? { say: "stop", why: `It spent ${money(row.spend)} and sold nothing. An ad that works would most likely have sold by now.` }
      : { say: "early", why: `No sale yet. Wait until it has spent ${money(most * patience)} before you decide.` };
  if (row.sales < enoughSales) {
    if (row.spend >= most * patience * row.sales * 1.5) return { say: "stop", why: `One sale costs ${money(cost)}. That is far above your limit of ${money(most)}.` };
    return { say: "early", why: `Only ${row.sales === 1 ? "1 sale" : `${row.sales} sales`} so far. That can still be luck, so wait for ${enoughSales}.` };
  }
  if (cost <= most) return { say: "keep", why: `One sale costs ${money(cost)}. Your limit is ${money(most)}.` };
  return cost <= most * 1.3
    ? { say: "watch", why: `One sale costs ${money(cost)}, a little above your limit of ${money(most)}.` }
    : { say: "stop", why: `One sale costs ${money(cost)}. That is too far above your limit of ${money(most)}.` };
}

/** Where this ad loses people, compared with the other ads. Nothing when there is too little to compare. */
export function weakSpot(row: Row, rows: Row[]): string | undefined {
  const rest = total(rows.filter((r) => r !== row));
  const [mine, others] = [rates(row), rates(rest)];
  if (row.shown < 1000 || rest.shown < 1000 || mine.clicked === null || others.clicked === null) return undefined;
  if (mine.clicked < others.clicked * 0.6) return "Fewer people click it than your other ads. The picture or headline may not stop them.";
  if (row.clicks >= 50 && rest.sales >= enoughSales && others.bought && (mine.bought ?? 0) < others.bought * 0.5)
    return "People click, but they do not buy. The page may not match what the ad promises.";
  return undefined;
}

/** A first guess for the limit: 30% of an average sale. */
export const guessLimit = (rows: Row[]) => {
  const { earned, sales } = total(rows);
  return earned && sales ? Math.max(1, Math.round((earned / sales) * 0.3)) : null;
};

/** Made-up numbers, so a person can see the page before they run ads. One ad sells, one does not, one is too new. */
export function exampleResults(names: string[]): Results {
  const kinds: Omit<Row, "name">[] = [
    { spend: 118.4, shown: 14_820, clicks: 312, sales: 14, earned: 546 },
    { spend: 64.9, shown: 9_310, clicks: 141, sales: 0, earned: 0 },
    { spend: 21.75, shown: 3_140, clicks: 38, sales: 0, earned: 0 },
    { spend: 52.3, shown: 7_060, clicks: 120, sales: 4, earned: 156 },
  ];
  return { example: true, currency: "EUR", most: 12, rows: names.slice(0, 4).map((name, i) => ({ name, ...kinds[i]! })) };
}

/** Finds the ad a report line is about, by "Ad 2", its file name or its headline. */
export function findAd<T extends { id: string; headline: string }>(name: string, ads: T[]): T | undefined {
  const plain = (s: string) => s.toLowerCase().normalize("NFKC").trim();
  const number = /\bad[ _-]?(\d{1,3})\b/i.exec(name)?.[1];
  return ads.find((ad) => ad.id === `ad-${Number(number)}`) ?? ads.find((ad) => plain(name).includes(plain(ad.headline)));
}
