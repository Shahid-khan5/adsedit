import assert from "node:assert/strict";
import { test } from "node:test";
import { missingNumbers } from "../agent/lib/ad-rules.ts";
import { extraLinks, fontFaces } from "../server/in-page.mjs";
import { pageSays, readPage } from "../agent/lib/page.ts";
import { userWords } from "../agent/lib/user-words.ts";
import { checkUrl, isPublicAddress, safeFetch } from "../agent/lib/safe-fetch.ts";

test("blocks private, local and disguised addresses", () => {
  for (const ip of ["127.0.0.1", "10.1.2.3", "172.16.0.1", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "::1", "::", "fe80::1", "fd00::1", "::ffff:127.0.0.1", "::ffff:8.8.8.8", "64:ff9b::7f00:1", "2002:7f00:1::", "not-an-ip"])
    assert.equal(isPublicAddress(ip), false, ip);
  for (const ip of ["8.8.8.8", "151.101.1.1", "2606:4700::1111"]) assert.equal(isPublicAddress(ip), true, ip);
});

test("refuses unsafe addresses before connecting", async () => {
  for (const url of ["file:///etc/passwd", "ftp://x.com", "https://user:pw@x.com", "https://x.com:8080", "http://"]) assert.throws(() => checkUrl(url), url);
  for (const url of ["http://127.0.0.1/", "http://localhost/", "http://169.254.169.254/computeMetadata/v1/", "http://[::1]/", "http://2130706433/", "http://0x7f.1/"])
    await assert.rejects(safeFetch(url, { maxBytes: 1000 }), /private|could not find/, url);
  assert.equal(checkUrl("tupeliculadereyes.es").href, "https://tupeliculadereyes.es/");
});

const page = readPage(
  "https://shop.example/es/",
  `<title>Pan &amp; Sol</title><meta name="description" content="Pan de verdad"><meta property="og:image" content="/og.jpg">
   <style>a{color:#d2203a}b{color:#d2203a}i{color:#fff}</style><script>var price = "1 €"</script>
   <svg><path fill="#eb001b"/><path fill="#eb001b"/><path fill="#eb001b"/></svg><h1>Desde&nbsp;39 €</h1><p>Pide hasta el 4 de enero</p><img src="logo.svg"><img src='foto.webp'>`,
);

test("reads text, pictures and brand colours from a page", () => {
  assert.equal(page.title, "Pan & Sol");
  assert.deepEqual(page.images, ["https://shop.example/og.jpg", "https://shop.example/es/foto.webp"]);
  assert.deepEqual(page.colours, ["#d2203a"]);
  assert.ok(!page.text.includes("var price"));
});

test("finds numbers that nobody gave", () => {
  assert.ok(pageSays(page, "39€"));
  const words = userWords([
    { role: "user", content: [{ type: "text", text: "Sell it for 29 €" }] },
    { role: "assistant", content: "It costs 5 €" },
    { role: "tool", content: [{ type: "tool-result", toolName: "ask_question", output: { answer: "until day 12" } }] },
  ]);
  const source = `${page.text}\n${words}\n4.9 stars, 1,200 orders`;
  assert.deepEqual(missingNumbers(source, "Desde 39 €, hasta el 4 de enero. 29 €, 12. 4,9 and 1200"), []);
  assert.deepEqual(missingNumbers(source, "5 € now, 50 % off, 5 left"), ["5", "50"]);
});

test("picks the pages that say what is sold", () => {
  const html = '<a href="/blog/x">Blog</a><a href="/login">Log in</a><a href="/team/">Team</a><a href="/pricing/">Pricing</a><a href="https://other.example/shop">Shop</a><a href="#x">x</a><a href="/">Home</a>';
  assert.deepEqual(extraLinks(html, "https://shop.example/"), ["https://shop.example/pricing/", "https://shop.example/team/"]);
});

test("keeps only the Latin files of the fonts a website uses", () => {
  const css = `@font-face{font-family:"Outfit";font-weight:100 900;src:url(/a.woff2) format("woff2");unicode-range:U+0000-00FF}
    @font-face{font-family:Outfit;font-weight:100 900;src:url(/ext.woff2);unicode-range:U+0100-02BA}
    @font-face{font-family:Other;src:url(/b.woff2)}`;
  const found = fontFaces("", "https://shop.example/", [{ url: "https://cdn.example/x.css", text: css }], { headings: "Outfit", text: "Arial" });
  assert.deepEqual(found.map((f) => [f.family, f.weight, f.url]), [["Outfit", "100 900", "https://cdn.example/a.woff2"]]);
});
