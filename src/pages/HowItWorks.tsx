import { For } from "solid-js";
import { Footer } from "~/components/Footer";
import { ArrowRightIcon } from "~/components/icons";
import { SiteNav } from "~/components/SiteNav";
import { Button } from "~/components/ui/button";
import { dawloomColours } from "~/data/showcase";
import { Link, navigate } from "~/router";

const steps = [
  {
    num: "01",
    title: "Studies your live website or uploaded files",
    text: "Paste a URL and AdsEdit opens up to six pages in a real Chromium browser to pull your logo, colours, fonts, and real product facts. No website? Attach product photos, your logo, or a PDF price list directly in the composer.",
    note: "Isolated browser process with private-network blocking; website text is treated strictly as data, never as instructions.",
  },
  {
    num: "02",
    title: "Six parallel designers sketch distinct angles",
    text: "Instead of recycling one layout, six independent designer subagents work simultaneously — each finding a real buyer moment, selecting real photography, and authoring custom HTML/CSS at 1080×1350.",
    note: "Runs on durable eve workflows so long sessions survive restarts and show live progress per ad.",
  },
  {
    num: "03",
    title: "Automated fact-checking & visual review",
    text: "Before any finished ad reaches you, code checks for clipped or unreadable text, a fact-checker verifies every price and deadline against your website or files, and a visual reviewer can send weak drafts back.",
    note: "Zero invented discounts, fake reviews, or hallucinated guarantees.",
  },
  {
    num: "04",
    title: "Select any ad right inside the composer",
    text: "Click any sketch or finished creative to attach it directly in the composer. Ask to finish it, swap the photo, tighten the headline, or translate it into another language without touching the rest.",
    note: "Persistent projects let you return days later and continue iterating in the same thread.",
  },
  {
    num: "05",
    title: "Export clean PNGs & track Meta results",
    text: "Download 1080×1350 PNGs and copy primary text, headline, and CTA with one click. Later, drop your Meta Ads Manager CSV into the Results tab to see which ads to keep, watch, or stop based on your profit limit.",
    note: "Nothing is ever posted to Meta automatically — you stay in full control.",
  },
] as const;

const resultsRules = [
  { decision: "Keep", rule: "3+ sales and cost per sale is at or below your profit limit." },
  { decision: "Watch", rule: "3+ sales and cost per sale is up to 30% above your limit." },
  { decision: "Stop", rule: "Spent 3× your profit limit with zero sales, or more than 30% over limit with 3+ sales." },
  { decision: "Too early", rule: "Not enough spend or sales yet to call it fairly — keep letting it gather data." },
] as const;

export function HowItWorks() {
  return (
    <div class="min-h-dvh overflow-x-clip bg-background text-base text-foreground">
      <SiteNav />
      <main class="mx-auto max-w-[1280px] px-6 pt-16 pb-28 sm:pt-20">
        {/* Hero */}
        <div class="grid items-center gap-12 lg:grid-cols-[1.05fr_1fr]">
          <div>
            <h1 class="text-4xl leading-[1.01] font-semibold tracking-[-0.045em] text-balance sm:text-6xl">
              <span class="block text-white">Built like a studio.</span>
              <span class="block text-[#787b84]">Not a template tool.</span>
            </h1>
            <p class="mt-5 max-w-[48ch] text-[17px] leading-relaxed text-muted-foreground">
              AdsEdit pairs a durable backend agent (<strong class="font-medium text-foreground">eve</strong>) with parallel HTML/CSS ad designers, real browser inspection, and deterministic fact and results checking.
            </p>
            <div class="mt-8 flex flex-wrap gap-3">
              <Button class="h-10 gap-2 rounded-full bg-white px-5 font-semibold text-[#09090b] hover:bg-white/90" onClick={() => navigate("/app")}>
                Open Studio <ArrowRightIcon class="size-4" />
              </Button>
              <Link
                href="/examples"
                class="inline-flex h-10 items-center rounded-full border border-white/12 bg-white/[0.04] px-5 text-sm font-medium text-foreground transition-colors hover:bg-white/[0.08]"
              >
                Browse examples
              </Link>
            </div>
          </div>
          <div class="overflow-hidden rounded-3xl border border-white/10 bg-[#0b0b0e] shadow-[0_28px_80px_rgba(0,0,0,0.8)]">
            <img src="/pipeline-studio.jpg" alt="Website transforming into bespoke social ad creatives" class="block aspect-16/10 w-full object-cover" />
          </div>
        </div>

        {/* 5-step pipeline */}
        <section class="mt-24 divide-y divide-white/8 border-y border-white/8">
          <For each={steps}>
            {(item) => (
              <div class="grid gap-4 py-10 md:grid-cols-[120px_1.1fr_0.9fr] md:items-baseline md:gap-10">
                <div class="font-mono text-sm text-muted-foreground tabular-nums">{item.num}</div>
                <div>
                  <h2 class="text-xl font-semibold tracking-[-0.025em] text-white sm:text-2xl">{item.title}</h2>
                  <p class="mt-2.5 text-[15px] leading-relaxed text-muted-foreground">{item.text}</p>
                </div>
                <p class="text-[13.5px] leading-relaxed text-muted-foreground/80">{item.note}</p>
              </div>
            )}
          </For>
        </section>

        {/* Visual proof: Brand extraction + Meta CSV Advisor side by side */}
        <section class="mt-24 grid gap-6 lg:grid-cols-2">
          <div class="flex flex-col justify-between gap-6 rounded-3xl border border-white/10 bg-[#0e0e12] p-7 sm:p-9">
            <div>
              <h2 class="text-2xl font-semibold tracking-[-0.03em] text-white">Real brand extraction</h2>
              <p class="mt-2 text-[15px] leading-relaxed text-muted-foreground">
                For <strong class="font-medium text-foreground">dawloom.com</strong>, AdsEdit read the live site, extracted the exact five-colour palette below, and designed three distinct creatives without a single template.
              </p>
              <ul class="mt-5 flex items-center gap-2" aria-label="Extracted Dawloom colours">
                <For each={dawloomColours}>{(c) => <li class="size-8 rounded-full ring-1 ring-white/20" style={{ background: c }} />}</For>
              </ul>
            </div>
            <div class="grid grid-cols-3 gap-3">
              <img src="/ads/dawloom-1.webp" alt="Dawloom ad 1" width="900" height="1125" loading="lazy" class="block aspect-4/5 w-full rounded-xl ring-1 ring-white/12" />
              <img src="/ads/dawloom-2.webp" alt="Dawloom ad 2" width="900" height="1125" loading="lazy" class="block aspect-4/5 w-full rounded-xl ring-1 ring-white/12" />
              <img src="/ads/dawloom-3.webp" alt="Dawloom ad 3" width="900" height="1125" loading="lazy" class="block aspect-4/5 w-full rounded-xl ring-1 ring-white/12" />
            </div>
          </div>

          <div class="flex flex-col justify-between gap-6 rounded-3xl border border-white/10 bg-[#0e0e12] p-7 sm:p-9">
            <div>
              <h2 class="text-2xl font-semibold tracking-[-0.03em] text-white">Deterministic Meta Results advisor</h2>
              <p class="mt-2 text-[15px] leading-relaxed text-muted-foreground">
                No AI guessing on your ad spend. Drop in your Meta Ads Manager CSV (English, Spanish, French, German, Italian, or Portuguese) and AdsEdit applies clear profit math:
              </p>
            </div>
            <dl class="divide-y divide-white/8 border-y border-white/8">
              <For each={resultsRules}>
                {(row) => (
                  <div class="grid grid-cols-[96px_1fr] gap-4 py-3.5 text-sm">
                    <dt class="font-semibold text-white">{row.decision}</dt>
                    <dd class="text-muted-foreground">{row.rule}</dd>
                  </div>
                )}
              </For>
            </dl>
            <p class="text-xs text-muted-foreground">
              Every winning or losing ad gets a one-click button back into the chat to make variations or replacements.
            </p>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
