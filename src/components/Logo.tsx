import { cn } from "~/lib/utils";

/** The AdsEdit brand mark (generated with Nano Banana) paired with the Geist wordmark. */
export function Logo(props: { class?: string; markOnly?: boolean }) {
  return (
    <span class={cn("inline-flex items-center gap-2.5 leading-none select-none", props.class ?? "h-7")}>
      <img
        src="/logo-mark.jpg"
        alt={props.markOnly ? "AdsEdit" : ""}
        aria-hidden={props.markOnly ? undefined : "true"}
        class="block aspect-square h-full w-auto shrink-0 rounded-[24%] object-cover shadow-2xs ring-1 ring-black/10"
      />
      {!props.markOnly && (
        <span class="inline-flex items-center text-[15px] leading-none font-semibold tracking-[-0.03em] text-current">
          AdsEdit
        </span>
      )}
    </span>
  );
}
