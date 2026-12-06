# Verification

How we checked that the guides are right: two real setup attempts, a stress test on apps the agent was never tuned on, a log of what the agent got wrong and what we changed, and a cold use test of the deployed site. Sections 1 to 3 are dated 6 Dec 2026; section 4 is dated 6 to 7 Dec 2026.

**In one paragraph:** following the guides, a developer's own Google and Slack apps both connected through Composio and served a real read call. Both guides had the right overall route and good time estimates. Both also had errors that only doing the setup revealed. Google's were small. Slack's was large: Composio's `slack` toolkit uses a *user* token, so the guide's bot-only manifest doesn't match it. On 10 apps the agent had never been tuned on, 31 launch-critical claims checked against the providers' own pages came out 28 supported, 2 partly right, 1 uncheckable and 0 wrong. The weak spots were judgement, not facts: the agent never offered an API key when that's the simpler route, and two pipeline bugs made official docs look like community posts. All three are fixed, and the Gmail and Slack guides on the site carry the corrections from the setup attempts. A cold use test then showed that the facts were right but hard to reach: the first screen didn't carry the tested Slack finding, the first action had nothing to click, and stating a goal bypassed the hand-checked guide. Those are fixed too (section 4).

## 1. Manual setup attempts

Full step-by-step logs: [docs/attempts/google-log.md](docs/attempts/google-log.md) and [docs/attempts/slack-log.md](docs/attempts/slack-log.md). In both, a person did the sign-ins, accepted terms and approved consent screens, and handled the client secret. Our browser agent did the rest of the console clicks.

### Google (Gmail), guide r_9d3da8a9e6

| | |
|---|---|
| Result | Own Google OAuth app (External, Testing) → Composio custom auth config → connection Active → `GMAIL_GET_PROFILE` succeeded (360 ms, Composio logs). |
| Time | About 45–60 min of console work, including two mistakes. Guide: 40 min–2.5 hours. |
| Confirmed by doing | Console path and wizard; `gmail.readonly` is a restricted scope; 100-tester cap; testers must be added before connecting (we got the 403); the AI-agent client checkbox exists; Composio's managed Gmail app asks for full mailbox access. |
| Corrections | No "Personal" audience type exists. Client changes can take "5 minutes to a few hours" (the guide said no wait). No unverified-app warning was shown to the tester. |
| Missing details | The 100-user cap counts over the app's lifetime. The client secret is shown once. The AI-agent checkbox is only for Google MCP tools. Consent shows "composio.dev" until branding is verified. Consent is granular, so a user can grant only part of the request. A test-user entry needs Enter before Save. |
| Trap outside the guide | Composio's custom-auth docs give `…/api/v3/toolkits/auth/callback`; Connect Account actually sends `…/api/v1/auth-apps/add` (redirect_uri_mismatch until we added it). |
| Not verified | Internal audience, Google's review times and security assessment, 7-day token expiry, a second distinct user. |

### Slack, guide r_fa854b1560

| | |
|---|---|
| Result | Own Slack app from the guide's manifest → Composio custom auth config → connection Active → `SLACK_FETCH_CONVERSATION_HISTORY` returned the channel's history. |
| Time | About 15–20 min, including creating a workspace. Guide: 20–50 min. |
| Confirmed by doing | The manifest works as written; Composio's form shows the redirect URI it really sends; a custom auth config can request just the two scopes. |
| Major correction | Composio's `slack` toolkit requests **user** scopes only (`scope=` empty, `user_scope=channels:history chat:write`, token type `user`). The read worked on a channel the bot was never invited to: the agent acts as the person who connected. For the guide's bot feature, use Composio's **Slackbot** toolkit (bot scopes; documented by Composio, not tested by us) or put the scopes under `user` in the manifest. |
| Smaller corrections | The button is "Create and Install". Composio has two Slack toolkits and two managed Slack apps (Standard: reviewed, no message triggers; Legacy: all triggers). The guide's managed-scope list is a user-scope list. |
| Not verified | Slackbot end to end, posting, a second user, Marketplace review and the 10-workspace rule. |

### Agent versus person, across both attempts

| Who | Did |
|---|---|
| Browser agent | Created the Google project and wizard entries, enabled the API, picked scopes, created the client form; wrote and entered the Slack manifest; read back configs and connection state through the Composio API; ran the test calls. |
| Person | Signed in (Google, Slack, Composio); created the Slack workspace; ticked Google's User Data Policy; clicked Create and Install; copied client IDs and secrets into Composio; approved both consent screens. |

This matches the guides' lanes: every step they marked "You take over" needed the person, and nothing marked "Agent can do" did.

## 2. What the agent got wrong, and what we changed

From five live runs on Linear before the attempts ([docs/notes/runs.md](docs/notes/runs.md)):

| Run showed | Change |
|---|---|
| The write stage timed out (2 × 55 s) | 150 s per attempt, retry only on a schema mismatch, run budget 330 s. |
| Every step time "unknown", so every path "unclear" | Hands-on minutes are always estimated and labelled "our estimate"; instant steps wait 0 days. |
| Step advice was listed as open questions | The fact-checker is told when it reads a step's advice; only requirements create open questions. |
| A per-customer admin approval made every path "unclear" | Per-customer approvals don't count as launch waits. |
| "Free" cost claims made paths "hard"; conditions written as instructions were rejected | Costs only for money paid; conditions state the provider's rule. |

From the manual attempts. The Gmail and Slack guides on the site are hand-checked versions (`data/seeded/`): each correction is listed on the guide under "What we verified and corrected", and the steps we did carry Tested labels.

| Guide | Corrected |
|---|---|
| Slack | Steps, manifest and registration sheet now use user scopes, and say the agent acts as the person who connected. Composio's Slackbot toolkit is named for bot behaviour (open question: not tested). "Create and Install". Composio's two Slack toolkits and two managed apps (Standard, Legacy). |
| Gmail | No "Personal" audience. Client settings can take 5 minutes to a few hours. No unverified-app warning for our tester. The redirect URI Composio really sends. The AI-agent checkbox left unticked for Composio. Added: lifetime 100-tester cap, enable the API before picking scopes, secret shown once, press Enter before saving a tester, granular consent, composio.dev on the consent screen until branding is verified. |

Pipedrive and TikTok stay agent-written: we didn't set them up, so calling them hand-checked would overclaim.

From the stress test: guides now say when Composio connects an app with an API key. Composio's toolkit API lists every auth method; when it supports keys only (OpenAI), Your route leads with "Composio connects OpenAI with an API key, not OAuth"; when it accepts either (SavvyCal, Freshsales, Affinity), the route card adds "Composio also accepts an API key". This is decided by code from Composio's data, not by the model. A live SavvyCal re-run shows the line.

## 3. Stress test on unfamiliar apps

**Setup.** 11 apps from `data/stress-test.json`, none of them seeded or used while tuning prompts, run through the live pipeline three at a time (6 Dec 2026). They cover managed Composio apps (Outlook, GitHub, HubSpot, Dub, Notion), bring-your-own apps (Xero, SavvyCal, Freshsales, Affinity), a partner-gated API (LinkedIn Ads) and an app outside the library that Composio connects with API keys only (OpenAI). For each guide we took its first three launch-critical claims (four for OpenAI) and had a separate checker fetch every cited page and the provider's current docs, and judge each claim as written.

**Did it run?** 10 of 11 produced a complete guide in about 4 minutes each. Outlook stopped when its write stage hit the 170 s limit with three runs in parallel (see below). HubSpot reused a guide generated earlier the same day, so it was not a fresh run. Composio's managed or custom status matched Composio's API for all 10.

| App | Kind | Sources (official / community) | Confidence | Claims checked | Result |
|---|---|---|---|---|---|
| GitHub | managed | 15 / 2 | medium | 3 | 3 supported |
| HubSpot | managed | 17 / 0 | medium | 3 | 3 supported |
| Notion | managed | 15 / 1 | low | 3 | 3 supported |
| Dub | managed | 10 / 8 | low | 3 | 2 supported, 1 uncheckable (Composio's managed scope list isn't published) |
| Xero | own app | 5 / 5 | medium | 3 | 2 supported, 1 partly (assessment at 800 connections comes from an older partner guide that conflicts with the current pricing table) |
| LinkedIn Ads | own app, partner tier | 3 / 11 | low | 3 | 3 supported (8 of the "community" sources were official docs; bug 1 below) |
| SavvyCal | own app | 7 / 1 | medium | 3 | 3 supported |
| Freshsales | own app | 10 / 3 | low | 3 | 2 supported, 1 partly (External apps are fully deprecated, not just closed to new submissions) |
| Affinity | own app, per-customer | 13 / 3 | medium | 3 | 3 supported |
| OpenAI | API keys in Composio | 9 / 3 | medium | 4 | 4 supported |
| Outlook | managed | 18 / 4 (re-run) | medium | – | first run stopped at the write stage; re-run alone completed in 4:26 (not spot-checked) |

**No invented quotes.** Every cited quote was found on its page, word for word or nearly so.

**What the checkers found that the guides missed or got slightly wrong:**
- **HubSpot:** a private app can be installed in at most 10 accounts.
- **GitHub:** from 5 Jan 2027, newly registered GitHub and OAuth apps get only expiring user tokens.
- **SavvyCal:** every host in a round-robin pool needs a paid seat.
- **Freshsales:** a Custom app is tied to accounts in the submitter's own organisation, so a pilot in an unrelated customer's account may not work.
- **LinkedIn Ads:** LinkedIn may refuse a Standard upgrade even when its requirements are met.
- **Dub:** the rule that an app must be verified before outside workspaces can install it is real, but it's in Dub's open-source code, not its docs.

**Judgement, not facts.** The OpenAI guide shows the main weakness. The agent found OpenAI's "Sign in with ChatGPT" programme (real; terms dated 4 Nov 2026) and described it accurately. But a developer who just wants their agent to call the OpenAI API needs an API key, which is all Composio supports for OpenAI, and the guide never says so. The same blind spot applies to SavvyCal, Freshsales and Affinity, which Composio also connects with API keys. The research and write prompts only ask about OAuth.

**Bugs found and fixed:**
1. **Official docs on a shared site were labelled "community".** LinkedIn's Marketing API docs live at learn.microsoft.com/…/linkedin/…, and our check compared domains only. Pages on learn.microsoft.com now count as official when the path names the provider. Test: `isOfficialUrl` › "provider docs hosted under the provider's name on a shared docs site count as official".
2. **Pages read through a reader mirror were cited by the mirror's URL.** The model sometimes fetches JavaScript-heavy pages through r.jina.ai. The guide then linked to the mirror, and the official check failed on it (Xero's partner guide, three Reddit threads). Sources are now recorded and judged by their original URL. Test: `runResearch` › "a page read through a reader mirror is recorded under its original URL and judged by it".

**Fixed since:** the API-key route (see section 2). The 13 guides made before the fix were re-investigated on 6 Dec 2026 to record Composio's auth methods. Run two at a time, 11 finished (3.5 to 5.5 minutes each); LinkedIn Ads and Notion stopped early, one at a research step's time limit and one at the writing step. Run again on its own, LinkedIn Ads finished; Notion stopped at the writing step again. Both Notion failures were the model's answer not fitting the guide's schema, in the first attempt and in the retry, and the retry only said "did not match the schema" without naming the fields, so the model had nothing to fix. The retry now lists each failing field (or says the answer wasn't valid JSON and whether it was cut off), and the error keeps that list for the logs. Re-run on 7 Dec 2026, Notion finished in 4 minutes with OAuth and API-key auth recorded; its write step took 68 seconds, so it most likely matched first time, and since attempts aren't logged we can't say whether the new retry was needed. Apple records no auth methods because Composio has no toolkit for it. The guides on the site for these apps are therefore newer than the runs in the table above, and each says under its header what changed since the version before it: mostly the newly recorded API-key option and moved hands-on estimates, which most likely come from the agent estimating differently; we did not check each one against the provider. **Not fixed:** the Outlook timeout, which came from load: the same app completed alone in 4:26, so batch runs should use a concurrency of 2, which is `pnpm generate`'s default.

## 4. Cold use test of the deployed site

**Setup.** An AI agent (Claude) used the deployed site in a browser as a developer would, without reading the README, the source or the spec. It wrote its goal down first: "Customers in Slack workspaces other than mine connect Slack so my agent can post a message in one of their channels. Can a pilot customer use it this week?" It followed the Slack guide to the first step that needs an account and stopped there. It did not create a Composio auth config or a Slack app, so it confirmed nothing the guides label Tested. A second agent with no context was then given only a shared link and three questions. This is a stand-in for the cold-reader test in the spec (10.4), which asks for a human developer; that test is still not done (section 5).

**What the first minute answered, before the changes.**

| Question | Result |
|---|---|
| Managed OAuth or my own app? | Half. "You can start today" was immediate. That the agent posts as the connecting user, and that customers see Composio's app on the consent screen, were in step 1 of the own-app path and a collapsed panel. |
| What could stop a customer? | Not on the first screen. Customer admin approval appeared only in step 7 of the own-app path. |
| My work versus waiting? | No. The card said "Unclear · 5–18 hours · approval wait not established" while the same page showed reviews of 1–2 and 1–10 weeks. |
| What do I click first? | Nothing. "Do this first" was plain text, and none of the page's 25 outbound links went to Composio. |

**The reader with only a link.** Asked what we are building, what to do first and what could block launch, it answered the first two from the top of the page (the assumption line, then "Do this first") and found the third two-thirds of the way down ("An unlisted pilot is not itself a commercial license"). Unprompted, it listed five contradictions: two different time estimates on one page, "Matches your goal" on a path other than the one shown, two competing first steps, "8 open questions" with six listed, and "Confidence: medium" beside "Unclear". It read the page as text and did not open collapsed sections.

**What it found, and what we changed.**

| Found | Change | Checked by |
|---|---|---|
| Typing "Slack" with a goal started a 4.5-minute investigation and returned an unchecked guide that told the reader to use a bot scope, the mistake the hand check had corrected. "Slack" alone opened the hand-checked guide within 3 seconds. | An app with a guide opens at once; the goal is mapped onto its paths with one small model call. A guide the agent wrote alone links to the hand-checked guide for the same app. | Tests; on the local server with the real model, the same goal opened the hand-checked guide, started no run and selected "Post to a channel". |
| "Change" on the assumption line showed "Updating…" and then nothing: the mapper returned a combination the guide had no path for. | The page lands on the nearest path and says "Closest path in this guide". A goal the research doesn't cover says so and offers a new investigation. | Tests, using the exact combination the mapper returned. |
| The tested Slack finding and the customer-side blockers were eight screens down. | "Before you promise this to a customer" on the route card. On Slack, two lines are written by hand from claims already in the guide, with their evidence labels; every guide also gets the consent-screen line and what a public launch adds. | Tests; seen on the live Slack guide. |
| "Do this first" had nothing to click, and "Next" and "Start first" in the steps competed with it. | One button, to Composio's auth configs page. The own-app steps name no first step until the reader ticks one. | Tests; seen on the live Slack guide. |
| One wait nobody times turned an estimate into "unknown" and the rating into "Unclear". Five of six example guides read "Unclear", two of them beside "Checked by hand". | The published waits are stated and the untimed steps are counted and named. Ratings name their cause ("Long review", "Some requirements", …). The old label survives only as "Access not confirmed", where we couldn't confirm outside developers can launch (Affinity, Freshsales). The order of paths is unchanged. | Tests; seen on the live home page and Slack guide. |
| The route card kept the default path's estimate after the reader picked another path. | Card and steps show the chosen path, as the page title does when the link is opened. | Tests; seen locally. |
| "8 open questions" counted two statements the fact-check had removed. On a generated guide (Miro), the headline "no wait for approval" rested on a statement listed further down as not backed by its source. | The two are counted apart, and an estimate says when statements were left out of it. | Tests; seen on the live Slack and Figma guides. |
| During a live run the main pane stayed empty until the first draft, though the log had the decisive fact within seconds. | The first answer and a first action show as soon as the Composio check returns; the agent's notes follow, marked as not fact-checked. Unreadable pages fold into one log line, the log follows its newest line, and the clock survives a reload. | Three live runs (below). |
| The goal field asked "What should your agent do for your users?" with an invoicing example. | "What will your agent do in this app?", three short examples, and a line saying what the answer changes. | Seen on the live home page. |
| Opening "Registration sheet" made the Slack guide 2,601 px wide in a 1,024 px window. Opening "Sources" on the live site then showed a second case: an untitled source's URL. | Long lines wrap and collapsible sections can shrink. | With every section open: live Slack and Gmail guides at desktop width; Slack, Gmail, Miro and Figma locally, Slack also at phone width. |
| "Save the Slack credentials in Composio" linked to api.slack.com; the same step on Gmail had no link. | Both link to Composio's auth configs page. | Test; seen on the live guides. |

**After that, a layout for skimmers.** The Slack guide went from 9.6 screens and about 2,700 words to 3.4 screens with about 690 words in view (measured in a 1,024 × 768 window on a local production build). Nothing was removed: the answer, the road to launch, the watch-outs and the steps show as headlines and one-line rows, and the sentences, evidence and sources open on click. Checked in the browser at desktop and phone width on the Slack guide and on an own-app guide (Affinity); not yet read by a person from outside the project.


**Three live runs after the changes** (Figma, Typeform, Webflow; none had a guide). Times are seconds after submitting the form.

| Moment | Time |
|---|---|
| The form's request returns and the run starts | 2.4 s |
| "Composio already runs an OAuth app" reaches the client | 4.9 s |
| First research note reaches the client | 19.5 s |
| First draft replaces the early answer | 136 s (Typeform), 186 s (Figma), 215 s (Webflow) |
| Guide finished | 143 s (Typeform), 201 s (Figma), 226 s (Webflow) |

The first three rows come from the Webflow run, timed on the event stream itself over HTTP/2. The in-page timer on the Figma run was armed late and the browser pane was running in the background, so the only in-page reading of the early answer (somewhere between 16 and 25 s) is not reliable; we report the stream timing. Figma's draft and finish times were read on the page; Typeform's and Webflow's come from the runs' own event timestamps plus the 2.4 s the form took. Only the Figma run was watched in the browser: the early answer, four notes, the folded log line and the finished guide all appeared as intended.

**Then the home page and the live page, to the same standard.** Measured the same way (1,024 × 768, local production build; screens are page height over window height, words are the visible text, so folded text doesn't count). The method reproduces the Slack guide's figures (3.4 screens, 683 words).

| Page | Before | After |
|---|---|---|
| Home, 1,024 × 768 | 1.8 screens, 458 words (6 guides as cards) | 1.8 screens, 376 words (21 guides as one-line rows, plus the Slack answer and road, which ends at 570 px) |
| Home, 375 × 812 | 3.0 screens; the app input collapsed to about 22 px | 2.8 screens; the input is 48 px; all four road stops end at 806 px, inside the first screen |
| Live page before the draft (Todoist replay), 1,024 × 768 | 1.4 screens, 404 words; 31 log lines | 1.0 screen, 252 words; 19 log lines |
| Live page after the first draft, 1,024 × 768 | 2.4 screens, 706 words | 2.2 screens, 574 words |
| Live page after the first draft, 375 × 812 | 3.3 screens, 434 words | 3.3 screens, 462 words (the log gained a heading and "not checked yet" tags) |

What we checked: both pages at 375 and 1,024 px wide, with no sideways scrolling; one primary button on each (the home page's "Get the guide"; on the live page, the answer card's own button when there is something to do); the home page's road above the fold at both widths, with the optional goal field shown by default (it first sat behind a "+ Add what your agent will do" link, which was easy to miss); on the live page, no stage, page address or note shown twice, and the answer card staying at the same height when the draft arrives (the road below it still moves 40 px on Todoist, because the path choices the draft adds vary in height). The live page was tested by replaying the saved events of an earlier Todoist run in the browser and in tests, not by starting new investigations, which cost money and publish a guide.

What we did not check: a new live investigation end to end on the new page; a reader from outside the project; screen readers (the progress bar has text for them, but no one has listened to it); and how the guide list reads once the library holds many more than 22 guides.

## 5. What we could not verify, and why

- **Provider review times** (Google verification and security assessment, Slack Marketplace): they take weeks and need a public product, domain and privacy policy. The guides show sourced ranges or "unknown".
- **A second distinct user** on either attempt: we had one test account per provider.
- **Composio's Slackbot toolkit**: we read its documented behaviour but didn't connect it.
- **Apps behind partner programmes** (for example LinkedIn's Marketing Developer Platform): we can't apply for access, so those guides rest on documentation only.
- **A human reader from outside the project**: no developer who hadn't seen the project has followed a guide yet. The cold use test in section 4 was done by AI agents, which read every word and don't tire; a person skimming on a phone may still miss things they caught.
- **Posting to Slack**: the first-screen line "posts under their name, not as a bot" rests on the user token, the consent screen ("Send messages on your behalf") and a successful read through our own app. We did not post a message, and we did not test Composio's managed Slack app.
- **Goal matching on the live site**: tried once, on the local server against the real model, with one goal on the Slack guide. Not repeated after deployment or on other guides.
- **The Composio link**: the first-action button goes to `dashboard.composio.dev/~/project/auth-configs`, the address Composio's own Slack toolkit page links to. We did not open it while signed in.
- **"Fee applies"**: the rating for a fee without a long review is covered by a test. We have not seen it on a real guide.
- **The early answer on a visible screen**: its timing was measured on the network, not with a stopwatch on a page someone was watching.
