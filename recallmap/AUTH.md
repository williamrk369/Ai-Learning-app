# How sign-in works

Library: [Better Auth](https://better-auth.com), open source (MIT). It runs inside our Next.js
server and stores everything in our own Postgres, so no third-party auth service is involved.

## Sign-in methods

**Email one-time code**
1. The user enters an email. `POST /api/auth/email-otp/send-verification-otp`
   creates a 6-digit code, stores a **hash** of it in the `verification` table
   (expires after 10 minutes), and emails it over SMTP (`src/lib/email.ts`).
2. The user types the code. `POST /api/auth/sign-in/email-otp` compares it with the hash.
   After 5 wrong tries the code is invalid. On success, the user is created if new (email
   counts as verified, since they proved they can read it) and a session starts.
3. The same email always maps to the same user, so "sign up" and "sign in" are one flow.

**Google**
1. "Continue with Google" sends the browser to Google with a one-time `state` value
   (stored in `verification`) to block forged callbacks.
2. Google redirects back to `/api/auth/callback/google`. Better Auth checks `state`,
   gets the user's verified email and name, finds or creates the `user`, stores the Google link
   in `account`, and starts a session.
3. Account linking is on for Google, so a person who used an email code first and later uses
   Google with the same verified email ends up on the **same** user.

Rate limits (per client IP, built into Better Auth): 3 code requests or checks per minute.
Behind Caddy, the client IP comes from `X-Forwarded-For`, which Caddy always overwrites.

## Sessions

A session is a **row in the `session` table** plus **two cookies** in the browser:

| Cookie | Contains | Lifetime |
| --- | --- | --- |
| `better-auth.session_token` | The session's random token, signed with `BETTER_AUTH_SECRET` | 30 days |
| `better-auth.session_data` | A signed copy of the session and user (a cache) | 5 minutes |

In production, both names start with `__Secure-` and are only sent over HTTPS. Both cookies are
`HttpOnly`, so page JavaScript can't read them (protects against XSS token theft), and
`SameSite=Lax`, so other sites can't make requests that carry them (protects against CSRF).

On each request that needs the user (`requireSession()` in `src/lib/session.ts`):
1. If the 5-minute `session_data` cookie is valid, it's used directly, with no database query.
2. Otherwise the token is looked up in `session`. If the row is missing or expired, there's
   no session. Otherwise the cache cookie is refreshed.
3. While the user is active, the expiry slides forward (at most once a day), so active users
   stay signed in and inactive ones are signed out after 30 days.

**Signing out** deletes the session row and clears both cookies. Because of the cache cookie,
another device's session that is deleted server-side can stay usable for up to 5 minutes.

**Protecting pages:** `src/proxy.ts` redirects `/dashboard` to `/sign-in` when no session
cookie is present (cheap, no database). The real check is `requireSession()` in the page.
Always call it in every protected page, route handler and server action. The proxy check
only looks for the cookie, so on its own it isn't security.

## Where user data lives

Everything is in Postgres (Docker volume `pgdata` on the VPS). Schema: `src/db/schema.ts`.

| Table | What's in it |
| --- | --- |
| `user` | id, email, name, image (Google profile picture URL), email_verified, timestamps |
| `session` | token, expiry, IP address, user agent, user_id |
| `account` | linked sign-in providers per user (e.g. Google): provider IDs and OAuth tokens |
| `verification` | short-lived values: hashed email codes, OAuth `state`. Rows expire within minutes |

Deleting a `user` row cascades to their sessions and accounts. Future app tables should
reference `user.id` with `onDelete: "cascade"` too, so deleting an account removes all of
the user's data.

No passwords are stored, and nothing about users leaves the server except the code email
(via your SMTP provider) and the sign-in exchange with Google.
