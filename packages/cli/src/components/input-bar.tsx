import { useEffect, useRef, useState } from "react";
import type { KeyBinding, TextareaRenderable } from "@opentui/core";
import { StatusBar } from "./status-bar";
import {
  CommandMenu,
  getCommandQuery,
  getCommandValue,
  useCommandMenu,
  type Command,
  type CommandContext,
} from "./command-menu";
import { useKeyboard, useRenderer } from "@opentui/react";
import { readdir } from "node:fs/promises";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { useToast } from "../providers/toast";
import { useNavigate } from "react-router";
import { useKeyboardLayer } from "../providers/keyboard-layer";
import { useDialog } from "../providers/dialog";
import { useTheme } from "../providers/theme/context";
import { usePromptConfig } from "../providers/prompt-config";
type Props = {
  onSubmit: (text: string)=> void;
  disabled? : boolean;
  clearOnSubmit?: boolean;
}

export const TEXT_AREA_KEY_BINDINGS : KeyBinding[] = [
  {name: "return" , action: "submit"},
  {name: "enter" , action: "submit"},
  {name: "return" , shift: true, action: "newline"},
  {name: "enter" , shift: true, action: "newline",}
]

export function Inputbar({ onSubmit, disabled = false, clearOnSubmit = false }: Props) {
  const { mode, toggleMode, setMode, setModel } = usePromptConfig();
  const {openDialog, closeDialog} = useDialog()
  const { theme } = useTheme();
  const navigate = useNavigate();
  const renderer = useRenderer();
  const { toast } = useToast();
  const textareaRef = useRef<TextareaRenderable | null>(null);
  const [value, setValue] = useState("");
  const [fileCommands, setFileCommands] = useState<Command[]>([]);
  const [fileLoading, setFileLoading] = useState(false);
  const {isTopLayer, setResponder} = useKeyboardLayer();
  const fileReference = getFileReferenceQuery(value);

  useEffect(() => {
    if (!fileReference) {
      setFileCommands([]);
      setFileLoading(false);
      return;
    }

    let ignore = false;
    const root = resolve(process.cwd());
    const directory = resolve(root, fileReference.directory || ".");
    const relativeDirectory = relative(root, directory);

    if (
      relativeDirectory === ".." ||
      relativeDirectory.startsWith(`..${sep}`) ||
      isAbsolute(relativeDirectory)
    ) {
      setFileCommands([]);
      setFileLoading(false);
      return;
    }

    setFileLoading(true);
    const loadFiles = async () => {
      try {
        const entries = await readdir(directory, { withFileTypes: true });
        if (ignore) return;
        setFileCommands(
          entries.map((entry) => {
            const entryPath = `${fileReference.directory}${entry.name}`;
            const isDirectory = entry.isDirectory();
            return {
              name: entry.name,
              description: "",
              value: `@${entryPath}${isDirectory ? "/" : ""}`,
            };
          }),
        );
      } catch (error) {
        if (ignore) return;
        setFileCommands([]);
        toast({
          message: error instanceof Error ? error.message : String(error),
          variant: "error",
          duration: 3000,
        });
      } finally {
        if (!ignore) setFileLoading(false);
      }
    };

    void loadFiles();
    return () => {
      ignore = true;
    };
  }, [fileReference?.directory, toast]);

  const handleExecute = (command: Command) => {
    if (command.action){
      command.action({
        exit: () => renderer.destroy(),
        toast,
        openDialog,
        closeDialog,
        navigate,
        mode, 
        setMode, 
        setModel
      });
      return
    }
    const next = `${getCommandValue(command)} `;
    const buffer = textareaRef.current?.editBuffer;
    if (buffer) {
      buffer.replaceText(next);
      buffer.setCursor(0, next.length);
    }
    setValue(next);
  };

  const handleFileReference = (command: Command) => {
    if (!fileReference) return;
    const selection = getCommandValue(command);
    const next = `${value.slice(0, fileReference.start)}${selection}${selection.endsWith("/") ? "" : " "}`;
    const buffer = textareaRef.current?.editBuffer;
    if (buffer) {
      buffer.replaceText(next);
      buffer.setCursor(0, next.length);
    }
    setValue(next);
  };

  const handleMenuExecute = (command: Command) => {
    if (fileReference) {
      handleFileReference(command);
      return;
    }
    handleExecute(command);
  };

  const commandMenu = useCommandMenu({
    value,
    commands: fileReference ? fileCommands : undefined,
    getQuery: (currentValue) =>
      fileReference ? fileReference.name : getCommandQuery(currentValue),
    enabled: !disabled,
    onExecute: handleMenuExecute,
  });

  const handleSubmit = () => {
    const text = textareaRef.current?.editBuffer.getText() ?? value;
    if (!text.trim()) return;
    onSubmit(text);
    if (clearOnSubmit) {
      textareaRef.current?.setText("");
      setValue("");
    }
  };

  useKeyboard((key) => {
    if (disabled) return;
    if (!isTopLayer("base")) return;
    if (key.name === "tab") {
      key.preventDefault();
      toggleMode();
    }
  })

  //register the base layer responder for ctrl+c dismissal
  useEffect(()=>{
    setResponder("base", ()=> {
      if(disabled) return false

      const textarea = textareaRef.current;
      if(textarea && textarea.plainText.length> 0){
        textarea.setText("")
        return true
      }
      return false;
    });
    return ()=> setResponder("base" , null)
  },[disabled, setResponder])
  return(
    <box width="100%" alignItems="center" flexDirection="column">
      {commandMenu.isOpen && (
        <CommandMenu
          commands={commandMenu.matches}
          activeIndex={commandMenu.activeIndex}
          onSelect={commandMenu.select}
          onExecute={handleMenuExecute}
          emptyMessage={
            fileReference
              ? fileLoading
                ? "Loading files..."
                : "No files or folders found"
              : undefined
          }
        />
      )}
      <box
      width="100%"
      border={["left"]}
      borderStyle="single"
      borderColor={theme.accent}
      >
        <box
        position="relative"
        justifyContent="center"
        paddingX={2}
        paddingY={1}
        backgroundColor={theme.surface}
        width="100%"
        minWidth={78}
        gap={1}
        >
          <textarea ref={textareaRef} 
          focused= {!disabled && (isTopLayer("base") || isTopLayer("command"))}
          keyBindings={TEXT_AREA_KEY_BINDINGS}
          placeholder={`Ask anything... Fix a bug in the database`}
          onContentChange={() => setValue(textareaRef.current?.editBuffer.getText() ?? "")}
          onSubmit={handleSubmit}
          />
          <StatusBar />
        </box>
        
      </box>
    </box>
  )
}

function getFileReferenceQuery(value: string) {
  const match = /(?:^|\s)@([^\s]*)$/.exec(value);
  if (!match) return null;

  const reference = match[1];
  if (reference === undefined) return null;
  const separatorIndex = Math.max(reference.lastIndexOf("/"), reference.lastIndexOf("\\"));
  const directory =
    separatorIndex < 0
      ? ""
      : `${reference.slice(0, separatorIndex + 1).replace(/\\/g, "/")}`;

  return {
    start: value.length - reference.length - 1,
    directory,
    name: reference.slice(separatorIndex + 1),
  };
}
