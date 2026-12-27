import { createSignal, For } from "solid-js";
import { StartBox } from "~/components/StartBox";
import type { Uploads } from "~/uploads";

const columns = [
  ["bakery-1", "dawloom-2", "flowers-2", "bakery-6"],
  ["dawloom-1", "bakery-2", "dawloom-3", "bakery-4"],
  ["bakery-3", "flowers-1", "bakery-5", "dawloom-1"],
];

const examples = [
  { label: "Neighbourhood bakery", text: "I run a small bakery in Galway. Sourdough every morning from 6am, €5 a loaf. People order by WhatsApp." },
  { label: "Flower delivery", text: "Local flower shop in Madrid. Fresh seasonal bouquets for €25, same-day delivery if ordered before 1pm." },
  { label: "Coffee roastery", text: "Small-batch specialty coffee roaster shipping fresh whole beans every Tuesday. Starter bag is €14." },
] as const;

/** The first screen of a new project. */
export function StartScreen(props: { busy: boolean; uploads: Uploads; onSend: (text: string) => void }) {
  const [prefill, setPrefill] = createSignal<{ text: string; seq: number }>();
  let seq = 0;

  return (
    <div class="start-screen relative flex min-h-0 flex-1 overflow-hidden bg-background">
      <div class="start-wall" aria-hidden="true">
        <For each={columns}>{(files) => <div><For each={files}>{(file) => <img src={`/ads/${file}.webp`} alt="" width="900" height="1125" />}</For></div>}</For>
      </div>
      <div class="relative z-10 flex w-full flex-col justify-center gap-6 p-6 max-lg:self-start max-lg:rounded-b-[2rem] max-lg:bg-background/95 max-lg:pt-10 max-lg:pb-7 max-lg:backdrop-blur-md sm:p-12 lg:w-[56%] lg:max-w-[660px]">
        <div>
          <h1 class="text-4xl leading-[1.04] font-medium tracking-[-0.038em] text-balance sm:text-5xl lg:text-[3.5rem]">Show me your business.</h1>
          <p class="mt-3.5 max-w-[40ch] text-[16px] leading-relaxed text-muted-foreground text-pretty">
            Paste your website. No website? Say what you sell, or add product photos and your logo.
          </p>
        </div>
        <StartBox busy={props.busy} uploads={props.uploads} prefill={prefill()} onSend={props.onSend} />
        <div class="flex flex-wrap items-center gap-2">
          <span class="text-xs text-muted-foreground">Try an example:</span>
          <For each={examples}>
            {(item) => (
              <button
                type="button"
                disabled={props.busy}
                class="rounded-full border border-border/80 bg-background/85 px-3 py-1 text-xs font-medium text-muted-foreground transition-colors hover:border-foreground/25 hover:bg-accent hover:text-foreground disabled:pointer-events-none disabled:opacity-50"
                onClick={() => setPrefill({ text: item.text, seq: ++seq })}
              >
                {item.label}
              </button>
            )}
          </For>
        </div>
      </div>
    </div>
  );
}
