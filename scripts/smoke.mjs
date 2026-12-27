// Tests a running server from the outside, like a browser would.
//   node scripts/smoke.mjs <url> flow      approve, refuse, and private sessions
//   node scripts/smoke.mjs <url> pause     leaves one approval open and saves it to .smoke.json
//   node scripts/smoke.mjs <url> continue  tries to approve that saved session (run after a restart)
import { readFile, writeFile } from "node:fs/promises";
import { Client } from "eve/client";

// When login is on, pass a user's token in TEST_TOKEN. Without it, the script is a guest with a cookie.
const token = process.env.TEST_TOKEN;
const as = (cookie) => (token ? { cookie, authorization: `Bearer ${token}` } : { cookie });

const [url, mode = "flow"] = process.argv.slice(2);
const started = Date.now();
const log = (...args) => console.log(`${((Date.now() - started) / 1000).toFixed(1)}s`, ...args);
let failed = 0;
const check = (ok, name, detail = "") => {
  if (!ok) failed += 1;
  log(ok ? "PASS" : "FAIL", name, detail);
};

async function visitor() {
  const page = await fetch(url);
  const cookie = page.headers.getSetCookie().find((c) => c.startsWith("visitor="))?.split(";")[0];
  if (!cookie) throw new Error(`No visitor cookie from ${url} (HTTP ${page.status})`);
  return cookie;
}
const clientFor = (cookie) => new Client({ baseUrl: url, headers: as(cookie) });

/** Reads one delivery and notes when each kind of event came. */
async function read(delivery) {
  const seen = [];
  for await (const event of delivery.stream()) seen.push({ type: event.type, callId: event.data?.callId, at: Date.now() });
  return { seen, result: await delivery.result() };
}

async function ask(cookie) {
  const { session, delivery } = await clientFor(cookie).sessions.create({
    message: "Save a budget of 50 euros a day for 8 days.",
  });
  const { interactions } = await delivery.result();
  return { session, interaction: interactions?.[0] };
}

async function answer(choice) {
  const { session, interaction } = await ask(await visitor());
  check(/€400\.00/.test(interaction?.request?.prompt ?? ""), `${choice}: tool called, approval asked`, interaction?.request?.prompt);
  const ids = interaction?.request?.options?.map((o) => o.id) ?? [];
  const optionId = choice === "approve" ? "approve" : ids.find((id) => id !== "approve");
  const { seen, result } = await read(await session.respond([{ interactionId: interaction.interactionId, optionId }]));
  const ran = seen.filter((e) => e.type === "call.started" && e.callId === interaction.call.callId).length;
  check(choice === "approve" ? ran === 1 : ran === 0, `${choice}: tool ran ${ran} times`, `options: ${ids}`);
  check(Boolean(result.reply), `${choice}: finished`, JSON.stringify(result.reply));
}

async function streaming() {
  const { delivery } = await clientFor(await visitor()).sessions.create({
    message: "Explain in about 150 words what a daily ad budget is.",
  });
  const { seen } = await read(delivery);
  const parts = seen.filter((e) => /delta|append/.test(e.type));
  const spread = parts.length ? parts.at(-1).at - parts[0].at : 0;
  check(parts.length > 2 && spread > 100, "reply streams", `${parts.length} pieces over ${spread} ms`);
}

async function privacy() {
  const { session, interaction } = await ask(await visitor());
  const id = session.state?.sessionId ?? session.sessionId ?? session.id;
  const stream = await fetch(`${url}/eve/v1/session/${id}/stream`, { headers: { cookie: await visitor() } });
  await stream.body?.cancel();
  check(stream.status === 404 || stream.status === 401, "another visitor cannot read the chat", `HTTP ${stream.status}`);
  const none = await fetch(`${url}/eve/v1/session`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ message: "hi" }),
  });
  check(none.status === 401, "no cookie, no agent", `HTTP ${none.status}`);
  void interaction;
}

if (mode === "flow") {
  const runs = await Promise.allSettled([answer("approve"), answer("deny"), streaming(), privacy()]);
  for (const run of runs) if (run.status === "rejected") check(false, "test crashed", run.reason?.stack ?? run.reason);
} else if (mode === "pause") {
  const cookie = await visitor();
  const { session, interaction } = await ask(cookie);
  await writeFile(".smoke.json", JSON.stringify({ cookie, state: session.state, id: session.id, interactionId: interaction.interactionId }));
  check(true, "approval left open", session.id);
} else {
  const saved = JSON.parse(await readFile(".smoke.json", "utf8"));
  const id = saved.id ?? saved.state?.sessionId;
  const res = await fetch(`${url}/eve/v1/session/${id}/stream`, { headers: { cookie: saved.cookie } });
  await res.body?.cancel();
  log("saved chat after restart: HTTP", res.status);
  try {
    const session = clientFor(saved.cookie).sessions.attach(id, saved.state);
    const { result } = await read(await session.respond([{ interactionId: saved.interactionId, optionId: "approve" }]));
    check(true, "session continued", JSON.stringify(result.reply));
  } catch (error) {
    check(false, "session continued", `${error.name}: ${error.message}`);
  }
}
process.exit(failed ? 1 : 0);
