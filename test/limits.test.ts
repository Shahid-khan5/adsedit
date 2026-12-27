import assert from "node:assert/strict";
import { test } from "node:test";
// @ts-expect-error plain JavaScript file
import { clientIp, createLimiter, personKey } from "../server/limits.mjs";

test("allows up to the limit, then says how long to wait, then resets", () => {
  let time = 0;
  const limiter = createLimiter({ max: 2, windowMs: 60_000, now: () => time });
  assert.equal(limiter.take("a"), 0);
  assert.equal(limiter.take("a"), 0);
  time = 20_000;
  assert.equal(limiter.take("a"), 40);
  assert.equal(limiter.take("b"), 0);
  time = 60_000;
  assert.equal(limiter.take("a"), 0);
});

test("counts two people on one address apart, and a visitor by address", () => {
  const token = (sub: string) => `Bearer a.${Buffer.from(JSON.stringify({ sub })).toString("base64url")}.c`;
  assert.notEqual(personKey("1.1.1.1", token("ana")), personKey("1.1.1.1", token("ben")));
  assert.notEqual(personKey("1.1.1.1", token("ana")), personKey("2.2.2.2", token("ana")));
  assert.equal(personKey("1.1.1.1", undefined), "1.1.1.1");
  assert.equal(personKey("1.1.1.1", "Bearer nonsense"), "1.1.1.1");
});

test("ignores a faked forwarded address", () => {
  assert.equal(clientIp("1.1.1.1, 203.0.113.9", "10.0.0.1"), "203.0.113.9");
  assert.equal(clientIp(undefined, "10.0.0.1"), "10.0.0.1");
});
