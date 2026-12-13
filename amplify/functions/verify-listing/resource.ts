// Amplify Gen 2 Function — server-side listing verification.
// Deployed as a Lambda by `npx ampx pipeline-deploy` (amplify.yml).
// No API key, no Bedrock model access needed to deploy or run: the
// rule re-score works on its own, and the Bedrock summary branch in
// handler.ts stays inert unless BEDROCK_MODEL_ID is set (see handler.ts).
import { defineFunction } from "@aws-amplify/backend";

export const verifyListing = defineFunction({
  entry: "./handler.ts",
  timeoutSeconds: 30,
});
