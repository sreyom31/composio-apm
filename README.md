# OAuth Readiness

Enter any app. Get a guide you can share that tells a developer what it takes to get users connected through OAuth: what to do first, every path to launch with hands-on time and the wait for approval, what blocks you, what an agent can do for you, and what we could and couldn't verify.

Built for the Composio APM Integrations take-home.

- **Design spec:** [docs/spec.md](docs/spec.md) · **Plan:** [docs/superpowers/plans/2026-12-06-oauth-readiness.md](docs/superpowers/plans/2026-12-06-oauth-readiness.md) · **Verification:** [VERIFICATION.md](VERIFICATION.md)

## 60-second tour

1. Open the home page and pick one of the **example guides**. The ones marked "checked by hand" were verified by a person, including real setup attempts for Google and Slack.
2. Read **Your route** at the top: the answer in one sentence, your options side by side (Composio's managed app today versus your own app's time and wait), what to do first, and how you'll know it works. "Works" means a second user connects through your Composio auth config and the action succeeds.
3. The line under it says how much to trust the guide: how many statements come from the provider's docs, what we tested, and how many questions are still open.
4. Under **Your own app**, answer the guide's questions (for example "Where will people connect?") to switch paths. The table compares every path's time, wait and difficulty.
5. Follow the **Steps**. Each says whether an agent can do it or you take over, and how long it takes. Click any evidence label (**Tested**, **Documented**, **Community-reported**, **Unverified**) to see the source and the exact quote.
6. Paste an app that isn't in the library and watch the agent investigate it live in about 4 minutes.
7. Use **Share** (the link keeps the path you chose) or **Copy as markdown** (for a ticket or a coding agent). Every guide is also available as JSON at `/api/guides/<app>.json`.

## How it works

A run has six stages. Each one saves its output and progress events to Redis, so a page refresh or a second viewer picks up where the run is.

1. **Resolve.** Clean up the input and find the product and its domain.
2. **Composio check.** Code reads `composio_managed_auth_schemes` from Composio's toolkit API. If Composio already runs an OAuth app, the guide opens with "start today with the managed app" and explains when you'd outgrow it.
3. **Research.** A model works through the provider's docs, policies, pricing and developer forums using web search and our own page fetcher. It has a budget of 10 searches and 25 pages. Every page it reads goes into a source registry (S1, S2, …), and only those pages can be cited.
4. **Write the guide.** A model turns the research into structured data, validated by a Zod schema. It produces:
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

## Key decisions

- **An answer, not a guide.** Developers really want to know "what am I signing up for, and what do I do first?", so every report leads with a recommendation and a finish line.
- **The difficulty depends on the path.** The same provider can take 20 minutes or two months. The agent works out which options matter for each provider, and the page compares the paths.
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

## Limitations

- The live agent can't sign up for or log in to provider consoles, so live guides normally have no Tested claims. Only the verified guides do.
- Pages that only render with JavaScript give our fetcher too little text. They're flagged and never cited, so evidence for those providers is thinner.
- Hands-on minutes are our estimate of the console work for each step; providers don't publish them. Waiting times come from documentation and dated developer posts, never from guesses: a review with no sourced duration shows as "unknown".
- The Composio check depends on the toolkit slug matching. When it doesn't, the status shows as unknown, with a link to the directory.
- There are no accounts: progress checkboxes are saved in your browser only.
- The API-key note comes from Composio's toolkit data, so it only appears for apps Composio has a toolkit for. Guides generated before 6 Dec 2026 don't have the data and show it only after they're re-investigated.
- Only Gmail and Slack are checked by hand. For Slack we tested Composio's `slack` toolkit (acts as the user), not its Slackbot toolkit (posts as a bot).
