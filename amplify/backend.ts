// Amplify Gen 2 backend — RentCheck.
// One real AWS service: Amplify Data (AppSync GraphQL API + DynamoDB)
// storing saved-check summaries so a renter can compare flats across
// devices. Auth (Cognito) is defined so owner-based rules can replace
// the demo-grade public API key rule later; the app itself needs no
// sign-in today.
//
// Deploy: `npx ampx sandbox` (dev) or Amplify Hosting with amplify.yml
// (this repo). See docs/DEPLOY.md. NOT deployed yet — no
// amplify_outputs.json in this repo until the first deploy.
import { defineBackend } from "@aws-amplify/backend";
import { auth } from "./auth/resource";
import { data } from "./data/resource";

defineBackend({
  auth,
  data,
});
