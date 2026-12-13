// Amplify Gen 2 Auth (Cognito).
// Email sign-in. Since loop 2, cloud sync of saved checks requires
// signing in: the SavedCheck model uses allow.owner(), so each user's
// saved checks belong to that user only. The app itself never forces
// sign-in — without an account everything still works, with saved
// checks kept on the device in localStorage.
import { defineAuth } from "@aws-amplify/backend";

export const auth = defineAuth({
  loginWith: {
    email: true,
  },
});
