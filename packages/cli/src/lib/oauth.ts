import http from "node:http";
import open from "open";
import { saveAuth } from "./auth";
import {
  DEFAULT_API_URL,
  DEFAULT_CLERK_FRONTEND_API_URL,
  DEFAULT_CLERK_OAUTH_CLIENT_ID,
} from "./config";

const LOGIN_TIMEOUT = 5 * 60 * 60 * 1000;;
const ISSUER = (
  process.env.CLERK_FRONTEND_API_URL?.trim() ||
  DEFAULT_CLERK_FRONTEND_API_URL
).replace(/\/+$/, "");
const CLIENT_ID =
  process.env.CLERK_OAUTH_CLIENT_ID?.trim() ||
  DEFAULT_CLERK_OAUTH_CLIENT_ID;
const API_URL = (
  process.env.CLERK_API_URL?.trim() ||
  process.env.API_URL?.trim() ||
  DEFAULT_API_URL
).replace(/\/+$/, "");

type OAuthState = {
  nonce : string;
  port : number;
};

function toBase64url(input: Uint8Array| string): string {
  return Buffer.from(input).toString("base64url");
}

async function generatePKCEChallenge(verifier : string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return toBase64url(new Uint8Array(digest));
}

function encodeState(state : OAuthState){
  return toBase64url(JSON.stringify(state))
}

function decodeState(state: string){
  const [encoded] = state.split(".");
  if(!encoded){
    throw new Error("Invalid state format");
  }

  return JSON.parse(Buffer.from(encoded, "base64url").toString()) as OAuthState;
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  return String(error);
}

export async function performLogin() {
  const nonce = crypto.randomUUID();
  const codeVerifier = toBase64url(crypto.getRandomValues(new Uint8Array(32)));
  const codeChallenge = await generatePKCEChallenge(codeVerifier);
  
  let settled = false;

  return new Promise<void>((resolve, reject) => {
    const server = Bun.serve({
      port: 0,
      async fetch(req : any) {
        const url = new URL(req.url);
        if (url.pathname !== "/callback") {
          return new Response("Not Found", { status: 404 });
        }
        const error = url.searchParams.get("error");
        if (error) {
          const msg = url.searchParams.get("error_description") ?? error;
          settled = true;
          reject(new Error(`Login failed: ${msg}`));
          setTimeout(() => server.stop(), 500);
          return new Response("Login failed. You can close this windows.");
        }

        const code = url.searchParams.get("code");
        const state = url.searchParams.get("state");

        if(!code || !state){
          settled = true;
          reject(new Error("Missing code or state in callback"));
          setTimeout(() => server.stop(), 500);
          return new Response("Login failed. You can close this windowss.");
        }

        try{
          const decodedState = decodeState(state);
          if(decodedState.nonce !== nonce){
            settled = true;
            reject(new Error("Invalid state parameter"));
            setTimeout(() => server.stop(), 500);
            return new Response("Login failed. You can close this windowsss.");
          }
        }
        catch(err){
          settled = true;
          reject(err);
          setTimeout(() => server.stop(), 500);
          return new Response("Login failed. You can close this windowm.");
        }
        try{
          const redirectUri = `${API_URL}/auth/callback`;
          const tokenResponse = await fetch(`${ISSUER}/oauth/token`, {
            method: "POST",
            headers: {
              "Content-Type": "application/x-www-form-urlencoded",
            },
            body: new URLSearchParams({
              grant_type: "authorization_code",
              code,
              redirect_uri: redirectUri,
              client_id: CLIENT_ID,
              code_verifier: codeVerifier,
            }),
          })
          if(!tokenResponse.ok){
            throw new Error(`Token request failed with status ${tokenResponse.status}`);
          }
          const tokenData = await tokenResponse.json() as { access_token: string };
          saveAuth({token: tokenData.access_token});
          settled = true;
          resolve();
          setTimeout(() => server.stop(), 500);
          return new Response("Login successful. You can close this window.");
        }
        catch(err){
          settled = true;
          reject(err);
          setTimeout(() => server.stop(), 500);
          return new Response(`Login failed. You can close this windowx.${err}`);
        }
      }
    });
    const port = server.port;
    if(typeof port !== "number"){
      settled = true;
      reject(new Error("Failed to start server"));
      setTimeout(() => server.stop(), 500);
      return;
    };

    const state = encodeState({nonce, port});
    const redirectUri = `${API_URL}/auth/callback`;

    const authUrl = new URL(`${ISSUER}/oauth/authorize`);
    authUrl.searchParams.set("response_type", "code");
    authUrl.searchParams.set("client_id", CLIENT_ID);
    authUrl.searchParams.set("redirect_uri", redirectUri);
    authUrl.searchParams.set("scope", "openid profile email");
    authUrl.searchParams.set("state", state);
    authUrl.searchParams.set("code_challenge", codeChallenge);
    authUrl.searchParams.set("code_challenge_method", "S256");

    void open(authUrl.toString());

    setTimeout(() => {
      if(!settled){
        settled = true;
        reject(new Error("Login timed out"));
        server.stop();
      }
    }, LOGIN_TIMEOUT)
  })
}
