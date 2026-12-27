import { activeTurn, openInteractions } from "eve/events";
import { signInEnding, useEveAgent, type EveMessage, type EveMessagePart, type EveToolPart } from "eve/solid";
import { createEffect, createSignal, Errored, For, Match, onSettled, Show, Switch, untrack } from "solid-js";
import { Composer, MyMessage, Thread, Turn } from "~/chat-parts";
import { CheckIcon, CopyIcon } from "~/components/icons";
import { StartScreen } from "~/components/StartScreen";
import { Alert, AlertDescription, AlertTitle } from "~/components/ui/alert";
import { Button, buttonVariants } from "~/components/ui/button";
import { Spinner } from "~/components/ui/spinner";
import { ToolUI } from "~/tool-ui/registry";
import { AdCard, type AnyAd } from "./ads/AdCard";
import { accessToken, type First } from "./auth";
import { loadCachedChat, saveCachedChat } from "./chat-cache";
import { useModelNotice } from "./model-status";
import { createUploads } from "./uploads";

type Respond = (interactionId: string, optionId?: string, text?: string) => void;
type InteractionPart = Extract<EveMessagePart, { type: "interaction" }>;

/** The agent fixed this step by itself, so the person does not need to see it. A step our own checks refused has no question for the person. */
const wasRedone = (message: EveMessage, part: EveToolPart) =>
  (part.state === "failed" || (part.state === "rejected" && !part.interaction)) &&
  message.parts.slice(message.parts.indexOf(part) + 1).some((later) => later.type === "tool" && later.name === part.name && later.state !== "failed");

function InteractionRow(props: { part: InteractionPart; busy: boolean; respond: Respond }) {
  const signIn = () => (props.part.request.kind === "sign-in" ? props.part.request.signIn : undefined);
  const label = () => signIn()?.displayName ?? signIn()?.name ?? "Connection";
  return (
    <Show
      when={props.part.status === "open" && props.part.answer === undefined}
      fallback={
        <Show when={props.part.request.kind === "sign-in" && props.part.outcome !== undefined}>
          <p class="text-sm text-muted-foreground">{`${label()}: ${signInEnding(props.part.outcome!)}.`}</p>
        </Show>
      }
    >
      <div class="flex flex-col gap-3 rounded-2xl border border-primary/30 bg-primary/5 p-4 text-sm">
        <p class="font-medium text-foreground">{signIn()?.instructions ?? props.part.request.prompt}</p>
        <Show when={signIn()?.userCode}>
          {(code) => <code class="w-fit rounded-lg bg-background px-2.5 py-1 font-mono text-xs ring-1 ring-border">{code()}</code>}
        </Show>
        <div class="flex flex-wrap items-center gap-2">
          <Show when={signIn()?.url}>
            {(url) => (
              <a href={url()} target="_blank" rel="noopener noreferrer" class={buttonVariants({ size: "sm", class: "rounded-xl" })}>
                Sign in to {label()}
              </a>
            )}
          </Show>
          <For each={props.part.request.options ?? []} keyed={(option) => option.id}>
            {(option) => (
              <Button
                size="sm"
                variant={option().id === "approve" ? "default" : "outline"}
                class="rounded-xl"
                disabled={props.busy}
                onClick={() => props.respond(props.part.interactionId, option().id)}
              >
                {option().label}
              </Button>
            )}
          </For>
        </div>
      </div>
    </Show>
  );
}

function AssistantText(props: { text: string }) {
  const [copied, setCopied] = createSignal(false);
  const copy = () => {
    void navigator.clipboard.writeText(props.text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }, () => {});
  };
  return (
    <div class="group/reply flex flex-col items-start gap-1">
      <p class="max-w-[66ch] text-[15px] leading-[1.65] whitespace-pre-wrap text-foreground">
        <For each={props.text.split("**")} keyed={false}>
          {(piece, i) => (i % 2 ? <strong class="font-medium text-foreground">{piece()}</strong> : <>{piece()}</>)}
        </For>
      </p>
      <button
        type="button"
        aria-label="Copy message"
        class="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-muted-foreground opacity-0 transition-opacity group-hover/reply:opacity-100 hover:bg-accent hover:text-foreground focus-visible:opacity-100"
        onClick={copy}
      >
        <Show when={copied()} fallback={<CopyIcon class="size-3.5" />}><CheckIcon class="size-3.5 text-success" /></Show>
        <span>{copied() ? "Copied" : "Copy"}</span>
      </button>
    </div>
  );
}

function MessageRow(props: { message: EveMessage; busy: boolean; latest: boolean; agents: ReturnType<ReturnType<typeof useEveAgent>["agents"]>; selectedIds: string[]; onToggleSelect: (ad: AnyAd) => void; respond: Respond; onSay: (text: string) => void }) {
  return (
    <div class="flex w-full min-w-0 flex-col gap-4">
      <For each={props.message.parts} keyed={false}>
        {(part) => (
          <Switch>
            <Match when={part().type === "text" && (part() as { text: string }).text}>
              {(text) => (
                <Show when={props.message.role === "user"} fallback={<AssistantText text={text()} />}>
                  <MyMessage text={text()} />
                </Show>
              )}
            </Match>
            <Match when={part().type === "tool" && !wasRedone(props.message, part() as EveToolPart) ? (part() as EveToolPart) : undefined}>
              {(tool) => <ToolUI part={tool()} busy={props.busy} latest={props.latest} agents={props.agents} selectedIds={props.selectedIds} onToggleSelect={props.onToggleSelect} respond={props.respond} onSay={props.onSay} />}
            </Match>
            <Match when={part().type === "interaction" ? (part() as InteractionPart) : undefined}>
              {(interaction) => <InteractionRow part={interaction()} busy={props.busy} respond={props.respond} />}
            </Match>
          </Switch>
        )}
      </For>
    </div>
  );
}

export function Chat(props: { id: string | undefined; first: First | undefined; signedIn: boolean; /** A message to start with, that the person can still change. */ ask: { text: string } | undefined; savedAds?: AnyAd[] | undefined; onSession: (id: string) => void; onSaved: () => void; onGone?: ((id: string) => void) | undefined }) {
  const cached = untrack(() => loadCachedChat(props.id));
  let reportedGone = false;
  // Only follow live child subagent streams once a turn is actively running — avoids firing dozens of 410 requests for expired subagents when reopening an older chat.
  let followLive = !untrack(() => props.id);
  const agent = useEveAgent(
    untrack(() => ({
      followAgents: () => followLive,
      ...(props.id
        ? {
            initialEvents: cached?.events ?? [],
            initialSession: cached?.session ?? { sessionId: props.id, streamIndex: 0 },
            resume: true,
          }
        : {}),
      // Guests have no token. Their cookie is enough.
      ...(props.signedIn ? { auth: { bearer: accessToken } } : {}),
      onError(error: Error) {
        if (reportedGone || !props.id) return;
        const err = error as Error & { status?: number; code?: string };
        if (err.status === 404 || err.status === 409 || err.code === "session_not_active" || err.code === "session_not_found" || err.code === "session_stranded") {
          reportedGone = true;
          props.onGone?.(props.id);
        }
      },
    })),
  );
  const notice = useModelNotice(() => agent.status() === "busy");
  const [draft, setDraft] = createSignal("");
  const [selectedAds, setSelectedAds] = createSignal<AnyAd[]>([]);
  const selectedIds = () => selectedAds().map((ad) => ad.id);
  const toggleSelect = (ad: AnyAd) => {
    setSelectedAds((now) => (now.some((one) => one.id === ad.id) ? now.filter((one) => one.id !== ad.id) : [...now, ad]));
    const box = document.getElementById("message") as HTMLTextAreaElement | null;
    box?.focus();
  };
  const removeSelected = (id: string) => setSelectedAds((now) => now.filter((one) => one.id !== id));
  const clearSelected = () => setSelectedAds([]);
  const uploads = createUploads();
  // The first message from the landing page. It goes out when its files are uploaded.
  const [waiting, setWaiting] = createSignal<string>();
  createEffect(
    () => (waiting() !== undefined && !uploads.waiting() ? { text: waiting()! } : undefined),
    (now) => {
      if (!now) return;
      setWaiting(undefined);
      send(uploads.take(now.text));
    },
  );
  const busy = () => agent.status() !== "idle";
  const empty = () => agent.messages().length === 0;
  const working = () => agent.status() === "busy" && activeTurn(agent.view()) !== undefined;
  const [elapsed, setElapsed] = createSignal(0);
  createEffect(busy, (on) => {
    setElapsed(0);
    if (!on) return;
    const started = Date.now();
    const timer = setInterval(() => setElapsed(Math.floor((Date.now() - started) / 1000)), 1000);
    return () => clearInterval(timer);
  });

  createEffect(
    () => agent.session()?.sessionId,
    (id) => {
      if (id) props.onSession(id);
    },
  );
  // Persist the latest stream snapshot locally once idle so switching projects or opening in a new tab is instant without blocking during streaming.
  createEffect(
    () => {
      if (agent.status() !== "idle") return undefined;
      const s = agent.session();
      const ev = agent.events();
      return s && ev.length ? { s, ev } : undefined;
    },
    (snap) => {
      if (!snap) return;
      const timer = setTimeout(() => saveCachedChat(snap.s.sessionId, snap.s, snap.ev), 800);
      return () => clearTimeout(timer);
    },
  );
  // The list on the left changes when a website was read or a turn has ended (debounced to avoid burst fetches during replay).
  createEffect(
    () => `${agent.status()} ${agent.messages().at(-1)?.parts.filter((p) => p.type === "tool" && p.state === "completed").length}`,
    () => {
      if (!untrack(() => agent.session())) return;
      if (untrack(() => agent.status()) === "resuming") return;
      const timer = setTimeout(() => props.onSaved(), 400);
      return () => clearTimeout(timer);
    },
  );

  /** The first question without an answer. */
  const asking = () => (agent.status() === "resuming" ? undefined : openInteractions(agent.view()).find((item) => item.request.kind === "question" && item.answer === undefined));
  // A failed send shows through agent.error().
  const send = (text: string) => {
    // While the agent waits for an answer, a typed message is that answer.
    const question = asking();
    if ((agent.status() !== "idle" && !question) || !text.trim()) return;
    followLive = true;
    void (question ? agent.respond([{ interactionId: question.interactionId, text }]) : agent.send(text)).catch(() => {});
  };
  onSettled(() => {
    const first = props.first;
    if (!first?.text && !first?.files.length) return;
    if (first.files.length) uploads.add(first.files);
    setWaiting(first.text);
  });
  const respond: Respond = (interactionId, optionId, text) => {
    followLive = true;
    void agent.respond([{ interactionId, ...(optionId ? { optionId } : {}), ...(text ? { text } : {}) }]).catch(() => {});
  };
  const write = (text: string) => {
    setDraft(text);
    queueMicrotask(() => {
      const box = document.getElementById("message") as HTMLTextAreaElement | null;
      box?.focus();
      box?.setSelectionRange(text.length, text.length);
    });
  };
  createEffect(() => props.ask, (ask) => {
    // The box is still hidden when the results page asks, so it is filled just after.
    if (ask) setTimeout(() => write(ask.text));
  });

  return (
    <Show
      when={!empty() || untrack(() => props.id) || busy()}
      fallback={
        <>
          <StartScreen busy={busy() || waiting() !== undefined} uploads={uploads} onSend={(text) => send(uploads.take(text))} />
          <Show when={agent.error()}>{(error) => <p role="alert" class="p-4 text-center text-sm text-destructive">{error().message}</p>}</Show>
        </>
      }
    >
      <Thread>
        <Show when={empty() && !busy() && !props.savedAds?.length}>
          <Turn><p class="max-w-[66ch] text-[15px] leading-[1.65] text-muted-foreground">Welcome back. I still know your business. Ask for six new ideas, or tell me what has changed.</p></Turn>
        </Show>
        <Show when={empty() && !busy() && (props.savedAds?.length ?? 0) > 0}>
          <Turn>
            <div class="flex flex-col gap-4">
              <p class="max-w-[66ch] text-[15px] leading-[1.65] text-muted-foreground">
                Your saved ads are ready below. Ask for a change to any of them, or ask for six new ideas.
              </p>
              <div class="grid grid-cols-2 gap-4 sm:grid-cols-3">
                <For each={props.savedAds ?? []} keyed={(ad) => ad.id}>
                  {(ad) => <AdCard ad={ad()} busy={busy()} selected={selectedIds().includes(ad().id)} onToggleSelect={toggleSelect} onSay={send} />}
                </For>
              </div>
            </div>
          </Turn>
        </Show>
        <For each={agent.messages()} keyed={(message) => message.id}>
          {(message) => (
            <Turn>
              <Errored fallback={<p class="text-sm text-muted-foreground">A message could not be displayed.</p>}>
                <MessageRow message={message()} busy={busy()} latest={message().id === agent.messages().at(-1)?.id} agents={agent.agents()} selectedIds={selectedIds()} onToggleSelect={toggleSelect} respond={respond} onSay={send} />
              </Errored>
            </Turn>
          )}
        </For>
        <Show when={busy()}>
          <Turn>
            <p class="inline-flex items-center gap-2 rounded-full border border-border/60 bg-card/80 px-3 py-1.5 text-[13px] text-muted-foreground tabular-nums" data-testid="working">
              <Spinner class="size-3.5" />
              <span>{notice() || (agent.status() === "resuming" ? (empty() ? "Opening the chat" : "Syncing") : "Working")}</span>
              <Show when={elapsed() > 0 && !notice()}>
                <span class="text-muted-foreground/70">· {elapsed()}s</span>
              </Show>
            </p>
          </Turn>
        </Show>
        <Show when={agent.error()}>
          {(error) => (
            <Turn>
              <Alert variant="destructive" class="rounded-2xl">
                <AlertTitle>That did not work</AlertTitle>
                <AlertDescription>{notice() || error().message}</AlertDescription>
              </Alert>
            </Turn>
          )}
        </Show>
      </Thread>
      <div class="composer-dock mx-auto w-full max-w-3xl shrink-0 px-4 pt-1 pb-4 sm:px-6">
        <Composer
          draft={[draft, setDraft]}
          uploads={uploads}
          selectedAds={selectedAds()}
          onRemoveAd={removeSelected}
          onClearAds={clearSelected}
          disabled={busy() && !asking()}
          onSend={send}
          onStop={working() && !asking() ? () => void agent.cancel() : undefined}
        />
      </div>
    </Show>
  );
}
