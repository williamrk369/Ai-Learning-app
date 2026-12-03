import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/lib/auth";

// Better Auth handles every /api/auth/* request: OAuth redirects, sending and
// verifying codes, reading and ending sessions.
export const { GET, POST } = toNextJsHandler(auth);
