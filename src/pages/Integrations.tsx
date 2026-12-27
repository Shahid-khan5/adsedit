import { For, Match, Switch } from "solid-js";
import { Footer } from "~/components/Footer";
import { ArrowRightIcon } from "~/components/icons";
import { SiteNav } from "~/components/SiteNav";
import { Button } from "~/components/ui/button";
import { navigate } from "~/router";

const liveIntegrations = [
  {
    name: "ElevenLabs",
    subtitle: "Bring your own account",
    summary: "Generate studio voice-overs, custom sound effects, background music, and talking-head video clips directly inside your AdsEdit conversation.",
    details: "OAuth-connected with encrypted token storage. AdsEdit always asks for your explicit approval before spending credits.",
    mark: "elevenlabs" as const,
  },
  {
    name: "Higgsfield",
    subtitle: "Bring your own account",
    summary: "Turn product photos into cinematic video ads, motion shots, and styled visuals across leading AI video models.",
    details: "OAuth-connected with encrypted token storage. AdsEdit always asks for your explicit approval before spending credits.",
    mark: "higgsfield" as const,
  },
  {
    name: "Meta Ads Manager",
    subtitle: "Built into every project",
    summary: "Export clean 1080×1350 PNGs with one-click copy for ad text, then drop your Meta CSV report into Results for Keep / Watch / Stop advice.",
    details: "Nothing is ever posted to Meta automatically. You keep full control over what goes live and what you spend.",
    mark: "meta" as const,
  },
];

type ChannelId = "slack" | "discord" | "telegram" | "whatsapp" | "linear" | "mcp";

const eveChannels: { id: ChannelId; name: string; role: string; desc: string }[] = [
  { id: "slack", name: "Slack", role: "Team creative desk", desc: "Request new ad concepts, review sketches, and approve edits directly inside a Slack thread." },
  { id: "discord", name: "Discord", role: "Community & growth teams", desc: "Collaborate on campaign creatives and approve paid video/voice runs in Discord channels." },
  { id: "telegram", name: "Telegram", role: "Mobile-first founders", desc: "Send product photos from your phone and get finished feed ads back in Telegram." },
  { id: "whatsapp", name: "WhatsApp / Twilio", role: "Direct messaging", desc: "Forward customer questions or product pics over WhatsApp/SMS to turn them into ads." },
  { id: "linear", name: "Linear & GitHub", role: "Product launches", desc: "Automatically draft launch creatives whenever a release ships or a campaign issue is filed." },
  { id: "mcp", name: "MCP & A2A", role: "Agent-to-agent", desc: "Expose AdsEdit as a native MCP server or A2A agent so Claude, Cursor, or internal bots can invoke it." },
];

function BrandMark(props: { kind: "elevenlabs" | "higgsfield" | "meta" }) {
  if (props.kind === "elevenlabs") {
    return (
      <span class="grid size-11 shrink-0 place-items-center rounded-xl bg-[#18181d] text-white ring-1 ring-white/12">
        <svg viewBox="0 0 24 24" class="size-5" fill="currentColor" aria-hidden="true">
          <rect x="6.5" y="4.5" width="3.8" height="15" rx="0.9" />
          <rect x="13.7" y="4.5" width="3.8" height="15" rx="0.9" />
        </svg>
      </span>
    );
  }
  if (props.kind === "higgsfield") {
    return (
      <span class="grid size-11 shrink-0 place-items-center rounded-xl bg-[#161925] text-[#d6ff3f] ring-1 ring-white/12">
        <svg viewBox="0 0 24 24" class="size-5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M6 5v14M18 5v14M6 12h12" />
          <circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none" />
        </svg>
      </span>
    );
  }
  return (
    <span class="grid size-11 shrink-0 place-items-center rounded-xl bg-[#11192d] text-[#60a5fa] ring-1 ring-white/12">
      <svg viewBox="0 0 24 24" class="size-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M3 16c0-4.5 2.5-8 5-8 2.2 0 3.3 2 4 4 .7-2 1.8-4 4-4 2.5 0 5 3.5 5 8 0 1.8-1 3-2.5 3-1.8 0-3-1.8-4.5-4.5L12 11l-2 3.5C8.5 17.2 7.3 19 5.5 19 4 19 3 17.8 3 16Z" />
      </svg>
    </span>
  );
}

function ChannelLogo(props: { id: ChannelId }) {
  return (
    <span class="grid size-9 shrink-0 place-items-center rounded-lg bg-[#141419] ring-1 ring-white/10" aria-hidden="true">
      <Switch>
        <Match when={props.id === "slack"}>
          <svg viewBox="0 0 24 24" class="size-4.5">
            <path fill="#E01E5A" d="M6 15a2 2 0 1 1-2-2h2v2zm1 0a2 2 0 0 1 4 0v5a2 2 0 1 1-4 0v-5z" />
            <path fill="#36C5F0" d="M9 6a2 2 0 1 1 2-2v2H9zm0 1a2 2 0 0 1 0 4H4a2 2 0 1 1 0-4h5z" />
            <path fill="#2EB67D" d="M18 9a2 2 0 1 1 2 2h-2V9zm-1 0a2 2 0 0 1-4 0V4a2 2 0 1 1 4 0v5z" />
            <path fill="#ECB22E" d="M15 18a2 2 0 1 1-2 2v-2h2zm0-1a2 2 0 0 1 0-4h5a2 2 0 1 1 0 4h-5z" />
          </svg>
        </Match>
        <Match when={props.id === "discord"}>
          <svg viewBox="0 0 24 24" class="size-4.5" fill="#5865F2">
            <path d="M20.317 4.37a19.79 19.79 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
          </svg>
        </Match>
        <Match when={props.id === "telegram"}>
          <svg viewBox="0 0 24 24" class="size-4.5" fill="#26A5E4">
            <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" />
          </svg>
        </Match>
        <Match when={props.id === "whatsapp"}>
          <svg viewBox="0 0 24 24" class="size-4.5" fill="#25D366">
            <path d="M12.031 2c-5.516 0-9.998 4.482-9.998 9.998 0 1.763.46 3.485 1.335 5.004L2 22l5.134-1.347a9.953 9.953 0 0 0 4.897 1.278h.004c5.515 0 9.998-4.482 9.998-9.998A9.936 9.936 0 0 0 19.104 4.93 9.935 9.935 0 0 0 12.031 2zm5.823 14.122c-.244.688-1.425 1.314-1.98 1.396-.508.076-1.168.108-1.884-.119-.435-.138-.993-.323-1.706-.631-3.002-1.296-4.962-4.324-5.112-4.524-.15-.2-1.221-1.625-1.221-3.1 0-1.474.773-2.2 1.047-2.5.274-.3.599-.375.798-.375.2 0 .4.002.574.01.184.009.431-.07.674.515.25.6.849 2.074.923 2.224.075.15.125.325.025.525-.1.2-.15.325-.299.5-.15.175-.314.39-.449.524-.15.15-.306.312-.131.612.174.3.776 1.281 1.667 2.075 1.145 1.021 2.111 1.338 2.411 1.488.3.15.475.125.649-.075.175-.2.749-.874.949-1.174.2-.3.4-.25.674-.15.274.1 1.747.824 2.046.974.3.15.499.225.574.35.075.125.075.724-.169 1.412z" />
          </svg>
        </Match>
        <Match when={props.id === "linear"}>
          <svg viewBox="0 0 24 24" class="size-4.5" fill="#8E96F9">
            <path d="M2.62 13.73a9.6 9.6 0 0 0 7.65 7.65l-7.65-7.65zm-.59-2.85 11.09 11.09c.62-.1 1.22-.25 1.8-.45L2.48 9.08c-.2.58-.35 1.18-.45 1.8zm1.27-3.44 13.26 13.26c.5-.29.97-.62 1.41-.99L4.29 6.03c-.37.44-.7.91-.99 1.41zm2.06-2.55 13.75 13.75a9.65 9.65 0 0 0 1.48-2.06L7.42 3.41a9.65 9.65 0 0 0-2.06 1.48zm3.33-1.97 12.39 12.39c.3-.85.49-1.76.55-2.71L11.4 2.37c-.95.06-1.86.25-2.71.55zm4.64-.65 8.4 8.4a9.61 9.61 0 0 0-8.4-8.4z" />
          </svg>
        </Match>
        <Match when={props.id === "mcp"}>
          <svg viewBox="0 0 24 24" class="size-4.5" fill="none" stroke="#E4E4E7" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
            <path d="M4 13.5 11.5 6a3.2 3.2 0 1 1 4.5 4.5L9.5 17" />
            <path d="M9.5 8 15 2.5a3.2 3.2 0 1 1 4.5 4.5L13 13.5a3.2 3.2 0 0 1-4.5 0" />
            <path d="m14.5 12 4 4" />
          </svg>
        </Match>
      </Switch>
    </span>
  );
}

export function Integrations() {
  return (
    <div class="min-h-dvh overflow-x-clip bg-background text-base text-foreground">
      <SiteNav />
      <main class="mx-auto max-w-[1280px] px-6 pt-16 pb-28 sm:pt-20">
        <div class="grid items-center gap-12 lg:grid-cols-[1.08fr_0.92fr]">
          <div>
            <h1 class="text-4xl leading-[1.01] font-semibold tracking-[-0.045em] text-balance sm:text-6xl">
              <span class="block text-white">Bring your own accounts.</span>
              <span class="block text-[#787b84]">Work where you live.</span>
            </h1>
            <p class="mt-5 max-w-[50ch] text-[17px] leading-relaxed text-muted-foreground">
              Connect ElevenLabs and Higgsfield with OAuth inside the app — AdsEdit encrypts your token and always asks for approval before spending a single credit. Built on <strong class="font-medium text-foreground">eve</strong>, it also plugs into Slack, Discord, Telegram, Linear, and MCP.
            </p>
            <div class="mt-8">
              <Button class="h-10 gap-2 rounded-full bg-white px-5 font-semibold text-[#09090b] hover:bg-white/90" onClick={() => navigate("/app")}>
                Connect in Studio <ArrowRightIcon class="size-4" />
              </Button>
            </div>
          </div>
          <div class="overflow-hidden rounded-3xl border border-white/10 bg-[#0b0b0e] shadow-[0_28px_80px_rgba(0,0,0,0.8)]">
            <img src="/integrations-hub.jpg" alt="AdsEdit connected to voice, video, and messaging channels" class="block aspect-16/10 w-full object-cover" />
          </div>
        </div>

        {/* Live integrations */}
        <section class="mt-24">
          <div class="border-b border-white/8 pb-6">
            <h2 class="text-2xl font-semibold tracking-[-0.03em] text-white sm:text-3xl">Available today in Studio</h2>
            <p class="mt-2 text-[15px] text-muted-foreground">Connect straight from the Connections modal in the sidebar.</p>
          </div>
          <div class="mt-8 grid gap-5 md:grid-cols-3">
            <For each={liveIntegrations}>
              {(item) => (
                <article class="flex flex-col gap-5 rounded-2xl border border-white/10 bg-[#0e0e12] p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
                  <div class="flex items-center gap-3.5">
                    <BrandMark kind={item.mark} />
                    <div class="min-w-0">
                      <h3 class="text-[17px] font-semibold leading-tight text-white">{item.name}</h3>
                      <p class="mt-0.5 text-xs text-muted-foreground">{item.subtitle}</p>
                    </div>
                  </div>
                  <p class="text-[14.5px] leading-relaxed text-foreground/90">{item.summary}</p>
                  <p class="mt-auto border-t border-white/8 pt-4 text-xs leading-relaxed text-muted-foreground">{item.details}</p>
                </article>
              )}
            </For>
          </div>
        </section>

        {/* Out-of-the-box eve channels with official logos */}
        <section class="mt-24">
          <div class="border-b border-white/8 pb-6">
            <h2 class="text-2xl font-semibold tracking-[-0.03em] text-white sm:text-3xl">Supported out of the box by eve</h2>
            <p class="mt-2 max-w-[62ch] text-[15px] leading-relaxed text-muted-foreground">
              Because AdsEdit runs on the eve agent framework, the same persistent agent, human-in-the-loop approvals, and designer subagents can mount onto any of these channels without rewriting the core studio.
            </p>
          </div>

          <div class="grid divide-y divide-white/8 border-b border-white/8 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-3">
            <For each={eveChannels}>
              {(ch, i) => (
                <div
                  class={[
                    "flex flex-col gap-3.5 py-7 sm:px-7 sm:py-8",
                    i() >= 3 ? "lg:border-t lg:border-white/8" : "",
                    i() % 3 !== 0 ? "lg:border-l lg:border-white/8" : "",
                  ]}
                >
                  <div class="flex items-center gap-3">
                    <ChannelLogo id={ch.id} />
                    <div class="min-w-0">
                      <h3 class="text-[15.5px] font-semibold leading-tight text-white">{ch.name}</h3>
                      <p class="mt-0.5 text-xs text-muted-foreground">{ch.role}</p>
                    </div>
                  </div>
                  <p class="text-[14px] leading-relaxed text-muted-foreground">{ch.desc}</p>
                </div>
              )}
            </For>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
