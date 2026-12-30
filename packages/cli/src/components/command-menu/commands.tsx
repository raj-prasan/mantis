import type { Command } from "./types";
import { ThemePicker } from "../../providers/dialog/theme-picker";
import { SessionDialogContent } from "../../providers/dialog/sessions-dialog";
import { ModelDialogContent } from "../../providers/dialog/model-dialog";

import { performLogin } from "../../lib/oauth";
import { clearAuth } from "../../lib/auth";
import { openBillingPortal, openUpgradeCheckout } from "../../lib/upgrade";

export const COMMANDS: Command[] = [
  {
    name: "help",
    description: "Show available commands and shortcuts",
    aliases: ["?"],
    action : (ctx)=> {
      ctx.toast({message: "Opening helo",variant: "success",duration: 3000});
    }
  },
  {
    name: "new",
    description: "Create a new chat",
    action : (ctx)=> {
      ctx.navigate("/")
    }
  },
  {
    name: "agents",
    description: "Switch agents",
    action : (ctx)=> {
      ctx.toast({message: "Switching agent",variant: "success",duration: 3000});
    }

  },
  {
    name: "clear",
    description: "Clear the current conversation",
    aliases: ["reset"],
    action : (ctx)=> {
      ctx.toast({message: "Cleared Chat",variant: "success",duration: 3000});
    }
  },
  {
    name: "models",
    description: "Switch the model used for this session",
    action : (ctx)=> {
      ctx.openDialog({
          title: "Select a model",
          children: <ModelDialogContent />,
        })

    }
  },
  {
    name: "login",
    description : "Sign in with you browser",
    action : async(ctx)=> {
      ctx.toast({message: "Opening browser for login...",variant: "success",duration: 3000});
      try{
        await performLogin();
        ctx.toast({message: "Login successful",variant: "success",duration: 3000});
      }
      catch(err){
        ctx.toast({message: `Login failed: ${err}`,variant: "error",duration: 3000});
      }
    }
  },
  {
    name: "logout",
    description : "Sign out of your account",
    aliases:  ["signout"],
    action : (ctx)=> {
      clearAuth();
      ctx.toast({message: "Logged out",variant: "success",duration: 3000});
    }
  },
  {
    name: "upgrade",
    description : "Buy more credits",
    value : "/upgrade",
    action : async(ctx)=> {
      ctx.toast({message: "Opening checkout...",variant: "info",duration: 3000});

      try{
        await openUpgradeCheckout();
      }
      catch(err){
        ctx.toast({message: `Checkout failed: ${err}`,variant: "error",duration: 3000});
      }
    }
  },
  {
    name: "billing",
    description: "Manage billing and credits",
    action: async (ctx) => {
      ctx.toast({ message: "Opening billing portal...", variant: "info", duration: 3000 });
      try {
        await openBillingPortal();
      }
      catch (err) {
        ctx.toast({ message: `Failed to open billing portal: ${err}`, variant: "error", duration: 3000 });
      }
    },
  },
  {
    name: "theme",
    description : "Change color theme",
    action : (ctx)=> {
      ctx.openDialog({
        title: "Select a theme",
        children: <ThemePicker />,
      });
    }
  },
  {
    name: "sessions",
    description : "Browse past sessions",
    action : (ctx)=> {
      ctx.openDialog({
        title: "Select a session",
        children: <SessionDialogContent />,
      });
    }
  },
  {
    name: "init",
    description: "Create an AGENTS.md file for this project",
    action : (ctx)=> {
      ctx.toast({message: "Initializing the project...",variant: "success",duration: 3000});
    }
  },
  {
    name: "compact",
    description: "Summarize and compact the conversation history",
    action : (ctx)=> {
      ctx.toast({message: "Session Compacted",variant: "success",duration: 3000});
    }
  },
  {
    name: "exit",
    description: "Quit Mantis",
    aliases: ["quit", "q"],
    action : (ctx)=>{ctx.exit()}
  },
];

const COMMAND_TOKEN = /^\/\S*$/;

export function getCommandQuery(value: string): string | null {
  return COMMAND_TOKEN.test(value) ? value.slice(1) : null;
}

export function filterCommands(commands: Command[], query: string): Command[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return commands;

  return commands.filter((command) => {
    const values = [command.name, command.description, ...(command.aliases ?? [])];
    return values.some((value) => value.toLowerCase().includes(normalized));
  });
}

export function getCommandValue(command: Command): string {
  return command.value ?? `/${command.name}`;
}
