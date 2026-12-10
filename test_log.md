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
