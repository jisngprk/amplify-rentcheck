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
   `zip -r rentcheck.zip index.html styles.css data.js app.js amplify-client.js README.md test_log.md LICENSE amplify.yml package.json tests docs amplify`).
3. Wait for the deploy to finish; copy the default domain, e.g.
   `https://main.d1234567890.amplifyapp.com`.
4. Verify: open the URL, click all 4 demo scenarios (expect 10 / 65 /
   100 / 65), check at 390px width, confirm zero console errors.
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
   AppSync + DynamoDB and writes `amplify_outputs.json`.
3. After the first successful deploy, confirm `amplify_outputs.json`
   is served at the site root (open
   `https://<your-domain>/amplify_outputs.json` — it should return JSON).
4. Enable cloud sync in the frontend:
   - `npm install` (installs `aws-amplify` for the client),
   - add an import map for `aws-amplify` in `index.html` (bare
     `import("aws-amplify")` needs one — see the Amplify docs
     "import maps" example), and
   - add `<script>window.RENTCHECK_CLOUD_ENABLED = true;</script>`
     before the `amplify-client.js` script tag.
   - Redeploy. The saved-checks section should then read "Cloud sync
     on — saved checks stored in Amplify Data (DynamoDB)."
5. Verify: save a check in one browser, open the site in another,
   confirm the saved check appears. Then delete it (Remove button).
6. Cost: AppSync + DynamoDB free tiers cover demo-scale use; expected
   cost $0 during judging. The API key expires after 30 days and is
   rotated by redeploying the backend.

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
- [ ] Deadline: **2027-01-16 16:59 KST**
