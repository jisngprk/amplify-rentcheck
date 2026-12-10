# RentCheck — Independent Evaluation

**Evaluator:** independent subagent (not the building agent). Strict, judge's-eye review.
**Date:** 2026-12-11 (KST)
**Source directory (verified to exist):** `~/workspace/goals/kaggle-ai-5-1/code/amplify-rentcheck/`
**Deadline:** Amplify "Amplify Your Ideas", 2027-01-15 23:59 PT = **2027-01-16 16:59 KST**
**Method:** claims were re-verified by direct execution, not taken from `test_log.md`.
No code was modified. No accounts created, nothing submitted, nothing paid for.

## 1. What was verified (and how)

### 1.1 Test suite — CLAIM CONFIRMED: 17/17 pass

Re-ran independently in this session (Node v24.22.1):

```
node --check data.js && node --check app.js && node --check tests/test_logic.js   # syntax OK
node tests/test_logic.js   # All 17 logic tests passed. Exit 0.
```

Scenario scores reproduced exactly: scam **10/100** ("Likely scam — walk away", 5 red flags),
overpriced **55/100** ("Check carefully", +36% over median), fair **95/100** ("Fair deal"),
hidden-fees **55/100** ("Check carefully", first-month total $10,950). Parser, edge cases
(empty input, $1 rent, $999,999 rent, studio 0.85x factor, 0–100 clamping, 5 cities / 14 areas)
all pass as claimed.

### 1.2 Real-browser run — CONFIRMED, with Playwright headless Chromium

The repo contains no automated UI test (`test_log.md` admits jsdom was not installed and no
real-browser click-through had been done). I ran one: local static server + headless Chromium
(Playwright, from `~/workspace/browser-cli/node_modules`), desktop 1280×900 and mobile 390×844.

- HTTP 200 for `index.html`, `styles.css`, `data.js`, `app.js`. **Zero console errors,
  zero failed requests.**
- 14 neighborhood options built; 4 scenario buttons present.
- All 4 demo buttons clicked in the real browser — rendered scores match the claims
  exactly: 10 / 55 / 95 / 55, correct verdicts, flags 6/5/5/5, questions 7/7/2/6,
  negotiation box shown **only** for the overpriced scenario.
- Paste-your-own path works end-to-end: pasted the hidden-fees text, "Find the numbers"
  filled rent $2,900 / deposit $7,000 / fees $1,050, "Check this listing" scored **55/100**.
- Mobile 390px: **no horizontal overflow**; result, flags and questions render cleanly
  (screenshots checked visually — plain but readable; see §4).
- Clear button hides the result and empties the form; Copy button does not crash without
  a clipboard.
- ID coverage checked: all 28 element IDs referenced in `app.js` exist in `index.html`.

Caveat: this was localhost, not the deployed URL — **there is no deployed URL yet** (§6).

### 1.3 README / article / demo script — judge can follow them

- `README.md` (798 words): install/run is `open index.html` or `python3 -m http.server`;
  verified both work. Demo scenarios, scoring rules, data sources and $0 cost are all stated.
- `docs/article-en.md`: **1,707 words by `wc -w`** (claimed 1,723 — 16-word discrepancy,
  almost certainly a counting difference; immaterial, and 3.4× the 500-word minimum).
  Well written, specific, honest about weaknesses.
- `docs/demo-script.md`: 525 words total, structured 0:00–2:30. Spoken portion is ~400 words,
  so 2:30 is tight but plausible at a brisk pace; a first-time presenter will more likely
  run ~2:45–3:00. Minor.
- `rentcheck.zip` (11 files) was extracted and diffed against the working files:
  **identical — the zip is current.**

### 1.4 Data honesty — spot-checked against the cited source

README cites Nessoo Report / StreetEasy October 2026 medians: Manhattan 1-bed $4,936,
Brooklyn $3,500, Queens $2,900. Web search confirms all three figures exactly.
`data.js` stores them rounded to $4,900 / $3,500 / $2,900. Small labeling inaccuracy:
README says medians are "rounded to the nearest $10", but $4,936 → $4,900 is rounding to
the nearest $100. The London/Toronto figures were not independently re-checked, but all
medians are labeled in-app as "2026 estimates", with sources listed in the README.
No median is presented as a live quote. Acceptable, with the rounding-label fix noted.

## 2. AI-slop inspection — CLEAN, with one narrative stretch

- Grep for hype phrases (`revolutionary`, `game-changing`, `cutting-edge`, `unleash`,
  `guarantee`, `100% safe`, etc.) across `index.html`, `app.js`, `data.js`, README and docs:
  **zero hits.** No gradients/blur in CSS (flat theme, one accent color). No emoji in app files.
- No fake-AI claim: the app says on screen "Rule-based check, not AI — every point is
  explained", and the scorer really is written rules in `scoreListing`. This honesty is
  a genuine strength.
- Demo data is clearly labeled ("Try a demo listing", "Demo:" header). Mock/seeded data is
  **not** passed off as real: medians are labeled estimates with dated sources.
- One stretch: the article frames the fair-deal score of 95 as a deliberate design choice
  ("a perfect score tells the user nothing… So the fair deal now scores 95"). In the code,
  95 is an artifact of the green-flag cap: score starts at 100, three green flags total
  +15, and the cap code does `score -= (green - 10)`, i.e. 100 − 5 = 95. The outcome is
  good UX and the story is plausible as a post-hoc rationalization, but the mechanism is a
  quirk, not a tuned threshold. Harmless, but a judge reading the code would notice.

## 3. Real defects found (all minor except §6)

1. **Fee parser drops amount-before-keyword fees.** In the hidden-fees demo,
   "plus $150 move-in fee" is not parsed (the regex requires the keyword before the
   amount). Only $1,050 of $1,200 in fees is counted, so the first-month total shows
   $10,950 instead of $11,100, and the flag text lists only 2 of the 3 fees. The demo
   still lands in the right band, so this is a correctness nit, not a demo-breaker.
2. **No currency-mismatch warning.** A London rent pasted in £ against a New York
   neighborhood is compared as if it were $ with no warning. The article itself lists
   this as future work — the builder knows.
3. **Green-flag cap subtracts instead of crediting.** A listing with deductions plus
   three green flags loses 5 extra points versus the same listing with two green flags.
   Inconsistent, small effect (±5 points).
4. **No automated UI test in the repo.** Logic is tested; the DOM wiring (which is where
   this kind of app usually breaks) was only manually eyeballed by the builder. My
   browser check covers it now, but it is not in the repo for regression.
5. **No screen-reader pass** (admitted in `test_log.md`).
6. **No "last updated" date on the median data** (article admits this; medians are an
   Oct/Nov 2026 snapshot and will stale-date by judging time).

## 4. UX / understandability

Strong. A judge understands the product in ~10 seconds: one question, one primary button,
score + verdict + every point explained with its point value, questions to ask, copyable
negotiation message. The result screen is the product — no navigation, no account, no
friction. Desktop and mobile screenshots are clean and readable. Deductions: the visual
design is deliberately plain (flat, single accent color) — professional but unmemorable;
there is no visual hook beyond the score bar, and no way to compare multiple listings
side by side (save/compare is future work).

## 5. Scores (each out of 10)

| # | Category | Score | One-line basis |
|---|----------|-------|----------------|
| 1 | 실행 가능성 (runs & works) | **9** | 17/17 re-run + real Chromium: 0 console errors, all 4 demos render claimed scores, paste-your-own works, 390px no overflow; −1 for undeployed + fee-parser gap |
| 2 | 완성도 (completeness) | **8** | Full flow, tests, docs, current zip; gaps are save/compare, currency guard, UI tests, screen-reader pass |
| 3 | 심사 기준 부합 (judging criteria) | **7** | Usefulness ~9, storytelling ~8, craft ~8, but innovation ~4: static hosting only, zero AWS services — criteria explicitly reward creative Amplify/AWS use |
| 4 | UX / 이해 용이성 | **9** | Judge gets it in 10 seconds; every point explained; clean mobile rendering; −1 for plain, unmemorable visuals |
| 5 | 독창성 (originality) | **6** | Real problem, honest rule-based angle, but rent-vs-median + scam-checklist is a known pattern; differentiation is execution, not concept |
| 6 | 제출 준비도 (submission readiness) | **5** | README ✓, article 1,707 words ✓, demo script ✓, zip ✓, category tag ✓ — but no live URL, no git/GitHub repo, no demo video, no Amplify deployment |
| | **Total** | **44 / 60 (7.3 avg)** | |

### Amplify criteria breakdown (25% each, per `code/amplify-review/REVIEW.md`)

- Technical innovation & originality: **4/10** — fresh-enough idea, but Amplify is used as a
  static file host only. No backend, no Bedrock/GenAI, no data layer, no Auth. This is the
  single biggest judging risk; the sibling review reached the same conclusion.
- Craft & execution: **8/10** — clean responsive UI, reliable locally, tested logic, organized
  repo + README. Loses points for no live URL yet and no automated UI test.
- Usefulness & impact: **9/10** — named user (renter about to wire a deposit), concrete money
  at stake, numbers the user can act on (median comparison, first-month total, negotiation text).
- Creativity & storytelling: **8/10** — article is specific and self-critical (aha moments,
  what-would-change section); demo script is tight and rehearsed-ready. Loses points for the
  95-point narrative stretch (§2) and no recorded video yet.

## 6. Submission readiness — what exists / what is missing

| Item | Status |
|---|---|
| Source code (4 static files + tests + docs) | ✅ present, working, zip current |
| README | ✅ present |
| Article (500+ words) | ✅ present, 1,707 words |
| Demo script (<3 min) | ✅ present, 2:30 planned |
| Demo scenarios (4) | ✅ all verified working in a real browser |
| Category tag | ✅ `#daily-life-enhancement` |
| Public GitHub repo | ❌ **none — not even a git repo in the directory** |
| Live public URL (required during judging) | ❌ **none — never deployed** |
| Amplify deployment / `amplify.yml` / app ID | ❌ none |
| Demo video (<3 min) | ❌ script only, no recording |
| Agent Toolkit Amplify-skill proof | ❌ not in this directory (check submission requirements) |

## 7. Top 3 improvements (in priority order)

1. **Ship the submission gates before anything else: deploy to Amplify, push to a public
   GitHub repo, record the <3-minute demo video.** These are hard requirements — without a
   live URL the entry cannot be judged at all, regardless of quality. The zip is verified
   current, so deployment is a manual-upload job, not a code job. Deadline 2027-01-16 16:59 KST.
2. **Add at least one real AWS-service use to fix the innovation criterion.** Options that
   fit the "no server" ethos: Amplify Gen 2 Data for saved/shared checks, or a Bedrock
   call that summarizes/flags pasted listings (with the rule score kept as the verdict).
   As it stands, "Amplify as a file host" caps the innovation score at ~4/10 against
   entries that use Bedrock, GenAI, or Data.
3. **Fix the parser and scoring quirks:** parse amount-before-keyword fees
   ("$150 move-in fee" is currently dropped — $1,050 counted vs $1,200 stated), add a
   currency-mismatch warning (pasted £ vs USD neighborhood), and make the green-flag cap
   credit up to +10 instead of subtracting the excess (the 95-point "design choice" is
   currently a code artifact). Then add a small automated browser test (Playwright or
   jsdom) so the DOM wiring is regression-tested, not just eyeballed.

## 8. Award probability

**4 / 10.** If submitted complete (live URL + repo + video), this is a credible
top-100 semi-finalist: usefulness and storytelling are genuinely strong and the demo is
judge-proof. Winning (top 10, 2 per category) is unlikely in its current form because the
innovation criterion — 25% of the score — is structurally capped by static-hosting-only,
and the category will contain entries using Bedrock/GenAI and live data. Adding one real
AWS integration plus the missing submission artifacts would raise this to ~5–6/10.
As of this evaluation the entry is **not submittable** (no URL, no repo, no video), so the
effective probability today is 0 until §7 item 1 is done.

## 9. Verdict in one sentence

A genuinely useful, honest, well-tested little tool whose demo survives real-browser
scrutiny and whose weakest points are all fixable before the deadline — but it is currently
undeployed, unrecorded, and unoriginal enough on the AWS axis that it will not win without
the deployment gates and at least one real AWS service added.
