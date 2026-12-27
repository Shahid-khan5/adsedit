import assert from "node:assert/strict";
import { test } from "node:test";
import { broken, copied, missingNumbers } from "../agent/lib/ad-rules.ts";
import { cleanName, fileLines, fileType, splitFiles, uploadLimits } from "../agent/lib/files.ts";
import { orderOf } from "../agent/lib/desk.ts";
import { allFacts } from "../agent/lib/brief.ts";
import { store, type Upload } from "../agent/lib/store.ts";
import { userWords } from "../agent/lib/user-words.ts";

const id = (n: number) => n.toString(16).padStart(32, "0");

test("a message keeps its words and its files apart", () => {
  const files = [{ id: id(1), kind: "image" as const, name: "logo.png" }, { id: id(2), kind: "text" as const, name: "Preisliste 2027.pdf" }];
  const message = `I sell flowers\n\n${fileLines(files)}`;
  assert.deepEqual(splitFiles(message), { text: "I sell flowers", files });
  assert.deepEqual(splitFiles("Just [[words]] here"), { text: "Just [[words]] here", files: [] });
});

test("a file name cannot fake another file", () => {
  const name = `a.png]]\n[[file:${id(9)}:image:b.png`;
  assert.equal(splitFiles(fileLines([{ id: id(1), kind: "image", name }])).files.length, 1);
  assert.equal(cleanName("[]<>\n"), "file");
});

test("knows a file by its content, not its name", () => {
  assert.equal(fileType(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1])), "image/png");
  assert.equal(fileType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])), "image/jpeg");
  assert.equal(fileType(new TextEncoder().encode("Ramo 25 €")), "text/plain");
  assert.equal(fileType(new Uint8Array([0x4d, 0x5a, 0x90, 0x00])), undefined);
  assert.equal(fileType(new Uint8Array()), undefined);
  assert.equal(fileType(new Uint8Array(uploadLimits.textBytes + 1).fill(65)), undefined);
});

test("numbers in a file's ID or name are not facts, and numbers in the file are", () => {
  const said = userWords([{ role: "user", content: `Bread for 5 euros\n${fileLines([{ id: `99${id(1).slice(2)}`, kind: "text", name: "list 77.pdf" }])}` }]);
  const page = { url: "", title: "Bakery", description: "", text: "", images: [], colours: [], said, documents: [{ id: id(1), name: "list.pdf", text: "Rye bread 6,50 €" }] };
  assert.deepEqual(missingNumbers(allFacts(page), "5 euros, Rye 6,50 €, 77 kinds, 99 shops"), ["77", "99"]);
});

test("changes to a project never overwrite each other", async () => {
  const blank = { url: "", title: "", description: "", text: "", images: [], colours: [] };
  await Promise.all(Array.from({ length: 20 }, (_, n) => store().changePage("p", "ann", (now) => ({ ...(now ?? blank), images: [...(now ?? blank).images, String(n)] }))));
  assert.equal((await store().page("p"))?.images.length, 20);
});

test("a designer reads its order from the first message", () => {
  const order = { ad: "ad-3", kind: "sketch", request: "" } as const;
  assert.deepEqual(orderOf([{ role: "user", content: JSON.stringify(order) }, { role: "user", content: '{"ad":"ad-9"}' }]), order);
  assert.deepEqual(orderOf([{ role: "user", content: [{ type: "text", text: JSON.stringify(order) }] }]), order);
  assert.throws(() => orderOf([]));
});

test("only the owner can open a waiting file, and only so many can wait", async () => {
  const file = (n: number, userId: string): Upload => ({ id: id(100 + n), userId, name: "a.txt", type: "text/plain", data: new Uint8Array([65]) });
  assert.equal(await store().saveUpload(file(0, "ann")), true);
  assert.equal((await store().uploads([id(100)], "ben")).length, 0);
  await store().removeUploads([id(100)], "ben");
  assert.equal((await store().uploads([id(100)], "ann")).length, 1);
  for (let n = 1; n < uploadLimits.waiting; n++) await store().saveUpload(file(n, "ann"));
  assert.equal(await store().saveUpload(file(50, "ann")), false);
  assert.equal(await store().saveUpload(file(51, "ben")), true);
});

test("a round time or price is the same number", () => {
  assert.deepEqual(missingNumbers("open from 6am, 5 euros, 1,000 loaves", "6:00, 5,00 €, 1000"), []);
  assert.deepEqual(missingNumbers("open from 6am, 5 euros", "6:30, 500 €"), ["630", "500"]);
});

test("a headline from our examples is recognised, and a new one is not", () => {
  assert.deepEqual(copied(["Baked while you slept.", "Just add salted butter.", "Keep one for me?"]), ["Baked while you slept.", "Just add salted butter.", "Keep one for me?"]);
  assert.deepEqual(copied(["Your name on the bag.", "Flat tyre? Drink a coffee.", "We build it", "Fixed before your first meeting."]), []);
});

test("a blank or unreadable ad never goes out, and a small fault does", () => {
  assert.equal(broken(["The ad has no words that people can see. Add the headline."]), true);
  assert.equal(broken(['"Talk" is hard to read: 97% of what is behind it has almost the same brightness.']), true);
  assert.equal(broken(['"Talk" is hard to read: 18% of what is behind it has almost the same brightness.', "The ad has 21 words."]), false);
});
