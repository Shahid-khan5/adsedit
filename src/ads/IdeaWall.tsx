import { For, Show } from "solid-js";
import type { AdsState } from "../../agent/lib/ads";
import { AdAtWork, AdCard, type AnyAd } from "./AdCard";

/** Ready-to-download ads (1 to 9). Click any ad to preview, copy text, or download; select it to ask for changes. */
export function IdeaWall(props: {
  state: AdsState;
  working: boolean;
  busy: boolean;
  selectedIds: string[];
  onToggleSelect: (ad: AnyAd) => void;
  onSay: (text: string) => void;
}) {
  const count = () => props.state.progress.length;
  const gridClass = () =>
    count() <= 1
      ? "grid max-w-sm grid-cols-1 gap-4"
      : count() === 2
        ? "grid max-w-2xl grid-cols-2 gap-4 sm:gap-5"
        : "grid grid-cols-2 gap-4 sm:gap-5 lg:grid-cols-3";

  return (
    <section class="flex scroll-mt-4 flex-col gap-5 pt-2" aria-label="Ads">
      <div>
        <h2 class="text-3xl font-medium tracking-[-0.032em] text-balance sm:text-4xl">
          {props.working
            ? count() === 1 ? "Making your ad" : "Making your ads"
            : count() === 1 ? "Your ad is ready" : "Your ads are ready"}
        </h2>
        <p class="mt-1.5 text-[15px] text-muted-foreground">
          {props.working
            ? count() === 1
              ? "Creating your ad. This takes about a minute."
              : `Creating ${count()} ads in parallel. This takes one or two minutes.`
            : "Click any ad to preview, copy the text, or download. Select one to ask for changes."}
        </p>
      </div>
      <div class={gridClass()}>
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
              {(ad) => (
                <AdCard
                  ad={ad()}
                  busy={props.busy}
                  selected={props.selectedIds.includes(ad().id)}
                  onToggleSelect={props.onToggleSelect}
                  onSay={props.onSay}
                />
              )}
            </Show>
          )}
        </For>
      </div>
    </section>
  );
}
