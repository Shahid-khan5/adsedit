import { defineTool, toolOutput, toolOutputPart } from "eve/tools";
import { z } from "zod";
import { briefText } from "../../../lib/brief.ts";
import { job, look, showParts, type Seen } from "../../../lib/desk.ts";
import { examples } from "../../../lib/examples.ts";

export default defineTool({
  description: "Your job: the idea, the facts, the files of the business, and the ad as it is now. Call it first, and only once.",
  inputSchema: z.object({}),
  label: { start: () => "Thinking about the idea", complete: () => "Thought about the idea" },
  async execute(_input, ctx): Promise<Seen & { good: boolean }> {
    const work = await job(ctx);
    const { page, ad, order } = work;
    const now = order.kind === "sketch" ? undefined : await look(work, ad.html, ctx.abortSignal);
    const own = [...(page.assets ?? [])].sort((a, b) => Number(b.own ?? false) - Number(a.own ?? false)).slice(0, 9);
    return {
      good: order.kind !== "change",
      note: [`Kind of job: ${order.kind}`, ...(order.request ? [`The person asked: ${order.request}`] : []), briefText(page, ad), ...(now ? [`The code now:\n${ad.html}`, now.note] : [])].join("\n"),
      pictures: [
        ...own.map((a) => ({ label: `asset:${a.name}`, id: a.id })),
        ...(page.whole ? [{ label: "The website, to learn the brand's look. This is not a file you can use:", id: page.whole }] : []),
        ...(now?.pictures ?? []),
      ],
      ...(now?.draft ? { draft: now.draft } : {}),
    };
  },
  async toModelOutput(output) {
    const good = output.good ? await examples() : [];
    return toolOutput.content([
      ...(good.length ? [toolOutputPart.text("First look at ads that are good enough. Learn how they think: the idea, the size of the picture, the crop, how few words. Never copy their headlines, photos or layouts.")] : []),
      ...good.flatMap((e) => [toolOutputPart.text(e.why), toolOutputPart.file(Buffer.from(e.data).toString("base64"), { mediaType: "image/jpeg" })]),
      ...(await showParts(output)),
    ]);
  },
});
