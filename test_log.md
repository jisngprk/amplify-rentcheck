# RentCheck test log

Date: 2026-12-10
Run by: subagent build (Node v24.22.1)
Commands:
- `node --check data.js && node --check app.js && node --check tests/test_logic.js`
- `node tests/test_logic.js`

## Syntax checks — PASS

- `node --check data.js` — pass
- `node --check app.js` — pass
- `node --check tests/test_logic.js` — pass

## Logic tests — 17/17 PASS

Run: `node tests/test_logic.js` (file: `tests/test_logic.js`)

| # | Test | Result |
| --- | --- | --- |
| 1 | Parser extracts rent/deposit/beds from scam text (rent 900, deposit 900, 2-bed, wire, abroad, pressure, no viewing) | PASS |
| 2 | Parser extracts rent/deposit/beds/fees from overpriced text (3400 / 5100 / 1-bed / 650 sq ft / $400 fees / 8 photos / viewing / lease) | PASS |
| 3 | Parser extracts rent/deposit/beds from fair text (2100 / 2100 / 1-bed / 12 photos / viewing / verifiable landlord) | PASS |
| 4 | Parser extracts rent/deposit/fees from hidden-fees text (2900 / 7000 / 1-bed / fees ≥ $900) | PASS |
| 5 | Parser handles a free-form custom listing ($1,850, 2-bed, 900 sq ft, 5 photos) | PASS |
| 6 | Parser returns nulls for text with no numbers | PASS |
| 7 | Scam scenario scores < 40 — **10/100, "Likely scam — walk away", 5 red flags** | PASS |
| 8 | Overpriced scenario scores 40–69 — **55/100, "Check carefully", +36% over median** | PASS |
| 9 | Fair scenario scores ≥ 70 — **95/100, "Fair deal"** | PASS |
| 10 | Hidden-fees scenario scores 40–69 with a fee flag — **55/100, "Check carefully", first-month total $10,950** | PASS |
| 11 | Questions generated from flags (≥ 3); negotiation message exists for overpriced, none for fair | PASS |
| 12 | Empty input does not crash; reports "no rent to compare" | PASS |
| 13 | Absurd rent $1 scores low (far below median) | PASS |
| 14 | Absurd rent $999,999 scores low (far above median) | PASS |
| 15 | Studio (0 bedrooms) uses the 0.85x median factor; $4,200 in Manhattan scores ≥ 70 | PASS |
| 16 | Score always clamped to 0–100 under worst-case combined flags | PASS |
| 17 | Neighborhood data covers 5 cities and 14 areas, all medians > 0 | PASS |

## Issue found and fixed during testing

- **First run: 16/17 passed.** Absurd rent $1 scored exactly 70 ("Fair deal"),
  because the far-below-median deduction (-30) alone could not pull a clean
  listing below the 70 threshold. Same weakness for absurd high rents.
  Fix in `app.js` (`scoreListing`): far-below-median deduction raised from
  -30 to -40, and a new tier added for rent more than double the median
  (-45). Re-run: **17/17 pass**. Scenario scores after the fix: scam 10,
  overpriced 55, fair 95, hidden-fees 55 — all still in their required bands.

## UI smoke test

- jsdom is **not** installed in this VM, so no automated DOM test was run.
- Manual checks done instead:
  - `index.html` loads `data.js` then `app.js`; all element IDs referenced
    in `app.js` (`listingText`, `neighborhood`, `rent`, `deposit`,
    `bedrooms`, `sqft`, `fees`, `photos`, `viewing`, `payment`, `lease`,
    `verifiable`, `parseBtn`, `checkBtn`, `copyBtn`, `clearBtn`,
    `scenarios`, `result`, `scoreNumber`, `scoreBar`, `verdict`,
    `headerLine`, `summaryLine`, `flagsList`, `questionsList`,
    `negotiationBox`, `negotiationText`, `parseNote`) exist in `index.html`.
  - `app.js` browser init is guarded (`typeof document !== "undefined"`),
    which is why the same file loads cleanly in Node for the logic tests.
  - CSS sweep: no color-fade or blur-effect properties in any app file;
    no emoji in any app file; no banned marketing words (checked against
    the hackathon's banned-word list) in any app file.
  - No external URLs in `index.html`, `styles.css`, `app.js` or `data.js`
    — zero runtime network requests by construction.
  - Responsive: single-column form grid below 560px; page designed for
    390px width. Not yet verified in a real 390px browser viewport —
    parent should confirm visually after deploy.

## Not tested

- Real-browser click-through (parent deploys via browser; visual check
  still to do after deploy).
- Screen-reader pass.

---

# Phase 2 — evaluation-loop fixes (2026-12-11, loop 1 of ≥3)

Date: 2026-12-11 ~02:00–02:15 KST. Run by: subagent (evaluation-loop fix).
Basis: independent evaluation 2026-12-11 (44/60, 1st of 12) —
`EVALUATION.md` and `~/workspace/hackathons/EVALUATION-2026-12-11.md`.
Detail: `PHASE2-EVAL.md`.

## Syntax checks — PASS

- `node --check data.js && node --check app.js && node --check amplify-client.js && node --check tests/test_logic.js && node --check tests/test_ui.js` — pass

## Logic tests — 24/24 PASS (was 17/17)

Run: `node tests/test_logic.js`. New tests 5–6 and 13–17 cover the evaluation fixes
(24 checks total, in file order):

| # | Test | Result |
| --- | --- | --- |
| 4 (updated) | Hidden-fees parser now counts all three fees: $900 admin + $150 application + $150 move-in = **$1,200** (was $1,050; feeDetails 3) | PASS |
| 5 (new) | Amount-before-keyword fees: "$150 move-in fee" + "$75 cleaning fee" = $225 | PASS |
| 6 (new) | Keyword-before-amount fees, no double-count: "$200 broker fee" counted exactly once | PASS |
| 9–12 | Scenario scores after green-flag fix: scam **10**, overpriced **65**, fair **100**, hidden-fees **65**; hidden-fees first-month total **$11,100** (was $10,950) | PASS |
| 13 (new) | Green flags credit up to +10 and never subtract (3 green flags = +10 shown, score 100; with a −15 deduction the credit offsets to 95) | PASS |
| 14 (new) | Currency mismatch warns for £ text on a $ neighborhood, adds a currency question | PASS |
| 15 (new) | Currency guard silent when currencies match (Toronto CAD) or are unknown (bare $) | PASS |
| 16 (new) | Saved entries hold the score summary only, never the listing text; compare rows best-score first | PASS |
| 17 (new) | Local store safe to call without a browser (Node) | PASS |

Issue found during testing: first run of the fixed parser still gave
$1,050 — the keyword-first pattern grabbed the second $150 in
"… $150 application fee plus $150 move-in fee" for the application fee,
and the overlap guard then rejected the correct amount-first match.
Fix: amount-first pattern runs before keyword-first. Re-run: **24/24**.

## UI tests — 10/10 PASS (new, real headless Chromium)

Run: `node tests/test_ui.js` (Playwright Chromium 159, local static server).

| # | Test | Result |
| --- | --- | --- |
| 1 | Page loads, 4 demo scenarios, **zero console errors** | PASS |
| 2–5 | Demos score 10 / 65 / 100 / 65 with correct verdicts | PASS |
| 6 | Hidden-fees demo shows first-month total $11,100 | PASS |
| 7 | Cloud sync stays off before deploy (local save only) | PASS |
| 8 | Currency mismatch warns for £ text on a $ neighborhood | PASS |
| 9 | Save/compare: two saved checks list best score first; remove + clear work | PASS |
| 10 | Mobile 390px: no horizontal overflow | PASS |

## Word counts (recounted 2026-12-11)

- `docs/article-en.md`: **1,864 words** (was 1,707; evaluation's claimed
  1,723 was already off — count with `wc -w`).
- `docs/demo-script.md`: **543 words** (was 525). Spoken portion ~420
  words; 2:30 is tight, expect ~2:45 at a first-timer's pace.
- `README.md`: 1,275 words.

## Not tested in Phase 2

- Amplify Gen 2 backend (`amplify/`) against a real AWS account:
  TypeScript files follow the documented Gen 2 API (verified against
  AWS docs search) and parse cleanly (TypeScript 5.9.3 transpile check,
  all 3 files SYNTAX OK), but were NOT type-checked against the
  installed `@aws-amplify/backend` package (npm install stalled ~14 min
  and was stopped — see PHASE2-EVAL.md) and NOT deployed — AWS login is
  blocked (see docs/DEPLOY.md §0). Park step after the login is fixed;
  loop 2 should finish the `tsc --noEmit` check first.
- Cloud sync end-to-end (needs the deploy above).
- Screen-reader pass (still open).
- Agent Toolkit Amplify-skill proof (submission requirement unconfirmed).

---

# Phase 2 — loop 2 of ≥3 (2026-12-11 ~02:25–03:05 KST)

Run by: subagent (evaluation-loop fix). Detail: `PHASE2-EVAL.md` (LOOP 2).
Loop-1 handover items attempted in order: tsc first, then A (Lambda/
Bedrock), B (owner auth), C (deploy gates), D (visual/screen-reader),
E (median freshness).

## TypeScript check — PASS (loop-1 blocker closed)

- Root cause found: loop 1's install stalled because **/tmp was 100%
  full** (512 MB tmpfs). The sandbox moved to `~/workspace/.tscheck-sandbox`
  (home disk, 132 GB free). Full install: typescript 5.9.3,
  @aws-amplify/backend 1.25.1, @aws-sdk/client-bedrock-runtime 3.1188.0,
  @types/node 24.19.5, aws-cdk-lib 2.278.0 (581 packages, ~21 min —
  the CDK tree is the slow part, not a stall).
- First run: 1 error only — `handler.ts(26,19): TS2580 Cannot find
  name 'process'` (missing @types/node). Fix: `@types/node ^24.0.0`
  added to `package.json` devDependencies.
- Re-run: **`tsc --noEmit -p tsconfig.json` — 0 errors** across all 6
  backend files (backend.ts, auth/resource.ts, data/resource.ts,
  functions/verify-listing/resource.ts, handler.ts, scoring.ts).
  Command: `npm run backend:typecheck` (needs `npm install` first).
- Codex (Astra xhigh, pasted-code review — file access blocked by
  missing codex-code-mode-host): **NO ISSUES FOUND** in the five API
  patterns; 2 warnings, both addressed (Bedrock SDK availability →
  verified by this tsc run; bedrock:InvokeModel permission → granted
  in `amplify/backend.ts` via `addToRolePolicy`, foundation-model
  ARNs only).

## Logic tests — 24/24 PASS (unchanged)

Run: `node tests/test_logic.js`. No scorer changes in loop 2, so no new
logic tests; all 24 still pass. Scenario scores unchanged: 10 / 65 /
100 / 65.

## Server-parity tests — 5/5 PASS (new)

Run: `node tests/test_server_parity.js`. Transpiles
`amplify/functions/verify-listing/scoring.ts` and checks the Lambda
scorer agrees with the browser scorer on all 4 demo scenarios
(score + verdict + first-month total) and on empty input.

## UI tests — 12/12 PASS (was 10/10, real headless Chromium)

Run: `node tests/test_ui.js` (Playwright Chromium 159). New checks:
score dial announces "Score 100 out of 100 — Fair deal" (role=img) and
progressbar `aria-valuenow` matches (100, then 10 for the scam demo);
auth panel + server re-check line stay hidden before deploy; skip link
points to `#checkPanel`. All 10 loop-1 checks still pass.

## Syntax checks — PASS

- `node --check data.js && node --check app.js && node --check amplify-client.js` — pass

## Word counts (recounted 2026-12-11)

- `docs/article-en.md`: **2,030 words** (was 1,864 — loop-2 backend
  paragraphs added).
- `docs/demo-script.md`: **562 words** (was 543 — server re-check line
  in the close).
- `README.md`: 1,447 words.

## Not tested in loop 2

- Backend against a real AWS account / deploy (still Park-gated, AWS
  login blocked — see docs/DEPLOY.md §0).
- Cloud sync + sign-in + server re-check end-to-end (needs the deploy).
- Real screen-reader run (NVDA/VoiceOver) — markup pass done (dial
  role=img + aria-label, progressbar semantics, skip link,
  focus-visible), but no assistive-technology run yet.
- Bedrock summary end-to-end (needs deploy + BEDROCK_MODEL_ID +
  model access; branch is inert without them by design).

## Loop 3 (2026-12-11) — a11y audit, median re-verification, deploy-guide final check

### Accessibility audit — 8/8 PASS (new: tests/test_a11y.js, axe-core 4.11)

Run: `node tests/test_a11y.js` (Playwright Chromium + axe-core,
WCAG 2.1 AA + best-practice tags). Audits the initial page, all 4 demo
results, the populated saved list, and the 390px fair-deal result;
plus a keyboard check (skip link is the first Tab stop and moves
focus to #checkPanel). Zero critical/serious violations in any state.
Two real defects found and fixed in this loop (see below); axe-core
reports no moderate/minor violations either in the final run.
Note: this is an automated audit, not a screen-reader run — the
manual NVDA/VoiceOver procedure is docs/SCREEN-READER.md.

### Fixes from the a11y audit

- Empty saved list rendered `<p class="hint">` directly inside
  `<ul id="savedList">` — invalid HTML, axe `list` rule (serious).
  Fixed: `<li class="hint">` + `.saved-list li.hint` (no border).
- Skip link did not move focus: `#checkPanel` had no `tabindex`,
  so Enter on the skip link scrolled but left focus at the top.
  Fixed: `tabindex="-1"` on the `<section id="checkPanel">`.
  Codex review (Astra xhigh, pasted code): NO ISSUES.

### Full suite — 49/49 PASS

- `npm test`: logic 24/24 + server-parity 5/5 + UI 12/12 + a11y 8/8.
- `tsc --noEmit` (sandbox, re-synced to current files): 0 errors,
  6 backend files. Caution recorded: the first loop-3 tsc run used
  the sandbox's stale loop-2 copy of amplify/ — re-synced with
  `diff -r` and re-ran; future loops must re-sync before typechecking.
- `node --check` data.js / app.js / amplify-client.js — pass.
- Article 2,030 words, demo script 562 words (unchanged).
- `rentcheck.zip` regenerated (37 files, was 32).

### Median re-verification — NO CHANGE (docs/DATA-REFRESH.md)

Second December pass, 5+ sources per city family, now with
neighborhood-level London/Toronto figures. December data is still
partial-month (Dec 1–10/11 MTD) everywhere. Manhattan $4,750–$5,395
across sources; the two like-for-like active-listing medians
(Buzzedin $4,975, EasyRental $4,750) agree within 5% with midpoint
~$4,860 ≈ stored $4,900. Toronto liv.rent Dec corroborates all three
stored values within ~3%; Islington matches Dwellio Dec exactly
(£2,200). Camden is the weakest (asking sources spread £2,200–£2,550).
No median changed; snapshot date stays November 2026 (honest).
Next real refresh point: early January 2027, when complete December
reports publish.

### Deploy-guide final check (docs/DEPLOY.md §2 / §2b)

- Found and fixed: §2 step 4 listed only two import-map specifiers
  (`aws-amplify`, `aws-amplify/auth`); `amplify-client.js` also does
  `import("aws-amplify/data")`, so cloud sync would have silently
  stayed off. Step 4 now maps all three, with a copy-paste esm.sh
  import map pinned to 6.22.0 (all three URLs verified to resolve
  2026-12-11), plus a bundling alternative.
- §2b re-checked line-by-line against handler.ts + app.js:
  BEDROCK_MODEL_ID → lazy SDK import → ConverseCommand (maxTokens
  200, temp 0.2) → aiSummary appended to the server re-check line;
  failure → aiSummary null, query still returns the rule verdict.
  IAM grant already in amplify/backend.ts.
- Steps 5–6 and §2b step 3 remain unverified against a live backend
  (Park-gated; AWS login still blocked).

### Not tested in loop 3

- Backend against a real AWS account / deploy (Park-gated).
- Cloud sync + sign-in + server re-check end-to-end (needs deploy).
- Real screen-reader run (NVDA/VoiceOver) — procedure documented in
  docs/SCREEN-READER.md; needs a human + browser (Park step).
- Bedrock summary end-to-end (needs deploy + BEDROCK_MODEL_ID +
  model access).
