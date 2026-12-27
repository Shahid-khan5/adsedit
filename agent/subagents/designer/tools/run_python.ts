import { defineDynamic, defineTool } from "eve/tools";
import { z } from "zod";
import { canRunPython, runPython } from "../../../lib/browser.ts";
import { addPicture, desk, filesFor, job, showModel, type Seen } from "../../../lib/desk.ts";

const endings: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };

const tool = defineTool({
  description: "Run Python 3 with Pillow and numpy, without internet, to work on a picture. Each asset is in ./in as NAME.png, NAME.jpg or NAME.webp. Save new pictures as .png or .jpg in ./out. Pillow cannot open SVG. You already see every file, so never run it only to look around. Each run must save a picture for the ad.",
  inputSchema: z.object({ why: z.string().max(300), code: z.string().max(20_000) }),
  label: { start: () => "Working on the picture", complete: () => "Worked on the picture" },
  async execute({ code }, ctx): Promise<Seen> {
    const work = await job(ctx);
    if (desk.get().runs >= work.limits.runs) return { note: "You have no Python runs left. Go on with the ad." };
    desk.update((d) => ({ ...d, runs: d.runs + 1 }));
    const files = (await filesFor(work.page)).filter((f) => endings[f.type]);
    const result = await runPython(code, files, ctx.abortSignal);
    const made = [];
    for (const file of result.files) made.push({ from: file.name, ...(await addPicture(work, "made", file.type, Buffer.from(file.data, "base64"), "Made with Python for an ad")) });
    const known = files.map((f) => `./in/${f.name}.${endings[f.type]}`).join(", ") || "none";
    return {
      note: [result.ok ? "It ran." : `It failed. The input files are: ${known}`, ...(made.length ? [] : ["It made no picture."]), result.output, ...made.map((m) => `${m.from} is saved as asset:${m.name}`)].join("\n"),
      pictures: made.slice(0, 2).map((m) => ({ label: `asset:${m.name}`, id: m.id })),
    };
  },
  toModelOutput: showModel,
});

// Python runs only in Google's sandbox. eve asks before every model call, so the answer is kept.
export default defineDynamic(async (ctx) => ((await ctx.memo("python", canRunPython)) ? tool : null));
