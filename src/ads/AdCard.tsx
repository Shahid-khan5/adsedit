import { createEffect, createSignal, For, Show } from "solid-js";
import { CheckIcon, CopyIcon, DownloadIcon } from "~/components/icons";
import { Badge } from "~/components/ui/badge";
import { Button, buttonVariants } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "~/components/ui/dialog";
import { Spinner } from "~/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/components/ui/tabs";
import type { Ad, AdProgress, AdsState, OldAd } from "../../agent/lib/ads";
import { drawAd } from "./draw-ad";

export type AnyAd = Ad | OldAd;
export const adName = (id: string) => id.replace("ad-", "Ad ");

/** The finished ad. Ads from before ads were code are drawn here once, and then look the same. */
function usePicture(ad: () => AnyAd) {
  const [src, setSrc] = createSignal("");
  createEffect(ad, (now) => {
    if (now.html !== undefined) return void setSrc(now.image);
    let current = true;
    const canvas = document.createElement("canvas");
    drawAd(canvas, now).then(() => current && setSrc(canvas.toDataURL("image/png")), () => {});
    return () => {
      current = false;
    };
  });
  return src;
}

/** One-click copy button with brief checkmark confirmation. */
function CopyButton(props: { text: string; label?: string; class?: string }) {
  const [copied, setCopied] = createSignal(false);
  const copy = () => {
    void navigator.clipboard.writeText(props.text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }, () => {});
  };
  return (
    <Button type="button" variant="ghost" size="sm" aria-label={props.label ?? "Copy"} class={`h-7 gap-1.5 rounded-lg px-2 text-xs text-muted-foreground hover:text-foreground ${props.class ?? ""}`} onClick={copy}>
      <Show when={copied()} fallback={<CopyIcon class="size-3.5" />}><CheckIcon class="size-3.5 text-success" /></Show>
      <span>{copied() ? "Copied" : (props.label ?? "Copy")}</span>
    </Button>
  );
}

/** One ad in the conversation. A click opens it large; the corner toggle selects it in the composer. */
export function AdCard(props: { ad: AnyAd; busy?: boolean; selected?: boolean; onToggleSelect?: ((ad: AnyAd) => void) | undefined; onSay?: ((text: string) => void) | undefined }) {
  const [open, setOpen] = createSignal(false);
  const src = usePicture(() => props.ad);
  const [wish, setWish] = createSignal("");
  const ask = (what: string) => {
    if (!what.trim()) return;
    setOpen(false);
    setWish("");
    props.onSay?.(`${adName(props.ad.id)}: ${what.trim()}`);
  };
  const file = () => `${props.ad.id}-v${props.ad.version}.png`;
  return (
    <figure class="group/ad flex min-w-0 flex-col gap-2" data-ad={props.ad.id}>
      <div class="relative">
        <button
          type="button"
          class={[
            "block w-full overflow-hidden rounded-2xl ring-1 ring-border/75 ring-offset-3 ring-offset-background transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
            { "ring-3 ring-primary shadow-md": props.selected },
          ]}
          aria-label={`Open ${adName(props.ad.id)}: ${props.ad.headline}`}
          onClick={() => setOpen(true)}
        >
          <img src={src() || undefined} alt={props.ad.headline} width="1080" height="1350" class="block aspect-4/5 w-full bg-muted object-cover" />
        </button>
        <div class="absolute top-2.5 right-2.5 flex items-center gap-1.5">
          <Show when={src()}>
            {(href) => (
              <a
                href={href()}
                download={file()}
                aria-label={`Download ${adName(props.ad.id)}`}
                title="Download PNG"
                class="grid size-8 place-items-center rounded-full border border-white/70 bg-black/45 text-white opacity-0 backdrop-blur-xs transition-all group-hover/ad:opacity-100 hover:bg-black/70 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                onClick={(event) => event.stopPropagation()}
              >
                <DownloadIcon class="size-4" />
              </a>
            )}
          </Show>
          <Show when={props.onToggleSelect}>
            {(toggle) => (
              <button
                type="button"
                aria-pressed={props.selected ? "true" : "false"}
                aria-label={`${props.selected ? "Deselect" : "Select"} ${adName(props.ad.id)} in composer`}
                title={props.selected ? "Remove from composer" : "Select in composer"}
                class={[
                  "grid size-8 place-items-center rounded-full border transition-all focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                  props.selected
                    ? "border-primary bg-primary text-primary-foreground shadow-sm"
                    : "border-white/70 bg-black/45 text-white opacity-0 backdrop-blur-xs group-hover/ad:opacity-100 hover:bg-black/70",
                ]}
                onClick={(event) => {
                  event.stopPropagation();
                  toggle()(props.ad);
                }}
              >
                <CheckIcon class="size-4" />
              </button>
            )}
          </Show>
        </div>
      </div>
      <figcaption class="flex items-center justify-between gap-2 text-sm">
        <span class="truncate"><span class="font-medium">{adName(props.ad.id)}</span> <span class="text-muted-foreground">{props.ad.idea}</span></span>
        <Show when={props.ad.version > 1}><Badge variant="secondary">Version {props.ad.version}</Badge></Show>
      </figcaption>
      <Dialog open={open()} onOpenChange={setOpen}>
        <DialogContent class="max-h-[94dvh] overflow-y-auto p-5 sm:max-w-4xl sm:p-8">
          <div class="grid gap-8 md:grid-cols-[minmax(0,1fr)_21rem]">
            {/* As people meet it: between the posts of their friends. */}
            <div class="mx-auto w-full max-w-[400px] self-start overflow-hidden rounded-3xl bg-white text-sm text-[#11141a] ring-1 ring-black/10">
              <p class="px-4 pt-4 pb-3 leading-snug"><span class="block text-[13px] opacity-60">Sponsored</span>{props.ad.text}</p>
              <img src={src() || undefined} alt={props.ad.headline} width="1080" height="1350" class="block h-auto w-full" />
              <p class="flex items-center justify-between gap-3 bg-[#f3f4f6] px-4 py-3 font-medium"><span class="truncate">{props.ad.headline}</span><span class="shrink-0 rounded-md bg-black/10 px-3 py-1.5">{props.ad.button}</span></p>
            </div>
            <div class="flex min-w-0 flex-col gap-5">
              <div>
                <DialogTitle class="text-2xl tracking-tight">{adName(props.ad.id)}</DialogTitle>
                <DialogDescription class="text-base">{props.ad.idea}</DialogDescription>
              </div>
              <Show when={props.onSay && props.ad.html !== undefined}>
                <form class="flex flex-col gap-3" onSubmit={(event) => { event.preventDefault(); ask(wish()); }}>
                  <p class="text-base font-medium">What should be different?</p>
                  <div class="flex flex-wrap gap-2">
                    <For each={["Another photo", "Another headline", "Fewer words", "In another language"]}>
                      {(idea) => <Button type="button" variant="outline" class="rounded-full" disabled={props.busy ?? false} onClick={() => (idea === "In another language" ? setWish("Write it in ") : ask(idea))}>{idea}</Button>}
                    </For>
                  </div>
                  <div class="flex gap-2">
                    <Input aria-label="Your change" placeholder="Or say it your way" value={wish()} onValueChange={(value: string) => setWish(value)} />
                    <Button type="submit" disabled={(props.busy ?? false) || !wish().trim()}>Change it</Button>
                  </div>
                </form>
              </Show>
              <Tabs defaultValue="text" class="min-w-0">
                <TabsList>
                  <TabsTrigger value="text">Text</TabsTrigger>
                  <Show when={props.ad.html}><TabsTrigger value="code">Code</TabsTrigger></Show>
                </TabsList>
                <TabsContent value="text">
                  <dl class="grid gap-3.5 pt-2">
                    <div class="rounded-xl border border-border/70 bg-card/60 p-3">
                      <div class="flex items-center justify-between gap-2">
                        <dt class="text-xs font-medium text-muted-foreground">Text above the ad</dt>
                        <CopyButton text={props.ad.text} />
                      </div>
                      <dd class="mt-1 text-sm leading-relaxed">{props.ad.text}</dd>
                    </div>
                    <div class="rounded-xl border border-border/70 bg-card/60 p-3">
                      <div class="flex items-center justify-between gap-2">
                        <dt class="text-xs font-medium text-muted-foreground">Headline</dt>
                        <CopyButton text={props.ad.headline} />
                      </div>
                      <dd class="mt-1 text-sm font-medium">{props.ad.headline}</dd>
                    </div>
                    <div class="rounded-xl border border-border/70 bg-card/60 p-3">
                      <div class="flex items-center justify-between gap-2">
                        <dt class="text-xs font-medium text-muted-foreground">Button</dt>
                        <CopyButton text={props.ad.button} />
                      </div>
                      <dd class="mt-1 text-sm">{props.ad.button}</dd>
                    </div>
                  </dl>
                </TabsContent>
                <TabsContent value="code">
                  <pre class="mt-2 max-h-[45dvh] overflow-auto rounded-lg bg-muted p-3 text-xs whitespace-pre-wrap wrap-anywhere"><code>{props.ad.html}</code></pre>
                </TabsContent>
              </Tabs>
              <Show when={props.ad.html !== undefined && (props.ad as Ad).photos?.length ? (props.ad as Ad).photos : undefined}>
                {(photos) => (
                  <p class="text-sm text-muted-foreground">
                    <For each={photos()}>{(photo) => <>Photo by <a class="underline underline-offset-4" href={photo.url} target="_blank" rel="noopener noreferrer">{photo.by} on Pexels</a>. </>}</For>
                  </p>
                )}
              </Show>
              <div class="mt-auto flex flex-wrap gap-2">
                <CopyButton
                  text={`${props.ad.text}\n\nHeadline: ${props.ad.headline}\nButton: ${props.ad.button}`}
                  label="Copy all text"
                  class="h-10 border border-border bg-background px-3.5 text-sm font-medium text-foreground hover:bg-accent"
                />
                <a href={src()} download={file()} class={buttonVariants({ class: "flex-1 rounded-xl" })}><DownloadIcon /> Download</a>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </figure>
  );
}

/** A designer at work: the latest draft, and what it did so far. */
export function AdAtWork(props: { progress: AdProgress; working: boolean }) {
  return (
    <figure class="flex min-w-0 flex-col gap-2">
      <div class="relative aspect-4/5 overflow-hidden rounded-xl bg-muted ring-1 ring-foreground/10">
        <Show when={props.progress.draft}>{(draft) => <img src={draft()} alt="Draft" class="size-full object-cover" />}</Show>
        <ol class={["absolute inset-x-0 bottom-0 flex flex-col gap-1 p-3 text-xs", props.progress.draft ? "border-t bg-background/95" : "top-0 justify-center"]} aria-live="polite">
          <For each={props.progress.steps.slice(props.progress.draft ? -2 : -5)}>
            {(step, i) => {
              const now = () => i() === Math.min(props.progress.steps.length, props.progress.draft ? 2 : 5) - 1;
              return (
                <li class={["flex items-center gap-2", now() ? "font-medium" : "text-muted-foreground"]}>
                  <Show when={now() && props.working} fallback={<CheckIcon class="size-3.5" />}><Spinner class="size-3.5" /></Show>
                  {step}
                </li>
              );
            }}
          </For>
          <Show when={!props.working}><li>Not finished</li></Show>
        </ol>
      </div>
      <figcaption class="truncate text-sm"><span class="font-medium">{adName(props.progress.id)}</span> <span class="text-muted-foreground">{props.progress.idea}</span></figcaption>
    </figure>
  );
}

/** The ads of one step: finished ones, and the ones still being made. */
export function AdsBoard(props: {
  state: AdsState;
  working: boolean;
  busy: boolean;
  selectedIds: string[];
  onToggleSelect: (ad: AnyAd) => void;
  onSay: (text: string) => void;
}) {
  const ids = () => [...new Set([...props.state.progress.map((p) => p.id), ...props.state.ads.map((ad) => ad.id)])].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  return (
    <div class={["grid gap-4 pt-1", ids().length > 1 ? "grid-cols-2 sm:grid-cols-3" : "max-w-xs"]}>
      <For each={ids()}>
        {(id) => (
          <Show
            when={props.state.ads.find((ad) => ad.id === id)}
            fallback={
              <Show when={props.state.progress.find((p) => p.id === id)}>
                {(progress) => <AdAtWork progress={progress()} working={props.working && !props.state.failed.some((f) => f.id === id)} />}
              </Show>
            }
          >
            {(ad) => <AdCard ad={ad()} busy={props.busy} selected={props.selectedIds.includes(ad().id)} onToggleSelect={props.onToggleSelect} onSay={props.onSay} />}
          </Show>
        )}
      </For>
    </div>
  );
}
