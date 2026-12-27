import { For, Show } from "solid-js";
import { showFirst } from "./show-first";

export type Board = { name: string; is: string; sells: string; because: string; order: string; colours: string[]; pictures: { id: string; about: string }[]; logo: string | null };

const picture = (id: string) => `/eve/v1/pictures/${id}`;

/** What the agent understood about the business. The person corrects it by writing. */
export function BoardCard(props: { board: Board; latest: boolean }) {
  let piece: HTMLElement | undefined;
  showFirst(() => piece, () => props.latest);
  const pictures = () => props.board.pictures;
  const Words = (words: { title: string; text: string; class?: string; large?: boolean }) => (
    <div class={["flex flex-col justify-between gap-5 rounded-2xl p-5 ring-1 ring-border/75", words.class ?? "bg-card"]}>
      <p class="text-[13px] font-medium opacity-70">{words.title}</p>
      <p class={[words.large ? "text-xl leading-[1.12] font-semibold tracking-[-0.025em] sm:text-2xl" : "text-[16px] leading-snug", "text-balance wrap-anywhere"]}>{words.text}</p>
    </div>
  );
  return (
    <section ref={(el) => (piece = el)} class="board flex scroll-mt-4 flex-col gap-5 pt-2" aria-label="Your business">
      <div>
        <h2 class="text-3xl font-medium tracking-[-0.032em] text-balance sm:text-4xl">This is you, right?</h2>
        <p class="mt-1.5 text-[15px] text-muted-foreground">If something is wrong, write it below.</p>
      </div>
      <div class="grid auto-rows-[minmax(9rem,auto)] grid-cols-2 gap-3 sm:grid-cols-3">
        <Show when={pictures()[0]}>{(one) => <img src={picture(one().id)} alt={one().about} class="size-full min-h-0 rounded-2xl object-cover ring-1 ring-border/75 max-sm:col-span-2 max-sm:max-h-64 sm:row-span-2" />}</Show>
        <Words title="You are" text={props.board.is} large class={pictures().length ? "bg-card" : "bg-card col-span-2"} />
        <Show when={props.board.colours.length}>
          <div class="flex overflow-hidden rounded-2xl ring-1 ring-border/80" role="img" aria-label="Your colours"><For each={props.board.colours}>{(colour) => <i class="flex-1" style={{ background: colour }} />}</For></div>
        </Show>
        <Words title="You sell" text={props.board.sells} large class="bg-primary text-primary-foreground ring-transparent" />
        <Show when={pictures()[1]}>{(two) => <img src={picture(two().id)} alt={two().about} class="size-full max-h-60 min-h-0 rounded-2xl object-cover ring-1 ring-border/75" />}</Show>
        <Words title="People choose you because" text={props.board.because} />
        <Words title="They get it by" text={props.board.order} class={props.board.colours.length && pictures().length === 2 ? "bg-card sm:col-span-2" : props.board.colours.length && pictures().length === 1 ? "bg-card sm:col-span-3" : "bg-card"} />
        <Show when={pictures()[2]}>{(three) => <img src={picture(three().id)} alt={three().about} class="size-full max-h-60 min-h-0 rounded-2xl object-cover ring-1 ring-border/75 max-sm:col-span-2" />}</Show>
      </div>
    </section>
  );
}
