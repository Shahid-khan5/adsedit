import { defineEval } from "eve/evals";
import { equals, satisfies } from "eve/evals/expect";
import { savePictures } from "./save-pictures.ts";

export default defineEval({
  description: "A business without a website, and not one from our examples: board, questions, six sketches, and finished ads that say only true things.",
  tags: ["full"],
  async test(t) {
    let turn = await t.send("I repair bikes in Ghent, Belgium. My shop is called Velo Dok. I have no website. A flat tyre costs 12 euros and I fix it while you wait. I am open from 7:30, so people can come before work. They just walk in.");
    turn.expectOk();
    const { session } = turn;
    t.calledTool("show_brand", { count: 1 });
    turn.notCalledTool("show_ideas");
    await t.require(turn.interactions.length, satisfies((n: number) => n >= 1 && n <= 3, "one to three questions before any idea"));

    for (let round = 0; round < 3 && turn.interactions.length; round++)
      turn = await session.respond(turn.interactions.map((i) => ({ interactionId: i.interactionId, ...(i.request.options?.[0] ? { optionId: i.request.options[0].id } : { text: "You decide" }) })));
    const ideas = turn.toolCalls.findLast((call) => call.name === "show_ideas");
    const sketches = await savePictures(t.target.url, "repair-sketches", ideas?.output);
    t.log(`sketches: ${sketches.join(" | ")}`);
    await t.require(sketches.length, satisfies((n: number) => n >= 5, "at least five of six sketches"));

    const picked = sketches.slice(0, 2).map((line) => line.split(":")[0]!);
    turn = await session.send(`Finish ${picked.map((id) => id.replace("ad-", "Ad ")).join(" and ")}.`);
    const finished = await savePictures(t.target.url, "repair-finished", turn.toolCalls.findLast((call) => call.name === "finish_ads")?.output);
    t.log(`finished: ${finished.join(" | ")} | ${turn.reply}`);
    await t.require(finished.length, equals(2));
    t.succeeded();
  },
});
