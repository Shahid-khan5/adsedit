import { createSignal, For, Show } from "solid-js";
import { rememberFirst } from "~/auth";
import { Footer } from "~/components/Footer";
import { ArrowRightIcon } from "~/components/icons";
import { SiteNav } from "~/components/SiteNav";
import { Button } from "~/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "~/components/ui/dialog";
import { gallery, type Category, type GalleryItem } from "~/data/showcase";
import { navigate } from "~/router";

const filters: { id: Category; label: string }[] = [
  { id: "all", label: "All ads" },
  { id: "bakery", label: "Bakery" },
  { id: "software", label: "Software" },
  { id: "flowers", label: "Flower shop" },
];

export function Examples() {
  const [filter, setFilter] = createSignal<Category>("all");
  const [preview, setPreview] = createSignal<GalleryItem>();
  const shown = () => (filter() === "all" ? gallery : gallery.filter((item) => item.category === filter()));

  const launchPrompt = async (text: string) => {
    setPreview(undefined);
    await rememberFirst(text, []);
    navigate("/app");
  };

  return (
    <div class="min-h-dvh overflow-x-clip bg-background text-base text-foreground">
      <SiteNav />
      <main class="mx-auto max-w-[1280px] px-6 pt-16 pb-28 sm:pt-20">
        <div class="flex flex-wrap items-end justify-between gap-6 border-b border-white/8 pb-10">
          <div>
            <h1 class="text-4xl leading-[1.02] font-semibold tracking-[-0.045em] text-balance sm:text-6xl">
              <span class="text-white">Real creatives.</span>{" "}
              <span class="text-[#787b84]">Zero templates.</span>
            </h1>
            <p class="mt-4 max-w-[54ch] text-[16.5px] leading-relaxed text-muted-foreground">
              Every ad below was designed individually around a real buying moment. Click any creative to inspect it full-size or launch the Studio with its prompt.
            </p>
          </div>
          <div class="flex flex-wrap gap-1 rounded-full border border-white/10 bg-[#111115] p-1">
            <For each={filters}>
              {(item) => (
                <button
                  type="button"
                  class={[
                    "rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors",
                    filter() === item.id ? "bg-white text-[#09090b]" : "text-muted-foreground hover:text-foreground",
                  ]}
                  onClick={() => setFilter(item.id)}
                >
                  {item.label}
                </button>
              )}
            </For>
          </div>
        </div>

        <div class="mt-12 grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
          <For each={shown()} keyed={(item) => item.file}>
            {(item) => (
              <button
                type="button"
                class="group flex flex-col gap-3 text-left outline-none"
                onClick={() => setPreview(item())}
              >
                <img
                  src={`/ads/${item().file}.webp`}
                  width="900"
                  height="1125"
                  alt={item().alt}
                  loading="lazy"
                  class="block aspect-4/5 h-auto w-full rounded-2xl ring-1 ring-white/12 shadow-[0_24px_60px_rgba(0,0,0,0.75)] transition-transform duration-200 group-hover:-translate-y-1 group-focus-visible:ring-2 group-focus-visible:ring-ring"
                />
                <div class="flex w-full items-center justify-between gap-2 px-0.5 text-xs">
                  <span class="truncate font-medium text-foreground">{item().angle}</span>
                  <span class="shrink-0 text-muted-foreground">{item().brand}</span>
                </div>
              </button>
            )}
          </For>
        </div>

        <section class="mt-24 flex flex-wrap items-center justify-between gap-6 rounded-3xl border border-white/10 bg-[#0e0e12] p-8 sm:p-10">
          <div>
            <h2 class="text-2xl font-semibold tracking-[-0.03em] text-white sm:text-3xl">Want six concepts for your own business?</h2>
            <p class="mt-2 text-[15px] text-muted-foreground">Paste your website or drop product photos — takes a couple of minutes.</p>
          </div>
          <Button class="h-11 gap-2 rounded-full bg-white px-6 font-semibold text-[#09090b] hover:bg-white/90" onClick={() => navigate("/app")}>
            Open Studio <ArrowRightIcon class="size-4" />
          </Button>
        </section>
      </main>
      <Footer note="The flower shop and the bakery are made-up examples." />

      <Dialog open={preview() !== undefined} onOpenChange={(open) => !open && setPreview(undefined)}>
        <DialogContent class="max-h-[90dvh] overflow-y-auto rounded-2xl border border-white/10 bg-[#111115] p-5 sm:max-w-2xl sm:p-6">
          <Show when={preview()}>
            {(item) => (
              <div class="grid gap-6 sm:grid-cols-[1fr_0.95fr] sm:items-center">
                <img src={`/ads/${item().file}.webp`} alt={item().alt} width="900" height="1125" class="block aspect-4/5 w-full rounded-xl ring-1 ring-white/12" />
                <div class="flex flex-col gap-4">
                  <div>
                    <DialogTitle class="text-xl font-semibold tracking-[-0.02em] text-white">{item().angle}</DialogTitle>
                    <DialogDescription class="mt-1 text-sm text-muted-foreground">{item().brand}</DialogDescription>
                  </div>
                  <div class="rounded-xl border border-white/10 bg-[#0b0b0e] p-4 text-xs leading-relaxed text-muted-foreground">
                    <span class="mb-1.5 block font-medium text-foreground">Example prompt</span>
                    “{item().prompt}”
                  </div>
                  <Button class="h-10 gap-2 rounded-full bg-white font-semibold text-[#09090b] hover:bg-white/90" onClick={() => void launchPrompt(item().prompt)}>
                    Open this prompt in Studio <ArrowRightIcon class="size-4" />
                  </Button>
                </div>
              </div>
            )}
          </Show>
        </DialogContent>
      </Dialog>
    </div>
  );
}
