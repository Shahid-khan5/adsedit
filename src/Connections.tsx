import { createSignal, For, Match, onSettled, Show, Switch } from "solid-js";
import { Button } from "~/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "~/components/ui/dialog";
import { Spinner } from "~/components/ui/spinner";
import { connectService, disconnectService, loadServices, type ServiceState } from "./chats";

type ServiceMeta = {
  tagline: string;
  capabilities: readonly string[];
  creditNote: string;
};

const details: Record<string, ServiceMeta> = {
  elevenlabs: {
    tagline: "Studio voice-overs, custom sound effects, background music, and talking-head video clips.",
    capabilities: ["Voice-overs", "Music & SFX", "Video clips"],
    creditNote: "Uses your ElevenLabs credits",
  },
  higgsfield: {
    tagline: "Turn product photos into cinematic video ads, motion shots, and styled visuals.",
    capabilities: ["Video ads", "Motion shots", "Product visuals"],
    creditNote: "Uses your Higgsfield credits",
  },
};

function ServiceLogo(props: { id: string }) {
  return (
    <Switch
      fallback={
        <span class="grid size-10 shrink-0 place-items-center rounded-xl border border-border bg-muted text-xs font-semibold text-foreground uppercase">
          {props.id.slice(0, 2)}
        </span>
      }
    >
      <Match when={props.id === "elevenlabs"}>
        <span class="grid size-10 shrink-0 place-items-center rounded-xl bg-[#111215] text-white shadow-xs ring-1 ring-white/10" aria-hidden="true">
          <svg viewBox="0 0 24 24" class="size-4.5" fill="currentColor">
            <rect x="6.5" y="4.5" width="3.8" height="15" rx="0.9" />
            <rect x="13.7" y="4.5" width="3.8" height="15" rx="0.9" />
          </svg>
        </span>
      </Match>
      <Match when={props.id === "higgsfield"}>
        <span class="grid size-10 shrink-0 place-items-center rounded-xl bg-[#161925] text-[#d6ff3f] shadow-xs ring-1 ring-white/10" aria-hidden="true">
          <svg viewBox="0 0 24 24" class="size-4.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M6 5v14M18 5v14M6 12h12" />
            <circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none" />
          </svg>
        </span>
      </Match>
    </Switch>
  );
}

/** The accounts at other services that the agent may use for this person. */
export function Connections(props: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [services, setServices] = createSignal<ServiceState[]>();
  const [busy, setBusy] = createSignal("");
  const [error, setError] = createSignal("");
  const refresh = async () => void setServices(await loadServices());
  onSettled(() => void refresh());
  const connect = async (id: string) => {
    setBusy(id);
    setError("");
    const answer = await connectService(id);
    if (answer.url) return location.assign(answer.url);
    setBusy("");
    setError(answer.error ?? "That did not work. Please try again.");
  };
  const disconnect = async (id: string) => {
    setBusy(id);
    await disconnectService(id);
    await refresh();
    setBusy("");
  };
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent class="max-h-[85dvh] gap-4 overflow-y-auto rounded-2xl p-5 sm:max-w-lg">
        <DialogHeader class="gap-1 text-left">
          <DialogTitle class="text-lg font-semibold tracking-[-0.02em]">Connections</DialogTitle>
          <DialogDescription class="text-[13px] leading-relaxed text-muted-foreground">
            Connect your creative accounts to unlock video ads, studio voices, and music in chat. AdsEdit always asks before spending credits.
          </DialogDescription>
        </DialogHeader>

        <div class="flex flex-col gap-2.5">
          <For
            each={services() ?? []}
            keyed={(service) => service.id}
            fallback={
              <div class="flex items-center justify-center gap-2 rounded-xl border border-dashed border-border py-7 text-sm text-muted-foreground">
                <Show when={!services()} fallback="Connections are not configured on this server.">
                  <Spinner class="size-4" /> Loading connections
                </Show>
              </div>
            }
          >
            {(service) => {
              const meta = () => details[service().id];
              return (
                <div class="flex flex-col gap-2.5 rounded-xl border border-border/80 bg-card/50 p-3.5 transition-colors hover:border-foreground/20">
                  <div class="flex items-start gap-3">
                    <ServiceLogo id={service().id} />
                    <div class="min-w-0 flex-1">
                      <div class="flex flex-wrap items-center gap-2">
                        <h3 class="text-[14px] font-semibold tracking-[-0.01em] text-foreground">{service().name}</h3>
                        <Show when={service().connected}>
                          <span class="inline-flex items-center gap-1.5 rounded-full bg-success/12 px-2 py-0.5 text-[11px] font-medium text-success">
                            <span class="size-1.5 rounded-full bg-success" /> Connected
                          </span>
                        </Show>
                      </div>
                      <p class="mt-0.5 text-[13px] leading-snug text-muted-foreground">{meta()?.tagline ?? service().about}</p>
                    </div>
                    <div class="shrink-0">
                      <Show
                        when={service().connected}
                        fallback={
                          <Button size="sm" class="h-8 rounded-lg px-3.5 text-[13px] font-medium" disabled={busy() !== ""} onClick={() => void connect(service().id)}>
                            {busy() === service().id ? "Opening..." : "Connect"}
                          </Button>
                        }
                      >
                        <Button size="sm" variant="outline" class="h-8 rounded-lg px-3 text-[13px]" disabled={busy() !== ""} onClick={() => void disconnect(service().id)}>
                          Disconnect
                        </Button>
                      </Show>
                    </div>
                  </div>
                  <Show when={meta()}>
                    {(info) => (
                      <div class="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2">
                        <div class="flex flex-wrap gap-1.5">
                          <For each={info().capabilities}>
                            {(cap) => <span class="rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">{cap}</span>}
                          </For>
                        </div>
                        <span class="text-[11px] text-muted-foreground">{info().creditNote}</span>
                      </div>
                    )}
                  </Show>
                </div>
              );
            }}
          </For>
        </div>

        <Show when={error()}>
          <p role="alert" class="rounded-xl bg-destructive/10 px-3 py-2 text-[13px] text-destructive">{error()}</p>
        </Show>
      </DialogContent>
    </Dialog>
  );
}
