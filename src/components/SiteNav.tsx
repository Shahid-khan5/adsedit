import { createMemo, createSignal, For, Loading, Show } from "solid-js";
import { reviewerLogin } from "~/auth";
import { MenuIcon } from "~/components/icons";
import { Logo } from "~/components/Logo";
import { Button } from "~/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "~/components/ui/sheet";
import { Link, navigate, route } from "~/router";

const navItems = [
  { href: "/examples", label: "Examples" },
  { href: "/how-it-works", label: "How it works" },
  { href: "/integrations", label: "Integrations" },
  { href: "/faq", label: "FAQ" },
] as const;

/** VolumeReel-inspired floating dark-glass pill navbar shared across all public pages. */
export function SiteNav() {
  const [menuOpen, setMenuOpen] = createSignal(false);
  const reviewer = createMemo(() => reviewerLogin());
  const go = (href: string) => {
    setMenuOpen(false);
    navigate(href);
  };

  return (
    <div class="sticky top-4 z-30 mx-auto max-w-[1060px] px-4">
      <header class="flex h-13 items-center justify-between gap-3 rounded-full border border-white/10 bg-[#111114]/88 pr-2 pl-4 shadow-[0_14px_40px_rgba(0,0,0,0.7),inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-xl">
        <Link href="/" class="inline-flex h-full items-center transition-opacity hover:opacity-85">
          <Logo class="h-6" />
        </Link>
        <nav class="flex items-center gap-6 text-[13px] max-md:hidden" aria-label="Main">
          <For each={navItems}>
            {(item) => (
              <Link
                href={item.href}
                class={[
                  "inline-flex items-center transition-colors",
                  route() === item.href ? "font-medium text-white" : "text-muted-foreground hover:text-foreground",
                ]}
              >
                {item.label}
              </Link>
            )}
          </For>
        </nav>
        <div class="flex items-center gap-1.5 sm:gap-2">
          <Loading>
            <Show when={reviewer()}>
              <button
                type="button"
                class="rounded-full border border-white/20 px-3 py-1.5 text-[13px] font-medium whitespace-nowrap text-white transition-colors hover:bg-white/10 max-lg:hidden"
                onClick={() => navigate("/login")}
              >
                Reviewer login
              </button>
            </Show>
          </Loading>
          <button
            type="button"
            class="px-3 py-1.5 text-[13px] font-medium text-muted-foreground transition-colors hover:text-foreground max-md:hidden"
            onClick={() => navigate("/login")}
          >
            Sign in
          </button>
          <button
            type="button"
            class="rounded-full bg-white px-4 py-1.5 text-[13px] font-semibold text-[#09090b] shadow-[0_2px_12px_rgba(255,255,255,0.18)] transition-all hover:bg-white/90 active:scale-[0.98]"
            onClick={() => navigate("/signup")}
          >
            Get AdsEdit
          </button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Open menu"
            class="rounded-full text-white/80 hover:bg-white/10 hover:text-white md:hidden"
            onClick={() => setMenuOpen(true)}
          >
            <MenuIcon class="size-4.5" />
          </Button>
        </div>
      </header>

      <Sheet open={menuOpen()} onOpenChange={setMenuOpen}>
        <SheetContent side="right" class="w-[min(86vw,320px)] border-white/10 bg-[#0b0b0e] p-5 text-white">
          <SheetHeader class="p-0 pb-4 text-left">
            <SheetTitle class="sr-only">Navigation</SheetTitle>
            <Link href="/" class="inline-flex items-center" onClick={() => setMenuOpen(false)}>
              <Logo class="h-6" />
            </Link>
          </SheetHeader>
          <nav class="flex flex-col gap-1 border-t border-white/10 pt-4" aria-label="Mobile">
            <For each={navItems}>
              {(item) => (
                <button
                  type="button"
                  class={[
                    "flex items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-[15px] transition-colors",
                    route() === item.href
                      ? "bg-white/10 font-medium text-white"
                      : "text-white/70 hover:bg-white/6 hover:text-white",
                  ]}
                  onClick={() => go(item.href)}
                >
                  <span>{item.label}</span>
                </button>
              )}
            </For>
          </nav>
          <div class="mt-auto flex flex-col gap-2 border-t border-white/10 pt-4">
            <Loading>
              <Show when={reviewer()}>
                <Button
                  type="button"
                  variant="outline"
                  class="h-10 w-full rounded-xl border-white/15 bg-transparent text-white hover:bg-white/8"
                  onClick={() => go("/login")}
                >
                  Reviewer login
                </Button>
              </Show>
            </Loading>
            <Button
              type="button"
              variant="outline"
              class="h-10 w-full rounded-xl border-white/15 bg-transparent text-white hover:bg-white/8"
              onClick={() => go("/login")}
            >
              Sign in
            </Button>
            <Button
              type="button"
              class="h-10 w-full rounded-xl bg-white font-semibold text-[#09090b] hover:bg-white/90"
              onClick={() => go("/signup")}
            >
              Get AdsEdit
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
