# RentCheck — Phase 2 evaluation-loop fixes (LOOP 1 of ≥3)

- **Date:** 2026-12-11 ~02:00–02:15 KST
- **Basis:** independent evaluation 2026-12-11 — 44/60, 1st of 12
  (`EVALUATION.md`; `~/workspace/hackathons/EVALUATION-2026-12-11.md`)
- **Loop rule (Park, 2026-12-11):** every deliverable gets ≥3 improvement
  loops; each loop evaluates, tries a different idea/approach, and loops
  again if the idea changes. **This file closes loop 1.** Loop 2 is a
  separate instruction from the coordinator — different approaches, not
  a repeat of loop 1.
- **Model rule (Park, 2026-12-11):** all development, planning, docs,
  and competition work uses Astra (GPT-6-Astra) xhigh. Loop 1 was done
  directly by this subagent with no Codex delegation; `~/.codex/config.toml`
  was verified and left untouched (`model = "gpt-6-astra"`,
  `model_reasoning_effort = "xhigh"`). Any Codex CLI handoff in loop 2+
  must use that fixed config as-is.
- **Hard bans kept:** no account creation, no submission, no payment,
  no push, no AWS deploy.

## Loop 1 — what was fixed (defect by defect)

| # | Evaluation defect | Fix | Evidence |
| --- | --- | --- | --- |
| 1 | Fee parser drops amount-before-keyword fees ("$150 move-in fee" missed; $1,050 of $1,200 counted) | `app.js` parser rewritten: amount-first AND keyword-first patterns, span-based dedup so one fee is never counted twice. Amount-first runs first — the first attempt still gave $1,050 because the keyword-first pattern grabbed the second $150 for the application fee; order swap fixed it | Logic tests 4–6 PASS; hidden-fees demo now **$1,200 fees, first-month $11,100** (was $10,950) |
| 2 | AWS services: 0 (Amplify as static host only; innovation ~4/10) | **Amplify Gen 2 Data** added (AppSync + DynamoDB `SavedCheck` model): `amplify/backend.ts`, `amplify/auth/resource.ts`, `amplify/data/resource.ts`; `amplify-client.js` frontend adapter; `amplify.yml` build spec; `package.json` with verified versions (aws-amplify 6.22, @aws-amplify/backend 1.25, backend-cli 1.10, TS 5.9 — checked via `npm view`) | Code complete; **NOT deployed, NOT end-to-end verified** (AWS login blocked — see below). Adapter is opt-in: pre-deploy the page makes zero network calls and shows zero console errors (UI test 7) |
| 3a | No public repo | `git init`, initial commit, `.gitignore` (secrets/keys/.env/node_modules), MIT `LICENSE`, secret scan clean (no AWS keys, PATs, private keys, .env files). Remote set: `https://github.com/jisngprk/amplify-rentcheck` (repo name `amplify-rentcheck`). **Push NOT done** — PAT not provided; Park must create the empty public repo first + provide auth (see Park steps) | `git remote -v` verified; `PHASE2.md` records repo name + remote |
| 3b | No live URL | `docs/DEPLOY.md` written: manual zip deploy (fast path) + full Gen 2 deploy, verify steps, AWS login blocker (§0), cost $0 on free tiers. Live URL still **pending** — Park step (login fix first) | DEPLOY.md; README "Live URL: pending" |
| 3c | Demo video: script only | Script updated to new scores/totals (65/100/65, $11,100, save line). Spoken portion ~420 words / 543 total — 2:30 is tight, expect ~2:45 first-timer pace (evaluation already flagged this). **Recording is a Park step** | `docs/demo-script.md` |
| 3d | Article: claimed 1,723 words, actual 1,707 | Article rewritten where the fix changed the story: scores 10/65/100/65; the "fair deal scores 95 by design" paragraph corrected — 95 was a cap bug (see #5), now fixed; "would do differently" items 1–2 marked done (currency guard, save/compare); "four files" → "four static files at core" + optional backend; cost section updated. **Recounted: 1,864 words** (`wc -w`) | `docs/article-en.md` |
| 4a | Save/compare missing | Implemented: "Save this check" button, saved-checks section (best score first, max 6, remove/clear), localStorage by default, cloud store swaps in with the same interface after deploy. Only the score summary is stored — never the listing text (tested) | Logic tests 16–17, UI test 9 PASS |
| 4b | Currency-mismatch warning missing | Parser detects £/GBP/CAD/USD; scorer adds a 0-point amber flag + a question when the text currency differs from the neighborhood currency. Bare `$` never raises a false warning (USD vs CAD ambiguous) | Logic tests 14–15, UI test 8 PASS |
| 4c | No automated UI test | `tests/test_ui.js` (Playwright Chromium 159, local server): **10/10 PASS** — 4 demos, first-month total, cloud-off, currency warning, save/compare, 390px no-overflow, zero console errors | `node tests/test_ui.js` 10/10 |
| 5 | Green-flag cap subtracts instead of crediting (95-point artifact) | `scoreListing` now credits green flags up to +10 in order; excess flags show +0 with a cap note, so displayed points always sum to the actual credit | Logic test 13 PASS; scores now scam 10, overpriced 65, fair 100, hidden-fees 65 |
| 6 | Rounding label wrong ("nearest $10" vs $4,936→$4,900) + no "last updated" date | README + in-app text now say "rounded for readability"; `DATA_UPDATED = "November 2026"` added to `data.js`, shown in the app ("Last updated: November 2026") | `data.js`, `index.html`, `README.md` |
| — | Test totals | Logic **24/24** (was 17/17), UI **10/10** (new). `npm test` runs both. Full log: `test_log.md` Phase 2 section | `node tests/test_logic.js`, `node tests/test_ui.js` |

## What is still weak (loop 2 handover — do NOT re-do loop 1)

1. **Not deployed, no live URL, no video, no public repo on GitHub yet.**
   All three are Park-gated (AWS login blocked since 2026-12-10 22:19 KST;
   repo needs Park to create it + provide a PAT or `gh auth`). Until the
   URL exists the entry cannot be judged — effective award probability
   is still 0. This is the single biggest remaining risk, unchanged by loop 1.
2. **Backend code is unverified against AWS.** The Gen 2 TypeScript
   follows the documented API (verified via AWS docs search + `npm view`
   versions), but it was NOT type-checked against the installed
   `@aws-amplify/backend` package (a `/tmp` install was still running
   when loop 1 closed — see note below) and NOT deployed. First deploy
   may surface a schema/auth error.
3. **Cloud auth is demo-grade.** `SavedCheck` uses `allow.publicApiKey()`
   (anyone with the app's API key can read/write rows). Acceptable for a
   hackathon demo because rows hold no personal data, but it is the
   obvious loop-2 upgrade: Cognito owner-based rules (`allow.owner()`),
   or a different approach entirely (see loop-2 candidates).
4. **Innovation is still thin.** One Data table for saved checks is the
   minimum credible AWS use. A stronger loop-2 idea: a serverless
   verification function (Lambda) or a Bedrock call that summarizes/flags
   pasted listings while the rule score stays the verdict — the
   evaluation's own suggestion. Do not just add more tables.
5. **UX/visuals still plain.** Flat single-accent design, no visual hook
   beyond the score bar (evaluation: UX 9, −1 for plain visuals).
   Originality still ~6/10: rent-vs-median + scam checklist is a known
   pattern; differentiation is execution.
6. **Data staleness.** Medians are a November 2026 snapshot; by judging
   time (Jan 2027) they are 2 months old. No update process exists yet —
   only the "last updated" label. Loop 2 could add a dated median refresh
   or a fresher source.
7. **Open checks:** screen-reader pass (never done); Agent Toolkit
   Amplify-skill proof (submission requirement unconfirmed — evaluation
   §6 flagged it); demo-script timing (~2:45 realistic vs 2:30 planned);
   bare-`$` USD-vs-CAD ambiguity still unresolvable from the symbol alone.
8. **TypeScript check status at loop-1 close:** a full `tsc --noEmit`
   against the installed `@aws-amplify/backend` package was attempted
   (`npm install typescript@5.9 @aws-amplify/backend@1.25` in
   `/tmp/rc-tscheck`), but the install stayed unfinished after ~14
   minutes (360 packages / 306 MB written, tree still mutating) and was
   stopped. What WAS verified: all three backend files parse cleanly —
   `transpileModule` with TypeScript 5.9.3 reports **SYNTAX OK** for
   `amplify/backend.ts`, `amplify/auth/resource.ts`,
   `amplify/data/resource.ts`. Full type-check against the installed
   package is still pending for loop 2 (retry the install, then
   `tsc --noEmit` on `amplify/`).

## Loop-2 candidates (for the coordinator — different approaches, not repeats)

- **A. Serverless verification (Lambda/Bedrock):** replace "Data-only"
  with a Gen 2 Function that re-scores a pasted listing server-side
  (or a Bedrock summary with the rule score as the verdict). Directly
  attacks the innovation criterion (~4/10 → the evaluation's top lever).
- **B. Owner-auth cloud sync:** keep Data, switch to `allow.owner()` +
  Cognito sign-in, per-user saved checks. Attacks the demo-grade auth
  weakness; costs a sign-in flow the current design deliberately avoids.
- **C. Ship the gates:** deploy + public repo + recorded video. Highest
  value per hour, but Park-gated; loop 2 can prepare everything except
  the Park steps (already done in loop 1 — do not redo).
- **D. Visual/UX pass:** a memorable visual hook (score dial, comparison
  chart) + screen-reader pass. Attacks UX −1 and the plain-visuals note.
- **E. Data freshness:** dated median refresh process or a second source.

## Park direct steps (unchanged — Park only)

| # | Step | Status | Detail |
|---|------|--------|--------|
| 1 | Fix AWS login (`muse-deploy` refused; root password reset or root-account deploy) | ⏳ Blocked since 2026-12-10 22:19 KST | `docs/DEPLOY.md` §0 |
| 2 | Create empty public repo `amplify-rentcheck` on github.com/jisngprk (no web-UI README/license) + provide push auth (PAT `repo` scope, or `gh auth login` on Park's machine) | ⏳ Not done | `docs/DEPLOY.md` §4; remote already set locally |
| 3 | Amplify deploy (manual zip or Gen 2) + verify live URL (4 demos: 10/65/100/65, 390px, zero console errors) | ⏳ Blocked by #1 | `docs/DEPLOY.md` §1–2 |
| 4 | Record demo video with `docs/demo-script.md` (< 3 min) | ⏳ Not done | Script updated in loop 1 |
| 5 | Submit (live URL + repo URL + article + `#daily-life-enhancement`) | ⏳ Not done | Deadline **2027-01-16 16:59 KST** |

## Files changed in loop 1

- `app.js` (parser, green-flag credit, currency guard, save/compare, async store)
- `data.js` (`DATA_UPDATED`)
- `index.html` (save button, saved section, last-updated, footer, `amplify-client.js`)
- `styles.css` (saved list, small button)
- `tests/test_logic.js` (17 → 24), `tests/test_ui.js` (new, 10 checks)
- `amplify/backend.ts`, `amplify/auth/resource.ts`, `amplify/data/resource.ts` (new)
- `amplify-client.js`, `amplify.yml`, `package.json` (new)
- `README.md`, `docs/article-en.md` (1,864 words), `docs/demo-script.md` (543 words), `docs/DEPLOY.md` (new), `test_log.md` (Phase 2 section)
- `LICENSE` (MIT), `.gitignore` (new), `rentcheck.zip` (regenerated — see below)
- `PHASE2-EVAL.md` (this file), `PHASE2.md` (repo/remote record)
