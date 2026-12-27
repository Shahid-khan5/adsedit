import { defineHook } from "eve/hooks";
import { updatePage } from "../lib/ads.ts";
import { store } from "../lib/store.ts";

// Saves what the person says with the project. The designers and every check read it there, also after a restart.
// Before there is a project, start_without_website and read_website take the first words from the conversation.
async function save(sessionId: string, userId: string, words: string, asked: boolean) {
  if (!words || !(await store().page(sessionId))) return;
  await updatePage(sessionId, userId, (now) => ({ ...now, said: `${now.said ?? ""}\n${words}`.slice(-20_000), ...(asked ? { asked: true as const } : {}) }));
}

export default defineHook({
  events: {
    "delivery.consumed": (event, ctx) => save(ctx.session.id, ctx.session.auth.current?.principalId ?? "", event.data.parts.map((part) => ("text" in part ? String(part.text) : "")).join("\n"), false),
    "interaction.settled": (event, ctx) => save(ctx.session.id, ctx.session.auth.current?.principalId ?? "", JSON.stringify(event.data.response ?? ""), true),
  },
});
