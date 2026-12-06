# Live runs

Measured with real keys (OpenAI `gpt-6.2-astra` at its default medium effort, Composio, Upstash in us-east-1), local dev server, input `linear.app`. Times come from the run's own event log.

| Run | Total | Research | Write | Check | Sources | First finding | Result | Conditions changed by the check |
|---|---|---|---|---|---|---|---|---|
| 1 | 3:52 | 2:01 | timed out (2 × 55 s) | – | 9 | 0:25 | incomplete | – |
| 2 | 3:48 | 2:02 | 1:26 | 0:19 | 10 | 0:18 | done | 8 |
| 3 | 3:46 | 1:51 | 1:36 | 0:17 | 9 | 0:19 | done | 2 |
| 4 | 4:07 | 2:06 | 1:43 | 0:17 | 9 | 0:27 | done | 7 |
| 5 | 3:37 | 1:57 | 1:24 | 0:14 | 11 | 0:23 | done | 6 |

A first sourced finding arrives in 18–27 s and a full guide in about 4 minutes (the spec aimed for about 3).

## Write stage benchmark (run 1's research, no time limit)

| Effort | Time | Output tokens | Result |
|---|---|---|---|
| medium | 83 s | 4,806 (input 14,477, almost all cached) | schema-valid guide |
| low | 72 s | – | failed the schema |

Writing is bound by output length, not reasoning (0 reasoning tokens reported), so lower effort doesn't buy much and costs validity.

## What the live runs changed

1. **Run 1 → write limit.** Each write attempt had 55 s and retried after a timeout. Now 150 s per attempt, retry only on a schema mismatch, write stage 170 s, run budget 330 s.
2. **Run 2 → times and open questions.** Every step time was "unknown" (the prompt forbade numbers without a source, and no provider documents its own form-filling time), so every path was "unclear". The condition check also judged steps' advice "unsupported" and listed it as open questions. Now hands-on minutes are always estimated (labelled "our estimate"), instant steps wait 0 days, and the checker is told when it reads a step's advice.
3. **Run 3 → per-customer waits.** A customer admin's approval, with an unknown wait, applied to every path and made all of them "unclear". Per-customer approvals no longer count as launch waits.
4. **Run 4 → costs and conditions.** "Cost" claims that said "free" or "no fee documented" made paths "hard"; requirement conditions written as instructions were rejected and listed as open questions. Costs are now only for money paid, and conditions state the provider's rule.
5. **Run 5** gives the intended ladder: easy 15–45 min (per-user OAuth, private) → moderate (other workspaces; native agent) → unclear (public native agent: directory review time undocumented).

## Still open

- Confidence on run 5 is "low": on the default path, 2 of 3 launch-critical step reasons lost their evidence because the checker found they claimed more than their quote. That follows our rules; tighter "why" texts in the write prompt would raise it.
- The condition check changes 2–8 conditions per run; the count varies a lot between identical runs.
- Cost per run: see the OpenAI usage page for 2026-12-06 (5 runs plus 2 benchmark write calls).
