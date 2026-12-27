// Makes ads for a business with no website. Answers any question with its first option. Costs three pictures.
//   node scripts/words-check.mjs <url>
import { Client } from "eve/client";

// When login is on, pass a user's token in TEST_TOKEN. Without it, the script is a guest with a cookie.
const token = process.env.TEST_TOKEN;
const as = (cookie) => (token ? { cookie, authorization: `Bearer ${token}` } : { cookie });
const url = process.argv[2];
const cookie = (await fetch(url)).headers.getSetCookie()[0].split(";")[0];
const client = new Client({ baseUrl: url, headers: as(cookie) });
let { session, delivery } = await client.sessions.create({ message: "I bake birthday cakes in Valencia, from 35 euros. My customers speak Spanish." });
const ads = [];
for (let round = 0; round < 4; round++) {
  for await (const event of delivery.stream()) if (event.type === "data.emitted" && event.data.kind === "ad") ads.push(event.data.value);
  const { interactions, reply } = await delivery.result();
  if (!interactions?.length) {
    console.log("reply:", reply);
    break;
  }
  const { interactionId, request } = interactions[0];
  console.log("asked:", request.prompt, "|", request.options?.map((o) => o.label).join(" / "));
  delivery = await session.respond([request.options?.length ? { interactionId, optionId: request.options[0].id } : { interactionId, text: "Parents" }]);
}
for (const ad of ads) console.log(/35/.test(ad.price ?? "") && !/from/i.test(ad.price) ? "PASS" : "FAIL", ad.headline, "|", ad.price);
process.exit(ads.length === 3 ? 0 : 1);
