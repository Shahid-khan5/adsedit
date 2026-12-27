import { Show } from "solid-js";
import { Logo } from "~/components/Logo";
import { Link } from "~/router";

/** Where people can write to us. Empty: no address is shown. */
export const contact = "";

export function Footer(props: { note?: string }) {
  return (
    <footer class="border-t border-white/8 text-sm text-muted-foreground">
      <div class="mx-auto flex max-w-[1280px] flex-wrap items-center gap-x-8 gap-y-4 px-6 py-8">
        <Link href="/" class="inline-flex items-center"><Logo class="h-6 text-foreground" /></Link>
        <Show when={props.note}><p class="max-w-[52ch]">{props.note}</p></Show>
        <nav class="flex flex-wrap gap-6 md:ml-auto" aria-label="About AdsEdit">
          <Link href="/examples" class="hover:text-foreground">Examples</Link>
          <Link href="/how-it-works" class="hover:text-foreground">How it works</Link>
          <Link href="/integrations" class="hover:text-foreground">Integrations</Link>
          <Link href="/faq" class="hover:text-foreground">FAQ</Link>
          <Link href="/privacy" class="hover:text-foreground">Privacy</Link>
          <Link href="/terms" class="hover:text-foreground">Terms</Link>
          <Show when={contact}><a href={`mailto:${contact}`} class="hover:text-foreground">Contact</a></Show>
        </nav>
      </div>
    </footer>
  );
}
