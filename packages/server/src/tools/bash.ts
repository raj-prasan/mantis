import { tool } from "ai";
import { z } from "zod";

const MAX_OUTPUT = 20_000;
const DEFAULT_TIMEOUT = 30_000;

function truncateOutput(output: string): string {
  if (output.length <= MAX_OUTPUT) return output;
  return `${output.slice(0, MAX_OUTPUT)}\n... output truncated ...`;
}

export function createBashTool(cwd: string) {
  return tool({
    description:
      "Execute a shell command in the project directory. Use this for running tests, builds, git operations, package installs, and other shell commands.",
    inputSchema: z.object({
      command: z.string().min(1).describe("The shell command to execute"),
      timeout: z
        .number()
        .int()
        .positive()
        .max(300_000)
        .describe("Timeout in milliseconds")
        .default(DEFAULT_TIMEOUT),
    }),
    execute: async ({ command, timeout }) => {
      const isWindows = process.platform === "win32";
      const workingDirectory = cwd || process.cwd();
      const proc = Bun.spawn(
        isWindows
          ? ["cmd.exe", "/d", "/s", "/c", command]
          : ["/bin/bash", "-lc", command],
        {
          cwd: workingDirectory,
          stdout: "pipe",
          stderr: "pipe",
          env: process.env,
        },
      );
      const stdoutPromise = new Response(proc.stdout).text();
      const stderrPromise = new Response(proc.stderr).text();

      let timedOut = false;
      let timeoutId: ReturnType<typeof setTimeout> | undefined;
      const timeoutPromise = new Promise<never>((_, reject) => {
        timeoutId = setTimeout(() => {
          timedOut = true;
          proc.kill();
          reject(new Error(`Command timed out after ${timeout}ms`));
        }, timeout);
      });

      try {
        const [stdout, stderr, exitCode] = await Promise.race([
          Promise.all([
            stdoutPromise,
            stderrPromise,
            proc.exited,
          ]),
          timeoutPromise,
        ]);

        return {
          stdout: truncateOutput(stdout),
          stderr: truncateOutput(stderr),
          exitCode,
          success: exitCode === 0,
          timedOut,
        };
      } catch (error) {
        if (timedOut) {
          const [stdout, stderr] = await Promise.all([
            stdoutPromise.catch(() => ""),
            stderrPromise.catch(() => ""),
          ]);
          return {
            stdout: truncateOutput(stdout),
            stderr: truncateOutput(stderr),
            exitCode: null,
            success: false,
            timedOut: true,
          };
        }
        throw error;
      } finally {
        if (timeoutId) clearTimeout(timeoutId);
      }
    },
  });
}
