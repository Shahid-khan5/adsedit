import { createSignal, For, Match, Switch, type Component } from "solid-js";
import type { JSX } from "@solidjs/web";
import { rememberFirst } from "~/auth";
import { Footer } from "~/components/Footer";
import { ArrowRightIcon } from "~/components/icons";
import { SiteNav } from "~/components/SiteNav";
import { StartBox } from "~/components/StartBox";
import { dawloomColours } from "~/data/showcase";
import { Link, navigate } from "~/router";
import { createUploads } from "~/uploads";

function Start() {
  const uploads = createUploads(true);
  const [busy, setBusy] = createSignal(false);
  const start = async (text: string) => {
    setBusy(true);
    await rememberFirst(text, uploads.files());
    navigate("/app");
  };
  return <StartBox busy={busy()} uploads={uploads} onSend={(text) => void start(text)} />;
}

function Ad(props: { file: string; alt: string; class?: string; eager?: boolean }) {
  return (
    <img
      src={`/ads/${props.file}.webp`}
      width="900"
      height="1125"
      alt={props.alt}
      loading={props.eager ? "eager" : "lazy"}
      class={[
        "block h-auto w-full rounded-2xl ring-1 ring-white/12 shadow-[0_24px_60px_rgba(0,0,0,0.75)] transition-transform duration-200",
        props.class,
      ]}
    />
  );
}

const Title: Component<{ class?: string; children: JSX.Element }> = (props) => (
  <h2 class={["text-3xl font-semibold tracking-[-0.04em] text-balance sm:text-5xl", props.class]}>{props.children}</h2>
);

type StudioTab = "message" | "website" | "edit";

const studioTabs: { id: StudioTab; label: string; project: string; dot: string }[] = [
  { id: "message", label: "From a message", project: "Harbour Crumb", dot: "#d97706" },
  { id: "website", label: "From a website", project: "dawloom.com", dot: "#e8641b" },
  { id: "edit", label: "Edit & Voice", project: "Multi-language & Audio", dot: "#3b82f6" },
];

const pillars = [
  {
    href: "/examples",
    cta: "Browse all 12 examples",
    title: "Real creatives, zero templates",
    text: "Every ad is composed in HTML/CSS around a specific buyer moment — never recycled Canva boxes.",
  },
  {
    href: "/how-it-works",
    cta: "See how it works",
    title: "Fact-checked against your site",
    text: "Reads up to six pages of your website or your PDFs and verifies every price and claim before delivery.",
  },
  {
    href: "/integrations",
    cta: "Explore integrations",
    title: "Voice, video & eve channels",
    text: "Connect ElevenLabs and Higgsfield with credit approval, or run the same agent across Slack, Discord, and MCP.",
  },
] as const;

export function Landing() {
  const [tab, setTab] = createSignal<StudioTab>("message");

  return (
    <div class="min-h-dvh overflow-x-clip bg-background text-base text-foreground">
      <SiteNav />

      <main>
        {/* Focused Pitch-Black Hero */}
        <section class="mx-auto grid max-w-[1280px] items-center gap-12 px-6 pt-16 pb-20 lg:min-h-[min(calc(100dvh-84px),760px)] lg:grid-cols-[1.08fr_1.12fr] lg:gap-16 lg:py-16">
          <div>
            <h1 class="text-[3rem] leading-[0.98] font-semibold tracking-[-0.048em] text-balance sm:text-[4.25rem] lg:text-[4.85rem]">
              <span class="block text-white">Say what you sell.</span>
              <span class="block text-[#787b84]">Get the ads.</span>
            </h1>
            <p class="mt-6 max-w-[46ch] text-[17px] leading-[1.6] text-muted-foreground text-pretty">
              Built for your website, your photos, and <strong class="font-medium text-foreground">your real prices</strong>. AdsEdit sketches six concepts, finishes the ones you select, and exports clean 1080×1350 ads for Meta.
            </p>
            <div class="mt-8 max-w-xl text-sm"><Start /></div>
            <p class="mt-5 text-xs text-muted-foreground/85">
              6 concepts per brief &nbsp;·&nbsp; Fact-checked copy &nbsp;·&nbsp; Nothing posted without you
            </p>
          </div>

          <div class="relative">
            <div class="ad-fan">
              <Ad file="flowers-3" eager alt="Ad: Pide antes de las 13:00. A ticket for a 25 € bouquet, delivered today." />
              <Ad file="flowers-1" eager alt="Ad: ¿Cumpleaños hoy? Llega a tiempo. A chat with a photo of the bouquet." />
              <Ad file="flowers-2" eager alt="Ad: Ramo fresco de temporada, 25 €. A large bouquet on a coral background." />
            </div>
          </div>
        </section>

        {/* Single Interactive Studio Window */}
        <section class="mx-auto max-w-[1280px] border-t border-white/8 px-6 pt-24 sm:pt-28">
          <div class="flex flex-wrap items-end justify-between gap-6">
            <div>
              <Title class="max-w-[18ch]">
                <span class="text-white">One workspace.</span>{" "}
                <span class="text-[#787b84]">From brief to finished ads.</span>
              </Title>
              <p class="mt-3 max-w-[54ch] text-[16px] leading-relaxed text-muted-foreground">
                Every project keeps your brand, your photos, your ad iterations, and your Meta performance report in one persistent thread.
              </p>
            </div>
            <div class="flex flex-wrap gap-1 rounded-full border border-white/10 bg-[#111115] p-1">
              <For each={studioTabs}>
                {(item) => (
                  <button
                    type="button"
                    class={[
                      "rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors",
                      tab() === item.id ? "bg-white text-[#09090b]" : "text-muted-foreground hover:text-foreground",
                    ]}
                    onClick={() => setTab(item.id)}
                  >
                    {item.label}
                  </button>
                )}
              </For>
            </div>
          </div>

          <div class="mt-10 overflow-hidden rounded-3xl border border-white/10 bg-[#0e0e12] shadow-[0_32px_90px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.06)]">
            <div class="flex items-center justify-between border-b border-white/8 bg-[#0a0a0d] px-5 py-3">
              <div class="flex items-center gap-2">
                <span class="size-2.5 rounded-full bg-white/15" />
                <span class="size-2.5 rounded-full bg-white/15" />
                <span class="size-2.5 rounded-full bg-white/15" />
                <span class="ml-3 text-xs font-medium text-muted-foreground">
                  AdsEdit / <span class="text-foreground">{studioTabs.find((t) => t.id === tab())?.project}</span>
                </span>
              </div>
              <span class="text-xs text-muted-foreground max-sm:hidden">Persistent session</span>
            </div>

            <div class="grid lg:grid-cols-[230px_1fr]">
              <aside class="hidden flex-col gap-1 border-r border-white/8 bg-[#0b0b0e] p-3 lg:flex">
                <div class="mb-2 px-2 text-[11px] font-medium tracking-wider text-muted-foreground/70 uppercase">Projects</div>
                <For each={studioTabs}>
                  {(item) => (
                    <button
                      type="button"
                      class={[
                        "flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors",
                        tab() === item.id ? "bg-white/10 font-medium text-white" : "text-muted-foreground hover:bg-white/5 hover:text-foreground",
                      ]}
                      onClick={() => setTab(item.id)}
                    >
                      <span class="size-2 shrink-0 rounded-full" style={{ background: item.dot }} />
                      <span class="truncate">{item.project}</span>
                    </button>
                  )}
                </For>
              </aside>

              <div class="p-6 sm:p-8">
                <Switch>
                  <Match when={tab() === "message"}>
                    <div class="grid gap-8 lg:grid-cols-[0.88fr_1.35fr] lg:items-center">
                      <div class="flex flex-col items-start gap-3 text-[14.5px]">
                        <p class="max-w-[36ch] rounded-2xl rounded-bl-sm bg-primary px-4 py-3 leading-relaxed text-primary-foreground">
                          I run a small bakery in Galway. Sourdough every morning from 6am, 5 euros a loaf.
                        </p>
                        <p class="self-end rounded-2xl rounded-br-sm border border-white/10 bg-[#17171d] px-4 py-3 text-foreground">
                          How do people order?
                        </p>
                        <p class="rounded-2xl rounded-bl-sm bg-primary px-4 py-3 text-primary-foreground">
                          They send me a message
                        </p>
                        <p class="mt-2 text-xs text-muted-foreground">6 sketches generated · 3 finished and fact-checked</p>
                      </div>
                      <div class="grid grid-cols-3 gap-3 sm:gap-4">
                        <Ad file="bakery-1" alt="Ad: Baked while you slept." />
                        <Ad file="bakery-2" alt="Ad: Just add butter." />
                        <Ad file="bakery-3" alt="Ad: Keep one for me?" />
                      </div>
                    </div>
                  </Match>

                  <Match when={tab() === "website"}>
                    <div class="flex flex-col gap-6">
                      <div class="flex flex-wrap items-center justify-between gap-4 border-b border-white/8 pb-4">
                        <div class="flex items-center gap-3 text-sm">
                          <span class="font-medium text-white">dawloom.com</span>
                          <span class="text-muted-foreground">6 pages studied · brand palette extracted</span>
                        </div>
                        <ul class="flex items-center gap-1.5" aria-label="Extracted brand colours">
                          <For each={dawloomColours}>{(colour) => <li class="size-6 rounded-full ring-1 ring-white/20" style={{ background: colour }} />}</For>
                        </ul>
                      </div>
                      <div class="grid grid-cols-3 gap-3 sm:gap-4">
                        <Ad file="dawloom-1" alt="Ad: The internet is down. She is still selling." />
                        <Ad file="dawloom-2" alt="Ad: Your business outgrew Excel." />
                        <Ad file="dawloom-3" alt="Ad: You draw it. We build it." />
                      </div>
                    </div>
                  </Match>

                  <Match when={tab() === "edit"}>
                    <div class="grid gap-6 md:grid-cols-2">
                      <div class="flex flex-col gap-4 rounded-2xl border border-white/8 bg-[#121217] p-5">
                        <p class="text-xs text-muted-foreground"><span class="font-medium text-white">Ad 3 selected</span> — “The same ad in Spanish.”</p>
                        <div class="grid grid-cols-2 gap-3">
                          <Ad file="bakery-3" alt="Before: Keep one for me?" />
                          <Ad file="bakery-3-es" alt="After: ¿Me guardas uno?" />
                        </div>
                      </div>
                      <div class="flex flex-col justify-between gap-4 rounded-2xl border border-white/8 bg-[#121217] p-5">
                        <p class="text-xs text-muted-foreground"><span class="font-medium text-white">Voice & Video</span> — ElevenLabs & Higgsfield</p>
                        <Ad file="dawloom-3" alt="Ad: You draw it. We build it." class="mx-auto max-w-[200px]" />
                        <audio controls preload="metadata" src="/ads/voice.mp3" class="w-full" aria-label="Example voice-over, 14 seconds" />
                      </div>
                    </div>
                  </Match>
                </Switch>
              </div>
            </div>
          </div>
        </section>

        {/* Clean 3-pillar navigation into dedicated deep pages */}
        <section class="mx-auto max-w-[1280px] px-6 pt-24 sm:pt-32">
          <div class="grid divide-y divide-white/8 border-y border-white/8 md:grid-cols-3 md:divide-x md:divide-y-0">
            <For each={pillars}>
              {(p) => (
                <Link href={p.href} class="group flex flex-col justify-between gap-6 py-8 transition-colors hover:bg-white/[0.02] md:px-8 md:py-10">
                  <div>
                    <h3 class="text-lg font-semibold tracking-[-0.02em] text-white">{p.title}</h3>
                    <p class="mt-2.5 text-[14.5px] leading-relaxed text-muted-foreground">{p.text}</p>
                  </div>
                  <span class="inline-flex items-center gap-1.5 text-[13px] font-medium text-white group-hover:underline group-hover:underline-offset-4">
                    {p.cta} <ArrowRightIcon class="size-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </Link>
              )}
            </For>
          </div>
        </section>

        {/* Final CTA */}
        <section class="mx-auto flex max-w-[1280px] flex-col items-center px-6 pt-24 pb-28 text-center sm:pt-32 sm:pb-36">
          <h2 class="text-5xl font-semibold tracking-[-0.045em] text-balance text-white sm:text-7xl">What do you sell?</h2>
          <p class="mt-4 max-w-[44ch] text-[16px] text-muted-foreground">
            Paste your website or describe your product — your first six ad concepts are a few minutes away.
          </p>
          <div class="mt-9 w-full max-w-xl text-left text-sm"><Start /></div>
        </section>
      </main>

      <Footer note="The flower shop and the bakery are made-up examples." />
    </div>
  );
}
