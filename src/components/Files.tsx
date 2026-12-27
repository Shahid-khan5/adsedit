import { createSignal, For, onSettled, Show } from "solid-js";
import { FileIcon, PaperclipIcon, XIcon } from "~/components/icons";
import { Attachment, AttachmentAction, AttachmentActions, AttachmentContent, AttachmentDescription, AttachmentMedia, AttachmentTitle } from "~/components/ui/attachment";
import { Button } from "~/components/ui/button";
import { Spinner } from "~/components/ui/spinner";
import { cn } from "~/lib/utils";
import { documents, pictures, type Uploads } from "~/uploads";
import type { FileRef } from "../../agent/lib/files";

/** Single clean attachment control for photos, logos, and documents. */
export function AddFiles(props: { uploads: Uploads; disabled?: boolean; compact?: boolean }) {
  let picker!: HTMLInputElement;
  return (
    <>
      <input
        ref={picker}
        type="file"
        multiple
        hidden
        accept={`${pictures},${documents}`}
        onChange={(event) => {
          props.uploads.add([...(event.currentTarget.files ?? [])]);
          // The same file can be picked again.
          event.currentTarget.value = "";
        }}
      />
      <Button
        type="button"
        variant="ghost"
        aria-label="Attach files"
        title="Attach photos, logo, or PDF"
        class={cn(
          "h-8 shrink-0 gap-1.5 rounded-lg px-2 text-[13px] font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground",
          props.compact && "size-8 p-0",
        )}
        disabled={(props.disabled ?? false) || props.uploads.full()}
        onClick={() => picker.click()}
      >
        <PaperclipIcon class="size-4" />
        <Show when={!props.compact}><span>Attach</span></Show>
      </Button>
    </>
  );
}

/** Files can be dropped anywhere on the page. While they hang in the air, the box shows where they go. */
export function FileDrop(props: { uploads: Uploads }) {
  const [over, setOver] = createSignal(false);
  onSettled(() => {
    let left: ReturnType<typeof setTimeout> | undefined;
    const has = (event: DragEvent) => event.dataTransfer?.types.includes("Files") ?? false;
    const drag = (event: DragEvent) => {
      if (!has(event) || event.defaultPrevented) return;
      event.preventDefault();
      setOver(true);
      // The browser tells us all the time while files hang over the page, and nothing when they leave it.
      clearTimeout(left);
      left = setTimeout(() => setOver(false), 200);
    };
    const drop = (event: DragEvent) => {
      if (!has(event) || event.defaultPrevented) return;
      event.preventDefault();
      setOver(false);
      props.uploads.add([...(event.dataTransfer?.files ?? [])]);
    };
    addEventListener("dragover", drag);
    addEventListener("drop", drop);
    return () => {
      clearTimeout(left);
      removeEventListener("dragover", drag);
      removeEventListener("drop", drop);
    };
  });
  return (
    <Show when={over()}>
      <div class="absolute inset-0 z-10 grid place-items-center rounded-[inherit] border-2 border-dashed border-primary bg-background/90 text-sm font-medium text-foreground backdrop-blur-xs">
        Drop files here
      </div>
    </Show>
  );
}

export const takesPaste = (uploads: () => Uploads) => (event: ClipboardEvent) => {
  const files = event.clipboardData?.files;
  if (!files?.length) return;
  event.preventDefault();
  uploads().add([...files]);
};

/** The files that go with the message being written. */
export function AddedFiles(props: { uploads: Uploads }) {
  return (
    <Show when={props.uploads.items().length}>
      <div data-files class="flex flex-wrap items-start gap-2 border-b border-border/60 px-1 pt-0.5 pb-2.5" aria-live="polite">
        <For each={props.uploads.items()} keyed={(item) => item.key}>
          {(item) => (
            <Attachment size="sm" state={item().state} class="max-w-60 rounded-xl border border-border/80 bg-card/80">
              <AttachmentMedia variant={item().preview ? "image" : "icon"}>
                <Show when={item().preview} fallback={item().state === "processing" ? <Spinner /> : <FileIcon />}>{(src) => <img src={src()} alt="" class="object-contain!" />}</Show>
              </AttachmentMedia>
              <AttachmentContent>
                <AttachmentTitle>{item().name}</AttachmentTitle>
                <AttachmentDescription class={item().state === "error" ? "whitespace-normal" : ""}>{item().note}</AttachmentDescription>
              </AttachmentContent>
              <AttachmentActions>
                <AttachmentAction type="button" aria-label={`Remove ${item().name}`} onClick={() => props.uploads.remove(item().key)}><XIcon /></AttachmentAction>
              </AttachmentActions>
            </Attachment>
          )}
        </For>
      </div>
    </Show>
  );
}

/** The files of a message that was sent. */
export function SentFiles(props: { files: FileRef[] }) {
  return (
    <div class="flex flex-wrap items-end justify-end gap-2">
      <For each={props.files} keyed={(file) => file.id}>
        {(file) => (
          <Show
            when={file().kind === "image"}
            fallback={
              <Attachment size="sm" class="max-w-64 rounded-xl border border-border/80 bg-card">
                <AttachmentMedia><FileIcon /></AttachmentMedia>
                <AttachmentContent><AttachmentTitle>{file().name}</AttachmentTitle><AttachmentDescription>Document</AttachmentDescription></AttachmentContent>
              </Attachment>
            }
          >
            <img src={`/eve/v1/pictures/${file().id}`} alt={file().name} class="max-h-32 w-auto max-w-56 rounded-xl ring-1 ring-border/70" />
          </Show>
        )}
      </For>
    </div>
  );
}
