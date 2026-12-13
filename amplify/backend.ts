// Amplify Gen 2 backend — RentCheck.
// AWS services: Amplify Data (AppSync GraphQL API + DynamoDB storing
// saved-check summaries), Cognito Auth (email sign-in; saved checks are
// owner-scoped — see data/resource.ts), and a Lambda Function that
// re-scores a pasted listing server-side (see
// functions/verify-listing/). Auth is required only for cloud sync;
// the check itself needs no sign-in and makes no network call.
//
// The Function's role gets bedrock:InvokeModel (foundation models
// only) so the optional Bedrock summary in handler.ts can run when
// BEDROCK_MODEL_ID is set. Without the env var the branch is inert,
// and the grant costs nothing. See docs/DEPLOY.md §2b.
//
// Deploy: `npx ampx sandbox` (dev) or Amplify Hosting with amplify.yml
// (this repo). See docs/DEPLOY.md. NOT deployed yet — no
// amplify_outputs.json in this repo until the first deploy.
import { defineBackend } from "@aws-amplify/backend";
import { PolicyStatement } from "aws-cdk-lib/aws-iam";
import { auth } from "./auth/resource";
import { data } from "./data/resource";
import { verifyListing } from "./functions/verify-listing/resource";

const backend = defineBackend({
  auth,
  data,
  verifyListing,
});

// Least-privilege grant for the optional Bedrock summary: invoke any
// foundation model, in any region, and nothing else. The model itself
// is chosen at deploy time via the BEDROCK_MODEL_ID env var.
backend.verifyListing.resources.lambda.addToRolePolicy(
  new PolicyStatement({
    actions: ["bedrock:InvokeModel"],
    resources: ["arn:aws:bedrock:*::foundation-model/*"],
  })
);
