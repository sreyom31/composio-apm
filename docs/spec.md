# OAuth Readiness Reports — Design Spec

Status: v3, approved for planning (2026-12-06); hosting decided (Fly.io). Nothing is built yet.
Working name: "OAuth Readiness" (placeholder).
Context: Composio APM Integrations take-home. Budget 6 to 8 hours.
History: v2 folded in a second-opinion review; v3 folds in a line-by-line check against the assignment. Section 18 lists every change and why.

---

## 1. The problem in one paragraph

A developer building an AI agent wants their users to connect an app (Gmail, Slack, Xero...). To do that under their own name, they must register an **OAuth app** with the provider and often get it **reviewed or verified**. Today they piece this together from scattered docs and forum threads, and they cannot tell up front whether it takes 10 minutes or 2 months, what it costs, or what will get them rejected. Our product answers that question for any app, in real time, with honest evidence, and tells them what to do first.

### Three layers (the mental model the product teaches, and shows on every report)

1. **Your OAuth app** (provider side): client ID and secret registered with the provider, plus redirect URIs, scopes, branding, and review status. Registered once per developer or company. This is where the pain is.
2. **Your integration** (Composio side): an auth config. It either uses Composio's managed OAuth app or your own app from layer 1.
3. **Your users' connections**: each of your users consents and receives tokens under the app in layer 1.

### What Composio's managed auth changes (verified from Composio docs, 6 Dec 2026)

- Composio "registers and maintains OAuth apps for popular toolkits such as GitHub, Gmail, and Slack." With a managed app the developer does not register anything.
- Composio says a managed app "works in production", with shared provider rate limits, and scopes "only within what Composio's app is set up to request."
- Reasons Composio gives to bring your own app: your app name on consent screens, custom scopes, hitting rate limits, faster polling triggers, custom instances (e.g. a private Salesforce subdomain).
- Composio's directory lists 139 toolkits with managed OAuth and 548 where you bring your own. Gmail and other Google toolkits, Slack, GitHub, and HubSpot are managed; Xero is bring-your-own.
- Programmatic check: the toolkit endpoint (e.g. `GET https://backend.composio.dev/api/v3.1/toolkits/gmail`, header `x-api-key`) returns `composio_managed_auth_schemes`. If it contains the toolkit's OAuth scheme, Composio provides the app.
- There is no fixed redirect URI to hard-code: "the dashboard shows the redirect URI to add in the provider's developer portal."

Sources: https://docs.composio.dev/toolkits/managed-auth and https://docs.composio.dev/docs/authentication/custom-app-vs-managed-app.md

Not yet confirmed: exactly what end users see on the consent screen with a managed app (implied to be Composio's app name, not stated), and whether Composio's managed Google app has completed Google's verification for restricted scopes.

---

## 2. Product thesis

The developer's real question is not "how do I set up OAuth for X?" but **"what am I signing up for, and what do I do first?"** The answer depends on:

- **Whether they need their own app at all yet** (Composio's managed app may already cover them).
- **Who will use the integration** (just me / my org / the public).
- **What it needs to do** (capabilities, which map to scope tiers at some providers).
- **How many customers connect** (some providers gate by connection count or plan).

The same provider can be a 10-minute job or a 2-month audit. Each app gets an **OAuth Readiness Report** that:

1. Leads with **Your route**: a recommendation, the first blocker, one next action, and how you'll know it worked.
2. Shows **where this sits** in the three layers, so the reader understands what an OAuth app is and why they may need one.
3. Shows **Paths compared** right below: every path through the provider's process, so the spread ("20 minutes to test, 6 weeks to launch") is visible at a glance.
4. For the chosen path: timeline (hands-on vs waiting), steps split into "agent can do" vs "you take over", with progress checkboxes, and blockers with what to do about them.
5. Gives a **registration sheet** to copy into the provider's form, plus a provider-specific artifact where one exists (e.g. a Slack app manifest).
6. Labels every claim honestly (Tested, Documented, Community-reported, Unverified), shows an evidence summary up front, states the **conditions** behind launch-critical claims, and says plainly what we could not establish.
7. Is shareable as a dated link that preserves the chosen path, copyable as markdown for a ticket or a coding agent, and readable by machines as JSON.

### What makes this different from a generated markdown guide

| Typical submission | This product |
|---|---|
| One generic list of steps | A recommendation first, then paths compared; steps recompute for the path you pick |
| "Done" = you have a client ID | "Done" = a second user connects and the agent's action succeeds |
| Ignores Composio's managed auth | Tells you when you don't need your own app yet, and when you'll outgrow it |
| Assumes you know what an OAuth app is | Shows the three layers and where this app's work sits |
| Difficulty badge | Hands-on time, wait time, cost, blockers, per path |
| Sources at the bottom | Evidence summary in the header; a label and conditions on every launch-critical claim; "couldn't establish" box |
| "The agent can help" | Steps marked by what our browser agent actually completed in real setup attempts vs where a human had to take over |
| Instructions only | A filled-in registration sheet and, where possible, an importable config file |
| Three demo pages | A library of 100 target apps: verified guides, plus "generate now" for the rest |

---

## 3. Users and success criteria

**Primary user**: a developer or agent builder deciding whether, when, and how to set up their own OAuth app for a provider.
**Secondary**: a teammate or manager who receives the shared link cold, often on a phone from a Slack message.
**Evaluator**: the Composio reviewer, who will paste an unfamiliar app and watch.

The assignment's four questions map to report sections:

| Developer should understand | Where the report answers it |
|---|---|
| How easy or difficult it is | Your route plus Paths compared |
| Time and effort, including approval wait | Hands-on vs waiting per path; timeline |
| Requirements and nuances | What blocks you (requirements with conditions); blockers playbook |
| What an agent can do vs where they take over | Two lanes, backed by real attempts on seeded guides; registration sheet and artifacts the agent prepared |

Success for the demo:
- A reviewer pastes an app name or URL (with or without saying what their agent should do). A first sourced finding appears within about 30 to 60 seconds; the full report within about 3 minutes; the run survives a page refresh.
- A developer who missed the demo can open a shared link and tell **who acts next, what to do, and how they'll know it worked**, without explanation. We test this with a real person (section 10.4).
- Thin evidence shows up as "couldn't establish", not as confident fiction.

---

## 4. Scope

### In scope
- Live generation from an app name or URL, with one optional intent field.
- Composio managed-auth check that can change the top recommendation.
- Report page: header with evidence summary, Your route, where this sits (three layers), when you'll outgrow the managed app (if managed), Paths compared, path detail with progress checkboxes, registration sheet and artifacts, blockers playbook, evidence and "couldn't establish", "What we verified and corrected" (seeded guides).
- Dated, shareable report versions that preserve the chosen path; text link preview for the shared path.
- One markdown export (for a ticket or a coding agent) and a JSON endpoint per guide.
- Link check on every URL a guide cites.
- Library page of 100 target apps; four seeded guides with distinct setup challenges; "Generate guide" for the rest; a batch generation script.
- Real setup attempts on Google and Slack where a browser agent does the clicks after the human signs in.
- A "what the agent missed and how we fixed it" log, a stress test on unfamiliar apps, and one cold-reader test.
- README and VERIFICATION.md.

### Out of scope (with reasons)
- Generating all 100 guides (assignment says not needed; the library shows the targets and generates on demand).
- The live agent signing up for or logging into provider accounts (needs human identity, email verification, CAPTCHAs; we must not bypass those).
- Endpoint probing with dummy client IDs and a headless portal walker in the live run (weak evidence; hosting a browser is the main technical risk).
- Adding intent while a run is in progress; a disambiguation chooser screen.
- Screenshots on every run, custom preview images, scatter plots.
- A headline accuracy percentage (two providers we tuned on is not a credible sample).
- User accounts, server-side saved progress, report diffs, side-by-side comparisons.
- Completing any real provider review.

---

## 5. End-to-end walkthrough: a developer pastes a link

### 5.1 Home page
- Main input: "Which app do your users need to connect?" Accepts a name ("Xero"), a homepage URL, or a developer docs URL.
- Optional second field, filled before submitting: "What will your agent do in this app?" Placeholder: "e.g. post a message to a channel, read the inbox, create invoices". A hint under it says what it changes: "This decides which permissions and reviews apply. Leave it empty and we'll assume the most common use."
- A short panel: "What's an OAuth app and why might I need one?" with the three-layer diagram.
- Below: the **library** (section 11): seeded guides first, as cards ordered easiest to hardest with verdict line and evidence level; then the remaining target apps with "Generate guide".

### 5.2 Submit: resolve the input (0 to 5 s)
1. Normalise the input: strip tracking params, get the registrable domain, lower-case the name.
2. **Cache check**: if a report version for this provider exists and is under 30 days old, open it, with a "Re-investigate" button (which creates a new version).
3. **Best match**: the resolver picks the most likely product and shows it in the room's header with "Not what you meant? Try the website URL instead." No chooser screen.
4. Create a run and go to `/investigate/<runId>`.

### 5.3 The investigation room (about 3 minutes)
The run executes on the server as a background job (section 12.2). The page subscribes to its event log, so a refresh or a second viewer picks up where it is.

Two halves:
- **Left: activity feed.** Plain-language log: "Checking whether Composio has a managed app for Xero", "Reading Xero developer docs: OAuth 2.0 overview", "Searching developer forums for certification wait times". Each source is a clickable chip.
- **Right: the report assembling.** Sections appear as skeletons and fill as stages finish. The **first sourced finding** (usually the managed-auth result and whether self-serve OAuth exists) appears within about 30 to 60 seconds. Your route appears last.

Contradictions are shown as found: "Docs say review takes 5 business days; 3 forum posts from 2026 report 3 to 6 weeks."

### 5.4 The finished report
The run ends by saving a dated report version, and the page moves to `/r/<reportId>` (the current version for that provider is also at `/apps/<slug>`). Section 6 describes the page.

### 5.5 What the page says in the main cases

**Case A: Composio manages this app and it covers the intent** (e.g. Gmail, "send follow-up emails")
- Your route: "You can start today with no OAuth setup. Composio already runs an OAuth app for Gmail. Connect a test user and run one action in about 10 minutes."
- Next action: create a Gmail auth config in Composio using managed auth, connect a test user, send a test email.
- Finish line: a second Google account authorises and the action succeeds.
- "When you'll outgrow the managed app": Composio's listed reasons, applied to this app.
- Then the full own-app guide, introduced as "What your own app takes, when you need it".

**Case A2: Composio manages this app but it doesn't fit the intent** (e.g. a scope Composio's app doesn't request)
- Your route: "Composio has a managed app for Gmail, but it can't do X. You need your own." Then as Case B.

**Case B: Composio doesn't manage this app** (e.g. Xero)
- Your route: "You need your own Xero OAuth app; Composio has no managed app for it." Then the key condition the agent found (e.g. "How many customer organisations will connect? Your developer plan limits this."), the next action ("Create an app at the provider's developer portal using the registration sheet below"), and the finish line.
- Paths compared is the main plan.

The managed-auth result only changes the top sections. Everything below is the same report format.

### 5.6 Sharing and handoff
- **Share**: copies `/r/<reportId>?path=<pathId>`. The link always points to that dated version, so two teammates opening it see the same facts, path, and estimates. Re-investigating never changes an existing version.
- **Link preview**: page title and description generated for the shared version and path: app, verdict, hands-on and waiting time for that path. Text only.
- **Copy as markdown**: one export for a ticket or a coding agent (section 6.10).
- **JSON**: `/api/guides/<slug>.json` (current version) and `/api/reports/<reportId>.json` (a specific version).

### 5.7 Bad and uncertain cases
| Situation | Behaviour |
|---|---|
| Provider has no OAuth (API keys only) | Your route says so; short report on where users create keys and how Composio handles that auth scheme. |
| OAuth only via partner program or sales | Status for that stage is "partner-only". Steps: how to apply, what they ask for, a drafted outreach email. |
| Self-serve for testing, partnership required for launch | Testing and launch get separate statuses; Paths compared shows both. |
| Agent can't confirm that outside developers can register OAuth apps (e.g. it only finds the vendor's own "Sign in with Google") | Status "unconfirmed". Your route says so and gives the exact question to ask the provider, with a drafted email. |
| Docs behind a login | Listed in "couldn't establish"; confidence lowered. |
| A cited URL is dead | Link check marks it; the claim keeps its label but shows "link no longer works (checked <date>)". |
| Durations unknown | Shown as "unknown" with what would settle it, never an invented number. |
| A stage fails or the run hits its time budget | Partial report saved as a version marked incomplete, with whatever was established and a retry button. |
| Input is not a real app | "Couldn't find a product called that. Try its website." |

---

## 6. Report anatomy

Top to bottom. On-screen wording follows section 13 (no internal terms).

### 6.1 Header
App name, favicon, provider domain, version date, Composio status (Managed / Bring your own / Unknown), overall confidence (High / Medium / Low), and the **evidence summary strip**: "2 tested · 14 documented · 4 community · 3 couldn't establish". Buttons: Share, Copy as markdown, Re-investigate.

### 6.2 Your route
Always present. Contains:
- **Recommendation** in one or two sentences.
- **Assumption line** if no intent was given: "Assuming your agent reads and sends email for other people's accounts. Change". Change opens the intent field; the new intent is mapped onto the paths already researched (section 7.7), with no new investigation. If the intent needs something the research didn't cover, it offers "Re-investigate with this goal".
- **First blocker** on that route, if any.
- **One next action** with the exact place to do it.
- **Finish line**: "You'll know it works when a second user (a different account or workspace) authorizes through your Composio auth config and the action succeeds."
- **Then, for launch**: one line on what remains before commercial distribution, linking to that path.

How the recommendation is chosen:
1. If Composio manages the app and its scopes cover the intent: Case A.
2. Otherwise: the easiest path that satisfies the intent, audience, and scale.
3. With no intent: the most likely use case for agents (informed by the Composio toolkit's actions where available), stated as the assumption.

### 6.3 Where this sits
A compact three-layer strip: "Your OAuth app (at the provider) → Your Composio auth config → Your users' connections". The layer that needs work for this app is highlighted, with one line each. Example for Case A: "Composio's app covers layer 1 for now; you only set up layer 2." Example for Case B: "You need to register layer 1 with Xero first."

### 6.4 When you'll outgrow the managed app (Case A only)
Composio's reasons (branding on the consent screen, shared rate limits, custom scopes, faster triggers, custom instances), each marked as relevant or not for this app and intent.

### 6.5 Paths compared
| Your situation | Hands-on | Waiting | Cost | What blocks you |
|---|---|---|---|---|

- Paths are combinations of the provider's options: **audience** (testing / your org / public), **capability** (plain-language groups of scopes, mapped to the provider's tiers where they exist), **scale** (number of connected customers or organisations, where the provider gates by it).
- Only combinations that change the requirements are shown; identical ones are merged; **at most 6 rows**, ordered easiest to hardest. Providers without tiers get one or two rows and say so.
- The recommended path is highlighted; clicking another updates the path detail and the URL.
- In Case A the title is "Your own app, when you need it".

Example rows for Google (illustrative; to be verified in the manual attempt):

| Your situation | Hands-on | Waiting | What blocks you |
|---|---|---|---|
| Testing (limited test users) | 20 min | none | none |
| Public, sign-in only | ~2 h | days | verified domain, privacy policy |
| Public, send email (sensitive scope) | ~3 h | 1 to 3 weeks | scope justification, demo video |
| Public, read inbox (restricted scope) | ~5 h | 4 to 8+ weeks | above, plus a security assessment if restricted data is accessed from or through your servers |

### 6.6 Selected path detail
- **Summary tiles**: hands-on time, waiting time, cost, hard blockers. Any can say "unknown".
- **Timeline**: your work and provider waits in order, with the critical path ("Verify your domain first; verification review can't start without it").
- **Steps in two lanes**:
  - **Agent can do**: what the agent researched and prepared (registration sheet, config file, justification text, drafts), and, on seeded guides, console steps our browser agent actually completed in the real attempt.
  - **You take over**: what only a human can do (sign in, accept terms, pay, verify identity or business, record a demo video, publish legal pages), each with the reason; on seeded guides, marked where the real attempt needed a human.
  - Each step: title, why, how long (range or unknown), exact URL, what you'll see, evidence label.
- **Progress checkboxes** on every step, saved in the browser (no account). The next unticked step is highlighted as "Next". Progress is per report version and path.

### 6.7 Registration sheet and artifacts
For every app:
- **Registration sheet**: each field the provider's "create app" form asks for, with the value to enter: app name, description, homepage and privacy policy URLs (placeholders to replace), redirect URI ("copy from your Composio auth config page"), scopes with a one-line justification each. Copy button per field.
- **Config file where the provider supports configuration as code**, e.g. a Slack app manifest, ready to import.
- **Review kit** where the path needs review: scope justifications written the way reviewers ask, a demo video script, a privacy policy checklist.
- **Draft email to the provider** when the path needs a partner or sales contact, or when something couldn't be established.

### 6.8 Blockers playbook
For each requirement on the selected path: common rejection reasons, how to fix them, who to contact, typical response times. Each item labelled.

### 6.9 Evidence and "couldn't establish"
- Every factual claim has a label (section 9). Clicking it shows the source, a short quote, the fetch date, and the link-check result.
- Launch-critical claims show their **conditions** inline ("required if...").
- **"What we couldn't establish"**: each item with why, and the exact question or check that would settle it.
- Sources grouped by type.

### 6.10 Copy as markdown
One markdown document that works in a ticket and for a coding or browser agent:
- Goal, intent, chosen path, Composio status, version date and link.
- Ordered steps as a checklist; every human-only step marked `HUMAN REQUIRED` with the reason.
- The registration sheet and artifacts.
- Finish line, then what remains for launch.
- Sources as links.

### 6.11 What we verified and corrected (seeded guides only)
A panel listing, for each check we did by hand: what the agent said, what the manual attempt or source showed, and what we changed. Also what we tried and could not verify. Mirrors VERIFICATION.md where reviewers will actually see it.

---

## 7. The agent (what runs after you paste a link)

One agent loop with tools for research, so what it finds decides where it looks next, wrapped in deterministic stages before and after it.

```
Input (+ optional intent)
  -> Stage 1 Resolve           (identity, domain, best match)
  -> Stage 2 Composio check    (code: managed auth schemes, toolkit scopes and actions)
  -> Stage 3 Research          (model with tools: web search, fetchPage; budgeted)
  -> Stage 4 Write the guide   (model, structured output -> report model)
  -> Stage 5 Check the guide   (code quote check + link check; model condition check)
  -> Stage 6 Compose and save  (code: Your route, paths, export, version)
```

Each stage reads its input from and writes its output to Redis, and appends events to the run's event log (section 12.2).

### 7.1 Resolve
Identify the product, canonical domain, and developer site. Emits the first feed events.

### 7.2 Composio check (code)
- Find the toolkit slug; call the toolkit endpoint with our server-side key; read `composio_managed_auth_schemes` and, if available, default scopes and actions.
- Fallback: match against the managed-auth directory page. If neither works, status "Unknown" with a link to the directory.
- Usually the first finding shown.

### 7.3 Research
Tools: web search, `fetchPage`. Budget: about 25 page fetches and 10 searches, about 2.5 minutes. Every fetched page goes into the **source registry** (ID such as `S7`, URL, fetch time, full extracted text).

The agent must establish, with sources:
- Does the provider offer OAuth for third-party developers? Separately for testing and for public launch.
- How to register an app; what fields the form asks for.
- Scopes, and any tiers or sensitivity classes, with the conditions that trigger extra review.
- Review, verification, certification, marketplace listing, partner programs: triggers, requirements, stated and reported timelines, costs.
- Limits on unverified or unreviewed apps (user caps, connection caps, plan limits).
- Whether configuration as code exists (manifests, CLI).
- Real-world wait times and rejection reasons from developer forums, dated.

A checklist of **known requirement patterns** prompts the search (app review, brand or publisher verification, security assessment, marketplace review, partner program, user or connection caps, domain verification, paid API tier, admin consent, business verification). The checklist tells the agent where to look; it never adds a requirement without a source.

### 7.4 Write the guide
Structured output against the report schema (section 8): options, base steps, requirements with triggers and conditions, estimates as ranges or unknown, the registration sheet, artifacts, and "couldn't establish" items. Every claim cites source registry IDs and a short quote.

### 7.5 Check the guide
- **Quote check (code)**: each claim's quote must literally appear, after whitespace and case normalisation, in the stored text of the source it cites. If not, the claim moves to "couldn't establish". Catches invented quotes deterministically.
- **Link check (code)**: every URL the guide cites (sources, console pages, docs) is requested once; results stored with the date.
- **Condition check (model)**, launch-critical claims only (anything that changes Your route, a path's waiting time, or a blocker): do the stated conditions match the source? Example: not "Gmail requires a security assessment" but "reading the inbox is a restricted scope; a security assessment applies if restricted data is accessed from or through your servers."
- Conflicting sources are kept and shown.
- Sets overall confidence from the labels on the claims that drive Your route.

### 7.6 Compose and save (code)
Compute the paths (base steps plus matching requirements per option combination; dedupe; cap at 6), choose Your route (section 6.2), build the markdown export, save an immutable dated version, update `/apps/<slug>` to point to it.

### 7.7 Intent mapping (after the run)
When the reader changes the intent on a finished report, one small model call maps the intent onto the report's existing options (audience, capability, scale) and returns the matching path, or "not covered by this research". No search, no fetch.

### 7.8 Limits
- Per-stage time budgets; the run as a whole about 4 minutes; partial version saved if a budget is hit.
- Per-visitor rate limit on new investigations (generous enough for reviewers, e.g. 10 per hour), to protect the API budget.

---

## 8. Data model (sketch)

```ts
type Label = "tested" | "documented" | "community" | "unverified";

type SourceRecord = {                 // the source registry; one per fetched page
  id: string;                         // "S7"
  url: string;
  kind: "official" | "community";
  fetchedAt: string;
  postedAt?: string;                  // community posts
  text: string;                       // full extracted text, used by the quote check
  link?: { ok: boolean; status?: number; checkedAt: string };
};

type Evidence =
  | { kind: "source"; sourceId: string; quote: string }
  | { kind: "tested"; what: string; observed: string; at: string;
      performedBy: "agent" | "human" };   // manual attempts only

type Claim = {
  text: string;
  conditions?: string;                // "if restricted data passes through your servers"
  launchCritical: boolean;
  evidence: Evidence[];               // label = strongest; none -> unverified
};

type Range = { min: number; max: number } | "unknown";

type Option = {
  id: string;
  type: "audience" | "capability" | "scale";
  label: string;                      // "Who will use it"
  choices: { id: string; label: string; scopes?: string[] }[];
};

type Step = {
  id: string;
  title: string;
  why: Claim;
  lane: "agent" | "you";
  humanReason?: string;
  url?: string;
  whatYoullSee?: string;
  handsOnMinutes: Range;
  waitDays?: Range;
  dependsOn?: string[];
};

type StageStatus =
  | "self-serve" | "requires-review" | "partner-only"
  | "api-keys-only" | "no-public-api" | "unconfirmed";

type Requirement = {                  // shown in the UI as "what blocks you"
  id: string;
  name: string;                       // "Restricted scope verification"
  trigger: Record<string, string[]>;  // { audience: ["public"], capability: ["read-inbox"] }
  condition?: Claim;
  steps: Step[];
  cost?: Claim;
  rejectionReasons?: Claim[];
};

type Correction = {                   // seeded guides only
  agentSaid: string;
  foundInstead: string;
  basis: Evidence;
  change: string;
};

type ReportVersion = {
  id: string;
  createdAt: string;
  complete: boolean;
  seeded: boolean;
  app: { name: string; slug: string; domain: string; devSite?: string };
  intent?: string;
  assumedIntent?: string;
  status: { testing: StageStatus; launch: StageStatus };
  composio: {
    managed: "yes" | "no" | "unknown";
    toolkitSlug?: string;
    managedScopes?: string[];
    coversIntent: "yes" | "no" | "unknown";   // decides Case A vs A2
    outgrowReasons?: { reason: string; relevant: boolean; note?: string }[];
  };
  options: Option[];
  defaultChoices: Record<string, string>;     // option id -> choice id for the assumed or given intent
  keyQuestion?: string;                       // the one condition the reader must answer (e.g. "How many orgs will connect?")
  baseSteps: Step[];
  requirements: Requirement[];
  registrationSheet: { field: string; value: string; note?: string }[];
  artifacts: { kind: string; title: string; content: string }[];
  unknowns: { question: string; why: string; howToSettle: string }[];
  corrections?: Correction[];
  sources: SourceRecord[];            // text may be dropped from the public JSON
  confidence: "high" | "medium" | "low";
};
```

Paths compared, Your route, the evidence summary, and the markdown export are computed from this model, not stored separately.

---

## 9. Evidence rules

| Label | Meaning | Where it can come from |
|---|---|---|
| Tested | We did it ourselves and observed the result | Only the manual Google and Slack attempts, and artifacts we actually imported; each marked as done by the browser agent or by the human |
| Documented | Stated in the provider's official docs, with a quote that passes the quote check | Live agent and seeded guides |
| Community-reported | Reported by developers in forums or issues, dated, quote passes the quote check | Live agent and seeded guides |
| Unverified | Our best estimate without direct support | Shown in "couldn't establish", never presented as fact |

Rules:
- Live runs on unfamiliar apps will normally have no Tested claims. That is expected and stated.
- Launch-critical claims carry their conditions, and the condition check tests them against the source.
- Your route may only rely on Tested or Documented claims; if it must lean on weaker ones, it says so.
- Time estimates are ranges or "unknown", with what they are based on.
- All sources show dates and their link-check result.

---

## 10. Ground truth and evaluation

### 10.1 Real setup attempts (with my own free accounts)
I sign in and accept any terms. After sign-in, **a browser agent (Claude driving the browser) performs the console steps**, and stops when it needs a human. For every step we record: what it was, whether the agent completed it or a human had to, why, time taken, and what the screen showed. These become Tested evidence and decide the lane of each step in the seeded guides.

- **Google**: create a Cloud project, configure the consent screen, create an OAuth client, add a sensitive and a restricted scope, connect a second test account through a Composio auth config using our own app, run one action, then go as far as possible towards publishing and record what blocks us.
- **Slack**: generate a manifest with the agent; import it to create the app; connect through a Composio auth config to a second workspace and run one action; then record what distribution and Marketplace submission require.

### 10.2 What the agent missed, and how we fixed it
1. Run the live agent on Google and Slack without the manual findings in its context.
2. Compare against the manual attempts: requirements caught, missed, or invented; conditions stated wrongly; estimates far off; steps in the wrong lane.
3. Fix prompts and checks; re-run; record each miss, the fix, and the result. No overall percentage. Corrections also go into the seeded guides' "What we verified and corrected" panel.

### 10.3 Stress test on unfamiliar apps
Run the agent on 8 to 10 apps it hasn't been tuned on, including at least one API-keys-only app, one partner-only app, and several from Composio's bring-your-own list. Spot-check 2 or 3 launch-critical claims per report against sources. Log failures and fixes. **None of these apps are seeded**, so a live demo on any of them is a genuine first run.

### 10.4 Cold-reader test
Send one shared link to a developer who hasn't seen the project, with no explanation. Record whether they could say who acts next, what to do, and how they'd know it worked, and what confused them. Fix and note it in VERIFICATION.md.

### 10.5 VERIFICATION.md
Manual attempt notes (agent vs human per step), the misses-and-fixes log, stress-test results, the cold-reader result, and what we could not verify and why.

---

## 11. Library

### 11.1 The 100 targets
A list of 100 apps that support OAuth, taken from Composio's managed and bring-your-own OAuth toolkit lists, chosen for relevance to AI agents (email, calendar, chat, CRM, docs, tickets, accounting, storage, dev tools), stored in the repo as data. The library page shows all 100, searchable, with status: "Verified guide", "Generated guide", or "Generate guide" (which starts a live run).

### 11.2 Seeded guides (four, distinct setup challenges)
| App | Challenge type | Composio status | How it's made |
|---|---|---|---|
| Google (Gmail, Calendar, Drive) | Review and conditional security assessment by scope tier | Managed (Case A) | Agent, then corrected using the manual attempt; Tested evidence |
| Slack | Easy to start; Marketplace review to distribute; config file | Managed (Case A) | Agent, then corrected using the manual attempt; Tested evidence |
| One easy bring-your-own app | Self-serve, no review | Not managed (Case B) | Agent, spot-checked against sources |
| One gated app | Partner programme or approval needed to get access | Chosen during build | Agent, spot-checked against sources |

Seeded guides are agent output, then edited by hand: Tested evidence added, errors corrected, each correction recorded (section 6.11). None of them is in the stress-test list.

### 11.3 Batch generation
`pnpm generate --apps <file>` runs the same pipeline over a list and saves versions as "Generated guide". Used to seed if time allows; the README explains how it would be used, with spot-check sampling and periodic re-investigation, to reach and maintain 100.

---

## 12. Tech approach

### 12.1 Stack
| Layer | Choice | Why |
|---|---|---|
| App | Next.js (App Router), TypeScript, pnpm | One language end to end |
| Hosting | **Fly.io** (decided 2026-12-06): one always-on machine running the Next.js server in Docker | No per-request time cap; runs continue if the browser disconnects |
| LLM access | Vercel AI SDK with the OpenAI provider | Paid for by the developer's free OpenAI API credits; provider swappable by changing the model setting |
| Models | A current OpenAI model chosen at build time: a strong reasoning model for writing and checking the guide; the same or a faster one for research if speed requires it | Measured on the first runs |
| Web search | OpenAI's built-in web search tool through the AI SDK | No extra vendor or key |
| Page fetching | Our own `fetchPage` tool: download, extract readable text, store in the source registry | Stores the text the quote check needs |
| Structured output | AI SDK structured output against Zod schemas | Same schema validates model output and types the UI |
| Storage | Upstash Redis (free tier) | Report versions, run state and event logs, rate limits, library status |
| Composio | Composio API, server-side key | Reads `composio_managed_auth_schemes`; falls back to the directory page |
| UI | Tailwind plus a few shadcn/ui components | Fast, clean |
| Secrets | Environment variables only; `.env.example` with names, no values | Credentials stay out of the submission |

### 12.2 How a run executes
- `POST /api/runs` creates the run in Redis and starts the pipeline as a background job on the server.
- Each stage reads its input from Redis, writes its output to Redis, and appends events to `run:<id>:events`.
- `GET /api/runs/<id>/events` streams the event log to the browser (server-sent events), starting from any offset, so refreshes and extra viewers catch up.
- A failed stage marks the run incomplete and saves a partial version.

### 12.3 Hosting decision: Fly.io (decided 2026-12-06)
- One always-on Node server (Next.js standalone build in Docker) runs the pages, the API, and the background jobs, with no per-request time cap. Runs continue if the browser disconnects.
- One machine, kept running during the review period (no auto-stop), so a reviewer never waits for a cold start and in-flight runs are never killed by scale-down.
- Costs a few dollars a month at most; can be stopped after the review.
- Secrets set with `fly secrets set` by the developer; never in the repo.
- Rejected fallback: Vercel Hobby, whose 300 s request cap would force one request per stage, chained from the server.

### 12.4 Considered and rejected
- **Anthropic SDK with Claude**: switched because OpenAI credits are free for this developer; the AI SDK keeps Claude one setting away.
- **Exa or Tavily for search**: another vendor; revisit only if built-in search is weak on developer docs.
- **Hosted agent platforms**: our flow is mostly code-controlled stages with one research loop, and needs tight streaming into our own UI.
- **Headless browser in the live run**: hosting risk; the browser agent is used only in our own manual attempts.

### 12.5 Costs
| Service | Plan | Cost |
|---|---|---|
| OpenAI API | Free monthly credits from the developer's subscription | $0 expected; per-run cost measured on first runs |
| Hosting | Fly.io, one small machine | A few dollars a month at most |
| Upstash Redis | Free tier | Free |
| Composio | Free tier | Free |
| GitHub | Free | Free |
| Google Cloud, Slack (manual attempts) | Free accounts; no billing enabled | Free |

Safeguards: spend limit on the OpenAI project, a dedicated API key for the deployed app (revoked after review), per-visitor rate limit, cached versions.

---

## 13. Design and copy

### 13.1 Design principles
- **Verdict in 5 seconds**: header, Your route, and Paths compared fit on one laptop screen.
- **Colour means something**: only difficulty (easy / moderate / hard / blocked) and evidence labels get colour; everything else is neutral.
- **Phone-friendly shared links**: the report reads well at phone width, since shared links are often opened from Slack.
- **Print-friendly**: printing a report gives a clean checklist.
- **Calm and dense, not decorative**: tables and lists over cards where scanning matters; no illustrations.
- **Mock first**: the report page and the investigation room are mocked before coding, and the mock is the reference for the build.

### 13.2 Copy rules
- Internal terms never appear on screen. Use: "Your route", "Where this sits", "Paths compared", "What blocks you", "Agent can do", "You take over", "What we couldn't establish".
- OAuth jargon (redirect URI, scopes, consent screen, client secret, CASA, app review) gets a one-line explanation on hover or tap, the first time it appears on a page.
- Numbers are ranges with units ("1 to 3 weeks"), never false precision.
- Sentence case; verbs first on buttons ("Copy as markdown", "Re-investigate").

---

## 14. README contents
- What it is, the live link, and a 60-second tour (which guides to open, which app to try live).
- Setup: prerequisites, `.env.example` variable names, `pnpm install`, `pnpm dev`, how to get each key, how to deploy.
- What we learned: the most useful findings from the manual attempts and the stress test.
- Key decisions and why (from sections 2, 9 and 18).
- How this scales to 100 guides and stays fresh (section 11.3).
- Limitations: what isn't verified, which providers the agent handles poorly, what isn't built.
- Link to VERIFICATION.md.

---

## 15. Rough time plan (6 to 8 hours)

| Block | Time |
|---|---|
| Manual attempts on Google and Slack with the browser agent, Composio connection and action | 1.5 h |
| Mock, report model, and report page (all sections in 6, progress, share, markdown, JSON) using a hand-written Google report | 1.75 h |
| Agent pipeline (stages 1 to 6), run execution and event stream, investigation room | 2.25 h |
| Misses-and-fixes, stress test, cold-reader test | 1 h |
| Library page and 100-target list, remaining seeded guides, deploy, README, VERIFICATION.md | 1 h |

If time runs short, drop in this order: the 4th seeded guide, the batch script, print styles. The library page still shows the 100 targets with "Generate guide".

---

## 16. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Run exceeds a time limit or the machine restarts mid-run | Background job on Fly.io with no request cap; per-stage budgets; run state in Redis; a run whose job is gone is marked incomplete and saved as a partial version |
| Live run too slow | First sourced finding within about 60 s; streamed sections; budgets; cached versions |
| Agent invents requirements or oversimplifies conditions | Quote check, condition check, manual comparison, "couldn't establish" box |
| Composio API unavailable or slug not found | Fallback to the directory page; status "Unknown" with a link |
| Intent missing or vague | Stated assumption with a one-click change |
| Provider docs changed or links died | Dated sources, link check, dated versions, Re-investigate |
| API cost during review | Per-visitor rate limit; caching; spend limit |
| Our page fetcher can't read docs sites that render with JavaScript | Detect near-empty extractions; fall back to search-result snippets labelled as such; add a reader-service fallback if the stress test shows it matters |
| OpenAI tool and structured-output details differ from expectations | Check against OpenAI's and the AI SDK's current docs when building |
| Reviewer picks a seeded or cached app | They get it instantly, with Re-investigate to watch a live run |

---

## 17. Open questions
1. Which OpenAI model(s): measured on the first runs.
2. Which easy bring-your-own app and which gated app are seeded.
3. How to rank the 100 targets (category relevance to agents, plus any popularity signal Composio exposes).
4. Does Composio's toolkit endpoint expose default scopes, so Case A vs A2 can be decided automatically? If not, the agent compares intent against Composio's docs for that toolkit and labels the result.

### Facts to verify in the manual attempts
- What the consent screen shows with Composio's managed Google and Slack apps.
- Google's current test-user cap, the sensitive and restricted scope review requirements, and when the security assessment applies.
- Slack's distribution requirements and Marketplace review timelines.
- Whether a Slack manifest imports cleanly with Composio's redirect URI.

---

## 18. Change log

### After a cold use test (6 Dec 2026)
| Before | After | Why |
|---|---|---|
| An intent on the home form always started a new investigation, even for an app with a guide | An app with a guide opens at once; the intent is mapped onto its paths on the page (section 7.7), landing on the nearest path when the exact combination isn't kept. Re-investigating is an explicit choice | Stating a goal cost 4.5 minutes and returned an unchecked Slack guide that repeated a mistake the hand check had corrected |
| A guide the agent wrote alone said nothing about a hand-checked guide for the same app | It links to the hand-checked guide and says how many corrections that one carries | The checked facts should be reachable from every guide for the app |
| What the developer's users run into (who the agent acts as, admin approval, the consent-screen name, launch-only requirements) sat in steps, a collapsed panel and the markdown export | "Before you promise this to a customer" on the route card: hand-written `customerNotes` on checked guides (never model output), plus the consent-screen and launch notes derived for every guide | These decide whether a customer can use the integration; a rushed reader has to see them |
| "Do this first" was plain text; "Next" and "Start first" in the steps competed with it | One linked action (Composio's auth configs page) in the "Start now" option; the own-app steps name no first step until the reader ticks one | One first action, and something to click |
| A path with one open-ended wait showed "unknown" or "approval wait not established", even beside published review times | The known waits are stated with a count of the open-ended ones ("up to 12 weeks waiting for approval, plus 2 waits of unknown length"); a wait that can be zero reads "up to" | The reader plans around the numbers the provider does publish |
| "Unclear" was the rating for any path with one wait nobody times, so five of six example guides read "Unclear" beside "Checked by hand" | Paths are rated on what is known (an untimed wait makes a path at least Moderate); the old "Unclear" case is kept only where the provider's access couldn't be confirmed, and reads "Access not confirmed". Ratings are named by their cause and explain themselves on hover: "No review", "Some requirements", "Long review" (a review of two weeks or more), "Fee applies" (a fee with no long review). Untimed steps are counted ("+ 2 steps with no set timeline") and named on the guide. The order of paths is unchanged | The label read as a verdict on the guide and hid a 12-week review behind one unknown |
| The route card kept the default path's estimate while the title and steps followed the chosen path | Card, title and steps show the chosen path | One page showed two estimates |
| "8 open questions" counted statements the fact-check removed; estimates built without them didn't say so | Open questions and unbacked statements are counted apart; the estimate and "nothing needs approval" say when statements were left out | Counts match the lists, and a headline can't be more confident than its evidence |
| The guide read like a document: 9.6 screens and about 2,700 words on Slack, with steps of about 52 words each | A page for a skimmer: an answer of a few words with one button; the road to launch as one line of four stops; watch-outs and steps as one-line rows that open on click; everything else folded under "Behind this guide". Slack is 3.4 screens with about 690 words in view | Developers skim; the facts were right but took too long to reach |
| An app Composio has no toolkit for (Apple) was reported as "couldn't confirm whether Composio runs a managed app" | The check looks the app up by slug and then by name in Composio's catalogue; no toolkit means "you need your own OAuth app", with no mention of a managed app. "Couldn't confirm" is kept for an API that can't be reached | The check had confirmed it; the wording said otherwise |
| "Page fetch budget used up" appeared as a warning, and unreadable pages counted against the 25 | Only pages that were read count (with a cap on empty ones); reaching the limit is logged as progress: "Read 25 pages, the most one investigation reads" | It is the normal end of reading, not a fault |
| The live investigation's main pane was empty until the first draft (about four minutes) | The first answer and a first action show as soon as the Composio check returns; the agent's notes follow as they arrive, marked unchecked. The log follows its newest line under a fixed header, unreadable pages fold into one line, and the clock runs from the run's first event | The fact that changes the next move arrives in about ten seconds; it should be where the reader is looking |
| The home page described the product in sentences: example cards of up to 25 words each, two helper lines under the form, a long OAuth explainer, and no road anywhere; on a phone the app input collapsed to about 22 px | One input and one button with the optional goal field in plain view under them (a toggle for it was tried and dropped as too easy to miss), library app names suggested as you type; the hand-checked Slack guide's answer and road above the fold; every saved guide as one line (name, two numbers, the rating's cause); the explainer folded to one line. 1,024 × 768: 1.8 screens and 458 words before, 1.8 and 376 after (now listing 21 guides, not 6) | Hiring teams open the home page first: the road is the thing to remember, and a known guide is one pick away |
| The live page printed every stage twice (a start and a "done" line) under stage pills, every page read's address twice, and each research note twice (in the log and as a 40-word paragraph under "Found so far"); its early answer was a different card, which the draft replaced wholesale; the clock said "of about 4 min" | One log line per event, with stages left to a progress bar, a page read as one link, and a note as its first sentence that opens for the rest; the early answer is the guide's own answer card and road, with the stops the research hasn't settled shown as gaps the draft fills in place (the card no longer moves; the road moves 40 px on Todoist); the clock says "runs take 2–5 min". 1,024 × 768, Todoist replay: 404 words before the draft and 706 after, now 252 and 574 | The page people watch for four minutes should read as the guide assembling, not as a second product |
| A re-investigated guide said nothing about how it differed from the version before it | A line under the header: "Changed since the previous check (date): N things", folding to before → after values for the answer, the rating, the road's stops, Composio's API-key option and confidence, with a link to the earlier version. Both versions are read under one app name, so a respelled name isn't a change | Providers change their rules, and a guide that was right last month can be wrong now. Saying what moved, and that a change may be the agent's, is the honest form of "kept fresh" |
| The library was a list of guides; nothing added them up | `/overview` ("What they show" on the home page): counts of apps you can start on today, what a public launch needs, ratings, the longest stated waits with links, and the evidence behind the guides (open questions apart from statements the fact-check couldn't back up). Each guide counts on the path it opens on | Turns 23 guides into a finding a reader can use: most apps start today on Composio's app, and launching under your own name is where the weeks go |

### v2 to v3 (check against the assignment)
| v2 | v3 | Why |
|---|---|---|
| Three layers only in the spec | "Where this sits" strip on every report and an explainer on the home page | The assignment asks us to understand how the OAuth app relates to the integration and users' connections; reviewers should see it |
| Agent only researches and drafts | Browser agent does the console steps in our manual attempts; each step recorded as done by agent or human | "Attempt as much of the setup process as practical"; makes the agent/you lanes evidence-based |
| Three guides, no path to 100 | Library page of 100 targets with "Generate guide"; batch script; README scale plan | The stated goal is a library of 100 |
| Three seeded guides | Four, adding a gated app | "Different setup challenges" |
| Verification only in VERIFICATION.md | "What we verified and corrected" panel on seeded guides | Show what we learned and corrected where reviewers look |
| One request runs the whole pipeline | Background job with stages, state and events in Redis; Fly.io recommended | Vercel Hobby caps requests at 300 s; the run must survive refreshes |
| No evidence overview | Evidence summary strip in the header | Honesty visible at a glance |
| No progress tracking | Progress checkboxes saved in the browser; next step highlighted | "Make progress on it", "know what to do next" |
| No link checking | Link check on every cited URL | Dead links destroy trust |
| No design or copy rules | Design principles, copy rules, mock-first | Clarity without explanation |
| Markdown export for agents only | One markdown export for tickets and agents; JSON endpoint | Shareable by people and readable by agents |
| Intent can be added mid-run; chooser for ambiguous names; uncapped path rows | Intent before submit plus "Change" afterwards via intent mapping; best-match resolver; at most 6 paths | Less to build; clearer UI |
| Claims carry quotes inline; seeded-guide process unstated | Claims cite source registry IDs; seeded guides are agent output corrected by hand | Consistency with the quote check; honest provenance |
| README contents unstated | README contents listed | Assignment asks for setup, decisions, limitations |

### v1 to v2 (second-opinion review)
| v1 | v2 | Why |
|---|---|---|
| Done = client ID, secret, branded consent screen | Done = a second user authorises through the Composio auth config and the action succeeds; launch work listed separately | Credentials say nothing about whether the first customer can use the product |
| Managed auth as "Step 0" note | Managed auth can be the whole recommendation (Case A), with "when you'll outgrow it"; full own-app guide always included | For many developers managed is the right answer; the own-app guide is still the assignment |
| Default path from toolkit scopes | Optional intent field; Your route on top; paths visible below; stated assumption when no intent | The developer's goal decides the route; reviewers may give only a name |
| Options: audience and capability | Plus scale (connected customers or orgs) | Some providers gate by connection count or plan |
| "Tested" from dummy-client probes and a portal walk | Tested only from our own manual attempts and artifacts we used | A login wall or error page doesn't establish what developers need to know |
| Citations attached to simplified claims | Launch-critical claims carry conditions; checked against sources | A cited but oversimplified claim still misleads |
| Four definitive OAuth statuses; numbers everywhere | "Unconfirmed" status; unknown durations; separate testing and launch statuses | The schema must allow the honest answer |
| Share URL with selected path but preview of default path | Immutable dated versions; preview for the shared path | Two people reading one link must see the same facts |
| Five hand-wired investigators | One research loop with tools inside deterministic stages | Simpler; findings decide where to look next |
| Six showcase reports, scatter plot, preview images | Fewer seeded guides, card list | Variety over quantity |
| Accuracy percentage from two providers | Misses-and-fixes log, stress test, cold-reader test | Two tuned providers isn't a credible sample |
| Xero as both live example and showcase | Stress-test and likely demo apps are never seeded | The live demo must be a genuine first run |
| Redirect URI to look up | Copy from the Composio auth config page | No fixed value exists |
| Claude with Anthropic tools; Blob or Postgres | OpenAI via the Vercel AI SDK, OpenAI web search plus our own fetcher, Upstash Redis | Free OpenAI credits; provider swappable; stored text for the quote check |
| Write retry said only "did not match the schema" | The retry names each failing field, and the error keeps them | Notion failed four times in a row with no way to see why |
