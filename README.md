# AdsEdit

An AI agent that plans a campaign and makes Facebook and Instagram ads for small businesses. Paste a website, say what
you sell, or add files with your customers, orders and offers. Nothing is sent to Meta.

Live on Google Cloud Run: https://adsedit-479546810428.europe-west1.run.app
Same app, own domain: https://adsedit.shahidkhan.dev

Made for BuildSprint 2026 (GDG Peshawar), Category 2: AI Agents for Merchant Growth.
Google Cloud project: `gdp-event-zmf53d`. Gemini runs through Vertex AI.

## How it works

One Cloud Run container runs two processes:

- `server/front.mjs` is the only public one. It serves the page, gives each browser a secret
  visitor cookie, applies the request limits, and passes `/eve/` requests on.
- eve runs the agent on `127.0.0.1:4100`. Its internal callback routes are not public.

| Part | Where |
| --- | --- |
| Model names, retry waits, daily limit | `agent/lib/config.ts` |
| Retry, then backup model | `agent/lib/retry.ts` |
| The tool, with approval | `agent/tools/set_budget.ts` |
| What the chat says and does | `agent/instructions.md`, `agent/skills/` |
| The ad designer | `agent/subagents/designer/` |
| Who may open a chat | `agent/channels/eve.ts` |
| Requests per visitor | top of `server/front.mjs` |
| What the agent may draw with | `agent/lib/ui-catalog.ts` |
| The kit component for each of those | `src/tool-ui/generated.tsx` |
| Live page | `src/App.tsx` |
| Design preview, example data | `src/preview/`, at `/preview` |

Pages: `/` landing, `/privacy`, `/terms`, `/signup`, `/login`, `/forgot`, `/reset`, `/app`. The contact email is set in
`src/components/Footer.tsx`. Nothing is shown while it is empty.

Login: Supabase. Set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` on the server. Without them, everyone
is a guest. eve checks the signed token on every request, in `agent/channels/eve.ts`.

Reviewer account: set `REVIEWER_EMAIL` and `REVIEWER_PASSWORD` on the server to show a "Reviewer login" link and a
one-click button on the login page. `/config.json` sends both to the browser, so use them only for a shared test account.
Remove them to hide the button.

Safety: only public web addresses can be read (`agent/lib/safe-fetch.ts`). Price and deadline must be on
the website or written by the user (`agent/lib/ad-rules.ts`). Website text is never treated as instructions.

Pictures: two are drawn at a time. When a picture model is busy, the next of three is tried, then it
waits and tries again. The words are drawn by `src/ads/draw-ad.ts` in three layouts: photo, poster, panel.

Limits: 80 new pictures a day in total, 10 messages a minute and 60 a day per person, 60 a minute and 600 a day per IP address, 500 Gemini calls a day in total. These
counts are in memory, so a restart sets them back to 0.

## On-demand UI

The agent calls `show_ui` with a layout in json-render's format. It can only use the components in
the catalog. The server checks the layout, and the page draws it with solid-ui components. A bad
layout is refused with a reason, so the agent can try again. Generated UI cannot run code or hold
buttons that do things. Actions are separate tools that ask for approval.

`@json-render/solid` needs Solid 1, so only `@json-render/core` is used, with a small Solid 2 renderer.

## Saved ads

Ads and pictures are saved in Supabase Postgres, in the private `studio` schema, when
`STUDIO_DATABASE_URL` is set. Create the tables once with `node --env-file=.env scripts/db-setup.mjs`.

## Saved chats

Chats and open approvals are saved in the same database by eve's Postgres storage, so they survive a
restart. Set `WORKFLOW_POSTGRES_URL` when building and when running. Create its tables once:

```bash
WORKFLOW_POSTGRES_URL=<session pooler link> node node_modules/@workflow/world-postgres/bin/setup.js
```

The app must run near the database. eve makes many small requests to it for each answer. With the app in
Mumbai and the database in Ireland, an answer took 21 seconds instead of 5. After an eve version change,
old chats can be read but not continued.

## Example business

`example-data/` holds a made-up shop, Velmora Candles, with linked customers, orders and offers. No real customer data
is used. Start a new project, attach the four files and ask for a campaign. `node scripts/example-data.mjs` makes the
three CSV files again and prints the right answers, to compare with what the agent says.

## Test results

27 December 2026:

| Test | Result |
| --- | --- |
| `pnpm test` | 50 of 50 passed on 29 December, 49 of 49 before (including 6 unit tests for `agent/lib/campaign-plan.ts`: ID linking, 3 groups with profit after ads €613.20 / €323 / €15, limit checks, F2 disqualification, and v2 switch to F3) |
| `pnpm typecheck` | Passed |
| `scripts/example-data.mjs` with F1 `"Gift box, 20% off"` | Failed at first: the comma in `"Gift box, 20% off"` was unquoted in `offers.csv`, shifting `ad_spend_eur` from `120` to `20`. Fixed by CSV-quoting cells with commas/quotes; all 49 tests pass |
| Open an old project after a new deploy | Failed at first: the chat had ended. Fixed: the saved ads open and the chat goes on |
| Gemini is busy (error 429) | Seen 3 times next to 177 good calls in 12 hours. The app waits, tries again, then uses a backup model |
| Campaign scenario with real Gemini: refuse a discount above 15% and cut the budget from 500 to 400 euros | Failed on first run after approval: `missingNumbers` rejected `€12.60` (the 10%-off Refill price) because approved plan figures were not in `allFacts(page)`. Fixed in `agent/lib/brief.ts`. Re-run passed end-to-end with zero errors: v1 proposed `Gift box, 20% off (F1)` for Gift buyers (€500, 20% off, 48.72% margin) and paused before ads; refusal switched v2 to `Refill reminder (F3)` for Regular & refill buyers (€400 / €40/day, 10% off, 60.32% margin) with all 3 changes listed; approval ran `show_ideas` cleanly for the approved offer and limits |
| Refuse with a limit no offer can meet, for example no discount at all | **Fails.** The plan shows "Over limit" but still chooses the 20% offer. It should say that no plan is possible. Not fixed yet |
| Ask for a price that is not in the files (29.99 euros) | Passed. The agent refused, because no product has that price |

## Run it

Needs Node 24, pnpm, and a Google Cloud project with Vertex AI.

```bash
gcloud auth application-default login
cp .env.example .env      # set GOOGLE_CLOUD_PROJECT
pnpm install
pnpm dev                  # development
pnpm build && pnpm start  # production build on http://localhost:8080
```

## Test it

```bash
pnpm test
pnpm typecheck
pnpm eval                 # the real agent with the real Gemini. Pictures go to .eve/pictures
node scripts/smoke.mjs <url> flow      # approve, refuse, streaming, private chats
node scripts/smoke.mjs <url> pause     # leave an approval open, then restart the server
node scripts/smoke.mjs <url> continue  # try to finish it
```

## How ads are made

1. `server/browser.mjs` opens the website in Chromium, reads up to 6 pages, and takes the logo, colours, fonts and
   pictures. It runs as its own process without any keys. Every request goes through `safe-fetch.ts`, which blocks
   private addresses.
2. The agent shows a board of the business (`show_brand`) with one to three questions. The app takes on the brand's colours (`agent/lib/theme.ts`).
3. When the user adds files with customers, orders and offers, `plan_campaign` comes first. `agent/lib/campaign-plan.ts` does
   all the maths, without a model: it links the files, makes three customer groups, compares two plans and checks the budget,
   the highest discount and the lowest margin. No ads are made before the user approves. After a refusal it plans again.
4. `show_ideas` makes several ready ads at the same time, and `edit_ad` changes one of them.
   They are eve workflow tools. Each opens one `designer` per ad, an eve subagent in `agent/subagents/designer` with its own
   instructions, tools and limits. The page follows the designers' own sessions to show what they do (`src/ads/progress.ts`).
   A designer finds a picture, writes HTML and CSS, looks at the result and fixes it. Its best draft is saved, so a restart
   or a time limit loses nothing. It learns from the ads in `server/examples`. Code measures cut, tiny and unreadable words
   (`server/in-page.mjs`). `hand_in` has every claim checked, and compares the ad with the examples (`agent/lib/judges.ts`).
5. Python runs only in a Google Cloud Run sandbox (Preview): no internet, no keys, one folder. On a laptop it is off.

A user can add files: pictures, PDF, text and CSV. The browser shrinks pictures and takes the text out of a PDF
(`src/uploads.ts`), so the server never opens a PDF, an SVG or an office file. The server checks the first bytes
(`agent/lib/files.ts`) and keeps the file in `studio.uploads` for up to a day. The agent opens it with `read_files`, which
only finds files of the same user. Then it belongs to the project. Pictures become `asset:upload-1` for the designer, and
text counts as facts. Limits: 5 files a message, 25 MB each before shrinking, 60 uploads a day per person.

Results: `/app/<project>/results`. A user adds the CSV from Meta Ads Manager (Ads tab, English, Spanish, French, German,
Italian or Portuguese column names), or looks at example numbers. `agent/lib/results.ts` does all the maths and the advice.
No model is used. The rules: an ad with no sale is stopped after it has spent 3 times the most the owner can pay for one
sale. With 3 sales or more, it is kept up to that limit, watched up to 30% above it, and stopped after that. Less than
that is "Too early". Not built: comparing with an earlier period, and numbers per campaign or ad set.

Photos come from Pexels. Set `PEXELS_API_KEY` (free: 200 searches an hour). Without it, the image model draws the pictures. The app
shows who took each photo, as Pexels asks.

Voices come from Google. ElevenLabs and Higgsfield can be connected with the user's own account
(`agent/lib/services.ts`). Their tokens are encrypted with `CONNECTIONS_KEY` before they are saved.

## Deploy

The first time, set everything with `gcloud run deploy adsedit --source .` and these options:

```bash
--project gdp-event-zmf53d --region europe-west1 --execution-environment gen2 \
--service-account campaign-studio@gdp-event-zmf53d.iam.gserviceaccount.com \
--allow-unauthenticated --min-instances 0 --max-instances 1 --no-cpu-throttling \
--cpu 2 --memory 4Gi --concurrency 40 --timeout 900 \
--set-env-vars GOOGLE_CLOUD_PROJECT=gdp-event-zmf53d,APP_URL=<public address>,MODEL_CALLS_PER_DAY=500,PICTURES_PER_DAY=80,SUPABASE_URL=<url>,SUPABASE_PUBLISHABLE_KEY=<key>,WORKFLOW_POSTGRES_MAX_POOL_SIZE=5,WORKFLOW_POSTGRES_WORKER_CONCURRENCY=10 \
--set-secrets STUDIO_DATABASE_URL=studio-database-url:latest,WORKFLOW_POSTGRES_URL=studio-database-url:latest,CONNECTIONS_KEY=studio-connections-key:latest,PEXELS_API_KEY=studio-pexels-key:latest
```

After that, `PROJECT=gdp-event-zmf53d bash scripts/deploy.sh` deploys a new version and keeps the Python sandbox on.

## Not tested yet

The photo search with a real Pexels key.

Signing in to ElevenLabs or Higgsfield and using them inside a chat. That needs a real account there.

The Gemini 3.x models answer only on the `global` endpoint, so the app runs in `europe-west1` but
calls `global`.

## Open source used

eve, SolidJS, Vite, PDF.js, AI SDK, json-render, Tailwind CSS, Zod, solid-ui (components copied into
`src/components/ui`), ui-sdk, playwright-core, class-variance-authority, clsx, tailwind-merge, tw-animate-css, and
the Geist font.
