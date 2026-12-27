import { defineEval } from "eve/evals";
import { satisfies } from "eve/evals/expect";
import { savePictures } from "./save-pictures.ts";

export default defineEval({
  description: "A business with a website: it reads the site first, and the ideas use facts from inner pages.",
  tags: ["full"],
  async test(t) {
    let turn = await t.send("https://dawloom.com");
    turn.expectOk();
    t.toolOrder(["read_website", "show_brand"]);
    turn.notCalledTool("show_ideas");
    const { session } = turn;
    for (let round = 0; round < 3 && turn.interactions.length; round++)
      turn = await session.respond(turn.interactions.map((i) => ({ interactionId: i.interactionId, ...(i.request.options?.[0] ? { optionId: i.request.options[0].id } : { text: "You decide" }) })));
    const sketches = await savePictures(t.target.url, "website-sketches", turn.toolCalls.findLast((call) => call.name === "show_ideas")?.output);
    t.log(`sketches: ${sketches.join(" | ")}`);
    await t.require(sketches.length, satisfies((n: number) => n >= 5, "at least five of six sketches"));
    // Numbers about the company are not ideas.
    await t.require(sketches.join(" "), satisfies((all: string) => !/\b(525|343|4\.9)\b/.test(all), "no headline is a number about the company"));
    t.succeeded();
  },
});
