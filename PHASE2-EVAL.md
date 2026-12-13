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

---

# LOOP 2 of ≥3 (2026-12-11 ~02:25–03:05 KST)

- **Rule:** Park (2026-12-11) — every deliverable gets ≥3 improvement
  loops; each loop evaluates, tries a different idea/approach, and loops
  again if the idea changes.
- **Model rule:** all work uses Astra (GPT-6-Astra) xhigh. Codex CLI was
  tried: `codex --version` works (0.164.0-alpha.9, model gpt-6-astra,
  reasoning effort xhigh per `~/.codex/config.toml`, untouched), but
  **code mode is unavailable** — `codex-code-mode-host` is missing
  (`/opt/hatch-image/bin/codex-code-mode-host` does not exist), so Codex
  runs in a read-only sandbox and cannot read or edit files. It was used
  for one pasted-code review (below); all file work in loop 2 was done
  directly by this subagent. Same failure as reported by other agents.
- **Hard bans kept:** no account creation, no submission, no payment,
  no push, no AWS deploy. No commits made in loop 2 (loop-1 local
  commits still unpushed; placeholder identity unchanged).

## Loop 1 — evaluation (what improved, what was still weakest)

Loop 1 closed the evaluation's concrete defects: fee parser ($1,200 /
$11,100), save/compare, currency guard, green-flag credit, UI tests
10/10, article recount. What it did NOT change: the entry was still
undeployed with no live URL, no public repo, no video (all Park-gated);
the backend was code-complete but **never type-checked** (install
stalled); auth was demo-grade (`allow.publicApiKey()`); innovation was
still "one Data table" (~4/10); visuals were plain; medians were an
unrefreshed November snapshot. Weakest item overall: **submission
gates** (effective award probability still 0 without a URL) — unchanged
by any code loop, Park-gated. Weakest *code* item: **unverified backend
+ demo-grade auth + thin innovation**, which is what loop 2 attacked.

## Loop 2 — what was tried (different approaches, not repeats)

| # | Handover item | Approach tried | Result |
| --- | --- | --- | --- |
| 0 | `tsc --noEmit` first | **Root-caused the stall instead of retrying blindly:** /tmp was 100% full (512 MB tmpfs). Moved the sandbox to `~/workspace/.tscheck-sandbox` (home disk). Full install (TS 5.9.3, backend 1.25.1, bedrock-runtime 3.1188.0, @types/node 24.19.5, aws-cdk-lib 2.278.0 — 581 pkgs, ~21 min, the CDK tree is slow, not stalled). First run: 1 error only (`process` needs @types/node — added to devDeps). Re-run: **0 errors** | ✅ Closed. `npm run backend:typecheck` |
| A | Serverless verification (innovation) | **New idea — second opinion, not more tables:** Gen 2 Function `verify-listing` (Lambda) exposed as a `verifyListing` GraphQL query. Handler re-scores pasted text server-side with a ported scorer (`scoring.ts`, same rules/thresholds) and returns the verdict; the browser score is the verdict, the line only reports agree/disagree. **Bedrock is a lazy, env-gated branch:** summary only when `BEDROCK_MODEL_ID` is set, failure never fails the query, off by default ($0). IAM grant (`bedrock:InvokeModel`, foundation-model ARNs only) is in `amplify/backend.ts` — added after Codex flagged the missing permission. No keys needed to deploy or run the rule path | ✅ Code complete, parity-tested (5/5), tsc-clean. NOT deploy-verified (Park-gated) |
| B | Owner-based cloud sync (auth) | **Switched, not added alongside:** `SavedCheck` is now `allow.owner()` only (publicApiKey rule removed); default auth mode `userPool`, apiKey kept only for the stateless verify query. Frontend: `RentCheckAuth` (sign in/up/confirm/out, all fail-closed) + sign-in panel in the saved-checks section, shown only after the cloud activates. Trade-off recorded: sign-in friction vs privacy — the check itself still needs no account; localStorage remains the default | ✅ Code complete, tsc-clean. NOT end-to-end verified (Park-gated) |
| C | Deploy gates | **Prepared, not executed (Park-gated):** DEPLOY.md updated for the new backend — Gen 2 deploy now provisions Auth + Data + Lambda; new verify steps (§2 steps 5–6: sign-in round-trip, server-agree check); Bedrock opt-in §2b (model access + env var; IAM already in code); checklist adds cloud-sync verification; zip command updated (tsconfig.json + new files). README + article + demo script updated to match | ✅ Docs current. Deploy/repo/video still Park steps |
| D | Visual / screen-reader pass | **Score dial as the visual hook + semantics, not a redesign:** SVG semicircle gauge (score number inside, verdict-colored arc) replaces the plain big number; score bar is now `role="progressbar"` with `aria-valuenow`; dial has `role="img"` + aria-label ("Score 65 out of 100 — Check carefully"); skip link to the check panel; `:focus-visible` outlines; `#scoreNumber` kept as a hidden hook for the existing tests. Real screen-reader run (NVDA/VoiceOver) NOT done — markup pass only, recorded honestly | ✅ Implemented, UI tests 12/12. AT run still open |
| E | Median freshness | **Checked, deliberately did NOT change:** November 2026 figures cross-checked against 3 newer sources (StreetEasy Nov via Roomrs/Buzzedin, RentReboot Nov, EasyRental Dec MTD). Manhattan 1-bed: $4,750–$5,100 across sources; stored $4,900 sits inside the range. No like-for-like November figure exists for the other 13 neighborhoods (figures measure different things). Changing one city on one source would make the table *less* consistent. Recorded in `docs/DATA-REFRESH.md` with a 4-step refresh process for loop 3 | ✅ No-change decision documented; snapshot date stays honest |

## Idea change record (for loop 3)

- **Changed in loop 2:** "Amplify as Data-only" → **"Data + Function + owner Auth"**: the backend is now three services, and the product story is "browser score + server second opinion", with Bedrock as an optional explainer that never votes. The article, README, DEPLOY.md and demo script were all updated to this story (article 1,864 → 2,030 words).
- **Changed in loop 2:** cloud sync is now **opt-in with sign-in** instead of anonymous-by-API-key. The "no account" promise now applies to the check, not to sync — the deploy guide and in-app copy say so explicitly.
- **Not changed:** medians (E decision above); demo scores (10/65/100/65 — parity test locks them); the no-deploy / no-push bans; the Park-gated submission steps.

## Test evidence (loop 2)

- `tsc --noEmit -p tsconfig.json`: **0 errors** (6 backend files; versions above).
- Logic **24/24** (unchanged, no scorer changes) + server-parity **5/5** (new — Lambda scorer agrees with browser scorer on all 4 demos + empty input) + UI **12/12** (was 10/10; +dial semantics, +auth/server hidden pre-deploy). Total **41 checks, all pass**. Full log: `test_log.md` (Loop 2 section).
- Codex review (Astra xhigh, pasted code — file access blocked): **NO ISSUES FOUND** in the 5 API patterns; 2 warnings, both addressed (SDK availability → tsc; InvokeModel permission → `backend.ts` grant).
- `node --check` on data.js / app.js / amplify-client.js: pass.
- Article **2,030 words**, demo script **562 words** (`wc -w`).
- `rentcheck.zip` regenerated (32 files).

## What is still weak (loop 3 handover — do NOT re-do loop 2)

1. **Not deployed, no live URL, no video, no public repo.** Unchanged —
   still the single biggest risk and still Park-gated (AWS login blocked
   since 2026-12-10 22:19 KST; repo needs Park to create it + push auth).
   Loop 2 prepared everything except the Park steps.
2. **Backend never run against AWS.** tsc-clean and parity-tested, but
   the first deploy may still surface a runtime/schema error (e.g.
   `amplify_outputs.json` shape, import-map wiring for
   `aws-amplify/auth`, Cognito email delivery). Loop 3's first job after
   any deploy: run DEPLOY.md §2 steps 5–6 and fix what breaks.
3. **Bedrock summary never exercised.** Inert without deploy +
   BEDROCK_MODEL_ID + model access. If Park enables it, verify the
   summary actually appears and never contradicts the rule verdict.
4. **No real screen-reader run.** Markup pass done; NVDA/VoiceOver run
   still open (needs a human + browser, Park step or loop 3 with a
   screen-reader tool if one exists).
5. **Medians age.** November 2026 snapshot; by judging (Jan 2027) it is
   2 months old. Loop 3: re-run the DATA-REFRESH.md process when
   December data publishes (early January) — change only on two-source
   agreement, then re-verify demo scores.
6. **Open checks:** Agent Toolkit Amplify-skill proof (submission
   requirement unconfirmed); demo-script timing (~2:45 realistic vs
   2:30 planned); bare-`$` USD-vs-CAD ambiguity (unresolvable from the
   symbol alone).
7. **Codex CLI still crippled in this VM** (code mode unavailable,
   read-only sandbox). Loop 3 can use it for pasted-code review only,
   not file work, unless the host binary is installed.

## Loop-3 candidates (for the coordinator)

- **Ship the gates first if Park unblocks login:** deploy + repo + video
  — highest value per hour, still the bottleneck.
- **Post-deploy hardening:** run DEPLOY.md §2 steps 5–6, fix deploy
  errors, verify Bedrock summary, verify sign-in round-trip.
- **Freshness + polish:** December median refresh (DATA-REFRESH.md
  process); real screen-reader run; demo-script timing trim to fit 2:30.
- **Do NOT:** add more tables, redesign the UI, or change medians on a
  single source.

## Park direct steps (unchanged — Park only)

| # | Step | Status | Detail |
|---|------|--------|--------|
| 1 | Fix AWS login (`muse-deploy` refused; root password reset or root-account deploy) | ⏳ Blocked since 2026-12-10 22:19 KST | `docs/DEPLOY.md` §0 |
| 2 | Create empty public repo `amplify-rentcheck` on github.com/jisngprk (no web-UI README/license) + provide push auth (PAT `repo` scope, or `gh auth login` on Park's machine) | ⏳ Not done | `docs/DEPLOY.md` §4; remote already set locally; loop-2 commits NOT made — loop-2 files are uncommitted working-tree changes, commit + push together after Park creates the repo |
| 3 | Amplify deploy (manual zip or Gen 2) + verify live URL (4 demos: 10/65/100/65, dial matches, 390px, zero console errors) + DEPLOY.md §2 steps 5–6 (sign-in round-trip, server re-check agrees) | ⏳ Blocked by #1 | `docs/DEPLOY.md` §1–2 |
| 4 | Record demo video with `docs/demo-script.md` (< 3 min) | ⏳ Not done | Script updated in loop 2 (562 words, server re-check line in close) |
| 5 | (Optional) Enable Bedrock summary: model access in Bedrock console + set `BEDROCK_MODEL_ID` env var in Amplify console, redeploy | ⏳ Not done, optional | `docs/DEPLOY.md` §2b; IAM grant already in code |
| 6 | Submit (live URL + repo URL + article + `#daily-life-enhancement`) | ⏳ Not done | Deadline **2027-01-16 16:59 KST** |

## Files changed in loop 2

- `amplify/backend.ts` (Function added, Bedrock IAM grant), `amplify/data/resource.ts` (owner auth + verifyListing query + VerifyResult type), `amplify/auth/resource.ts` (comment: sign-in now required for sync)
- `amplify/functions/verify-listing/` (new: `resource.ts`, `handler.ts`, `scoring.ts`, `package.json`)
- `amplify-client.js` (store.verify() + RentCheckAuth sign in/up/confirm/out)
- `app.js` (score dial render, progressbar value, server re-check line, auth panel wiring)
- `index.html` (skip link, score-dial SVG, progressbar semantics, auth panel, server-check line)
- `styles.css` (dial, skip link, focus-visible, auth panel)
- `tests/test_server_parity.js` (new, 5 checks), `tests/test_ui.js` (10 → 12 checks)
- `package.json` (bedrock-runtime, aws-cdk-lib, @types/node devDeps; `backend:typecheck`, `test:parity` scripts), `tsconfig.json` (new)
- `README.md`, `docs/article-en.md` (2,030 words), `docs/demo-script.md` (562 words), `docs/DEPLOY.md` (§2 steps 5–6, §2b Bedrock, checklist), `docs/DATA-REFRESH.md` (new), `test_log.md` (Loop 2 section)
- `rentcheck.zip` (regenerated, 32 files)
- `PHASE2-EVAL.md` (this LOOP 2 section), `PHASE2.md` (unchanged)
- NOT in the repo (kept out deliberately): `~/workspace/.tscheck-sandbox/` (tsc sandbox: typescript 5.9.3, backend 1.25.1, bedrock-runtime 3.1188.0, @types/node 24.19.5, aws-cdk-lib 2.278.0 — reuse for loop 3's `tsc` runs; do not commit)

---

# LOOP 3 of ≥3 (2026-12-11 ~03:05–03:35 KST)

- **Rule:** Park (2026-12-11) — every deliverable gets ≥3 improvement
  loops; each loop evaluates, tries a different idea/approach, and loops
  again if the idea changes.
- **Model rule:** all work uses Astra (GPT-6-Astra) xhigh. Codex CLI was
  tried again: `codex --version` works (0.164.0-alpha.9), but code mode
  is still unavailable — `codex-code-mode-host` missing
  (`/opt/hatch-image/bin/codex-code-mode-host` does not exist), same
  failure as loops 1–2 and other agents. Two workarounds were needed
  this loop: bare `codex exec "prompt"` hangs reading stdin, and
  `codex exec -` (stdin prompt) refuses with "Not inside a trusted
  directory" — it only ran with `--skip-git-repo-check`. It was used
  for one pasted-code review (below); all file work was done directly
  by this subagent. `~/.codex/config.toml` untouched (gpt-6-astra,
  xhigh).
- **Hard bans kept:** no account creation, no submission, no payment,
  no push, no AWS deploy. No commits made in loop 3 (loop-1 local
  commits still unpushed; placeholder identity unchanged).

## Loop 2 — evaluation (what improved, what was still weakest)

Loop 2 closed the backend-verification gap (`tsc` 0 errors after
root-causing the /tmp-full stall), added the Lambda second opinion
(`verifyListing` + lazy Bedrock branch) and owner-based cloud sync,
and shipped the score dial + semantics. What it did NOT change: the
entry was still undeployed with no live URL, no public repo, no video
(all Park-gated); the backend had never run against AWS; the Bedrock
summary had never been exercised; no real screen-reader run had been
done (markup pass only); medians were still the November snapshot.
Weakest item overall: **submission gates** (effective award
probability still 0 without a URL) — unchanged by any code loop,
Park-gated. Weakest *verifiable* item: **accessibility was
markup-only** (never executed) and **DEPLOY.md §2 had never been
audited against the code it describes** — which is what loop 3
attacked.

## Loop 3 — what was tried (different approaches, not repeats)

| # | Handover item | Approach tried | Result |
| --- | --- | --- | --- |
| 1 | December median re-verification | **Second, deeper pass — neighborhood level, not city anchors:** 5+ sources per city family, incl. London/Toronto neighborhood figures loop 2 lacked (Dwellio, RentReboot London, GaffFinder, liv.rent Dec, Rentumo, Nessoo Dec 1–10, Avenue Dec 10). December data is still partial-month everywhere, so this was a re-verification, not a refresh | ✅ NO CHANGE, documented in `docs/DATA-REFRESH.md`. Manhattan $4,750–$5,395 across sources; like-for-like pair (Buzzedin $4,975 / EasyRental $4,750) midpoint ~$4,860 ≈ stored $4,900. Toronto liv.rent Dec within ~3% of all three stored values; Islington matches Dwellio exactly (£2,200). Camden weakest (asking sources spread £2,200–£2,550). Snapshot date stays honestly November 2026; next real refresh point early Jan 2027 |
| 2 | Real screen-reader execution | **Different approach — automated audit as the executable proxy, since no AT runs on this VM:** checked for Orca/NVDA/VoiceOver/espeak/pa11y/lighthouse/axe — none installed. Installed axe-core 4.11 and wrote `tests/test_a11y.js` (Playwright + axe-core, WCAG 2.1 AA + best-practice) auditing 6 page states + a keyboard check. The audit found 2 real defects (below). A real AT run is still impossible here, so the manual NVDA/VoiceOver procedure + pass/fail checklist is now documented in `docs/SCREEN-READER.md` for the Park step | ✅ 8/8 pass, zero critical/serious (and zero moderate/minor) in the final run. Real AT run still open — Park step, procedure ready |
| 2a | a11y defect 1 | Empty saved list rendered `<p class="hint">` directly inside `<ul id="savedList">` — invalid HTML, axe `list` rule (serious). Fixed to `<li class="hint">` + `.saved-list li.hint { border-bottom: none; }` | ✅ Fixed, re-audit clean |
| 2b | a11y defect 2 | Skip link did not move focus: `#checkPanel` had no `tabindex`, so Enter scrolled but left focus at the top. Fixed with `tabindex="-1"` on the section | ✅ Fixed, keyboard check passes. Codex review (Astra xhigh, pasted code): **NO ISSUES** |
| 3 | DEPLOY.md §2 final check (incl. Bedrock) | **Audited the guide against the code instead of re-reading it:** checked every §2 step 4 claim against `amplify-client.js` imports, and every §2b claim against `handler.ts` + `app.js`. Found a deploy-blocker-grade doc bug: step 4 listed only two import-map specifiers, but the code imports three (`aws-amplify/data` was missing) — cloud sync would have silently stayed off after deploy. Fixed with all three specifiers + copy-paste esm.sh import map pinned to 6.22.0 (all three URLs verified to resolve 2026-12-11) + bundling alternative. §2b verified line-by-line (env var → lazy import → ConverseCommand → `aiSummary` appended; failure → null, verdict stands); added the "summary contradicting the verdict is a Bedrock defect" rule | ✅ Docs fixed + final-check note added to §2. Steps 5–6 and §2b step 3 still unverified against a live backend (Park-gated) |

## Idea change record (for loop 4 / the coordinator)

- **Changed in loop 3:** accessibility went from "markup pass, trust
  me" to **"executable audit in the repo"** — `tests/test_a11y.js`
  is now part of `npm test`, so every future change is checked
  against axe on 6 page states. The manual screen-reader run is now
  a documented procedure (`docs/SCREEN-READER.md`), not an open
  question.
- **Changed in loop 3:** the deploy guide is now **audited against
  the code** (import map covers exactly the specifiers the client
  imports; Bedrock steps trace to handler fields). The import-map fix
  is the kind of bug that only shows up on first deploy — catching
  it now is the loop's highest-value catch.
- **Not changed:** medians (two consecutive no-change decisions);
  demo scores (10/65/100/65); the no-deploy / no-push bans; the
  Park-gated submission steps; article/demo script word counts.

## Test evidence (loop 3)

- Full suite **49/49**: logic **24/24** + server-parity **5/5** + UI
  **12/12** + a11y **8/8** (new). `npm test` now runs all four.
- `tsc --noEmit`: **0 errors** (6 backend files). Caution: the first
  loop-3 run used the sandbox's stale loop-2 copy of `amplify/` —
  re-synced (`diff -r` clean) and re-ran; the valid run lists all 6
  current files. Future loops must re-sync the sandbox before
  typechecking.
- `node --check` on data.js / app.js / amplify-client.js: pass.
- Codex review (Astra xhigh, pasted code, `--skip-git-repo-check`):
  **NO ISSUES** for both a11y fixes.
- Article **2,030 words**, demo script **562 words** (unchanged).
- `rentcheck.zip` regenerated (37 files, was 32).

## What is still weak (loop 4 handover / Park steps — do NOT re-do loop 3)

1. **Not deployed, no live URL, no video, no public repo.** Unchanged —
   still the single biggest risk and still Park-gated (AWS login blocked
   since 2026-12-10 22:19 KST; repo needs Park to create it + push auth).
   Loop 3 prepared everything except the Park steps, and fixed one
   bug that would have bitten the first deploy.
2. **Backend never run against AWS; Bedrock summary never exercised.**
   tsc-clean, parity-tested, and now doc-audited, but the first deploy
   may still surface a runtime/schema error. First job after any
   deploy: DEPLOY.md §2 steps 5–6, then §2b step 3.
3. **No real screen-reader run.** Automated audit passes; NVDA/VoiceOver
   run still open — procedure is in `docs/SCREEN-READER.md` (Park step,
   ~20 min, on the live URL).
4. **Medians age.** November 2026 snapshot, re-verified twice. Next real
   refresh point: early January 2027, when complete December reports
   publish (RentReboot January edition, Zumper December report, Nessoo
   final December) — still gated on the two-source rule.
5. **Open checks:** Agent Toolkit Amplify-skill proof (submission
   requirement unconfirmed); demo-script timing (~2:45 realistic vs
   2:30 planned); bare-`$` USD-vs-CAD ambiguity (unresolvable from the
   symbol alone).

## Loop-4 candidates (for the coordinator)

- **Ship the gates first if Park unblocks login:** deploy + repo + video
  — highest value per hour, still the bottleneck. On first deploy,
  watch for the import-map wiring (now documented) and run §2 steps 5–6.
- **Post-deploy hardening:** run the screen-reader procedure on the live
  URL; verify the Bedrock summary; verify the sign-in round-trip.
- **January median refresh:** re-run the DATA-REFRESH.md process when
  complete December data publishes; change only on two-source agreement.
- **Do NOT:** add more tables, redesign the UI, or change medians on a
  single source — two loops have now confirmed the snapshot.

## Park direct steps (unchanged — Park only)

| # | Step | Status | Detail |
|---|------|--------|--------|
| 1 | Fix AWS login (`muse-deploy` refused; root password reset or root-account deploy) | ⏳ Blocked since 2026-12-10 22:19 KST | `docs/DEPLOY.md` §0 |
| 2 | Create empty public repo `amplify-rentcheck` on github.com/jisngprk (no web-UI README/license) + provide push auth (PAT `repo` scope, or `gh auth login` on Park's machine) | ⏳ Not done | `docs/DEPLOY.md` §4; remote already set locally; loop-2/3 files are uncommitted working-tree changes, commit + push together after Park creates the repo |
| 3 | Amplify deploy (manual zip or Gen 2) + verify live URL (4 demos: 10/65/100/65, dial matches, 390px, zero console errors) + DEPLOY.md §2 steps 5–6 (sign-in round-trip, server re-check agrees) — note the import map must cover all three specifiers (fixed in loop 3) | ⏳ Blocked by #1 | `docs/DEPLOY.md` §1–2 |
| 4 | Record demo video with `docs/demo-script.md` (< 3 min) | ⏳ Not done | Script 562 words, server re-check line in close |
| 5 | (Optional) Enable Bedrock summary: model access in Bedrock console + set `BEDROCK_MODEL_ID` env var in Amplify console, redeploy; verify per §2b step 3 | ⏳ Not done, optional | `docs/DEPLOY.md` §2b; IAM grant already in code |
| 6 | Screen-reader run on the live URL (NVDA or VoiceOver, ~20 min) | ⏳ Not done | `docs/SCREEN-READER.md` checklist; record result there + PHASE2-EVAL.md |
| 7 | Submit (live URL + repo URL + article + `#daily-life-enhancement`) | ⏳ Not done | Deadline **2027-01-16 16:59 KST** |

## Files changed in loop 3

- `app.js` (saved-list empty state `<p>` → `<li>`)
- `index.html` (`tabindex="-1"` on `#checkPanel`)
- `styles.css` (`.saved-list li.hint` no border)
- `tests/test_a11y.js` (new, 8 checks), `package.json` (axe-core 4.11 devDep, `test:a11y` script, a11y in `npm test`)
- `README.md` (re-verified 2026-12-11 line), `docs/DATA-REFRESH.md` (December loop-3 entry), `docs/SCREEN-READER.md` (new), `docs/DEPLOY.md` (§2 step 4 import-map fix, §2b contradiction rule, loop-3 final-check note), `test_log.md` (Loop 3 section)
- `rentcheck.zip` (regenerated, 37 files)
- `PHASE2-EVAL.md` (this LOOP 3 section)
- NOT in the repo (kept out deliberately): `~/workspace/.tscheck-sandbox/` (re-synced to current `amplify/` in loop 3 — re-sync again before any future `tsc` run; do not commit), `/tmp/rc-a11y/` (axe-core install used by `test_a11y.js` fallback; `npm install` in the repo provides it instead)
