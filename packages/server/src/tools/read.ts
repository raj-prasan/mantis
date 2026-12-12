import { tool } from "ai";
import { z } from "zod";
import { resolve, relative, isAbsolute } from "node:path";

const MAX_LINES = 2_000;
const MAX_OUTPUT = 20_000;

export function createReadTool(cwd: string) {
  return tool({
    description: "Read a text file in the project directory.",
    inputSchema: z.object({
      path: z.string().min(1).describe("Project-relative or absolute file path"),
      startLine: z.number().int().positive().optional(),
      endLine: z.number().int().positive().optional(),
    }),
    execute: async ({ path, startLine, endLine }) => {
      const root = resolve(cwd || process.cwd());
      const filePath = isAbsolute(path) ? resolve(path) : resolve(root, path);
      assertInRoot(root, filePath);

      const file = Bun.file(filePath);
      if (!(await file.exists())) throw new Error(`File not found: ${path}`);
      if (!(await file.text())) return { path: relative(root, filePath), content: "", lineCount: 0 };

      const text = await file.text();
      const lines = text.replace(/\r\n/g, "\n").split("\n");
      const start = Math.max((startLine ?? 1) - 1, 0);
      const requestedEnd = endLine ? Math.min(endLine, lines.length) : lines.length;
      const end = Math.min(requestedEnd, start + MAX_LINES);
      const selected = lines.slice(start, end).join("\n");
      const content = selected.length > MAX_OUTPUT
        ? `${selected.slice(0, MAX_OUTPUT)}\n... output truncated ...`
        : selected;

      return {
        path: relative(root, filePath),
        content,
        startLine: start + 1,
        endLine: Math.min(end, lines.length),
        lineCount: lines.length,
        truncated: selected.length > MAX_OUTPUT,
      };
    },
  });
}

export const createReadFileTool = createReadTool;

function assertInRoot(root: string, filePath: string): void {
  const rel = relative(root, filePath);
  if (rel === ".." || rel.startsWith(`..${process.platform === "win32" ? "\\" : "/"}`) || isAbsolute(rel)) {
    throw new Error("Access denied: path is outside the project directory");
  }
}
