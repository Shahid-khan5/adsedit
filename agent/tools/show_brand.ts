import { defineTool } from "eve/tools";
import { z } from "zod";
import { project, updatePage } from "../lib/ads.ts";
import type { SitePage } from "../lib/page.ts";

const line = (about: string) => z.string().min(2).max(110).describe(about);

/** The colours that matter most, from the website or from what the agent saw in the user's files. */
const coloursOf = (page: SitePage, seen: string[]) => [...new Set([...(page.brand?.buttons.map((b) => b.background) ?? []), ...(page.brand?.colours.backgrounds ?? []), ...seen])].filter((c) => /^#[0-9a-f]{6}$/i.test(c)).slice(0, 5);

export default defineTool({
  description: "Show the user what you understood about their business as a board, with their own pictures and colours, so they can correct it. Call it once, right after read_website or start_without_website, in the same step as your first questions.",
  inputSchema: z.object({
    is: line("What they are and where, in the user's words and language. For example 'A small bakery in Galway'"),
    sells: line("The one thing to advertise first, with its price if you know it. For example 'Sourdough, €5'"),
    because: line("The one real reason people choose them, from the facts. Not a rating"),
    order: line("How people buy or get in touch"),
    colours: z.array(z.string().regex(/^#[0-9a-fA-F]{6}$/)).max(5).describe("Their colours as #rrggbb, from the logo or photos they added. Empty when the website already gave them, or when you do not know"),
  }),
  label: { start: () => "Putting your brand together", complete: () => "This is you" },
  async execute({ colours, ...words }, ctx) {
    await project(ctx.session.id);
    const page = await updatePage(ctx.session.id, ctx.session.auth.current?.principalId ?? "", (now) => ({ ...now, colours: coloursOf(now, colours) }));
    const pictures = [...(page.assets ?? [])]
      .filter((a) => a.name !== "logo" && !a.ad)
      .sort((a, b) => Number(b.own ?? false) - Number(a.own ?? false) || Number(b.name.startsWith("picture")) - Number(a.name.startsWith("picture")));
    const logo = page.assets?.find((a) => a.name === "logo");
    return { board: { name: page.title.split(/ [|–-] /)[0]!.slice(0, 60), ...words, colours: page.colours, pictures: pictures.slice(0, 3).map(({ id, about }) => ({ id, about })), logo: logo?.id ?? null } };
  },
  toModelOutput: () => ({ type: "text", value: "Shown to the user. They correct it by writing to you." }),
});
