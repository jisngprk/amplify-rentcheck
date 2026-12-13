// Amplify Gen 2 Data — RentCheck's AWS services.
// AppSync GraphQL API + DynamoDB table for saved checks, plus a
// server-side verification query backed by a Lambda (see
// ../functions/verify-listing/).
//
// Model: SavedCheck — the score summary of one checked listing.
// Deliberately NO listing text, NO name, NO contact details: the app
// never uploads what the user pasted, only the numbers it computed.
// Fields mirror buildSavedEntry() in app.js.
//
// Authorization (loop 2 — owner-based, changed from loop 1's
// allow.publicApiKey()): allow.owner() means each saved check belongs
// to the signed-in Cognito user and no one else can read it. Cloud
// sync now requires signing in (free email sign-in; the app still
// works fully without an account — saved checks stay on the device
// in localStorage). The public API key rule was demo-grade: anyone
// holding the app's API key could read/write every row.
//
// The verifyListing query is the one exception: it takes pasted text,
// re-scores it server-side, and returns only the verdict — it stores
// nothing, so it stays on the public API key rule.
import { a, defineData, type ClientSchema } from "@aws-amplify/backend";
import { verifyListing } from "../functions/verify-listing/resource";

const schema = a.schema({
  SavedCheck: a
    .model({
      label: a.string().required(), // e.g. "Brooklyn — Williamsburg · 1-bed"
      neighborhoodId: a.string(),
      rent: a.integer(),
      deposit: a.integer(),
      fees: a.integer(),
      score: a.integer().required(), // 0–100
      verdict: a.string().required(), // Fair deal / Check carefully / Likely scam — walk away
      firstMonth: a.integer(),
      symbol: a.string(), // "$" / "£"
      savedAt: a.string(), // YYYY-MM-DD
    })
    .authorization((allow) => [allow.owner()]),

  VerifyResult: a.customType({
    score: a.integer().required(),
    verdict: a.string().required(),
    redFlags: a.integer(),
    amberFlags: a.integer(),
    firstMonth: a.integer(),
    summary: a.string(),
    aiSummary: a.string(), // null unless BEDROCK_MODEL_ID is set — see handler.ts
    serverCheckedAt: a.string(),
  }),

  verifyListing: a
    .query()
    .arguments({ text: a.string(), neighborhoodId: a.string() })
    .returns(a.ref("VerifyResult"))
    .handler(a.handler.function(verifyListing))
    .authorization((allow) => [allow.publicApiKey()]),
});

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: {
    defaultAuthorizationMode: "userPool",
    apiKeyAuthorizationMode: {
      expiresInDays: 30,
    },
  },
});
