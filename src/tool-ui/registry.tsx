import type { Spec } from "@json-render/core";
import { Match, Show, Switch } from "solid-js";
import type { AdsState, Media } from "../../agent/lib/ads";
import type { CampaignPlan } from "../../agent/lib/campaign-plan";
import { AdsBoard, type AnyAd } from "../ads/AdCard";
import { designers } from "../ads/progress";
import { IdeaWall } from "../ads/IdeaWall";
import { BoardCard, type Board } from "./board";
import { CampaignPlanCard } from "./CampaignPlanCard";
import { GeneratedUI } from "./generated";
import { MediaCard } from "./media";
import { AnsweredQuestion, ApprovalCard, QuestionCard, ToolLine, type ToolProps } from "./parts";

const isSpec = (value: unknown): value is Spec =>
  typeof value === "object" && value !== null && "root" in value && "elements" in value;

/** A tool call: an approval box, or one line, with generated UI under it when the tool returned some. */
export function ToolUI(props: ToolProps & { latest: boolean; agents: Parameters<typeof designers>[0]; selectedIds: string[]; onToggleSelect: (ad: AnyAd) => void; onSay: (text: string) => void }) {
  const asking = () => props.part.interaction?.status === "open" && props.part.interaction.answer === undefined;
  const spec = () => (props.part.state === "completed" && isSpec(props.part.output) ? props.part.output : undefined);
  const plan = () => (props.part.output as { plan?: CampaignPlan } | undefined)?.plan;
  // While the tool runs, output is its newest snapshot.
  const state = () => {
    const output = props.part.output as Partial<AdsState> | undefined;
    if (!output?.ads || !output.progress || !output.failed) return undefined;
    const now = props.part.state === "running" ? designers(props.agents, props.part.callId) : undefined;
    return { ...(output as AdsState), progress: output.progress.map((one) => ({ ...one, ...now?.get(one.id) })) };
  };
  return (
    <div class="flex w-full min-w-0 flex-col gap-2 text-sm" data-tool={props.part.name} data-state={props.part.state}>
      <Switch fallback={<ToolLine part={props.part} />}>
        <Match when={props.part.name === "plan_campaign" && plan()}>
          {(currentPlan) => (
            <CampaignPlanCard
              plan={currentPlan()}
              interactionId={asking() ? props.part.interaction?.interactionId : undefined}
              busy={props.busy}
              respond={props.respond}
            />
          )}
        </Match>
        <Match when={asking() && props.part.interaction?.request.kind === "question"}>
          <QuestionCard {...props} />
        </Match>
        <Match when={asking()}>
          <ApprovalCard {...props} />
        </Match>
        <Match when={props.part.name === "ask_question"}>
          <AnsweredQuestion part={props.part} />
        </Match>
      </Switch>
      <Show when={props.part.state === "completed" ? (props.part.output as { board?: Board } | undefined)?.board : undefined}>
        {(board) => <BoardCard board={board()} latest={props.latest} />}
      </Show>
      <Show when={state()}>
        {(now) => (
          <Show
            when={props.part.name === "show_ideas"}
            fallback={<AdsBoard state={now()} working={props.part.state === "running"} busy={props.busy} selectedIds={props.selectedIds} onToggleSelect={props.onToggleSelect} onSay={props.onSay} />}
          >
            <IdeaWall state={now()} working={props.part.state === "running"} busy={props.busy} selectedIds={props.selectedIds} onToggleSelect={props.onToggleSelect} onSay={props.onSay} />
          </Show>
        )}
      </Show>
      <Show when={props.part.state === "completed" ? (props.part.output as { media?: Media } | undefined)?.media : undefined}>
        {(media) => <MediaCard media={media()} />}
      </Show>
      <Show when={spec()}>{(found) => <GeneratedUI spec={found()} />}</Show>
    </div>
  );
}
