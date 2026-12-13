# RentCheck — deploy guide (Amplify)

Status: **NOT deployed yet.** No live URL, no `amplify_outputs.json`.
This guide is the complete Park-side checklist. Estimated Park time:
~30 minutes for the manual deploy, ~1 hour for the full Gen 2 deploy
(including the AWS login fix below).

## 0. Blocker: AWS login (Park step, do first)

The saved `muse-deploy` IAM login is repeatedly refused (last seen
2026-12-10 22:19 KST) and cannot create Amplify apps. Until that is
fixed, no deploy can run. Park options:

- **Option A (recommended):** in the AWS root account, reset the
  `muse-deploy` password / check the IAM user is still active, then
  retry the Amplify console login.
- **Option B:** deploy from the root account directly (Park logs in
  with the root account in the browser and follows §1 or §2 below).

Do not create a new AWS account for this — the hackathon entry must be
under an account Park controls. No agent deploys on Park's behalf
without the login working.

## 1. Fast path: manual zip deploy (static site only, no backend)

Use this if the login is fixed but time is short. The app works fully
without the backend — save/compare stays on the device.

1. In the Amplify console: **Create app → Deploy without Git** (manual deploy).
2. App name: `rentcheck`. Upload `rentcheck.zip` from this directory
   (regenerate it first if any file changed:
   `zip -r rentcheck.zip index.html styles.css data.js app.js amplify-client.js README.md test_log.md LICENSE amplify.yml package.json tsconfig.json tests docs amplify`).
3. Wait for the deploy to finish; copy the default domain, e.g.
   `https://main.d1234567890.amplifyapp.com`.
4. Verify: open the URL, click all 4 demo scenarios (expect 10 / 65 /
   100 / 65), check the score dial shows the same number, check at
   390px width, confirm zero console errors.
5. Record the URL in `README.md` (Live URL line) and in the hackathon
   submission form. The URL must stay live during judging.

## 2. Full path: Gen 2 deploy (static site + Amplify Data backend)

Use this to turn on cloud sync for saved checks (AppSync + DynamoDB).
Requires the repo pushed to GitHub first (see §4) OR a manual deploy
with the backend attached — GitHub is the supported route.

1. Push this repo to `https://github.com/jisngprk/amplify-rentcheck`
   (Park step — PAT not yet provided; see §4).
2. In the Amplify console: **Create app → GitHub**, pick the repo,
   branch `main`. Amplify detects `amplify.yml` and runs
   `npx ampx pipeline-deploy`, which provisions Cognito Auth +
   AppSync + DynamoDB + the verify-listing Lambda and writes
   `amplify_outputs.json`.
3. After the first successful deploy, confirm `amplify_outputs.json`
   is served at the site root (open
   `https://<your-domain>/amplify_outputs.json` — it should return JSON).
4. Enable cloud sync in the frontend:
   - `npm install` (installs `aws-amplify` for the client),
   - add an import map in `index.html` **before** the
     `amplify-client.js` script tag. It must map **all three** bare
     specifiers `amplify-client.js` imports — `aws-amplify`,
     `aws-amplify/data`, **and** `aws-amplify/auth`. (Loop 3 found
     this step used to list only two: without the `aws-amplify/data`
     mapping, the `generateClient()` import fails and cloud sync
     silently stays off — the page looks fine but never syncs.)
     Copy-paste example, pinned to the version in `package.json`
     (6.22.0; all three URLs verified to resolve 2026-12-11):
     ```html
     <script type="importmap">
     {
       "imports": {
         "aws-amplify": "https://esm.sh/aws-amplify@6.22.0",
         "aws-amplify/auth": "https://esm.sh/aws-amplify@6.22.0/auth",
         "aws-amplify/data": "https://esm.sh/aws-amplify@6.22.0/data"
       }
     }
     </script>
     ```
     Alternative if the CDN is not acceptable: bundle
     `amplify-client.js` with esbuild/webpack instead of an import
     map (then no import map is needed at all).
   - add `<script>window.RENTCHECK_CLOUD_ENABLED = true;</script>`
     before the `amplify-client.js` script tag.
   - Redeploy. The saved-checks section should then show the sign-in
     panel ("Cloud sync on — saved checks stored in Amplify Data
     (DynamoDB)").
5. Verify: create an account with the sign-in panel (confirmation code
   by email), sign in, save a check, open the site in another browser,
   sign in with the same account, confirm the saved check appears.
   Then delete it (Remove button). Sign out and confirm the saved list
   falls back to "Saved on this device only".
6. Verify the server re-check: check any demo listing — a line "Server
   re-check: … (agrees with this page)" should appear under the score
   bar. If it says the server differs, stop: the Lambda scorer and the
   browser scorer have drifted (see `tests/test_server_parity.js`).
7. Cost: AppSync + DynamoDB + Lambda free tiers cover demo-scale use;
   expected cost $0 during judging. The API key expires after 30 days
   and is rotated by redeploying the backend.

**Loop-3 final check (2026-12-11, pre-deploy — no AWS access, so steps
5–6 and §2b are still unverified against a live backend):**
- §2 step 4 corrected: the import map must cover all three bare
  specifiers (`aws-amplify`, `aws-amplify/data`, `aws-amplify/auth`);
  the old text listed two, which would have left cloud sync silently
  off. All three esm.sh URLs (pinned 6.22.0) verified to resolve.
- §2b procedure re-checked line-by-line against
  `amplify/functions/verify-listing/handler.ts` and `app.js`:
  `BEDROCK_MODEL_ID` env var → lazy SDK import → `ConverseCommand`
  (maxTokens 200, temperature 0.2) → `aiSummary` appended to the
  server re-check line; any failure → `aiSummary` null, query still
  returns the rule verdict. IAM grant (`bedrock:InvokeModel`,
  foundation-model ARNs only) is in `amplify/backend.ts`.
- First thing after any deploy: run steps 5–6, then §2b step 3 if
  Bedrock was enabled. If the server re-check disagrees with the
  page, stop and fix the scorer drift (`tests/test_server_parity.js`)
  before submitting.

## 2b. Optional: Bedrock summary (Park step, after the deploy works)

The verify Lambda has a Bedrock branch that is inert by default: it
only runs when the `BEDROCK_MODEL_ID` environment variable is set, and
a Bedrock failure never changes the rule verdict. To turn it on:

1. In the Bedrock console, enable model access for a text model in the
   app's region (us-east-1 by default for Amplify Gen 2).
2. In the Amplify console → App settings → Environment variables, set
   `BEDROCK_MODEL_ID` to that model's ID and redeploy. The Lambda's
   execution role already has `bedrock:InvokeModel` for foundation
   models (granted in `amplify/backend.ts`), so no IAM step is needed.
3. Verify: check a demo listing — the server re-check line should now
   end with a 1–2 sentence plain-language summary. If the line shows
   no summary, Bedrock is not reached; the rule verdict still stands.
   If a summary ever contradicts the score/verdict, that is a Bedrock
   defect, not a scoring defect — the rule verdict stands; report it
   and do not "fix" the scorer to match the summary. (Loop 3
   re-checked this procedure against `amplify/functions/verify-listing/handler.ts`:
   the summary comes from the `aiSummary` field, appended to the
   server re-check line by `app.js`; a Bedrock failure sets
   `aiSummary` to null and never fails the query.)

If step 4 is too much before the deadline, ship §1 and leave cloud
sync off — the entry is judged on the live URL and the demo, not on
the backend. The local save/compare already works.

## 3. Local backend check (optional, before deploying)

```bash
npm install
npx ampx sandbox   # deploys a personal sandbox backend, hot-reloads
```

This needs AWS credentials on the machine running it — Park step, not
an agent step.

## 4. GitHub repo (Park step)

- Repo: `https://github.com/jisngprk/amplify-rentcheck` (public).
- Park creates the **empty** public repo on GitHub first (no README /
  license / .gitignore from the web UI — this repo already has them,
  and the web UI's copies would conflict).
- Push auth (not yet provided — either works):
  - **Option A:** Park provides a GitHub Personal Access Token
    (classic, `repo` scope) and the agent pushes, or
  - **Option B:** Park runs `gh auth login` on their own machine and
    pushes from there (`git push -u origin main`).
- The local repo is push-ready: `git init` done, initial commit made,
  remote `origin` set, `.gitignore` + `LICENSE` (MIT) present, secret
  scan clean (see PHASE2-EVAL.md).

## 5. After deploy — submission checklist

- [ ] Live URL recorded in README.md and the submission form
- [ ] Public GitHub repo URL recorded in the submission form
- [ ] Demo video recorded with docs/demo-script.md (< 3 min)
- [ ] Article (docs/article-en.md) attached / linked as required
- [ ] Category tag: `#daily-life-enhancement`
- [ ] Cloud sync verified: sign-in → save → second browser shows it (§2 steps 5–6)
- [ ] Deadline: **2027-01-16 16:59 KST**
