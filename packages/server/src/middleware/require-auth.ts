import {createMiddleware} from "hono/factory";
import {authenticateOAuthRequest} from "../lib/auth";

export type AuthenticatedEnv = {
  Variables: {
    userId: string;
  }
}

export const requireAuth = createMiddleware<AuthenticatedEnv>(async (c, next) => {
  try {
    const auth = await authenticateOAuthRequest(c.req.raw);
    if (!auth) {
      console.warn("Authentication rejected", {
        method: c.req.method,
        path: c.req.path,
      });
      return c.text("Unauthorized. Run /login to authenticate.", 401);
    }
    c.set("userId", auth.userId);
    await next();
  } catch (error) {
    console.error("Clerk request authentication failed:", error);
    return c.text("Authentication service unavailable.", 500);
  }
});