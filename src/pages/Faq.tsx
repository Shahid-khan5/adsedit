import { For } from "solid-js";
import { Footer } from "~/components/Footer";
import { ArrowRightIcon } from "~/components/icons";
import { SiteNav } from "~/components/SiteNav";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "~/components/ui/accordion";
import { Button } from "~/components/ui/button";
import { faqItems } from "~/data/showcase";
import { navigate } from "~/router";

export function Faq() {
  return (
    <div class="min-h-dvh overflow-x-clip bg-background text-base text-foreground">
      <SiteNav />
      <main class="mx-auto max-w-[1280px] px-6 pt-16 pb-28 sm:pt-20">
        <div class="grid gap-12 lg:grid-cols-[0.8fr_1.4fr] lg:items-start">
          <div class="lg:sticky lg:top-24">
            <h1 class="text-4xl leading-[1.02] font-semibold tracking-[-0.045em] text-balance text-white sm:text-6xl">
              Questions
            </h1>
            <p class="mt-4 max-w-[38ch] text-[16px] leading-relaxed text-muted-foreground">
              Straight answers about how AdsEdit works, what it costs, and how your websites, photos, and connected accounts are handled.
            </p>
            <div class="mt-8 rounded-2xl border border-white/10 bg-[#0e0e12] p-6">
              <h2 class="text-base font-semibold text-white">Ready to try it on your business?</h2>
              <p class="mt-1.5 text-sm text-muted-foreground">Paste your website or drop a product photo to see your first six ad concepts.</p>
              <Button class="mt-5 h-10 gap-2 rounded-full bg-white px-5 font-semibold text-[#09090b] hover:bg-white/90" onClick={() => navigate("/app")}>
                Open Studio <ArrowRightIcon class="size-4" />
              </Button>
            </div>
          </div>

          <div class="rounded-3xl border border-white/10 bg-[#0e0e12] px-6 py-2 sm:px-8">
            <Accordion>
              <For each={faqItems}>
                {([question, answer], i) => (
                  <AccordionItem value={`q${i()}`}>
                    <AccordionTrigger class="py-6 text-[17px] font-medium text-white">{question}</AccordionTrigger>
                    <AccordionContent class="max-w-[66ch] pb-6 text-[15px] leading-relaxed text-muted-foreground">{answer}</AccordionContent>
                  </AccordionItem>
                )}
              </For>
            </Accordion>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
