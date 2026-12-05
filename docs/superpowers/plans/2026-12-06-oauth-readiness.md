# OAuth Readiness Reports Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A web app where a developer enters an app name or URL and gets a shareable, evidence-labelled OAuth Readiness Report (generated live by an agent, or from a library of seeded guides) telling them what to do first, every path through the provider's OAuth setup and approval, and how long each takes.

**Architecture:** Next.js (App Router) server on one Fly.io machine. A run is a background job of six stages (resolve, Composio check, research, write guide, check guide, compose) that reads and writes state and events in Upstash Redis; the browser streams the event log over server-sent events. Reports are immutable versions validated by Zod; everything on the report page (paths, route, evidence summary, markdown, JSON) is derived from the stored version by pure functions.

**Tech Stack:** Next.js (App Router), TypeScript (strict, ESM), pnpm, Tailwind, shadcn/ui, Vitest + Testing Library, Vercel AI SDK with the OpenAI provider, Zod, Upstash Redis (`@upstash/redis`, `@upstash/ratelimit`), `@mozilla/readability` + `linkedom` for page text, Docker + Fly.io.

**Spec:** `docs/spec.md` (v3). Executors read both. Section numbers below (e.g. "spec 6.2") refer to it.

## Global Constraints

- Package manager: pnpm only. Never npm or yarn; `pnpm-lock.yaml` is the only lockfile.
- Node 24 LTS in Docker (`node:24-slim`); AI SDK requires Node 22+ and ESM.
- TypeScript `strict: true`. No `any` in `src/lib`.
- Secrets only in environment variables: `OPENAI_API_KEY`, `COMPOSIO_API_KEY`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `MODEL_RESEARCH`, `MODEL_WRITE`. `.env.example` lists names with empty values. `.env*` (except `.env.example`) is git-ignored. Never commit a key.
- AI SDK and OpenAI provider APIs: read the installed docs (`node_modules/ai/docs/`, `node_modules/@ai-sdk/openai/`) before writing model code. Do not rely on remembered v4/v5/v6 signatures.
- Research budget per run: at most 10 web searches and 25 page fetches; research stage time budget 150 s; whole run budget 240 s.
- Paths compared: at most 6 rows.
- Cache: a version under 30 days old is reused unless the user clicks Re-investigate.
- Rate limit: 10 new runs per hour per IP.
- Evidence labels exactly: `tested`, `documented`, `community`, `unverified` (spec 9). Only sources in the run's source registry may be cited.
- On-screen copy (spec 13.2): never show the words "gate", "axis", "ladder", "requirement id", "claim". Use "Your route", "Where this sits", "Paths compared", "What blocks you", "Agent can do", "You take over", "What we couldn't establish". Sentence case. Durations as ranges with units.
- Finish line copy (spec 6.2), verbatim: "You'll know it works when a second user (a different account or workspace) authorises through your Composio auth config and the action succeeds."

## Review Focus

1. A quote that differs from the page only by curly quotes, non-breaking spaces, line breaks, or markdown symbols must still pass the quote check (Task 10).
2. A docs page that renders with JavaScript and yields almost no text must be marked thin and never used as cited evidence (Task 9).
3. Refreshing the investigation page, or opening it in a second tab mid-run, must show every event exactly once, in order (Task 13).
4. Submitting the same app while a run for it is already in progress must return the existing run, not start a second one (Task 13).
5. A developer-docs URL with tracking parameters (e.g. `https://developer.xero.com/documentation/oauth2/overview?utm_source=x`) must resolve to the provider slug `xero`, not `developer-xero` (Task 8).

---

## File Structure

```
src/lib/report/schema.ts        Zod schemas + inferred types for the report model (spec 8)
src/lib/report/derive.ts        labelOf, evidenceSummary, sumHandsOn, criticalWait, difficulty, computePaths
src/lib/report/route.ts         chooseRoute (Your route, spec 6.2) and copy templates
src/lib/report/markdown.ts      toMarkdown (spec 6.10)
src/lib/report/public.ts        toPublicJson (strips source text)
src/lib/store/types.ts          Store interface, RunRecord, RunEvent
src/lib/store/memory.ts         in-memory Store (tests, local dev without Redis)
src/lib/store/redis.ts          Upstash Store
src/lib/store/index.ts          getStore() picks redis or memory from env; seeded fallback
src/lib/store/seeded.ts         loads data/seeded/*.json
src/lib/ratelimit.ts            allowRun(ip)
src/lib/pipeline/normalize.ts   normalizeInput
src/lib/pipeline/resolve.ts     resolveApp (stage 1)
src/lib/pipeline/composio.ts    checkComposio (stage 2)
src/lib/pipeline/fetch-page.ts  fetchPage, extractText
src/lib/pipeline/registry.ts    SourceRegistry
src/lib/pipeline/checks.ts      normalizeForMatch, quoteCheck, linkCheck (stage 5 code parts)
src/lib/pipeline/models.ts      model handles from env
src/lib/pipeline/research.ts    runResearch (stage 3)
src/lib/pipeline/write-guide.ts writeGuide (stage 4)
src/lib/pipeline/condition-check.ts conditionCheck (stage 5 model part)
src/lib/pipeline/compose.ts     composeVersion (stage 6)
src/lib/pipeline/run.ts         startRun, runPipeline
src/lib/pipeline/intent.ts      mapIntent (spec 7.7)
src/components/report/*         report page sections (spec 6.1–6.11)
src/components/room/*           investigation room
src/app/page.tsx                home
src/app/library/page.tsx        library of 100
src/app/investigate/[runId]/page.tsx
src/app/r/[reportId]/page.tsx
src/app/apps/[slug]/page.tsx    redirects to latest version
src/app/api/runs/route.ts                    POST start run
src/app/api/runs/[runId]/events/route.ts     GET SSE
src/app/api/reports/[reportId]/route.ts      GET JSON of a version
src/app/api/reports/[reportId]/intent/route.ts POST intent mapping
src/app/api/guides/[slug]/route.ts           GET JSON of latest (accepts "<slug>.json")
src/app/api/health/route.ts
data/targets.json               100 library targets
data/stress-test.json           stress-test app slugs (never seeded)
data/seeded/*.json              seeded report versions
data/attempts/*.json            Tested evidence from manual attempts
scripts/generate.ts             batch generation
docs/attempts/google.md, slack.md
VERIFICATION.md, README.md, Dockerfile, fly.toml, .env.example
tests/**                        Vitest tests mirroring src paths; tests/fixtures/*
```

---

### Task 1: Project scaffold and tooling

**Files:**
- Create: Next.js app at repo root (`src/` dir, App Router, Tailwind), `vitest.config.ts`, `tests/smoke.test.ts`, `.env.example`, `.gitignore`

**Interfaces:**
- Produces: `pnpm test` (Vitest, jsdom for `*.test.tsx`), `pnpm build`, `pnpm dev`, path alias `@/` → `src/`.

- [ ] **Step 1: Init git and scaffold**

Run: `git init && pnpm create next-app@latest . --ts --tailwind --app --src-dir --import-alias "@/*" --use-pnpm --eslint --yes`
Then: `pnpm add zod ai @ai-sdk/openai @upstash/redis @upstash/ratelimit @mozilla/readability linkedom` and `pnpm add -D vitest @vitejs/plugin-react jsdom @testing-library/react @testing-library/jest-dom tsx`
Then: `pnpm dlx shadcn@latest init --yes` and add `button card table tooltip checkbox badge input textarea`.

- [ ] **Step 2: Write the smoke test** — `tests/smoke.test.ts`: `expect(1 + 1).toBe(2)`.

- [ ] **Step 3: Configure** `vitest.config.ts` (alias `@`, `environmentMatchGlobs: [["**/*.test.tsx","jsdom"]]`), `"test": "vitest run"` script, `output: "standalone"` in `next.config.ts`, `.env.example` with the six names from Global Constraints, `.gitignore` covering `.env*` except `.env.example`.

- [ ] **Step 4: Verify** — `pnpm test` → 1 passed; `pnpm build` → succeeds.

- [ ] **Step 5: Commit** — `git add -A && git commit -m "chore: scaffold Next.js app with tooling"`

---

### Task 2: Report schema and the Google fixture

**Files:**
- Create: `src/lib/report/schema.ts`, `tests/fixtures/google.json`, `tests/fixtures/xero-like.json`, `tests/lib/report/schema.test.ts`

**Interfaces:**
- Produces (Zod schemas exported with `Schema` suffix and inferred types without): `Label`, `SourceRecord`, `Evidence`, `Claim`, `Range`, `Option`, `Step`, `StageStatus`, `Requirement`, `Correction`, `ReportVersion` exactly as spec 8 (including `coversIntent`, `defaultChoices`, `keyQuestion`). Plus `ReportDraftSchema` = `ReportVersionSchema` omitting `id`, `createdAt`, `complete`, `seeded`, `sources`, `corrections` (what the model writes in Task 12). `Range` is `{min:number,max:number} | "unknown"`.
- Fixtures: `google.json` (Case A, 2 options: audience testing/public, capability sign-in/send-email/read-inbox; requirements: brand verification, sensitive scope review, restricted scope assessment with condition; 3 sources with text containing every quote) and `xero-like.json` (Case B, scale option, one `unknowns` entry, `keyQuestion` set). Mark both `"seeded": false` and use illustrative values.

- [ ] **Step 1: Write failing tests** — `schema.test.ts`:
  - `parses google fixture`: `ReportVersionSchema.parse(google)` does not throw.
  - `parses xero-like fixture`.
  - `rejects unknown label`: an `Evidence` with `kind: "rumour"` throws.
  - `range accepts unknown`: `RangeSchema.parse("unknown")` returns `"unknown"`.
- [ ] **Step 2: Run** `pnpm test tests/lib/report/schema.test.ts` → FAIL (module not found).
- [ ] **Step 3: Implement** the schemas in `schema.ts` and write both fixtures.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** — `feat: report schema and fixtures`

---

### Task 3: Derivations (labels, evidence summary, time, difficulty, paths)

**Files:**
- Create: `src/lib/report/derive.ts`, `tests/lib/report/derive.test.ts`

**Interfaces:**
- Consumes: types from Task 2.
- Produces:
  - `labelOf(claim: Claim): Label` — strongest evidence: tested > documented (source kind official) > community > unverified.
  - `evidenceSummary(r: ReportVersion): { tested: number; documented: number; community: number; unknown: number }` — counts labels over every claim in steps, requirements, conditions, costs, rejection reasons; `unknown` = `r.unknowns.length` + unverified claims.
  - `sumHandsOn(steps: Step[]): Range`
  - `criticalWait(steps: Step[]): Range`
  - `type Difficulty = "easy" | "moderate" | "hard" | "blocked" | "unclear"`
  - `type Path = { id: string; choices: Record<string,string>; label: string; status: StageStatus; steps: Step[]; requirements: Requirement[]; handsOn: Range; wait: Range; difficulty: Difficulty; blockers: string[] }`
  - `computePaths(r: ReportVersion): Path[]`

- [ ] **Step 1: Write failing tests**
  - `labelOf picks strongest`: claim with community + official evidence → `"documented"`; tested evidence → `"tested"`; none → `"unverified"`.
  - `sumHandsOn is unknown if any step unknown`; `sumHandsOn adds ranges`: [10–20],[30–60] → {min:40,max:80}.
  - `criticalWait respects dependsOn`: A wait 2–5, B wait 1–3 dependsOn [] (parallel to A explicitly via `dependsOn: []`), C dependsOn [A,B] wait 1–1 → {min:3,max:6}.
  - `difficulty`: status partner-only → "blocked"; unconfirmed → "unclear"; wait max 21 → "hard"; wait max 3 → "moderate"; no wait, no requirements → "easy"; wait "unknown" → "unclear".
  - `computePaths google`: returns ≤ 6 paths; ordered easy → hard; testing path has no requirements; public+read-inbox path includes the restricted-scope requirement; the path matching `defaultChoices` is present.
  - `computePaths merges identical`: two combos triggering the same requirement set and status produce one path.
  - `computePaths caps at 6 and keeps default`: synthetic report with 4×3 combos all distinct → length 6, includes default.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement.** Steps without `dependsOn` depend on the previous step in list order; `dependsOn: []` means no dependency. Wait algorithm:

```ts
// end[i] = max(end[d] for d in deps(i)) + wait(i); total = max(end)
// do it separately for min and max; any "unknown" wait -> "unknown"
```
  Path enumeration: cartesian product of option choices; a requirement applies when every key in `trigger` contains the path's choice for that option; path status = `status.testing` if audience choice id is `"testing"`, else `status.launch`; path steps = `baseSteps` then each applied requirement's steps; dedupe key = status + sorted requirement ids (keep the first combo's choices; label = choice labels joined by ", " for options with more than one choice); sort by difficulty order (easy, moderate, hard, unclear, blocked) then wait max; cap 6 replacing the last with the default path if it was cut. Path id = choice ids joined by `.` in option order.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** — `feat: report derivations and path computation`

---

### Task 4: Your route, markdown export, public JSON

**Files:**
- Create: `src/lib/report/route.ts`, `src/lib/report/markdown.ts`, `src/lib/report/public.ts`, tests for each under `tests/lib/report/`

**Interfaces:**
- Consumes: `computePaths`, `Path`, `labelOf` (Task 3).
- Produces:
  - `type Route = { case: "A" | "A2" | "B" | "no-oauth"; pathId: string; recommendation: string; assumption?: string; firstBlocker?: string; nextAction: { title: string; url?: string }; finishLine: string; launchNote?: string; keyQuestion?: string }`
  - `chooseRoute(r: ReportVersion, choices?: Record<string,string>): Route`
  - `FINISH_LINE` constant (Global Constraints copy).
  - `toMarkdown(r: ReportVersion, pathId: string, reportUrl: string): string`
  - `toPublicJson(r: ReportVersion): Omit<ReportVersion,"sources"> & { sources: Omit<SourceRecord,"text">[] }`

- [ ] **Step 1: Write failing tests**
  - `route case A`: google fixture (managed yes, coversIntent yes) → `case "A"`, recommendation starts with "You can start today with no OAuth setup.", nextAction title mentions "Composio".
  - `route case A2`: google with `coversIntent: "no"` → `case "A2"`, recommendation contains "but it can't".
  - `route case B`: xero-like → `case "B"`, recommendation starts with "You need your own", `keyQuestion` passed through.
  - `route no-oauth`: status launch and testing `api-keys-only` → `case "no-oauth"`.
  - `route uses given choices`: passing `{audience:"testing"}` selects the testing path id.
  - `route assumption`: when `r.intent` is empty and `r.assumedIntent` set → `assumption` starts with "Assuming".
  - `finish line verbatim`: `route.finishLine === FINISH_LINE`.
  - `markdown`: contains `- [ ]` per step, `HUMAN REQUIRED` for every `lane: "you"` step, the finish line, every cited source URL, and `reportUrl`.
  - `public json strips text`: no source has `text`.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement.** Copy templates (spec 5.5): A: "You can start today with no OAuth setup. Composio already runs an OAuth app for {app}. Connect a test user and run one action in about 10 minutes." A2: "Composio has a managed app for {app}, but it can't do what you need. You need your own." B: "You need your own {app} OAuth app; Composio has no managed app for it." no-oauth: "{app} doesn't offer OAuth for outside developers. Your users connect with API keys instead." Case A next action: "Create a {app} auth config in Composio using managed auth, connect a test user, and run one action." Otherwise next action = first `lane: "you"` step of the chosen path. `firstBlocker` = first requirement name on the path. `launchNote` = names of requirements on the hardest public path not on the chosen path, joined.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** — `feat: route selection, markdown export, public JSON`

---

### Task 5: Store and rate limit

**Files:**
- Create: `src/lib/store/types.ts`, `memory.ts`, `redis.ts`, `seeded.ts`, `index.ts`, `src/lib/ratelimit.ts`, `tests/lib/store/memory.test.ts`, `tests/lib/ratelimit.test.ts`

**Interfaces:**
- Produces:
  - `type RunStatus = "running" | "done" | "incomplete"`
  - `type RunRecord = { id: string; slug: string; input: string; intent?: string; status: RunStatus; startedAt: string; heartbeatAt: string; reportId?: string }`
  - `type RunEvent = { seq: number; at: string; type: "stage" | "finding" | "source" | "warning" | "draft" | "done" | "incomplete"; message: string; data?: unknown }`
  - `interface Store { createRun(r: RunRecord): Promise<void>; getRun(id): Promise<RunRecord|null>; updateRun(id, patch: Partial<RunRecord>): Promise<void>; activeRunForSlug(slug): Promise<string|null>; appendEvent(runId, e: Omit<RunEvent,"seq"|"at">): Promise<RunEvent>; readEvents(runId, fromSeq: number): Promise<RunEvent[]>; saveVersion(v: ReportVersion): Promise<void>; getVersion(id): Promise<ReportVersion|null>; latestForSlug(slug): Promise<ReportVersion|null>; listSlugsWithVersions(): Promise<string[]>; putStage(runId, stage: string, value: unknown): Promise<void>; getStage<T>(runId, stage): Promise<T|null> }`
  - `getStore(): Store` — Redis when both Upstash env vars are set, else a process-wide memory store. `getVersion` and `latestForSlug` fall back to `loadSeeded()`; the newest `createdAt` wins.
  - `allowRun(ip: string): Promise<boolean>` — 10 per hour sliding window (Upstash ratelimit; memory counter when no Redis).

- [ ] **Step 1: Write failing tests** (memory store):
  - `events get increasing seq from 1`; `readEvents(from)` returns only `seq > from`.
  - `activeRunForSlug returns running run and null after status done`.
  - `latestForSlug returns newest version`, and falls back to a seeded version when none stored (stub `loadSeeded`).
  - `stage values round-trip`.
  - `allowRun allows 10 then blocks the 11th for same ip; other ip still allowed`.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement.** Redis keys: `run:{id}` (JSON), `run:{id}:events` (list), `run:{id}:stage:{name}`, `slug:{slug}:active` (run id, expires 600 s), `version:{id}`, `slug:{slug}:versions` (sorted set by createdAt). Redis store is not unit-tested; it mirrors the memory store's behaviour.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** — `feat: store and rate limit`

---

### Task 6: Report page, static sections (mock first)

**Files:**
- Create: `src/components/report/{ReportView,Header,EvidenceStrip,YourRoute,WhereThisSits,OutgrowPanel,PathsCompared,PathDetail,StepItem,RegistrationSheet,BlockersPlaybook,EvidenceSection,EvidenceChip,CorrectionsPanel,Term}.tsx`, `src/lib/glossary.ts`, `src/app/r/[reportId]/page.tsx`, `tests/components/report/ReportView.test.tsx`

**Interfaces:**
- Consumes: `chooseRoute`, `computePaths`, `evidenceSummary`, `labelOf`, `getStore`.
- Produces: `<ReportView report={ReportVersion} pathId?: string partial?: boolean />` (also reused by the investigation room with `partial` for skeletons); `<Term id="redirect-uri">` (glossary hover text from `glossary.ts` for: redirect URI, scopes, consent screen, client secret, CASA, app review).

- [ ] **Step 1: Mock first.** Render `ReportView` with `tests/fixtures/google.json` at `/r/fixture-google` (dev-only fixture fallback in the page when id starts with `fixture-`). Take desktop and phone-width screenshots and show them to the user for approval before polishing. Design rules: spec 13.1.
- [ ] **Step 2: Write failing render tests**
  - `shows sections in order`: headings "Your route", "Where this sits", "Paths compared", "What blocks you", "What we couldn't establish" appear in that DOM order.
  - `evidence strip counts`: text matches `evidenceSummary(fixture)` numbers.
  - `outgrow panel only in case A`: present for google, absent for xero-like.
  - `no internal terms`: rendered text (case-insensitive) contains none of "gate", "axis", "ladder", "claim".
  - `finish line verbatim` present.
  - `corrections panel only when corrections exist`.
- [ ] **Step 3: Run** → FAIL.
- [ ] **Step 4: Implement** the sections per spec 6.1–6.11. Colour only for difficulty and evidence labels. Tables for Paths compared and the registration sheet. Copy buttons on registration fields and artifacts.
- [ ] **Step 5: Run** → PASS; `pnpm build` succeeds; re-screenshot at phone width (390 px) and check nothing overflows.
- [ ] **Step 6: Commit** — `feat: report page sections`

---

### Task 7: Report page interactivity, share, metadata, JSON routes

**Files:**
- Create: `src/components/report/{PathPicker,Progress,ShareBar}.tsx`, `src/app/apps/[slug]/page.tsx`, `src/app/api/reports/[reportId]/route.ts`, `src/app/api/guides/[slug]/route.ts`, `src/app/api/health/route.ts`, `tests/app/api/guides.test.ts`, `tests/components/report/Progress.test.tsx`
- Modify: `src/app/r/[reportId]/page.tsx` (add `generateMetadata`, `?path=` handling), `PathsCompared.tsx`, `StepItem.tsx`

**Interfaces:**
- Consumes: Task 4 `toMarkdown`, `toPublicJson`; Task 5 store.
- Produces: progress key `progress:{reportId}:{pathId}` in `localStorage` holding checked step ids.

- [ ] **Step 1: Write failing tests**
  - `guides route strips .json and text`: GET handler with slug `gmail.json` returns 200 JSON for the latest gmail version with no `sources[].text`; unknown slug → 404.
  - `progress persists`: ticking a step writes `localStorage`, re-render shows it checked, the first unticked step has the "Next" marker.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement.** Clicking a path row updates `?path=` with `router.replace` (no reload). Share copies the absolute `/r/{id}?path={pathId}`. "Copy as markdown" copies `toMarkdown`. `generateMetadata`: title `"{app}: {difficulty label} — {handsOn}, {wait}"` for the selected path; description = route recommendation. `/apps/[slug]` redirects to `/r/{latest.id}` or 404. `/api/health` returns `{ ok: true }`. Re-investigate posts `{ input: app.domain, intent, force: true }` to `/api/runs` and navigates to the room. Print stylesheet: hide buttons, expand all sections.
- [ ] **Step 4: Run** → PASS; manually verify share link opens with the same path selected.
- [ ] **Step 5: Commit** — `feat: path selection, progress, share, JSON endpoints`

---

### Task 8: Input normalisation, resolve, Composio check

**Files:**
- Create: `src/lib/pipeline/normalize.ts`, `resolve.ts`, `composio.ts`, `tests/lib/pipeline/{normalize,composio}.test.ts`, `tests/fixtures/composio-gmail.json`

**Interfaces:**
- Produces:
  - `normalizeInput(raw: string): { kind: "url" | "name"; query: string; domain?: string; slug: string }`
  - `type ResolvedApp = { name: string; slug: string; domain: string; devSite?: string; confidence: "high" | "low" }`
  - `resolveApp(n: ReturnType<typeof normalizeInput>, deps: { search: (q: string) => Promise<{ title: string; url: string }[]> }): Promise<ResolvedApp>`
  - `type ComposioResult = { managed: "yes" | "no" | "unknown"; toolkitSlug?: string; managedScopes?: string[]; actions?: string[]; note?: string }`
  - `checkComposio(app: ResolvedApp, deps: { fetch: typeof fetch; apiKey?: string }): Promise<ComposioResult>`

- [ ] **Step 1: Write failing tests**
  - `normalize strips tracking and subdomains`: `https://developer.xero.com/documentation/oauth2/overview?utm_source=x` → `{kind:"url", domain:"xero.com", slug:"xero"}`; `https://www.slack.com` → slug `slack`; `api.hubspot.com/docs` (no scheme) → slug `hubspot`.
  - `normalize name`: `"  Google Calendar "` → `{kind:"name", slug:"google-calendar"}`.
  - `composio managed`: fixture response whose `composio_managed_auth_schemes` includes `"OAUTH2"` → `managed:"yes"`, `toolkitSlug:"gmail"`.
  - `composio not managed`: empty list → `"no"`.
  - `composio failure`: fetch throws or 404 → `"unknown"` with note "Check Composio's managed-auth directory" and no throw.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement.** Registrable domain: last two labels, or last three when the second-to-last is in `["co","com","ac","gov","org"]` and the TLD is two letters. Composio: `GET https://backend.composio.dev/api/v3.1/toolkits/{slug}` with `x-api-key`; try `app.slug`, then `app.name` slugified; 5 s timeout. Before coding, confirm the response field names against Composio's docs; adjust the fixture to the real shape. `resolveApp` for names: one search for "{name} developer OAuth", take the top official-looking domain; `confidence:"low"` when the top two results have different registrable domains.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** — `feat: input normalisation, resolve, Composio check`

---

### Task 9: Page fetching and the source registry

**Files:**
- Create: `src/lib/pipeline/fetch-page.ts`, `src/lib/pipeline/registry.ts`, `tests/lib/pipeline/fetch-page.test.ts`, `tests/fixtures/pages/{article.html,js-shell.html}`

**Interfaces:**
- Produces:
  - `extractText(html: string, url: string): { title: string; text: string }`
  - `fetchPage(url: string, deps: { fetch: typeof fetch }): Promise<{ url: string; title: string; text: string; thin: boolean; status: number }>` — `thin` when text < 500 chars.
  - `class SourceRegistry { add(p, kind: "official" | "community", postedAt?: string): SourceRecord | null; get(id): SourceRecord | undefined; all(): SourceRecord[]; size: number }` — ids `S1`, `S2`...; returns null for thin pages; dedupes by URL.

- [ ] **Step 1: Write failing tests**
  - `extracts article text` from `article.html` (contains a known sentence).
  - `js shell is thin`: `js-shell.html` (only `<div id="root">`) → `thin: true`.
  - `registry rejects thin pages` and `dedupes by url`; ids increase `S1`, `S2`.
  - `fetchPage non-200` → `status` set, `thin: true`, no throw.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** with `linkedom` `parseHTML` + `Readability`; fallback to `document.body.textContent`; 10 s timeout; generic user agent string `OAuthReadinessBot/1.0`; cap stored text at 200,000 chars.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** — `feat: page fetching and source registry`

---

### Task 10: Quote check and link check

**Files:**
- Create: `src/lib/pipeline/checks.ts`, `tests/lib/pipeline/checks.test.ts`

**Interfaces:**
- Consumes: `SourceRecord`, `ReportVersion` draft types.
- Produces:
  - `normalizeForMatch(s: string): string` — lower-case; curly quotes → straight; non-breaking and all whitespace runs → single space; strip markdown `*`, `_`, `` ` ``, `#`; trim.
  - `quoteCheck(draft: ReportDraft, sources: SourceRecord[]): { draft: ReportDraft; demoted: { claimText: string; reason: string }[] }` — removes source evidence whose quote isn't found; a claim left with no evidence becomes an `unknowns` entry and is removed from its step/requirement when it is a requirement `condition`, `cost`, or rejection reason; a step `why` with no evidence stays but labels as unverified.
  - `linkCheck(urls: string[], deps: { fetch: typeof fetch }): Promise<Record<string, { ok: boolean; status?: number; checkedAt: string }>>` — HEAD, falling back to GET on 405; 5 s timeout; concurrency 5.

- [ ] **Step 1: Write failing tests**
  - `matches across curly quotes, nbsp and line breaks`: source text `Apps that request “restricted” scopes\nmust` matches quote `apps that request "restricted" scopes must`.
  - `matches across markdown symbols`.
  - `demotes invented quote`: claim citing S1 with a quote not in S1 → evidence removed, appears in `demoted`.
  - `claim citing unknown source id is demoted`.
  - `linkCheck`: 200 → ok; 404 → not ok; 405 on HEAD then 200 on GET → ok; timeout → not ok, no throw.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** — `feat: quote check and link check`

---

### Task 11: Models and the research stage

**Files:**
- Create: `src/lib/pipeline/models.ts`, `src/lib/pipeline/research.ts`, `src/lib/pipeline/prompts/research.md`, `tests/lib/pipeline/research.test.ts`

**Interfaces:**
- Consumes: `fetchPage`, `SourceRegistry` (Task 9), `ResolvedApp`, `ComposioResult` (Task 8).
- Produces:
  - `models()` → `{ research: LanguageModel; write: LanguageModel }` from `MODEL_RESEARCH`, `MODEL_WRITE` via the AI SDK OpenAI provider.
  - `type ResearchResult = { notes: string; registry: SourceRegistry; searches: number; fetches: number; timedOut: boolean }`
  - `runResearch(input: { app: ResolvedApp; composio: ComposioResult; intent?: string }, deps: { model: LanguageModel; fetchPage: typeof fetchPage; onEvent: (e: { type: "source" | "finding" | "warning"; message: string; data?: unknown }) => void; budget?: { searches: number; fetches: number; ms: number } }): Promise<ResearchResult>`

- [ ] **Step 1: Read docs.** Read the installed AI SDK docs for tool calling, multi-step loops (stop conditions), abort signals, the OpenAI provider's web search tool, and the test mock model. Note exact names in a comment at the top of `research.ts`. Pick default model ids from OpenAI's current model list and put them in `.env.example` comments.
- [ ] **Step 2: Write failing tests** using the AI SDK mock language model scripted to call tools:
  - `fetch tool adds to registry and emits source event`.
  - `fetch budget enforced`: scripted 30 fetch calls → `fetches === 25`; calls beyond return a tool error "fetch budget used up" and a `warning` event.
  - `time budget`: with `ms: 50` and a slow fetch stub → `timedOut: true`, returns what it has, no throw.
  - `thin page not added`: stub returns thin → tool result tells the model "page had no readable text"; registry size unchanged.
- [ ] **Step 3: Run** → FAIL.
- [ ] **Step 4: Implement.** Tools: provider web search (max 10 uses), `fetchPage(url, kind)`, and `reportFinding(message, sourceIds, conflict?: boolean)`, which only emits a `finding` event (or a `warning` when `conflict` is true) so the room shows discoveries and contradictions as they happen (spec 5.3). The prompt (`prompts/research.md`) lists the questions in spec 7.3 and the known requirement patterns, and says: only pages fetched with `fetchPage` can be cited; prefer official docs; record dates of forum posts; end with notes that reference source ids like `[S3]`. Abort via `AbortSignal.timeout(budget.ms)`.
- [ ] **Step 5: Run** → PASS.
- [ ] **Step 6: Commit** — `feat: research stage`

---

### Task 12: Write the guide and the condition check

**Files:**
- Create: `src/lib/pipeline/write-guide.ts`, `src/lib/pipeline/condition-check.ts`, `src/lib/pipeline/prompts/{write-guide,condition-check}.md`, `tests/lib/pipeline/{write-guide,condition-check}.test.ts`

**Interfaces:**
- Consumes: `ReportDraftSchema` (Task 2), `ResearchResult` (Task 11), `quoteCheck` (Task 10).
- Produces:
  - `writeGuide(input: { app: ResolvedApp; composio: ComposioResult; intent?: string; research: ResearchResult }, deps: { model: LanguageModel }): Promise<ReportDraft>` — structured output against `ReportDraftSchema`; source text sent to the model capped at 30,000 chars per source.
  - `type ConditionVerdict = { claimText: string; verdict: "supported" | "conditions-wrong" | "unsupported"; correctedConditions?: string }`
  - `conditionCheck(draft: ReportDraft, sources: SourceRecord[], deps: { model: LanguageModel }): Promise<{ draft: ReportDraft; verdicts: ConditionVerdict[] }>` — only `launchCritical` claims; sends the claim plus ±1,500 chars of the source around its quote.

- [ ] **Step 1: Write failing tests** with the mock model:
  - `writeGuide returns schema-valid draft` from a scripted JSON output.
  - `writeGuide retries once on schema failure`, then throws `WriteGuideError`.
  - `conditionCheck applies corrected conditions` for `conditions-wrong`.
  - `conditionCheck moves unsupported claims to unknowns`.
  - `conditionCheck skips non launch-critical claims` (mock receives exactly N calls).
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement.** The write prompt states: spec 9 rules; estimates as ranges or "unknown"; separate testing and launch statuses; "unconfirmed" when third-party registration can't be established; options only where the provider's rules actually differ; set `coversIntent`, `defaultChoices`, `assumedIntent` when no intent, `keyQuestion` when one condition dominates; registration sheet uses "copy from your Composio auth config page" for the redirect URI; artifacts only when the provider supports config as code.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** — `feat: write-guide and condition-check stages`

---

### Task 13: Pipeline orchestrator, runs API, event stream

**Files:**
- Create: `src/lib/pipeline/compose.ts`, `src/lib/pipeline/run.ts`, `src/app/api/runs/route.ts`, `src/app/api/runs/[runId]/events/route.ts`, `tests/lib/pipeline/run.test.ts`, `tests/app/api/events.test.ts`

**Interfaces:**
- Consumes: every stage (Tasks 8–12), `Store`, `allowRun`.
- Produces:
  - `composeVersion(input: { app; composio; intent?; draft; sources: SourceRecord[]; links; complete: boolean }): ReportVersion` — assigns `id` (`r_` + 10-char random), `createdAt`, attaches link results to sources, `seeded: false`, and overwrites `confidence` from evidence (spec 7.5): over the launch-critical claims on the route's path, "high" when all are tested or documented, "medium" when at least half are, otherwise "low"; "low" whenever `complete` is false.
  - `type Stages = { resolve; composio; research; write; conditions; links }` (the Task 8–12 functions, injectable).
  - `startRun(input: { raw: string; intent?: string; ip: string; force?: boolean }, deps: { store: Store; stages: Stages }): Promise<{ runId?: string; reportId?: string; reason?: "rate-limited" }>` — returns `reportId` for a cached version (< 30 days) unless `force`; returns the existing `runId` when `activeRunForSlug` hits; otherwise creates the run and calls `runPipeline` without awaiting.
  - `runPipeline(runId: string, deps): Promise<void>` — runs stages in order, `putStage` after each, emits `stage` events at start and end of each, `finding` for the Composio result, `draft` with the post-check draft, then saves the version and emits `done` with `{ reportId }`. Any stage error or the 240 s budget → saves what exists as `complete: false`, emits `incomplete`. Heartbeat every 10 s.
  - `POST /api/runs` body `{ input, intent?, force? }` → `{ runId }` or `{ reportId }` or 429.
  - `GET /api/runs/[runId]/events?from=N` (also honours `Last-Event-ID`) → `text/event-stream`, each event with `id: seq`; polls the store every 500 ms; closes after `done` or `incomplete`. If the run is `running` and `heartbeatAt` is older than 60 s, marks it `incomplete` and emits that event.

- [ ] **Step 1: Write failing tests** (memory store, stub stages):
  - `events in order`: stage events for resolve → composio → research → write → check → save, then `done` with a `reportId` that `getVersion` returns.
  - `partial on failure`: write stage throws → status `incomplete`, an `incomplete` event, a saved version with `complete: false`.
  - `dedupes in-flight runs`: two `startRun` calls for the same slug while the first is running → same `runId`.
  - `cached version returned`: a version 2 days old → `{ reportId }` and no new run; with `force` → new run.
  - `rate limited`: 11th call from same ip → `reason: "rate-limited"`.
  - `SSE resumes from offset`: after 5 events, a request with `Last-Event-ID: 3` receives seq 4 and 5 only, once each.
  - `stale run marked incomplete`: heartbeat 2 minutes old → events endpoint emits `incomplete`.
  - `confidence from evidence`: all launch-critical claims documented → "high"; one of three community-only → "medium"; incomplete run → "low".
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: End-to-end check with real keys** (developer's `.env.local`): `pnpm dev`, `curl -X POST localhost:3000/api/runs -d '{"input":"linear.app"}'`, then `curl -N localhost:3000/api/runs/<id>/events`. Expected: events stream, `done` within 240 s, `/r/<reportId>` renders. Record duration and the OpenAI usage cost for the run in `docs/notes/runs.md`.
- [ ] **Step 6: Commit** — `feat: pipeline orchestrator, runs API, event stream`

---

### Task 14: Investigation room

**Files:**
- Create: `src/app/investigate/[runId]/page.tsx`, `src/components/room/{Room,Feed,FeedItem}.tsx`, `tests/components/room/Feed.test.tsx`

**Interfaces:**
- Consumes: events endpoint (Task 13), `ReportView` with `partial` (Task 6).

- [ ] **Step 1: Write failing test**: `Feed renders events with source chips`: given 3 events including a `source` event with `data.url`, renders 3 items and a link to that URL.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement.** `EventSource` on the events endpoint (browser sends `Last-Event-ID` on reconnect). Left: feed (plain-language messages, source chips, warnings styled distinctly). Right: skeleton `ReportView partial` that fills from the latest `draft` event. Header shows the resolved app with "Not what you meant? Try the website URL instead." On `done`, `router.replace("/r/{reportId}")`. On `incomplete`, show the partial report link and a Retry button (`force: true`).
- [ ] **Step 4: Run** → PASS; manual check: start a run, refresh mid-run, open a second tab: both show all events once, in order.
- [ ] **Step 5: Commit** — `feat: investigation room`

---

### Task 15: Change intent (intent mapping)

**Files:**
- Create: `src/lib/pipeline/intent.ts`, `src/app/api/reports/[reportId]/intent/route.ts`, `tests/lib/pipeline/intent.test.ts`
- Modify: `src/components/report/YourRoute.tsx` (Change opens an input; result updates `?path=`)

**Interfaces:**
- Produces: `mapIntent(report: ReportVersion, intent: string, deps: { model: LanguageModel }): Promise<{ choices: Record<string,string> } | { notCovered: true }>` — structured output choosing one choice id per option, or `notCovered`. Ids not in the report are rejected and retried once.

- [ ] **Step 1: Write failing tests** (mock model): valid choices returned; invalid choice id → retry then `notCovered`; `notCovered` passed through.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement.** On `notCovered`, the UI offers "Re-investigate with this goal" (`POST /api/runs` with `intent` and `force: true`).
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** — `feat: change intent mapping`

---

### Task 16: Home page and library of 100

**Files:**
- Create: `data/targets.json`, `data/stress-test.json`, `src/app/page.tsx`, `src/app/library/page.tsx`, `src/components/home/{SearchForm,OAuthExplainer,LibraryList}.tsx`, `tests/data/targets.test.ts`

**Interfaces:**
- Consumes: `POST /api/runs`, `store.listSlugsWithVersions()`, `loadSeeded()`.
- Produces: `targets.json` entries `{ slug: string; name: string; category: string; composioToolkit: string; managed: boolean }`.

- [ ] **Step 1: Build the target list.** From Composio's managed-auth directory (both lists), choose 100 OAuth apps relevant to agents across categories: email, calendar, chat, CRM, docs and notes, tickets and projects, accounting and payments, storage, dev tools, marketing. Pick the stress-test list (8–10 apps per spec 10.3) at the same time.
- [ ] **Step 2: Write failing tests**
  - `exactly 100 unique slugs`; every entry has all fields.
  - `no stress-test app is seeded`: no slug in `stress-test.json` has a file in `data/seeded/`.
  - `seeded apps are targets`: every `data/seeded/*.json` slug is in `targets.json`.
- [ ] **Step 3: Run** → FAIL.
- [ ] **Step 4: Implement.** Home: search input ("Which app do your users need to connect?"), optional intent field ("What should your agent do for your users?", placeholder "Read invoices and draft payment reminders"), OAuth explainer with the three-layer diagram (spec 5.1), seeded guide cards ordered easiest to hardest with verdict and evidence level, link to the library. Library: searchable list of 100 with status "Verified guide" (seeded), "Generated guide" (has versions), or a "Generate guide" button. Submitting shows rate-limit and cached-result outcomes clearly.
- [ ] **Step 5: Run** → PASS; manual check in the browser at desktop and phone width.
- [ ] **Step 6: Commit** — `feat: home page and library`

---

### Task 17: Batch generation script

**Files:**
- Create: `scripts/generate.ts`, `tests/scripts/generate.test.ts`
- Modify: `package.json` (`"generate": "tsx scripts/generate.ts"`)

**Interfaces:**
- Produces: `generateAll(slugs: string[], deps: { start: typeof startRun; wait: (runId: string) => Promise<RunRecord>; concurrency: number }): Promise<{ slug: string; reportId?: string; status: string }[]>`; CLI `pnpm generate --apps <file> [--concurrency 2]` prints a table and never seeds stress-test apps.

- [ ] **Step 1: Write failing tests**: processes all slugs with given concurrency; skips and reports any slug in `stress-test.json`; a failed run is reported, not thrown.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** — `feat: batch generation script`

---

### Task 18: Deploy to Fly.io

**Files:**
- Create: `Dockerfile`, `.dockerignore`, `fly.toml`

- [ ] **Step 1: Write Dockerfile**: multi-stage on `node:24-slim`, `corepack enable`, `pnpm install --frozen-lockfile`, `pnpm build`, run `node server.js` from `.next/standalone` with `public` and `.next/static` copied, plus `data/` copied (seeded guides and targets are read at runtime). `PORT=3000`, `HOSTNAME=0.0.0.0`.
- [ ] **Step 2: Verify locally**: `docker build -t oauth-readiness . && docker run -p 3000:3000 --env-file .env.local oauth-readiness`; `curl localhost:3000/api/health` → `{"ok":true}`.
- [ ] **Step 3: fly.toml**: `internal_port = 3000`, `force_https = true`, `auto_stop_machines = "off"`, `min_machines_running = 1`, HTTP health check on `/api/health`, one small shared-CPU machine.
- [ ] **Step 4: Developer runs** (secrets never pass through the agent): `fly launch --no-deploy`, then `fly secrets set OPENAI_API_KEY=... COMPOSIO_API_KEY=... UPSTASH_REDIS_REST_URL=... UPSTASH_REDIS_REST_TOKEN=... MODEL_RESEARCH=... MODEL_WRITE=...`, then `fly deploy`. Use a dedicated OpenAI key with a project spend limit.
- [ ] **Step 5: Verify**: the public URL loads the home page; one live run completes; `fly scale count` shows 1 machine.
- [ ] **Step 6: Commit** — `chore: Docker and Fly.io deployment`

---

### Task 19: Manual setup attempts with a browser agent (needs the developer)

**Files:**
- Create: `docs/attempts/google.md`, `docs/attempts/slack.md`, `data/attempts/google.json`, `data/attempts/slack.json`

**Interfaces:**
- Produces: `data/attempts/*.json` as `{ steps: { title: string; performedBy: "agent" | "human"; why?: string; observed: string; minutes: number; at: string; url?: string }[] }`, converted into `tested` evidence in Task 20.

- [ ] **Step 1: Slack manifest.** Run the live agent on Slack; take its manifest artifact.
- [ ] **Step 2: Slack attempt.** The developer signs in to api.slack.com and creates two free workspaces. The browser agent imports the manifest, sets the redirect URL from the developer's Composio auth config page, installs the app, and stops wherever a human is needed. Connect a user from the second workspace through the Composio auth config and run one action. Then open the distribution and Marketplace submission pages and record every requirement shown.
- [ ] **Step 3: Google attempt.** The developer signs in to Google Cloud (no billing). The browser agent creates the project, configures the consent screen, creates the OAuth client with the Composio redirect URI, adds one sensitive and one restricted Gmail scope, and stops wherever a human is needed. Connect a second Google account as a test user through Composio and run one action. Go as far as possible towards publishing; record what blocks it and what the verification pages require.
- [ ] **Step 4: Record** each step in the markdown and JSON (who did it, why a human was needed, what the screen showed, minutes). Also record the facts to verify listed in spec 17.
- [ ] **Step 5: Commit** — `docs: manual setup attempts for Google and Slack`

---

### Task 20: Seeded guides (four)

**Files:**
- Create: `data/seeded/{google,slack,<easy-byo>,<gated>}.json`

**Interfaces:**
- Consumes: live runs (Task 13), `data/attempts/*.json` (Task 19), `ReportVersionSchema`.

- [ ] **Step 1: Choose** the easy bring-your-own app and the gated app (both in `targets.json`, neither in `stress-test.json`). Record the choice and reason in `VERIFICATION.md`.
- [ ] **Step 2: Generate** all four with the live pipeline; export each version's JSON.
- [ ] **Step 3: Correct by hand.** Google and Slack: add `tested` evidence from `data/attempts`, set each step's lane from who actually did it, fix anything the attempt contradicted, and add a `corrections` entry for each fix. Easy and gated apps: spot-check 3 launch-critical claims against sources; correct and record. Set `seeded: true`.
- [ ] **Step 4: Verify**: `pnpm test` (schema test parses every seeded file — add `seeded files parse` to `schema.test.ts`), and each page renders at `/apps/<slug>`.
- [ ] **Step 5: Commit** — `feat: four seeded guides`

---

### Task 21: Evaluation and VERIFICATION.md

**Files:**
- Create: `VERIFICATION.md`, `docs/notes/stress-test.md`

- [ ] **Step 1: Misses and fixes.** Run the live agent on Google and Slack with no attempt data in context. Compare with `docs/attempts/*`: requirements caught, missed, invented; conditions wrong; estimates off; steps in the wrong lane. Fix prompts or checks; re-run; record miss → fix → result.
- [ ] **Step 2: Stress test.** Run every app in `stress-test.json`. For each: duration, cost, status, and 2–3 spot-checked launch-critical claims (correct / wrong / couldn't verify). Fix the worst failure class and re-run the affected apps.
- [ ] **Step 3: Cold-reader test.** Send one shared link to a developer who hasn't seen the project. Record whether they could say who acts next, what to do, and how they'd know it worked, and what confused them. Fix the top confusion.
- [ ] **Step 4: Write VERIFICATION.md**: manual attempt summary (agent vs human per step), misses-and-fixes log, stress-test table, cold-reader result, what we could not verify and why.
- [ ] **Step 5: Commit** — `docs: verification and evaluation results`

---

### Task 22: README

**Files:**
- Create: `README.md`

- [ ] **Step 1: Write** per spec 14: what it is, live link, 60-second tour (which guides to open, which app to try live); setup (prerequisites, `.env.example` names, how to get each key, `pnpm install`, `pnpm dev`, `pnpm test`, deploy with Fly); what we learned; key decisions and why; how this scales to 100 and stays fresh; limitations; link to VERIFICATION.md.
- [ ] **Step 2: Verify**: follow the setup section from a fresh clone in a temp directory up to `pnpm test` passing; `git grep -nE "sk-|OPENAI_API_KEY=.+|TOKEN=.+"` returns nothing except `.env.example` names with empty values.
- [ ] **Step 3: Commit** — `docs: README`
