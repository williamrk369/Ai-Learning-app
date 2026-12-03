import { createAuthClient } from "better-auth/react";
import { emailOTPClient } from "better-auth/client/plugins";

// Browser-side helper. Talks to /api/auth on the same origin.
export const authClient = createAuthClient({
  plugins: [emailOTPClient()],
});
