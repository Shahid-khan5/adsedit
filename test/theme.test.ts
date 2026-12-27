import assert from "node:assert/strict";
import { test } from "node:test";
import { contrast, themeOf } from "../agent/lib/theme.ts";

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];

test("every brand gives readable colours, and a brand without colour gives none", () => {
  for (const colours of [["#e8641b", "#1b1917", "#f4efe6", "#444a35"], ["#f2b632", "#fbf4ea"], ["#0011aa"], ["#ff0000", "#000000"], ["#7a0010", "#200008"], ["#00ff66"], ["#155fe0", "#ffffff"], ["#3b2017", "#e8d8c8", "#1a1a1a"]]) {
    const t = themeOf(colours)!;
    assert.ok(contrast(rgb(t.ink), rgb(t.ground)) >= 10, `${colours} ink`);
    assert.ok(contrast(rgb(t.soft), rgb(t.ground)) >= 4.5, `${colours} soft`);
    assert.ok(contrast(rgb(t.soft), rgb(t.panel)) >= 4.5, `${colours} soft on panel`);
    assert.ok(contrast(rgb(t.act), rgb(t.ground)) >= 3, `${colours} act`);
    assert.ok(contrast(rgb(t.onAct), rgb(t.act)) >= 4.5, `${colours} words on act`);
  }
  assert.equal(themeOf(["#ffffff", "#222222", "red"]), undefined);
  assert.equal(themeOf([]), undefined);
});
