// Amplify Gen 2 Auth (Cognito).
// Email sign-in is defined so the Data model can move to owner-based
// rules later (allow.owner()). The app does not ask the user to sign
// in today — saved checks use the public API key rule in data/resource.ts.
import { defineAuth } from "@aws-amplify/backend";

export const auth = defineAuth({
  loginWith: {
    email: true,
  },
});
