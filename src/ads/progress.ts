import type { ConversationAgentSession } from "eve/client";
import type { AdProgress } from "../../agent/lib/ads";

type Followed = Readonly<Record<string, ConversationAgentSession>>;

/** What each designer does now. eve lets the page follow their own sessions. */
export function designers(agents: Followed, callId: string): Map<string, Pick<AdProgress, "steps" | "draft">> {
  const found = new Map<string, Pick<AdProgress, "steps" | "draft">>();
  for (const { name, callId: from, owner, observation } of Object.values(agents)) {
    if (name !== "designer" || (from ?? ("callId" in owner ? owner.callId : "")) !== callId || observation.status === "not-followed") continue;
    const { messages } = observation.conversation;
    const order = messages.flatMap((m) => (m.role === "user" ? m.parts : [])).flatMap((p) => (p.type === "text" ? [p.text] : []))[0] ?? "";
    const ad = /"ad":"(ad-\d+)"/.exec(order)?.[1];
    if (!ad) continue;
    const tools = messages.flatMap((m) => m.parts).flatMap((p) => (p.type === "tool" ? [p] : []));
    const drafts = tools.flatMap((t) => (t.output as { draft?: string } | undefined)?.draft ?? []);
    found.set(ad, { steps: tools.map((t) => t.label), draft: drafts.at(-1) ?? null });
  }
  return found;
}
