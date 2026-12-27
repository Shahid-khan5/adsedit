import { defineCatalog, defineSchema, validateSpec, formatSpecIssues, compileSpecStream, type Spec } from "@json-render/core";
import { z } from "zod";

// The flat element format json-render uses, without its state and actions:
// generated UI only shows things. Buttons that do something go through tools with approval.
// The prompt is ours too: json-render's own one asks the model to add sample data.
const schema = defineSchema(
  (s) => ({
    spec: s.object({
      root: s.string(),
      elements: s.record(
        s.object({
          type: s.ref("catalog.components"),
          props: s.propsOf("catalog.components"),
          children: s.array(s.string()),
        }),
      ),
    }),
    catalog: s.object({
      components: s.map({ props: s.zod(), slots: s.array(s.string()), description: s.string() }),
    }),
  }),
  { promptTemplate: writePrompt },
);

type Definition = { props: z.ZodType; slots: string[]; description: string };

function writePrompt({ catalog }: { catalog: unknown }) {
  const { components } = catalog as { components: Record<string, Definition> };
  const list = Object.entries(components).map(([name, item]) => {
    const { properties = {} } = z.toJSONSchema(item.props) as { properties?: object };
    return `- ${name}: ${item.description} props: ${JSON.stringify(properties)}${item.slots.length ? " Can have children." : " No children."}`;
  });
  return [
    "Write one JSON object per line. The first line sets the root id. Each other line adds one element:",
    '{"op":"add","path":"/root","value":"main"}',
    '{"op":"add","path":"/elements/main","value":{"type":"Stack","props":{},"children":["total"]}}',
    '{"op":"add","path":"/elements/total","value":{"type":"Stat","props":{"label":"Total","value":"€400","note":null},"children":[]}}',
    "Rules:",
    "- Every element has type, props and children. children is [] when there are none.",
    "- Every id in children needs its own line.",
    "- Give every prop. Use null for an empty note or description.",
    "- Use only facts and numbers from this conversation, or sums of them. Never invent data.",
    "- Use the fewest elements that make the answer clear. Write short, plain English.",
    "Components:",
    ...list,
  ].join("\n");
}

const text = z.string().max(400);
const tone = z.enum(["neutral", "good", "warning", "bad"]);

/** Everything the agent may draw with. Each one is a solid-ui component in src/tool-ui/generated.tsx. */
export const catalog = defineCatalog(schema, {
  components: {
    Stack: { props: z.object({}), slots: ["default"], description: "Puts its children under each other. Good as the root." },
    Grid: { props: z.object({ columns: z.number().int().min(2).max(4) }), slots: ["default"], description: "Puts its children side by side. Use for 2 to 4 Stat elements." },
    Card: { props: z.object({ title: text, description: text.nullable() }), slots: ["default"], description: "A titled box around related content. Do not put a Card inside a Card." },
    Stat: { props: z.object({ label: text, value: text, note: text.nullable() }), slots: [], description: "One important number with a label." },
    Text: { props: z.object({ text, muted: z.boolean() }), slots: [], description: "One short paragraph." },
    Badge: { props: z.object({ text, tone }), slots: [], description: "A one or two word status." },
    Progress: { props: z.object({ label: text, percent: z.number().min(0).max(100), value: text }), slots: [], description: "A bar that shows a share of a total. value is the text on the right." },
    Table: {
      props: z.object({ columns: z.array(text).min(2).max(5), rows: z.array(z.array(text).min(2).max(5)).min(1).max(12) }),
      slots: [],
      description: "Rows to compare. The first column is the name. Every row has one cell per column.",
    },
    Alert: { props: z.object({ title: text, text, tone }), slots: [], description: "One thing the user must notice." },
    Separator: { props: z.object({}), slots: [], description: "A thin line between groups." },
  },
});

export type ComponentName = keyof typeof catalog.data.components;

const MAX_ELEMENTS = 40;
const MAX_DEPTH = 6;

function depth(spec: Spec, id: string, seen: readonly string[] = []): number {
  if (seen.includes(id)) throw new Error(`Element "${id}" contains itself.`);
  const children = spec.elements[id]?.children ?? [];
  return 1 + Math.max(0, ...children.map((child) => depth(spec, child, [...seen, id])));
}

/** Turns the model's lines into a checked layout, or throws an error the model can act on. */
export function readSpec(lines: string): Spec {
  const spec = compileSpecStream<Record<string, unknown>>(lines) as unknown as Spec;
  const checked = catalog.validate(spec);
  if (!checked.success) throw new Error(`The layout is not valid: ${z.prettifyError(checked.error!)}`);
  const issues = validateSpec(spec);
  if (!issues.valid) throw new Error(formatSpecIssues(issues.issues));
  for (const [id, element] of Object.entries(spec.elements)) {
    const { columns, rows } = element.props as { columns?: unknown[]; rows?: unknown[][] };
    if (element.type === "Table" && rows?.some((row) => row.length !== columns?.length))
      throw new Error(`Table "${id}" has a row with the wrong number of cells.`);
  }
  if (Object.keys(spec.elements).length > MAX_ELEMENTS) throw new Error(`Use ${MAX_ELEMENTS} elements or fewer.`);
  if (depth(spec, spec.root) > MAX_DEPTH) throw new Error(`Nest at most ${MAX_DEPTH} levels.`);
  return spec;
}

export const uiPrompt = catalog.prompt();
