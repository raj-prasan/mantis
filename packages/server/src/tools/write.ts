import { tool } from "ai";
import { z } from "zod";
import { dirname, resolve, relative, isAbsolute } from "node:path";
import { mkdir } from "node:fs/promises";

export function createWriteTool(cwd: string) {
  return tool({
    description: "Create or replace a text file in the project directory.",
    inputSchema: z.object({
      path: z.string().min(1).describe("Project-relative or absolute file path"),
      content: z.string().describe("Complete file content"),
    }),
    execute: async ({ path, content }) => {
      const root = resolve(cwd || process.cwd());
      const filePath = isAbsolute(path) ? resolve(path) : resolve(root, path);
      assertInRoot(root, filePath);
      await mkdir(dirname(filePath), { recursive: true });
      await Bun.write(filePath, content);
      return {
        path: relative(root, filePath),
        bytesWritten: Buffer.byteLength(content),
      };
    },
  });
}

export const createWriteFileTool = createWriteTool;

function assertInRoot(root: string, filePath: string): void {
  const rel = relative(root, filePath);
  if (rel === ".." || rel.startsWith(`..${process.platform === "win32" ? "\\" : "/"}`) || isAbsolute(rel)) {
    throw new Error("Access denied: path is outside the project directory");
  }
}
