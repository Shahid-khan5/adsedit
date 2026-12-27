import { createEffect, createSignal, flush } from "solid-js";
import { AddedFiles, AddFiles, FileDrop, takesPaste } from "~/components/Files";
import { ArrowUpIcon } from "~/components/icons";
import { Button } from "~/components/ui/button";
import { cn } from "~/lib/utils";
import type { Uploads } from "~/uploads";

/** Where everything starts: a website, the person's own words, or their files. */
export function StartBox(props: { busy?: boolean; uploads: Uploads; prefill?: { text: string; seq: number } | undefined; onSend: (text: string) => void }) {
  const [text, setText] = createSignal("");
  let field!: HTMLTextAreaElement;

  createEffect(
    () => props.prefill,
    (prefill) => {
      if (!prefill) return;
      setText(prefill.text);
      flush();
      field.focus();
      field.setSelectionRange(prefill.text.length, prefill.text.length);
    },
  );

  const ready = () => Boolean(text().trim() || props.uploads.ready());
  const go = () => {
    if (props.busy || props.uploads.waiting()) return;
    const value = text().trim();
    if (!value && !props.uploads.ready()) return field.focus();
    props.onSend(value);
  };
  return (
    <form
      class="start-box"
      onPaste={takesPaste(() => props.uploads)}
      onSubmit={(event) => {
        event.preventDefault();
        go();
      }}
    >
      <FileDrop uploads={props.uploads} />
      <AddedFiles uploads={props.uploads} />
      <textarea
        ref={field}
        aria-label="Your website, or what you sell"
        placeholder="Paste your website, or say what you sell and for how much..."
        rows={2}
        maxlength={2000}
        value={text()}
        onInput={(event) => setText(event.currentTarget.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
            event.preventDefault();
            go();
          }
        }}
      />
      <div class="tools">
        <AddFiles uploads={props.uploads} disabled={props.busy ?? false} />
        <Button
          type="submit"
          aria-label="Make my ads"
          class={cn(
            "ml-auto h-9 shrink-0 gap-1.5 rounded-xl px-4 text-[14px] font-medium transition-all active:scale-[0.98] max-sm:size-9 max-sm:p-0",
            ready() ? "bg-primary text-primary-foreground shadow-xs" : "bg-muted text-muted-foreground hover:bg-accent hover:text-foreground",
          )}
          disabled={(props.busy ?? false) || props.uploads.waiting()}
        >
          <span class="max-sm:hidden">{props.busy ? "Starting..." : "Make my ads"}</span>
          <ArrowUpIcon class="size-4" />
        </Button>
      </div>
    </form>
  );
}
