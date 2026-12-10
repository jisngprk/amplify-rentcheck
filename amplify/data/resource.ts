// Amplify Gen 2 Data — RentCheck's one real AWS service.
// Provisions an AppSync GraphQL API + a DynamoDB table for saved checks.
//
// Model: SavedCheck — the score summary of one checked listing.
// Deliberately NO listing text, NO name, NO contact details: the app
// never uploads what the user pasted, only the numbers it computed.
// Fields mirror buildSavedEntry() in app.js.
//
// Authorization (demo-grade, stated honestly): allow.publicApiKey()
// lets any client holding the app's API key create/read/update/delete
// saved checks. That is the standard Amplify "Todo" pattern and is
// acceptable here because rows contain no personal data. A production
// version would use allow.owner() with the Cognito auth defined in
// ../auth/resource.ts. The API key expires after 30 days by default
// and is rotated by redeploying the backend.
import { a, defineData, type ClientSchema } from "@aws-amplify/backend";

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
    .authorization((allow) => [allow.publicApiKey()]),
});

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: {
    defaultAuthorizationMode: "apiKey",
    apiKeyAuthorizationMode: {
      expiresInDays: 30,
    },
  },
});
