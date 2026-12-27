import type { JSX } from "@solidjs/web";
import { For, Show, untrack, type Accessor } from "solid-js";
import { adName, type AnyAd } from "~/ads/AdCard";
import { AddedFiles, AddFiles, FileDrop, SentFiles, takesPaste } from "~/components/Files";
import { ArrowUpIcon, StopIcon, XIcon } from "~/components/icons";
import { Bubble, BubbleContent } from "~/components/ui/bubble";
import { Button } from "~/components/ui/button";
import { Message, MessageContent } from "~/components/ui/message";
import { MessageScroller, MessageScrollerButton, MessageScrollerContent, MessageScrollerItem, MessageScrollerViewport } from "~/components/ui/message-scroller";
import { cn } from "~/lib/utils";

import type { Uploads } from "~/uploads";
import { splitFiles } from "../agent/lib/files";

export { MessageScrollerItem as Turn };

/** The scrolling conversation. It follows new messages, and stops when the person scrolls up. */
export function Thread(props: { children: JSX.Element }) {
  return (
    <MessageScroller class="flex-1">
      <MessageScrollerViewport role="region" aria-label="Messages">
        <MessageScrollerContent role="log" aria-relevant="additions" class="mx-auto w-full max-w-3xl gap-6 px-4 pt-6 pb-10 sm:px-6">
          {props.children}
        </MessageScrollerContent>
      </MessageScrollerViewport>
      <MessageScrollerButton class="rounded-full shadow-md" />
    </MessageScroller>
  );
}

export function Mine(props: { children: JSX.Element }) {
  return (
    <Message align="end">
      <MessageContent>
        <Bubble align="end" variant="muted">
          <BubbleContent class="rounded-2xl rounded-br-sm border border-border/60 px-4 py-2.5 text-[15px] leading-relaxed">
            {props.children}
          </BubbleContent>
        </Bubble>
      </MessageContent>
    </Message>
  );
}

/** What the person sent: their files, then their words. */
export function MyMessage(props: { text: string }) {
  const parts = () => splitFiles(props.text);
  return (
    <>
      <Show when={parts().files.length}><SentFiles files={parts().files} /></Show>
      <Show when={parts().text}><Mine>{parts().text}</Mine></Show>
    </>
  );
}

export type Draft = [Accessor<string>, (text: string) => void];

/** The message box. It sits under the conversation, never over it. */
export function Composer(props: {
  disabled: boolean;
  uploads: Uploads;
  draft: [Accessor<string>, (text: string) => void];
  selectedAds: AnyAd[];
  onRemoveAd: (id: string) => void;
  onClearAds: () => void;
  onSend: (text: string) => void;
  onStop?: (() => void) | undefined;
}) {
  const [text, setText] = untrack(() => props.draft);
  const ready = () => Boolean(text().trim() || props.uploads.ready());
  const formatSelected = (message: string) => {
    if (!props.selectedAds.length) return message;
    const names = [...props.selectedAds]
      .sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }))
      .map((ad) => adName(ad.id))
      .join(", ");
    return `${names}: ${message}`;
  };
  const send = (override?: string) => {
    const value = (override ?? text()).trim();
    if (props.disabled || props.uploads.waiting() || (!value && !props.uploads.ready())) return;
    if (override === undefined) setText("");
    const composed = value ? formatSelected(value) : "";
    props.onClearAds();
    props.onSend(props.uploads.take(composed));
  };
  const hasSketches = () => props.selectedAds.some((ad) => "sketch" in ad && ad.sketch);

  return (
    <form
      class="start-box compact"
      onPaste={takesPaste(() => props.uploads)}
      onSubmit={(event) => {
        event.preventDefault();
        send();
      }}
    >
      <FileDrop uploads={props.uploads} />
      <Show when={props.selectedAds.length > 0}>
        <div class="flex flex-wrap items-center gap-1.5 border-b border-border/60 px-1 pt-0.5 pb-2" aria-label="Selected ads">
          <For each={props.selectedAds} keyed={(ad) => ad.id}>
            {(ad) => (
              <span class="inline-flex max-w-52 items-center gap-1.5 rounded-xl border border-primary/30 bg-primary/8 py-1 pr-1.5 pl-1 text-xs font-medium text-foreground">
                <Show when={ad().image}>
                  {(src) => <img src={src()} alt="" class="size-6 shrink-0 rounded-md object-cover ring-1 ring-black/10" />}
                </Show>
                <span class="truncate">{adName(ad().id)}</span>
                <button
                  type="button"
                  aria-label={`Remove ${adName(ad().id)}`}
                  class="grid size-5 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-primary/15 hover:text-foreground"
                  onClick={() => props.onRemoveAd(ad().id)}
                >
                  <XIcon class="size-3.5" />
                </button>
              </span>
            )}
          </For>
          <Show when={hasSketches() && !props.disabled}>
            <button
              type="button"
              class="ml-auto rounded-lg bg-primary/12 px-2.5 py-1 text-xs font-medium text-primary transition-colors hover:bg-primary/20"
              onClick={() => send("Finish these ads.")}
            >
              Finish selected
            </button>
          </Show>
        </div>
      </Show>
      <AddedFiles uploads={props.uploads} />
      <textarea
        id="message"
        aria-label="Your message"
        placeholder={props.selectedAds.length ? "What would you like to do with the selected ads?" : "Ask for a change, or tell me more..."}
        rows={1}
        maxlength={2000}
        value={text()}
        onInput={(event) => setText(event.currentTarget.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
            event.preventDefault();
            send();
          }
        }}
      />
      <div class="tools">
        <AddFiles uploads={props.uploads} compact />
        <div class="ml-auto flex items-center gap-2">
          <Show when={ready() && !props.onStop && !props.disabled}>
            <span class="text-xs text-muted-foreground/75 select-none max-sm:hidden">Enter to send</span>
          </Show>
          <Show
            when={props.onStop}
            fallback={
              <Button
                type="submit"
                aria-label="Send"
                class={cn(
                  "size-9 shrink-0 rounded-xl p-0 transition-all active:scale-[0.96]",
                  ready() && !props.disabled
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "bg-muted text-muted-foreground hover:bg-accent hover:text-foreground",
                )}
                disabled={props.disabled || props.uploads.waiting() || !ready()}
              >
                <ArrowUpIcon class="size-4.5" />
              </Button>
            }
          >
            <Button
              type="button"
              variant="outline"
              aria-label="Stop"
              class="size-9 shrink-0 rounded-xl border-border/80 bg-background p-0 transition-all hover:bg-destructive/10 hover:text-destructive active:scale-[0.96]"
              onClick={() => props.onStop?.()}
            >
              <StopIcon class="size-4 fill-current" />
            </Button>
          </Show>
        </div>
      </div>
    </form>
  );
}
