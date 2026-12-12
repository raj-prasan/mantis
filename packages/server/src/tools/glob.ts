import { tool } from "ai";
import { z } from "zod";
import { resolve, relative } from "node:path";

const MAX_RESULTS = 1_000;

export function createGlobTool(cwd: string) {
  return tool({
    description: "Find files in the project matching a glob pattern.",
    inputSchema: z.object({
      pattern: z.string().min(1).describe("Glob pattern, for example **/*.ts"),
    }),
    execute: async ({ pattern }) => {
      const root = resolve(cwd || process.cwd());
      const glob = new Bun.Glob(pattern);
      const matches: string[] = [];
      for await (const match of glob.scan({ cwd: root, dot: true })) {
        matches.push(relative(root, resolve(root, match)).replace(/\\/g, "/"));
        if (matches.length >= MAX_RESULTS) break;
      }
      return { matches, truncated: matches.length >= MAX_RESULTS };
    },
  });
}
