import assert from "node:assert/strict";
import { test } from "node:test";
import { catalog, readSpec } from "../agent/lib/ui-catalog.ts";

const lines = (elements: Record<string, unknown>, root = "a") =>
  [{ op: "add", path: "/root", value: root }, ...Object.entries(elements).map(([id, value]) => ({ op: "add", path: `/elements/${id}`, value }))]
    .map((line) => JSON.stringify(line))
    .join("\n");
const el = (type: string, props: object = {}, children: string[] = []) => ({ type, props, children });

test("accepts a layout made from the catalog", () => {
  const spec = readSpec(lines({ a: el("Card", { title: "Budget", description: null }, ["b"]), b: el("Stat", { label: "Total", value: "€400", note: null }) }));
  assert.equal(spec.root, "a");
  assert.equal(spec.elements.b!.type, "Stat");
});

test("refuses unknown components and wrong props", () => {
  assert.throws(() => readSpec(lines({ a: el("Script", { src: "https://x" }) })));
  assert.throws(() => readSpec(lines({ a: el("Progress", { label: "x", percent: 900, value: "x" }) })));
});

test("refuses missing children, loops and uneven tables", () => {
  assert.throws(() => readSpec(lines({ a: el("Stack", {}, ["nope"]) })));
  assert.throws(() => readSpec(lines({ a: el("Stack", {}, ["b"]), b: el("Stack", {}, ["a"]) })));
  assert.throws(() => readSpec(lines({ a: el("Table", { columns: ["A", "B"], rows: [["1", "2", "3"]] }) })), /wrong number of cells/);
});

test("tells the model about every component", () => {
  const prompt = catalog.prompt();
  for (const name of catalog.componentNames) assert.ok(prompt.includes(name), name);
});
