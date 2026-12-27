import { Match, Switch } from "solid-js";
import type { Media } from "../../agent/lib/ads";

/** A voice, a video or a picture that is not an ad. */
export function MediaCard(props: { media: Media }) {
  const is = (kind: string) => props.media.type?.startsWith(kind) ?? false;
  return (
    <figure class="flex max-w-md flex-col gap-2 text-sm">
      <Switch>
        <Match when={is("video/")}><video controls playsinline preload="metadata" src={props.media.url} class="w-full rounded-xl bg-muted" /></Match>
        <Match when={is("audio/")}><audio controls preload="metadata" src={props.media.url} class="w-full" /></Match>
        <Match when={is("image/")}><img src={props.media.url} alt={props.media.about} class="w-full rounded-xl" /></Match>
      </Switch>
      <figcaption class="flex justify-between gap-3 text-muted-foreground">
        <span class="line-clamp-2">{props.media.about}</span>
        <a href={props.media.url} download class="shrink-0 font-medium text-foreground underline-offset-4 hover:underline">Download</a>
      </figcaption>
    </figure>
  );
}
