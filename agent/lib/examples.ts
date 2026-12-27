import { readFile } from "node:fs/promises";
import path from "node:path";

// Ads that show how good an ad has to be. The designer learns from them, and the reviewer compares with them.
const list = [
  { file: "butter", why: "A bakery. The photo is the ad: one slice, very large, cropped by the edge. Three words that make you hungry. The headline stands on the calm part of the plate." },
  { file: "slept", why: "A bakery. It names a moment in the buyer's life, not a feature. The top of the photo is darkened so that white words stand out." },
  { file: "message", why: "A bakery that takes orders by message. The bubble shows how easy it is, in the customer's own words." },
  { file: "offline", why: "A software company that builds tills which work without internet. It shows the shop on the worst day, and she is fine. No screens full of code, no numbers about the company." },
  { file: "files", why: "The same software company, for owners who run everything in spreadsheets. They laugh because it is their own desktop. Built only with code. No photo is needed when the joke is this clear." },
  { file: "sketch", why: "The same company, for people with an app idea. A drawing made in code lies on the paper of a real photo." },
];

let opened: Promise<{ why: string; data: Uint8Array }[]> | undefined;
export const examples = () =>
  (opened ??= Promise.all(list.map(async ({ file, why }) => ({ why, data: new Uint8Array(await readFile(path.join(process.cwd(), "server/examples", `${file}.jpg`))) }))).catch((error) => {
    opened = undefined;
    console.error("[examples]", error);
    return [];
  }));
