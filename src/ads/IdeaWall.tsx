import { For, Show } from "solid-js";
import { CheckIcon } from "~/components/icons";
import type { Ad, AdsState } from "../../agent/lib/ads";
import { AdAtWork, adName, type AnyAd } from "./AdCard";

/** Six sketches. Tap any sketch to attach it to the composer and ask for anything. */
export function IdeaWall(props: {
  state: AdsState;
  working: boolean;
  selectedIds: string[];
  onToggleSelect: (ad: AnyAd) => void;
}) {
  const Sketch = (item: { ad: Ad }) => {
    const on = () => props.selectedIds.includes(item.ad.id);
    return (
      <button
        type="button"
        class="idea group flex flex-col gap-2.5 text-left outline-none"
        aria-pressed={on() ? "true" : "false"}
        aria-label={`${on() ? "Deselect" : "Select"} ${adName(item.ad.id)}: ${item.ad.headline}`}
        onClick={() => props.onToggleSelect(item.ad)}
      >
        <span class="relative block">
          <img
            src={item.ad.image}
            alt={item.ad.headline}
            width="1080"
            height="1350"
            class={[
              "block aspect-4/5 h-auto w-full rounded-2xl bg-muted object-cover ring-1 ring-border/75 ring-offset-3 ring-offset-background transition-all duration-150 group-hover:-translate-y-0.5 group-hover:shadow-md group-focus-visible:ring-3 group-focus-visible:ring-ring",
              { "ring-3 ring-primary shadow-md": on() },
            ]}
          />
          <span
            class={[
              "absolute top-2.5 right-2.5 grid size-8 place-items-center rounded-full border transition-all",
              on()
                ? "border-primary bg-primary text-primary-foreground shadow-sm"
                : "border-white/70 bg-black/35 text-white opacity-0 backdrop-blur-xs group-hover:opacity-100",
            ]}
          >
            <CheckIcon class="size-4" />
          </span>
        </span>
        <span class="text-[14px] leading-snug">
          <span class="font-medium text-foreground">{adName(item.ad.id)}</span>{" "}
          <span class="text-muted-foreground">{item.ad.idea}</span>
        </span>
      </button>
    );
  };
  return (
    <section class="flex scroll-mt-4 flex-col gap-5 pt-2" aria-label="Ideas">
      <div>
        <h2 class="text-3xl font-medium tracking-[-0.032em] text-balance sm:text-4xl">
          {props.working ? "Sketching your ideas" : "Here are six ideas"}
        </h2>
        <p class="mt-1.5 text-[15px] text-muted-foreground">
          {props.working
            ? "Six quick sketches. This takes one or two minutes."
            : "Click any ad to select it in the composer, then ask to finish or change it."}
        </p>
      </div>
      <div class="grid grid-cols-2 gap-4 sm:gap-5 lg:grid-cols-3">
        <For each={props.state.progress} keyed={(p) => p.id}>
          {(progress) => (
            <Show
              when={props.state.ads.find((ad) => ad.id === progress().id)}
              fallback={
                <Show when={!props.state.failed.some((f) => f.id === progress().id) || props.working}>
                  <AdAtWork progress={progress()} working={props.working} />
                </Show>
              }
            >
              {(ad) => <Sketch ad={ad()} />}
            </Show>
          )}
        </For>
      </div>
    </section>
  );
}
