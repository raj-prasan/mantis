import { Hono } from "hono";

const app = new Hono().get("/callback", (c) => {
  const code = c.req.query("code");
  const state = c.req.query("state");
  const error = c.req.query("error");

  if (error) {
    const errorDescription = c.req.query("error_description");
    return c.text(`Error: ${error}\nDescription: ${errorDescription}`, 400);
  }
  if (!code || !state) {
    return c.text("Missing code or state in the callback request", 400);
  }

  try {
    const [encoded] = state.split(".");
    if (!encoded) {
      throw new Error("Invalid state parameter");
    }
    const payload = JSON.parse(
      Buffer.from(encoded, "base64").toString("utf-8"),
    );
    const port = payload.port;

    if (!port) {
      throw new Error("Invalid port in the state parameter");
    }

    const redirectUrl = `http://localhost:${port}/callback?code=${encodeURIComponent(code)}&state=${encodeURIComponent(state)}`;

    return c.redirect(redirectUrl);
  } catch {
    return c.text("Invalid state parameter", 400);
  }
});
export default app;
