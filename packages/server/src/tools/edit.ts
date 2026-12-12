import { tool } from "ai";
import { z } from "zod";
import { resolve, relative, isAbsolute } from "node:path";

export function createEditTool(cwd: string) {
  return tool({
    description: "Replace exact text in an existing project file.",
    inputSchema: z.object({
      path: z.string().min(1).describe("Project-relative or absolute file path"),
      oldText: z.string().min(1).describe("Exact text to replace"),
      newText: z.string().describe("Replacement text"),
      replaceAll: z.boolean().optional().default(false),
    }),
    execute: async ({ path, oldText, newText, replaceAll }) => {
      const root = resolve(cwd || process.cwd());
      const filePath = isAbsolute(path) ? resolve(path) : resolve(root, path);
      assertInRoot(root, filePath);

      const file = Bun.file(filePath);
      if (!(await file.exists())) throw new Error(`File not found: ${path}`);
      const original = await file.text();
      if (!original.includes(oldText)) {
        throw new Error(`Text was not found in ${path}`);
      }

      const updated = replaceAll
        ? original.split(oldText).join(newText)
        : original.replace(oldText, newText);
      await Bun.write(filePath, updated);

      return {
        path: relative(root, filePath),
        replacements: replaceAll
          ? original.split(oldText).length - 1
          : 1,
      };
    },
  });
}

export const createEditFileTool = createEditTool;

function assertInRoot(root: string, filePath: string): void {
  const rel = relative(root, filePath);
  if (rel === ".." || rel.startsWith(`..${process.platform === "win32" ? "\\" : "/"}`) || isAbsolute(rel)) {
    throw new Error("Access denied: path is outside the project directory");
  }
}
