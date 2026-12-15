import {createClerkClient} from "@clerk/backend";

if(!process.env.CLERK_SECRET_KEY){
  throw new Error("CLERK_SECRET_KEY is not set");
}

if(!process.env.CLERK_PUBLISHABLE_KEY){
  throw new Error("CLERK_PUBLISHABLE_KEY is not set");
}

if(!process.env.CLERK_FRONTEND_API_URL){
  throw new Error("CLERK_FRONTEND_API_URL is not set");
}

const clerkClient = createClerkClient({
  secretKey: process.env.CLERK_SECRET_KEY,
  publishableKey: process.env.CLERK_PUBLISHABLE_KEY,
  apiVersion: "v1",
});

export async function authenticateOAuthRequest(request: Request) {
  const requestState = await clerkClient.authenticateRequest(request,{
    acceptsToken: "oauth_token",
  });

  if(!requestState.isAuthenticated){
    console.warn("Clerk rejected OAuth token", {
      reason: requestState.reason,
      message: requestState.message,
    });
    return null;
  }

  const auth = requestState.toAuth();
  if(auth.tokenType !== "oauth_token" || !auth.userId){
    return null;
  }

  return {
    userId: auth.userId
  };

};