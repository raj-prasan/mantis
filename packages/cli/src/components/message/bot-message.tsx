import { TextAttributes } from "@opentui/core";
import { useTheme } from "../../providers/theme/context";
import type {
  ClientMessagePart,
  ClientToolCallPart,
} from "../../hooks/use-chat";
import type { Mode } from "@mantis/database/enums";
import { randomLoadingMessage } from "../../../../server/src/constants";

const MAX_TOOL_TITLE_LENGTH = 100;
const MAX_TOOL_DETAIL_LENGTH = 100;
const MAX_TOOL_DETAILS = 3;

type Props = {
  parts: ClientMessagePart[];
  model: string;
  mode: Mode;
  duration?: string;
  streaming?: boolean;
};

function truncate(value: string, max: number): string {
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

function stringArg(args: Record<string, unknown>, key: string): string {
  const value = args[key];
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
}

function toolTitle(part: ClientToolCallPart): string {
  const { args, name } = part;
  switch (name) {
    case "bash":
      return stringArg(args, "command") || "Run command";
    case "read": {
      const path = stringArg(args, "path");
      const start = args.startLine;
      const end = args.endLine;
      if (typeof start === "number" && typeof end === "number") {
        return `${path}:${start}-${end}`;
      }
      if (typeof start === "number") return `${path}:${start}`;
      return path;
    }
    case "write":
    case "edit":
      return stringArg(args, "path");
    case "glob":
      return stringArg(args, "pattern");
    case "grep": {
      const pattern = stringArg(args, "pattern");
      const path = stringArg(args, "path");
      return path ? `${pattern} in ${path}` : pattern;
    }
    default:
      return "";
  }
}

type ToolSummary = {
  details: string[];
  failed: boolean;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function summarizeToolResult(part: ClientToolCallPart): ToolSummary {
  if (!part.result) return { details: [], failed: false };

  let output: unknown;
  try {
    output = JSON.parse(part.result);
  } catch {
    return {
      details: part.result
        .split(/\r?\n/)
        .map((line) => truncate(line.trim(), MAX_TOOL_DETAIL_LENGTH))
        .filter(Boolean)
        .slice(0, MAX_TOOL_DETAILS),
      failed: false,
    };
  }

  if (!isRecord(output)) return { details: [], failed: false };

  switch (part.name) {
    case "bash": {
      const failed = output.success === false;
      if (output.timedOut === true) {
        return { details: ["Timed out"], failed: true };
      }

      const exitCode = typeof output.exitCode === "number" ? output.exitCode : null;
      const stdout = typeof output.stdout === "string" ? output.stdout : "";
      const stderr = typeof output.stderr === "string" ? output.stderr : "";
      const outputText = failed && stderr ? stderr : stdout || stderr;
      const lines = outputText
        .split(/\r?\n/)
        .map((line) => truncate(line.trim(), MAX_TOOL_DETAIL_LENGTH))
        .filter(Boolean)
        .slice(0, MAX_TOOL_DETAILS);

      if (failed && exitCode !== null) lines.unshift(`Exit code ${exitCode}`);
      if (lines.length === 0 && exitCode !== null) lines.push(`Exit code ${exitCode}`);
      return { details: lines, failed };
    }
    case "read": {
      const start = typeof output.startLine === "number" ? output.startLine : null;
      const end = typeof output.endLine === "number" ? output.endLine : null;
      const total = typeof output.lineCount === "number" ? output.lineCount : null;
      if (start !== null && end !== null && total !== null) {
        return {
          details: [`Lines ${start}–${end} of ${total}`],
          failed: false,
        };
      }
      return { details: [], failed: false };
    }
    case "write": {
      const bytes = typeof output.bytesWritten === "number" ? output.bytesWritten : null;
      return {
        details: bytes === null ? [] : [`Wrote ${formatBytes(bytes)}`],
        failed: false,
      };
    }
    case "edit": {
      const replacements = typeof output.replacements === "number" ? output.replacements : null;
      return {
        details: replacements === null
          ? []
          : [`Replaced ${replacements} occurrence${replacements === 1 ? "" : "s"}`],
        failed: false,
      };
    }
    case "glob": {
      if (!Array.isArray(output.matches)) return { details: [], failed: false };
      const matches = output.matches.filter((match): match is string => typeof match === "string");
      const details = [`${matches.length}${output.truncated ? "+" : ""} file${matches.length === 1 ? "" : "s"} found`];
      details.push(...matches.slice(0, 2).map((match) => truncate(match, MAX_TOOL_DETAIL_LENGTH)));
      return { details: details.slice(0, MAX_TOOL_DETAILS), failed: false };
    }
    case "grep": {
      if (!Array.isArray(output.matches)) return { details: [], failed: false };
      const matches = output.matches.filter(isRecord);
      const details = [`${matches.length}${output.truncated ? "+" : ""} match${matches.length === 1 ? "" : "es"} found`];
      for (const match of matches.slice(0, 2)) {
        const path = typeof match.path === "string" ? match.path : "";
        const line = typeof match.line === "number" ? `:${match.line}` : "";
        const text = typeof match.text === "string" ? ` ${match.text}` : "";
        details.push(truncate(`${path}${line}${text}`, MAX_TOOL_DETAIL_LENGTH));
      }
      return { details: details.slice(0, MAX_TOOL_DETAILS), failed: false };
    }
    default:
      return { details: [], failed: false };
  }
}

function formatBytes(bytes: number): string {
  if (bytes < 1_000) return `${bytes} B`;
  if (bytes < 1_000_000) return `${(bytes / 1_000).toFixed(1)} KB`;
  return `${(bytes / 1_000_000).toFixed(1)} MB`;
}

function ReasoningPart({ text }: { text: string }) {
  const { theme } = useTheme();
  const content = text.trim();
  if (!content) return null;

  return (
    <box flexDirection="column">
      <text attributes={TextAttributes.DIM} fg={theme.info}>
        Thinking
      </text>
      <box paddingLeft={1}>
        <text
          attributes={TextAttributes.DIM | TextAttributes.ITALIC}
          fg={theme.textMuted}
        >
          {content}
        </text>
      </box>
    </box>
  );
}

function ToolCallPart({ part }: { part: ClientToolCallPart }) {
  const { theme } = useTheme();
  const done = part.status === "done";
  const summary = done
    ? summarizeToolResult(part)
    : { details: [], failed: false };
  const title = truncate(toolTitle(part), MAX_TOOL_TITLE_LENGTH);
  const failed = summary.failed;
  const statusColor = !done
    ? theme.accent
    : failed
      ? theme.error
      : theme.success;

  return (
    <box
      flexDirection="column"
      border={["left"]}
      borderColor={statusColor}
      backgroundColor={theme.surface}
      paddingX={1}
    >
      <box flexDirection="row" gap={1}>
        <text fg={statusColor} attributes={TextAttributes.BOLD}>
          {!done ? "●" : failed ? "×" : "✓"}
        </text>
        <text fg={theme.accent} attributes={TextAttributes.BOLD}>
          {part.name}
        </text>
        {title && <text fg={theme.text}>{title}</text>}
        {!done && (
          <text attributes={TextAttributes.DIM} fg={theme.textMuted}>
            running
          </text>
        )}
      </box>
      {summary.details.map((detail, index) => (
        <text
          key={`${part.id}-${index}`}
          attributes={TextAttributes.DIM}
          fg={failed ? theme.error : theme.textMuted}
        >
          {detail}
        </text>
      ))}
    </box>
  );
}

function renderPart(part: ClientMessagePart, index: number, textColor: string) {
  switch (part.type) {
    case "reasoning":
      return <ReasoningPart key={index} text={part.text} />;
    case "tool-call":
      return <ToolCallPart key={part.id} part={part} />;
    case "text":
      if (!part.text.trim()) return null;
      return (
        <text key={index} fg={textColor}>
          {part.text}
        </text>
      );
    default: {
      const _exhaustive: never = part;
      return _exhaustive;
    }
  }
}

export function BotMessage({
  parts,
  model,
  mode,
  duration,
  streaming = false,
}: Props) {
  const { theme } = useTheme();
  const modeColor = mode === "plan" ? theme.success : theme.info;

  return (
    <box width="100%" border={["left"]} borderColor={theme.success}>
      <box
        width="100%"
        flexDirection="column"
        gap={1}
        paddingX={2}
        paddingY={1}
      >
        {streaming && parts.length === 0 && (
          <text attributes={TextAttributes.DIM} fg={theme.info}>
            {randomLoadingMessage()}{"..."}
          </text>
        )}
        {parts.map((part, index) => renderPart(part, index, theme.text))}
        {parts.length !== 0 && (
          <box flexDirection="row" gap={1}>
            <text attributes={TextAttributes.DIM}>{model}</text>
            {duration && (
              <>
                <text attributes={TextAttributes.DIM} fg={theme.textMuted}>
                  {">"}
                </text>
                <text attributes={TextAttributes.DIM}>{duration}</text>
              </>
            )}
          </box>
        )}
      </box>
    </box>
  );
}
