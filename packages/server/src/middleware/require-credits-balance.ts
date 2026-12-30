import {createMiddleware} from "hono/factory";
import  type {AuthenticatedEnv} from "./require-auth";
import {getCustomerCredits} from "../lib/polar";

export const requireCreditsBalance = createMiddleware<AuthenticatedEnv>(async (c, next) => {
  const userId = c.get("userId");
  if(!userId){
    console.warn("Missing userId in requireCreditsBalance middleware");
    return c.text("Unauthorized. Run /login to authenticate.", 401);
  }
  const customerCredits = await getCustomerCredits(userId);
  if(customerCredits <= 0){
    return c.json({ error: "Insufficient credits. Run /upgrade to add more credits." }, 402);
  }
  await next();
});