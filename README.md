# OAuth Readiness

Enter any app. Get a guide you can share that tells a developer what it takes to get users connected through OAuth: what to do first, every path to launch with hands-on time and the wait for approval, what blocks you, what an agent can do for you, and what we could and couldn't verify.

Built for the Composio APM Integrations take-home.

- **Design spec:** [docs/spec.md](docs/spec.md) · **Plan:** [docs/superpowers/plans/2026-12-06-oauth-readiness.md](docs/superpowers/plans/2026-12-06-oauth-readiness.md) · **Verification:** [VERIFICATION.md](VERIFICATION.md)

## 60-second tour

1. Open the home page. The first screen shows one real answer: the hand-checked Slack guide's verdict and its **road** (what you can do today, your work, the wait on Slack, arrival). Below it, every saved guide is one line with two numbers and a rating; "All 100 apps" lists the library. Type an app (names are suggested as you type) and press **Get the guide**: a guide that exists opens at once. The optional field under it, "What will your agent do in this app?", picks the path that matches your goal.
2. Read the **answer** at the top: a few words ("Your users can connect today"), one supporting line, and one button for the thing to do first. The chips above it say how the guide was checked: what we tested, what comes from the provider's docs, and what is still open.
3. Look at the **road**: one line with the time you can start in today, your hands-on work, the provider's wait and what arrival means, for the path you picked. Switch the path with the buttons above it; the finer questions and the side-by-side table are behind "compare all paths". The rating beside the title names its cause ("Long review", "Some requirements", "No review", "Fee applies", "Needs provider approval", "Access not confirmed").
4. Read **Watch out**: one line per thing that can bite, each with its evidence label. On the Slack guide the first line is something we only learned by doing the setup: the agent posts as the person who connected, not as a bot. Click a line for the full statement and its source.
5. Follow the **Steps**: a checklist in phases, one line per step, with who does it (you or an agent) and how long it takes. Click a step for the reason, the link and what you'll see. Tick steps as you go; progress stays in your browser.
6. **Behind this guide** holds the rest, folded: what we tested and where the agent was wrong, open questions, the registration sheet and the sources.
7. Paste an app that isn't in the library and watch the agent investigate it live. A few seconds in, the guide's own answer card appears (can you start today, and the button for it) above the road, with the stops the research hasn't settled shown as gaps. The log beside it is one line per thing the agent did: pages it read (each a link) and its notes, folded to their first sentence and marked as not checked yet. When the first draft arrives, usually two to five minutes in, it fills in the same card and road.
8. Use **Share** (the link keeps the path and the goal) or **Copy for your agent** (markdown for a coding agent or a ticket). Every guide is also available as JSON at `/api/guides/<app>.json`.
9. Open **What they show** from the home page: the library added up. How many apps you can start on today, what launching under your own name takes, the ratings, the longest stated waits (each linking to its guide), and what the guides rest on. Every number is counted on the path each guide opens on, so it matches that guide's road.
10. A guide that has been re-investigated says what changed since the previous check, under its header: "Your work: 45 min–2.5 hours → 55 min–3 hours", "Composio accepts an API key: Not recorded → Yes". Each check is a fresh investigation, so the line says a change can come from the provider or from the agent, and links the earlier version.

## How it works

A run has six stages. Each one saves its output and progress events to Redis, so a page refresh or a second viewer picks up where the run is.

1. **Resolve.** Clean up the input and find the product and its domain.
2. **Composio check.** Code reads `composio_managed_auth_schemes` from Composio's toolkit API. If Composio already runs an OAuth app, the guide opens with "start today with the managed app" and explains when you'd outgrow it.
3. **Research.** A model works through the provider's docs, policies, pricing and developer forums using web search and our own page fetcher. It has a budget of 10 searches and 25 pages. Pages that come back with no readable text don't count against the 25. Every page it reads goes into a source registry (S1, S2, …), and only those pages can be cited.
4. **Write the guide.** A model turns the research into structured data, validated by a Zod schema. If the answer doesn't fit the schema, it gets one retry that names each field that failed. It produces:
   - the options that change the work (audience, capability, scale)
   - the steps every path needs
   - the requirements that switch on for particular choices
   - time ranges, or "unknown" where sources give none
   - a registration sheet and a "couldn't establish" list
5. **Check the guide.**
   - Code checks that every quote appears word for word in the stored text of the page it cites; claims that fail move to "What we couldn't establish".
   - A model checks the conditions on claims that decide whether you can launch, for example sending email vs reading the inbox.
   - Every cited link is requested once to confirm it still works.
6. **Compose.** Code computes the paths (at most 6), Your route and the exports, then saves an immutable, dated version.

Two things happen outside a run:

- **A goal on an app that already has a guide starts no run.** The guide opens, and one small model call maps the goal onto its options. If that exact combination isn't one of the guide's paths, the page lands on the nearest one and says so; if the research doesn't cover the goal at all, it offers a new investigation as a choice.
- **The live page answers before the research does.** As soon as the Composio check returns, the investigation page shows whether you can start today and a button to do it. The agent's notes appear under it as they arrive, marked as not fact-checked.

## Key decisions

- **An answer, not a guide.** Developers really want to know "what am I signing up for, and what do I do first?", so every report leads with a recommendation and a finish line.
- **Built for a skimmer.** The Slack guide was 9.6 screens and about 2,700 words; it is now 3.4 screens with about 690 words in view. Nothing was deleted: sentences, evidence and sources open on click, and the first screen carries the answer, the action and the road to launch.
- **The difficulty depends on the path.** The same provider can take 20 minutes or two months. The agent works out which options matter for each provider, and the page compares the paths.
- **Rated on what is known.** A path is rated by its cause: a review of two weeks or more is "Long review", not "Hard". A step that waits on someone who gives no timeline doesn't blank the estimate: the published waits are stated ("up to 12 weeks waiting for approval + 2 steps with no set timeline") and the guide names those steps.
- **What your users run into sits right under the road.** Who the agent acts as, whose name is on the consent screen, customer-side approvals and launch-only requirements decide whether a customer can use the integration, so they sit beside the first action. On hand-checked guides these lines are written by a person; the model can't write them.
- **A goal never bypasses a checked guide.** Stating a goal picks a path in the existing guide. A guide the agent wrote alone links to the hand-checked guide for the same app.
- **Composio's managed app can be the whole answer.** For 139 toolkits Composio already runs the OAuth app. We say so first, and still include the full guide for setting up your own app.
- **Evidence you can check.** Labels follow strict rules, and Tested only means something we did ourselves. Quotes are checked against the source by code. Uncertainty is shown, not hidden: the data model allows "unconfirmed" statuses and "unknown" durations.
- **Agents where they help.** The agent researches and drafts the registration sheet, config files, justifications and emails. Steps that need a human are marked with the reason. In our own setup attempts, a browser agent did the console clicks after a person signed in.
- **Kept small on purpose.** We skipped accounts, comparisons and automated portal probing. The scope is the developer's decision, made in about 5 seconds and then acted on.

Section 18 of the spec records every change of direction and why.

## Setup

Prerequisites: Node 22 or later and pnpm.

```bash
pnpm install
cp .env.example .env.local   # fill in the values below
pnpm dev
```

| Variable | Where to get it | Needed for |
|---|---|---|
| `OPENAI_API_KEY` | platform.openai.com → API keys (use a project with a spend limit) | Live investigations |
| `COMPOSIO_API_KEY` | Composio dashboard → API keys | The managed-auth check |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | console.upstash.com → create a Redis database (free tier) | Saving reports across restarts and machines |
| `MODEL_RESEARCH`, `MODEL_WRITE` | Optional; defaults to `gpt-6.2-astra` | Choosing models |

Without `OPENAI_API_KEY`, development mode replays a sample investigation so you can try the UI. Without Upstash, reports are kept in memory.

```bash
pnpm test        # unit and component tests (Vitest)
pnpm build       # production build
pnpm generate --apps apps.txt --concurrency 2   # batch-generate guides
```

### Deploy (Fly.io)

Sign in, create the app named in `fly.toml` (change `app` there if the name is taken), load the secrets from `.env.local`, then deploy. `.dockerignore` keeps `.env*` out of the image.

```bash
fly auth login
```

```bash
fly apps create oauth-readiness
```

```bash
grep -E '^(OPENAI_API_KEY|COMPOSIO_API_KEY|UPSTASH_REDIS_REST_URL|UPSTASH_REDIS_REST_TOKEN)=.+' .env.local | fly secrets import --stage
```

```bash
fly deploy --ha=false
```

Set the Upstash values: without Redis the app falls back to an in-memory store, and guides vanish whenever the machine restarts.

One machine stays on, with auto-stop turned off, so runs are never cut off and nobody waits for a cold start. There's no limit on how long a request can take, so a 3–4 minute investigation runs as a single background job.

## Scaling to 100 guides and keeping them fresh

The library lists 100 OAuth apps from Composio's catalogue. The plan to fill and maintain it:

1. Run `pnpm generate` over the list at low concurrency. The script skips stress-test apps, so those stay genuine first runs.
2. Spot-check 2–3 claims that decide launch for each generated guide, and promote a guide to "verified" once a person has checked it.
3. Re-investigate each guide on a schedule (every 30 days, matching the cache window) and whenever its link check fails. Each run makes a new dated version, so shared links never change underneath anyone.

## What we learned

Details in [VERIFICATION.md](VERIFICATION.md).

- **The facts held; judgement slipped.** On 10 apps the agent had never seen, 31 launch-critical claims checked against the providers' pages came out 28 supported, 2 partly right, 1 uncheckable and 0 wrong. The misses were about framing: for OpenAI it described a niche OAuth programme and never said that an API key is the normal route.
- **Doing the setup finds what reading can't.** Both real attempts connected and served a real call, and both guides had the right route and realistic times. But Slack's biggest error, that Composio's `slack` toolkit acts as the user rather than a bot, only showed up in the authorize URL. So did the redirect URI Composio really sends to Google, which differs from its docs.
- **Code should decide what data can decide.** Whether Composio runs a managed app, or accepts an API key, comes from Composio's API, never from the model. Every quote is checked word for word by code.
- **People are needed at a few predictable points:** sign-ins, accepting terms, approving consent and handling secrets. Everything else in our attempts, including the console clicks, was done by a browser agent.
- **Using it cold found what building it hid.** An agent given only the site and a developer's goal could not find the guide's most useful fact (Slack posts as the connecting user) without scrolling eight screens, had nothing to click for "Do this first", and got a slower, unchecked guide by stating its goal. Section 4 of VERIFICATION.md lists what it found and what changed.

## Limitations

- The live agent can't sign up for or log in to provider consoles, so live guides normally have no Tested claims. Only the verified guides do.
- Pages that only render with JavaScript give our fetcher too little text. They're flagged and never cited, so evidence for those providers is thinner.
- Hands-on minutes are our estimate of the console work for each step; providers don't publish them. Waiting times come from documentation and dated developer posts, never from guesses: a step that waits on someone with no sourced duration is counted and named as having "no set timeline", and left out of the total.
- A goal is matched to a guide's existing paths, not researched afresh, and the matcher assumes a public launch. "Pilot with two customers" still lands on the public path unless you pick the pilot yourself.
- Only the Slack guide has hand-written customer notes. Every other guide shows the lines code can derive: the consent-screen name when Composio's app is the start, and what a full public launch adds.
- The Composio check looks a toolkit up by slug, then by name in Composio's catalogue. An app Composio has no toolkit for (Apple, for example) is treated as "you need your own OAuth app", and the guide says nothing about a managed app. "Couldn't confirm" now appears only when Composio's API can't be reached. For an app with no Composio toolkit at all, the guide's steps still mention a Composio auth config, which that app can't use.
- There are no accounts: progress checkboxes are saved in your browser only.
- The API-key note comes from Composio's toolkit data, so it only appears for apps Composio has a toolkit for. The 13 guides made before that data was recorded were re-investigated on 6 Dec 2026 and now carry it, except Apple, which Composio has no toolkit for. Notion's re-run first stopped twice at the writing step because the model's answer didn't fit the guide's schema and the retry didn't say which fields were wrong; the retry now lists them, and Notion's re-run on 7 Dec 2026 finished.
- Only Gmail and Slack are checked by hand. For Slack we tested Composio's `slack` toolkit (acts as the user), not its Slackbot toolkit (posts as a bot). The test read a channel; it did not post.
- Guides store the text of the pages they cite, so the repository contains example tokens from provider documentation. GitHub's secret scanner flags one in `data/seeded/gmail.json`: it is the sample key printed on Google's "Create access credentials" page, not a key of ours.
