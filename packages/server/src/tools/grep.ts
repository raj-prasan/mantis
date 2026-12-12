import { tool } from "ai";
import { z } from "zod";
import { resolve, relative, isAbsolute } from "node:path";

const MAX_RESULTS = 500;

export function createGrepTool(cwd: string) {
  return tool({
    description: "Search text files in the project for a regular expression.",
    inputSchema: z.object({
      pattern: z.string().min(1).describe("Regular expression to search for"),
      glob: z.string().optional().describe("Optional file glob, for example *.ts"),
      path: z.string().optional().describe("Optional project-relative directory"),
    }),
    execute: async ({ pattern, glob: globPattern, path }) => {
      const root = resolve(cwd || process.cwd());
      const searchRoot = path ? resolve(root, path) : root;
      assertInRoot(root, searchRoot);

      const regex = new RegExp(pattern);
      const fileGlob = new Bun.Glob(globPattern ?? "**/*");
      const matches: Array<{ path: string; line: number; text: string }> = [];

      for await (const match of fileGlob.scan({ cwd: searchRoot, dot: true })) {
        const filePath = resolve(searchRoot, match);
        const relativePath = relative(root, filePath);
        if (relativePath === ".." || relativePath.startsWith(`..${process.platform === "win32" ? "\\" : "/"}`) || isAbsolute(relativePath)) continue;
        const file = Bun.file(filePath);
        if (file.type.startsWith("image") || file.type.startsWith("audio") || file.type.startsWith("video")) continue;
        const text = await file.text().catch(() => "");
        text.split(/\r?\n/).forEach((line, index) => {
          if (regex.test(line) && matches.length < MAX_RESULTS) {
            matches.push({
              path: relative(root, filePath).replace(/\\/g, "/"),
              line: index + 1,
              text: line.trim().slice(0, 500),
            });
          }
        });
        if (matches.length >= MAX_RESULTS) break;
      }
      return { matches, truncated: matches.length >= MAX_RESULTS };
    },
  });
}

function assertInRoot(root: string, filePath: string): void {
  const rel = relative(root, filePath);
  if (rel === ".." || rel.startsWith(`..${process.platform === "win32" ? "\\" : "/"}`) || isAbsolute(rel)) {
    throw new Error("Access denied: path is outside the project directory");
  }
}
