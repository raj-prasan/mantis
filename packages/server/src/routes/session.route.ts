import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import { findSupportedChatModel } from "@mantis/shared";
import * as Sentry from "@sentry/hono/bun";
import { db } from "@mantis/database/client";
import type { Role,Mode, MessageStatus} from "@mantis/database/enums";
import { generateText } from "ai";
import { resolveChatModel } from "../lib/models";
import { GENERATE_TITLE_PROMPT } from "../constants";
import type { AuthenticatedEnv } from "../middleware/require-auth";
const createSessionSchema = z.object({
  title: z.string(),
  cwd: z.string().optional(),
  initialMessage: z
    .object({
      role: z.enum(["user", "assistant", "error"]),
      content: z.string(),
      mode: z.enum(["build", "plan"]),
      model: z
        .string()
        .refine((id) => !!findSupportedChatModel(id), "Unsupported chat model"),
    })
    .optional(),
});

const createSessionValidator = zValidator(
  "json",
  createSessionSchema,
  (result, c) => {
    if (!result.success) {
      Sentry.logger.error("Session creation validation failed", {
        path: c.req.path,
        issues: result.error.issues.length,
        method: c.req.method,
      });
      return c.json({
        error: "Invalid request body"
      }, 400);
    }
  },
);
const generateSessionTitle = async (
  initialMessage: string
): Promise<string> => {
  const modelInfo = resolveChatModel("gemini-3.5-flash-lite");

  const { text } = await generateText({
    model: modelInfo.model,
    prompt: `
      ${GENERATE_TITLE_PROMPT}
        ### User's Initial Message:
        <user_message>
        ${initialMessage}
        </user_message>
        Generate the session title now.`.trim()
  });

  return text.trim().replace(/^["']|["']$/g, "");
};

async function updateSessionTitle(sessionId: string, message: string) {
  try {
    const title = await generateSessionTitle(message);

    await db.orm.public.Session.where({ id: sessionId })
      .update({ title: await generateSessionTitle(message) })

  } catch (error) {
    console.error("Failed to update session title:", error);
  }
}

const app = new Hono<AuthenticatedEnv>()
  .get("/", async (c) => {
    const userId = c.get("userId");
    const sessions = await db.orm.public.Session
      .orderBy((s) => s.createdAt.desc())
      .select("id", "createdAt", "title")
      .where({userId})
      .all();

    Sentry.logger.info("Fetched sessions", {
      count: sessions.length,
    });
    
    return c.json({ result: sessions }, 200);
  })
  .get("/:id", async (c) => {
    const id = c.req.param("id");
    const userId = c.get("userId");
    const session = await db.orm.public.Session.where({ id })
      .include("messages",
        (m) => m.orderBy((m) => m.createdAt.asc()))
      .first();

    if (!session) {
      Sentry.logger.error("Session not found", {
        sessionId: id,
        userId: userId
      });
      
      return c.json({ error: "Session Not Founnd" }, 404);
    }

    return c.json(session);
  })
  .post("/", createSessionValidator, async (c) => {

    const { initialMessage, ...data } = c.req.valid("json");

    //TODO : implement try catch in the logic
    if (!initialMessage) {
      throw new Error("Initial Message cant be empty")
    }
    const userId = c.get("userId");

    const session = await db.orm.public.Session.create({
      ...data,
      title: initialMessage.content
        .trim()
        .split(/\s+/)
        .slice(0, 5)
        .join(" ") || "New Session",
      userId: c.get("userId"),
      cwd: data.cwd ?? ""
    });
    
    if (initialMessage) {
      await db.orm.public.Message.create({
        ...initialMessage,
        sessionId: session.id,
        status: "complete",
      });
    }
    Sentry.logger.info("Session created", {
      sessionId: session.id,
      userId: userId,
      title: session.title,
      initialMessage: !!initialMessage,
      cwd: session.cwd,
    });

    return c.json({...session, initialMessage}, 201);
  });

  export default app;