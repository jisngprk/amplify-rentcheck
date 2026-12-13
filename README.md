# RentCheck — Is this rental listing a fair deal or a trap?

**Category:** #daily-life-enhancement
**Hackathon:** AWS Amplify "Amplify Your Ideas"
**Live URL:** *(pending Amplify deploy — see docs/DEPLOY.md)*
**Repo:** *(pending push to https://github.com/jisngprk/amplify-rentcheck — Park step, see docs/DEPLOY.md §4)*

RentCheck is a static web app for a renter who found a listing online and has
about ten minutes to decide whether to wire a deposit. Paste the listing (or
fill in a short form) and get a plain 0–100 Fairness Score with a verdict —
**Fair deal / Check carefully / Likely scam — walk away** — plus every point
explained, a checklist of questions to ask the landlord, and a copy-ready
negotiation message for overpriced listings. Checks can be saved and
compared side by side, on the device or — once the Amplify backend is
deployed — in the cloud.

**Rule-based check, not AI.** The score comes from written rules anyone can
read in `app.js` (function `scoreListing`). No model, no account, and the
check itself makes no network call. Nothing you paste leaves the browser.

## What it checks

1. **Rent vs. neighborhood median** — seeded 2026 estimates for 14
   neighborhoods in New York, San Francisco, Los Angeles, London and Toronto.
   Within ±10% of the bedroom-adjusted median is fair; 10–30% over is pricey;
   more than 30% over, or more than 40% below, is a red flag.
2. **Deposit vs. local norms** — about one month of rent is the usual norm;
   more than 1 month is flagged, more than 2 months is a red flag.
3. **Scam red flags** — no in-person viewing, wire transfer / gift card /
   crypto payment requested, price far below median, no photos, pressure
   tactics ("decide today", "other applicants waiting"), landlord "abroad"
   story.
4. **Green flags** — viewing offered, written lease mentioned, verifiable
   landlord (up to +10 points).
5. **Hidden costs** — first-month total (rent + deposit + fees) computed from
   the inputs and shown in the result.
6. **Currency guard** — a listing pasted in £ against a $ neighborhood (or
   CAD text against a USD neighborhood) raises a warning instead of being
   compared as if the currencies matched. A bare `$` is ambiguous (USD or
   CAD), so it never raises a false warning.
7. **Save & compare** — save a check's score summary and compare flats
   side by side, best score first (max 6). Saved on the device by
   default; once the Amplify Data backend is deployed, the same store
   syncs to the cloud (see "AWS services" below). Only the score
   summary is stored — never the listing text.

The parser extracts rent, deposit, bedrooms, square feet, fees, photo count,
payment method and viewing status from pasted text (regular expressions);
anything it cannot find falls back to the form.

## Demo scenarios (one click each)

1. **Too good to be true** — $900 2-bed in Manhattan, wire transfer,
   landlord abroad. Scores **10/100 — Likely scam**.
2. **Overpriced but real** — $3,400 1-bed in Silver Lake (35%+ over median),
   1.5-month deposit, $400 admin fee. Scores **65/100 — Check carefully**.
3. **Fair deal** — $2,100 1-bed in Downtown Toronto, near median, viewing
   offered, written lease. Scores **100/100 — Fair deal**.
4. **Hidden-fees trap** — low rent, $7,000 deposit, $1,200 in fees.
   Scores **65/100 — Check carefully**, with a fee flag and a
   first-month total of **$11,100**.

## How to run

No build step, no server needed:

```bash
# Option 1 — open the file directly
open index.html

# Option 2 — serve locally (any static server works)
python3 -m http.server 8000
# then visit http://localhost:8000
```

Works offline. The only files loaded are `index.html`, `styles.css`,
`data.js` and `app.js`. There are zero dependencies and zero runtime
network requests.

## Tests

```bash
node --check data.js && node --check app.js && node --check amplify-client.js
node tests/test_logic.js         # 24 assertions: parser, all 4 scenario verdicts, edge cases
node tests/test_server_parity.js # 5 checks: Lambda scorer agrees with the browser scorer
node tests/test_ui.js            # 12 checks in real headless Chromium: 4 demos, currency
                                 # warning, save/compare, score dial, 390px overflow,
                                 # zero console errors, auth panel hidden pre-deploy
npm test                         # all three suites
npm run backend:typecheck        # tsc --noEmit on amplify/ (needs npm install first)
```

Results are recorded in `test_log.md`. All 24 logic tests, all 5
server-parity tests and all 12 UI tests pass. The UI suite needs the
Playwright Chromium used by the evaluation (no install step in this
repo — see tests/test_ui.js). The parity suite needs TypeScript
(`npm install`, or the sandbox path in tests/test_server_parity.js).

## AWS services

Three real AWS services, all in `amplify/` (Gen 2):

- **Data** (AppSync GraphQL API + DynamoDB table `SavedCheck`) —
  `amplify/data/resource.ts`. Saved checks are **owner-scoped**
  (`allow.owner()`): each user's saved checks belong to that user only.
  Only the score summary is stored — never the listing text.
- **Auth** (Cognito email sign-in) — `amplify/auth/resource.ts`.
  Sign-in is required for cloud sync only; the check itself needs no
  account. Frontend: `amplify-client.js` (`RentCheckAuth`: sign in /
  sign up / confirm / sign out, all fail-closed when the cloud is off).
- **Function** (Lambda) — `amplify/functions/verify-listing/`. The
  `verifyListing` GraphQL query re-scores a pasted listing server-side
  with the same rules as the browser (`scoring.ts`, parity-tested) and
  reports whether it agrees; the browser score is the verdict. An
  optional Bedrock summary runs only when `BEDROCK_MODEL_ID` is set
  (see docs/DEPLOY.md §2b) and never changes the score.
- `amplify-client.js` — frontend adapter. Activates only after deploy
  (see docs/DEPLOY.md §2 step 4); until then the app uses localStorage
  and makes zero network calls.
- `amplify.yml` — Amplify Hosting build spec (Gen 2 pipeline deploy).

**Not deployed yet** — the AWS login is blocked (see docs/DEPLOY.md
§0). No `amplify_outputs.json` in this repo.

## Deploy

See [docs/DEPLOY.md](docs/DEPLOY.md) — manual zip deploy (fast path)
or full Gen 2 deploy (backend + cloud sync). Deadline:
**2027-01-16 16:59 KST**.

## Data sources and estimates disclaimer

Neighborhood medians are **2026 estimates from public listings data** —
median asking rents for 1-bedroom homes, rounded for readability. Last
updated: **November 2026** (re-verified 2026-12-11 against December
2026 sources — no change; see docs/DATA-REFRESH.md). They are a
comparison point, not a quote for any single home.

- **New York:** StreetEasy median asking rents, October 2026, via Nessoo
  Report — Manhattan 1-bed $4,936; Brooklyn $3,500; Queens $2,900.
  (nessooreport.com, "Average rent in NYC in 2026")
- **San Francisco / Los Angeles:** Zumper National Rent Report, November
  2026 — San Francisco 1-bed $4,410; Los Angeles 1-bed $2,300 — plus
  neighborhood figures (Mission District ~$3,850; Santa Monica ~$2,800;
  Silver Lake ~$2,500; Koreatown ~$1,800) from 2026 cost-of-living
  round-ups. Neighborhood figures are estimates, not Zumper medians.
- **London:** ONS Price Index of Private Rents, October 2026 — Camden
  1-bed £2,069; Hackney £2,015; Islington £2,196.
- **Toronto:** liv.rent Ontario rent report, November 2026 (average asking
  rent, unfurnished 1-bed) — Downtown Toronto $2,021; North York $1,996;
  Scarborough $1,910 — and MLS median asking rents via MNSKey (Toronto
  1-bed $2,299).

Medians move every month and vary by building, floor, condition and what is
included. The app says this on screen ("About the numbers") and treats the
median as a starting check, not a verdict on its own. Bedroom adjustment:
studio 0.85x, 1-bed 1.0x, 2-bed 1.35x, 3-bed 1.7x of the 1-bed median.

## Cost to run

**$0 for the core app.** Static files only. No backend, no database, no
third-party service, no API key. Hosting on Amplify Hosting (or any
static host) is the only cost, and the free tier covers a site of this
size. The optional Amplify backend (Data + Auth + verify Lambda) also
fits its free tier at demo scale; expected cost $0 during judging.
The optional Bedrock summary is off by default and costs nothing until
it is turned on.

## Files

| File | What it is |
| --- | --- |
| `index.html` | Page structure, form, result area, saved-checks section |
| `styles.css` | Flat light theme, responsive to 390px |
| `data.js` | Neighborhood medians, demo scenarios, rules |
| `app.js` | Parser, scorer, rendering, questions, negotiation message, save/compare |
| `amplify-client.js` | Optional cloud store (Amplify Data) — off until deployed |
| `amplify/` | Gen 2 backend: `backend.ts`, `auth/resource.ts`, `data/resource.ts`, `functions/verify-listing/` (Lambda scorer + optional Bedrock summary) |
| `amplify.yml` | Amplify Hosting build spec (Gen 2 pipeline deploy) |
| `package.json` | Test scripts + Amplify dependency versions (not installed in repo) |
| `tsconfig.json` | `tsc --noEmit` config for `amplify/` |
| `tests/test_logic.js` | Node logic tests (24 assertions) |
| `tests/test_server_parity.js` | Lambda-vs-browser scorer parity tests (5 checks) |
| `tests/test_ui.js` | Playwright UI tests (12 checks, real Chromium) |
| `test_log.md` | Test results |
| `docs/article-en.md` | Write-up (500+ words, actual count in test_log.md) |
| `docs/demo-script.md` | Under-3-minute demo script |
| `docs/DEPLOY.md` | Deploy guide + Park steps (login blocker, repo, video, submission) |
| `docs/DATA-REFRESH.md` | Median cross-check log + refresh process |
| `LICENSE` | MIT |
| `.gitignore` | Excludes secrets, keys, `.env`, `node_modules`, build output |
