import type { EveToolPart } from "eve/solid";
import { For, Show } from "solid-js";
import { MyMessage } from "~/chat-parts";
import { Button } from "~/components/ui/button";
import { Item, ItemActions, ItemContent, ItemTitle } from "~/components/ui/item";
import {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceDescription,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "~/components/ui/trace";
import { CheckIcon, XIcon } from "~/components/icons";

export type ToolProps = {
  part: EveToolPart;
  busy: boolean;
  respond: (interactionId: string, optionId?: string, text?: string) => void;
};

const endings: Partial<Record<EveToolPart["state"], string>> = {
  rejected: "Refused, nothing was saved",
  failed: "This step failed, nothing was saved",
  cancelled: "Stopped",
};

function compactValue(value: unknown): string {
  try {
    const raw = JSON.stringify(
      value,
      (key, v) => {
        if (key === "html" && typeof v === "string") return `[HTML ${v.length} chars]`;
        if (typeof v === "string" && v.length > 320) return `${v.slice(0, 320)}…`;
        return v;
      },
      2,
    );
    if (!raw) return String(value ?? "");
    return raw.length > 1600 ? `${raw.slice(0, 1600)}\n…` : raw;
  } catch {
    return String(value);
  }
}

function ToolDetails(props: { part: EveToolPart }) {
  const err = () => props.part.error;
  const site = () => {
    const out = props.part.output as { url?: string; title?: string; description?: string; pages?: { url: string; title: string }[]; assets?: { name: string }[] } | undefined;
    return props.part.name === "read_website" && out?.url ? out : undefined;
  };
  const files = () => {
    const out = props.part.output as { files?: { asset?: string; document?: string; about?: string }[] } | undefined;
    return props.part.name === "read_files" && Array.isArray(out?.files) ? out.files : undefined;
  };
  const hasInput = () => props.part.input !== undefined && props.part.input !== null && Object.keys(props.part.input as Record<string, unknown>).length > 0;

  return (
    <div class="flex flex-col gap-2.5 text-[13px]">
      <Show when={err()}>
        {(message) => (
          <div class="rounded-xl border border-destructive/25 bg-destructive/8 px-3 py-2 text-destructive">
            {message()}
          </div>
        )}
      </Show>
      <Show when={site()}>
        {(s) => (
          <div class="flex flex-col gap-1.5 rounded-xl border border-border/70 bg-card/70 px-3.5 py-2.5 text-foreground">
            <div class="flex flex-wrap items-baseline gap-x-2">
              <span class="font-medium">{s().title || s().url}</span>
              <a href={s().url} target="_blank" rel="noopener noreferrer" class="truncate text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground">
                {s().url}
              </a>
            </div>
            <Show when={s().description}><p class="text-xs leading-relaxed text-muted-foreground">{s().description}</p></Show>
            <div class="flex flex-wrap gap-2 pt-0.5 text-xs text-muted-foreground">
              <Show when={s().pages?.length}><span>{(s().pages?.length ?? 0) + 1} pages read</span></Show>
              <Show when={s().assets?.length}><span>{s().assets?.length} brand assets found</span></Show>
            </div>
          </div>
        )}
      </Show>
      <Show when={files()}>
        {(list) => (
          <ul class="flex flex-col gap-1.5 rounded-xl border border-border/70 bg-card/70 px-3.5 py-2.5">
            <For each={list()}>
              {(file) => (
                <li class="text-xs">
                  <span class="font-medium text-foreground">{file.asset ?? file.document}</span>
                  <Show when={file.about}><span class="text-muted-foreground"> — {file.about}</span></Show>
                </li>
              )}
            </For>
          </ul>
        )}
      </Show>
      <Show when={!site() && !files() && props.part.output !== undefined}>
        <pre class="max-h-56 overflow-auto rounded-xl border border-border/70 bg-card/70 p-3 font-mono text-[11px] leading-relaxed text-foreground/85 whitespace-pre-wrap wrap-anywhere">
          {compactValue(props.part.output)}
        </pre>
      </Show>
      <Show when={hasInput()}>
        <details class="text-xs text-muted-foreground">
          <summary class="cursor-pointer select-none hover:text-foreground">Input details</summary>
          <pre class="mt-1.5 max-h-44 overflow-auto rounded-xl border border-border/60 bg-card/60 p-2.5 font-mono text-[11px] leading-relaxed text-foreground/80 whitespace-pre-wrap wrap-anywhere">
            {compactValue(props.part.input)}
          </pre>
        </details>
      </Show>
    </div>
  );
}

/** One step the agent took, expandable so the person can inspect what it read or why it failed. */
export function ToolLine(props: { part: EveToolPart }) {
  const bad = () => props.part.state === "rejected" || props.part.state === "failed";
  const done = () => props.part.state === "completed";
  const expandable = () => Boolean(props.part.error || props.part.output !== undefined || props.part.input !== undefined);
  const line = () => (
    <TraceLine status={props.part.state === "failed" ? "error" : done() || bad() ? undefined : "running"}>
      <TraceIcon class={done() ? "text-success" : ""}>{bad() ? <XIcon /> : <CheckIcon />}</TraceIcon>
      <TraceTitle>{props.part.label}</TraceTitle>
      <TraceDescription>{endings[props.part.state]}</TraceDescription>
    </TraceLine>
  );
  return (
    <Trace>
      <Show when={expandable()} fallback={line()}>
        <TraceCollapsible>
          <TraceCollapsibleTrigger>{line()}</TraceCollapsibleTrigger>
          <TraceCollapsibleContent>
            <ToolDetails part={props.part} />
          </TraceCollapsibleContent>
        </TraceCollapsible>
      </Show>
    </Trace>
  );
}

/** The agent asks something. Pick an answer, or type one in the message box. */
export function QuestionCard(props: ToolProps) {
  const ask = () => props.part.interaction!;
  return (
    <section class="flex flex-col gap-3.5 pt-2">
      <h3 class="text-xl font-medium tracking-[-0.02em] text-balance sm:text-2xl">{ask().request.prompt}</h3>
      <div class="grid gap-2.5 sm:grid-cols-3">
        <For each={ask().request.options ?? []} keyed={(option) => option.id}>
          {(option) => (
            // Do not add disabled={props.busy}. With several questions open, the agent is busy after the first answer, and the others would lock.
            <button
              type="button"
              class="group flex min-h-24 flex-col items-start justify-between gap-2 rounded-2xl border border-border/80 bg-card p-4 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-primary/60 hover:bg-primary/6 hover:shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:translate-y-0 disabled:pointer-events-none disabled:opacity-50 sm:min-h-28"
              onClick={() => props.respond(ask().interactionId, option().id)}
            >
              <span class="text-[16px] leading-snug font-medium tracking-[-0.01em] text-foreground group-hover:text-primary">{(option().label ?? "").replace(/\s*\(recommended\)/i, "")}</span>
              <Show when={option().description}>
                <span class="text-[13px] leading-relaxed text-muted-foreground">{option().description}</span>
              </Show>
            </button>
          )}
        </For>
      </div>
      <p class="text-[13px] text-muted-foreground">Or type your own answer below.</p>
    </section>
  );
}

/** A question that has been answered. */
export function AnsweredQuestion(props: { part: EveToolPart }) {
  // A picked option comes back as its id, such as visit_bakery. The person should see its text.
  const answer = () => {
    const said = (props.part.output as { answer?: string } | undefined)?.answer;
    const options = (props.part.input as { options?: { id?: string; label: string }[] } | undefined)?.options;
    return options?.find((option) => option.id === said)?.label ?? said;
  };
  return (
    <>
      <p class="max-w-[66ch] text-[15px] leading-[1.65] text-foreground">{(props.part.input as { question?: string } | undefined)?.question}</p>
      <Show when={answer()}>{(text) => <MyMessage text={text()} />}</Show>
    </>
  );
}

/** Asks the person before the tool runs. */
export function ApprovalCard(props: ToolProps) {
  const ask = () => props.part.interaction!;
  return (
    <Item variant="outline" size="sm" class="rounded-2xl border-primary/35 bg-primary/5 px-4 py-3">
      <ItemContent class="basis-52">
        <ItemTitle class="line-clamp-none text-[14px] font-medium">{ask().request.prompt}</ItemTitle>
      </ItemContent>
      <ItemActions>
        <For each={ask().request.options ?? []} keyed={(option) => option.id}>
          {(option) => (
            <Button
              size="sm"
              class="rounded-xl"
              variant={option().id === "approve" ? "default" : "outline"}
              disabled={props.busy}
              onClick={() => props.respond(ask().interactionId, option().id)}
            >
              {option().id === "approve" ? "Approve" : "Refuse"}
            </Button>
          )}
        </For>
      </ItemActions>
    </Item>
  );
}
