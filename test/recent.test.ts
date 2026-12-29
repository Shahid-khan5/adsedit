import assert from "node:assert/strict";
import { test } from "node:test";
import { emailIn, signedInAgo } from "../agent/lib/recent.ts";

const token = (claims: unknown) => `x.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.x`;

test("knows how long ago the password was typed", () => {
  const now = Math.floor(Date.now() / 1000);
  assert.ok(signedInAgo(token({ amr: [{ method: "password", timestamp: now - 10 }] })) < 15);
  assert.ok(signedInAgo(token({ amr: [{ method: "password", timestamp: now - 4000 }] })) > 3000);
  for (const bad of [token({}), token({ amr: [{ method: "recovery", timestamp: now }] }), "", "x.y"]) assert.equal(signedInAgo(bad), Infinity);
});

test("reads the email of a checked token", () => {
  assert.equal(emailIn(token({ email: "Reviewer@Shop.example" })), "reviewer@shop.example");
  for (const bad of [token({}), token({ email: 5 }), "", "x.y"]) assert.equal(emailIn(bad), "");
});
