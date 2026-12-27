import { createSignal, For, Show, untrack } from "solid-js";
import { CheckIcon, ClockIcon, EyeIcon, XIcon } from "~/components/icons";
import { Alert, AlertDescription, AlertTitle } from "~/components/ui/alert";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "~/components/ui/empty";
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from "~/components/ui/input-group";
import { DataTable, Stat, toneClass } from "~/tool-ui/generated";
import { advise, exampleResults, findAd, guessLimit, rates, readNumber, readReport, ReportProblem, total, weakSpot, type Advice, type Results, type Row } from "../agent/lib/results";
import type { SavedProject } from "../agent/lib/store";
import { saveResults } from "./chats";

const says = {
  keep: { text: "Keep", tone: "good", icon: CheckIcon },
  watch: { text: "Watch", tone: "warning", icon: EyeIcon },
  stop: { text: "Stop", tone: "bad", icon: XIcon },
  early: { text: "Too early", tone: "neutral", icon: ClockIcon },
} as const;

const list = (names: string[]) => (names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);
/** A number of people, and their share of the step before. */
const step = (n: number, share: number | null) => (n && share !== null ? `${count(n)} (${(share * 100).toFixed(share < 0.1 ? 1 : 0)}%)` : count(n));
const count = (n: number) => Math.round(n).toLocaleString("en");

/** How the ads of one project did, and what to do next. All numbers come from agent/lib/results.ts. */
export function ResultsPage(props: { project: SavedProject; canChat: boolean; onAsk: (text: string) => void; onSaved: () => void }) {
  const [results, setResults] = createSignal<Results | null>(untrack(() => props.project.results));
  const [problem, setProblem] = createSignal("");
  let picker!: HTMLInputElement;

  const keep = async (next: Results | null) => {
    setProblem("");
    setResults(next);
    if (await saveResults(untrack(() => props.project.id), next)) props.onSaved();
    else setProblem("The results were not saved. Check your internet and try again.");
  };
  const upload = async (file: File | undefined) => {
    if (!file) return;
    try {
      if (file.size > 5_000_000) throw new ReportProblem("This file is bigger than 5 MB.");
      if (/\.xlsx?$/i.test(file.name)) throw new ReportProblem("This is an Excel file. In Meta, choose .csv when you export.");
      const report = readReport(await file.text());
      await keep({ ...report, example: false, most: guessLimit(report.rows) });
    } catch (error) {
      setProblem(error instanceof ReportProblem ? error.message : "I cannot read this file.");
    }
  };
  const example = () => void keep(exampleResults(props.project.ads.map((ad) => Number(ad.id.slice(3))).sort((a, b) => a - b).map((n) => `Ad ${n}`)));

  return (
    <div class="flex-1 overflow-y-auto" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); void upload(event.dataTransfer?.files[0]); }}>
      <input ref={picker} type="file" accept=".csv,text/csv" hidden aria-label="Meta report" onChange={(event) => { void upload(event.currentTarget.files?.[0]); event.currentTarget.value = ""; }} />
      <div class="mx-auto flex w-full max-w-4xl flex-col gap-10 px-4 pt-6 pb-20 sm:px-6">
        <Show when={problem()}><Alert variant="destructive"><AlertTitle>That did not work</AlertTitle><AlertDescription>{problem()}</AlertDescription></Alert></Show>
        <Show
          when={results()}
          fallback={
            <Empty class="min-h-[60vh]">
              <EmptyHeader class="max-w-md">
                <EmptyTitle class="text-2xl font-semibold tracking-tight">See which ad sells</EmptyTitle>
                <EmptyDescription class="text-base">Add the report from Meta. You see which ads to keep, which to stop, and why.</EmptyDescription>
              </EmptyHeader>
              <EmptyContent class="max-w-md">
                <div class="flex flex-wrap justify-center gap-2">
                  <Button size="lg" onClick={() => picker.click()}>Add a Meta report</Button>
                  <Show when={props.project.ads.length}><Button size="lg" variant="outline" onClick={example}>Show me an example</Button></Show>
                </div>
                <p class="text-sm text-muted-foreground">In Meta Ads Manager, open the Ads tab. Choose Export, then .csv. The columns you need are Ad name, Amount spent, Impressions, Link clicks and Purchases.</p>
              </EmptyContent>
            </Empty>
          }
        >
          {(now) => <Report {...props} results={now()} onChange={(next) => void keep(next)} onUpload={() => picker.click()} />}
        </Show>
      </div>
    </div>
  );
}

function Report(props: { project: SavedProject; canChat: boolean; onAsk: (text: string) => void; results: Results; onChange: (next: Results | null) => void; onUpload: () => void }) {
  const rows = () => props.results.rows;
  const whole = (n: number) => new Intl.NumberFormat("en", { style: "currency", currency: props.results.currency, maximumFractionDigits: n >= 1000 ? 0 : 2 }).format(n);
  const money = (n: number | null) => (n === null ? "-" : whole(n));
  const sum = () => total(rows());
  const advice = (row: Row): Advice | undefined => (props.results.most === null ? undefined : advise(row, props.results.most, whole));
  const named = (row: Row) => {
    const ad = findAd(row.name, props.project.ads);
    return ad ? { ad, name: `Ad ${ad.id.slice(3)}` } : { ad: undefined, name: row.name };
  };
  const with_ = (say: Advice["say"]) => rows().filter((row) => advice(row)?.say === say).map((row) => named(row).name);
  const headline = () => {
    if (props.results.most === null) return "What can one sale cost you?";
    const parts = [with_("keep").length && `Keep ${list(with_("keep"))}.`, with_("stop").length && `Stop ${list(with_("stop"))}.`].filter(Boolean);
    return parts.join(" ") || (with_("watch").length ? `Watch ${list(with_("watch"))}.` : "It is too early to say.");
  };
  // What the person is typing. It counts when they press Enter or leave the box.
  const [typed, setTyped] = createSignal<string>();
  const setMost = () => {
    const most = readNumber(typed() ?? "");
    setTyped(undefined);
    if (most > 0 && most <= 1e6 && most !== props.results.most) props.onChange({ ...props.results, most });
  };
  const largest = () => Math.max(1, ...rows().flatMap((row) => [row.spend, row.earned ?? 0]));
  const sign = () => new Intl.NumberFormat("en", { style: "currency", currency: props.results.currency }).formatToParts(0).find((p) => p.type === "currency")!.value;

  // No numbers in these messages: the ad maker treats numbers from the person as facts for an ad.
  const next = (row: Row): { button: string; text: string } | undefined => {
    const say = advice(row)?.say;
    const { ad, name } = named(row);
    if (!ad) return undefined;
    const start = props.results.example ? `Let us say ${name}` : name;
    if (say === "keep") return { button: "Make more like this", text: `${start} sells best. Make 2 new ads with the same reason to buy, but show it in a different way.` };
    if (say === "stop") return { button: "Make a new ad instead", text: `${start} does not sell. Make 1 new ad to replace it, with a different reason to buy.` };
    return undefined;
  };

  return (
    <>
      <Show when={props.results.example}>
        <Alert>
          <AlertTitle>Example numbers</AlertTitle>
          <AlertDescription>These are made up to show you the page. Your ads did not run.</AlertDescription>
        </Alert>
      </Show>

      <section class="flex flex-col gap-6">
        <div class="flex flex-wrap items-start justify-between gap-x-8 gap-y-4">
          <h1 class="max-w-[22ch] text-3xl font-semibold tracking-tight text-balance sm:text-4xl">{headline()}</h1>
          <div class="flex gap-2">
            <Button variant="outline" onClick={props.onUpload}>{props.results.example ? "Add a Meta report" : "Add a new report"}</Button>
            <Button variant="ghost" onClick={() => props.onChange(null)}>Clear</Button>
          </div>
        </div>
        <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat p={{ label: "Spent", value: money(sum().spend) }} />
          <Stat p={{ label: "Sales", value: count(sum().sales) }} />
          <Stat p={{ label: "Cost of one sale", value: money(rates(sum()).perSale) }} />
          <Stat p={{ label: `Back for each ${sign()}1`, value: money(rates(sum()).back) }} />
        </div>
        <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
          <label for="most" class="font-medium">The most you can pay for one sale</label>
          <InputGroup class="w-32">
            <InputGroupAddon><InputGroupText>{sign()}</InputGroupText></InputGroupAddon>
            <InputGroupInput id="most" inputmode="decimal" value={typed() ?? String(props.results.most ?? "")} onValueChange={(value: string) => setTyped(value)} onBlur={setMost} onKeyDown={(event: KeyboardEvent) => event.key === "Enter" && setMost()} />
          </InputGroup>
          <p class="basis-full text-sm text-muted-foreground">Use your profit on one sale before ads. {props.results.most === null ? "The advice starts when you fill this in." : !props.results.example && props.results.most === guessLimit(rows()) ? "We started with 30% of your average sale. Change it if that is wrong." : ""}</p>
        </div>
      </section>

      <section>
        <h2 class="text-xl font-semibold tracking-tight">Your ads</h2>
        <ul class="mt-2 divide-y">
          <For each={rows()} keyed={(row) => row.name}>
            {(row) => (
              <li class="flex gap-4 py-5 sm:gap-5">
                <Show when={named(row()).ad?.html !== undefined && named(row()).ad} fallback={<div class="aspect-4/5 w-20 shrink-0 self-start rounded-lg bg-muted sm:w-24" />}>
                  {(ad) => <img src={ad().image} alt={ad().headline} class="aspect-4/5 w-20 shrink-0 self-start rounded-lg object-cover ring-1 ring-foreground/10 sm:w-24" />}
                </Show>
                <div class="flex min-w-0 flex-1 flex-col gap-1.5">
                  <div class="flex flex-wrap items-center gap-2">
                    <h3 class="min-w-0 truncate font-medium">{named(row()).name}</h3>
                    <Show when={advice(row())}>
                      {(found) => {
                        const look = () => says[found().say];
                        return <Badge class={toneClass[look().tone]}>{look().icon({})} {look().text}</Badge>;
                      }}
                    </Show>
                  </div>
                  <Show when={advice(row())}>{(found) => <p>{found().why}</p>}</Show>
                  <Show when={weakSpot(row(), rows())}>{(why) => <p class="text-muted-foreground">{why()}</p>}</Show>
                  <p class="text-sm text-muted-foreground tabular-nums">{money(row().spend)} spent, {count(row().clicks)} clicks, {row().sales === 1 ? "1 sale" : `${count(row().sales)} sales`}</p>
                  <Show when={props.canChat && next(row())}>
                    {(idea) => <Button variant="outline" class="mt-1.5 self-start" onClick={() => props.onAsk(idea().text)}>{idea().button}</Button>}
                  </Show>
                </div>
              </li>
            )}
          </For>
        </ul>
      </section>

      <Show when={sum().earned !== null}>
        <section>
          <h2 class="text-xl font-semibold tracking-tight">Money in, money out</h2>
          <ul class="mt-2 flex gap-5 text-sm text-muted-foreground" aria-hidden="true">
            <li class="flex items-center gap-2"><span class="size-2.5 rounded-xs bg-[#7c828c]" />Spent on the ad</li>
            <li class="flex items-center gap-2"><span class="size-2.5 rounded-xs bg-primary" />Sales from the ad</li>
          </ul>
          <ul class="mt-5 flex flex-col gap-5">
            <For each={rows()} keyed={(row) => row.name}>
              {(row) => (
                <li class="grid grid-cols-[5.5rem_1fr] items-center gap-3 sm:grid-cols-[8rem_1fr]">
                  <span class="truncate text-sm">{named(row()).name}</span>
                  <div class="flex flex-col gap-0.5 border-l text-sm tabular-nums">
                    <Bar size={row().spend / largest()} label={money(row().spend)} name="Spent" class="bg-[#7c828c]" />
                    <Bar size={(row().earned ?? 0) / largest()} label={money(row().earned)} name="Sales" class="bg-primary" />
                  </div>
                </li>
              )}
            </For>
          </ul>
        </section>
      </Show>

      <section class="min-w-0">
        <h2 class="text-xl font-semibold tracking-tight">Where people leave</h2>
        <p class="mt-1 text-muted-foreground">From seeing the ad, to a click, to a sale.</p>
        <div class="mt-3 text-sm">
          <DataTable p={{
            columns: ["Ad", "Saw it", "Clicked", "Bought", "Cost of a click", "Cost of 1,000 views"],
            rows: rows().map((row) => {
              const r = rates(row);
              return [named(row).name.replace(/^Ad (?=\d)/, "Ad\u00a0"), count(row.shown), step(row.clicks, r.clicked), step(row.sales, r.bought), money(r.perClick), money(r.perThousand)];
            }),
          }} />
        </div>
      </section>
    </>
  );
}

function Bar(props: { size: number; label: string; name: string; class: string }) {
  return (
    <div class="flex items-center gap-2">
      <div class={["h-4 rounded-r-sm", props.class]} style={{ width: `calc((100% - 5.5rem) * ${props.size})`, "min-width": props.size > 0 ? "2px" : "0" }} />
      <span><span class="sr-only">{props.name}: </span>{props.label}</span>
    </div>
  );
}
