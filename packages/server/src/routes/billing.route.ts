import { Hono } from "hono";
import type {AuthenticatedEnv} from "../middleware/require-auth";
import {createCheckoutPortalUrl, createCheckoutUrl} from "../lib/polar";
const app = new Hono<AuthenticatedEnv>().post("/checkout", async (c) => {
  const userId = c.get("userId");

  return c.json({
    url: await createCheckoutUrl({
      customerExternalId: userId,
      requestUrl: c.req.url,
    }),
  });
}).post("/portal", async (c) => {
  const userId = c.get("userId");
  return c.json({
    url: await createCheckoutPortalUrl({
      customerExternalId: userId,
      requestUrl: c.req.url,
    }),
  });
}).get("/success", async (c) => {
  return c.text("Checkout successful! You can now close this window.");
});

export default app;