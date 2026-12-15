import {existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync} from "node:fs"
import { homedir } from "node:os"
import { join } from "node:path"
import { data } from "react-router";

type AuthData = {
  token : string
};

const AUTH_DIR = join(homedir(), ".mantis");
const AUTH_FILE = join (AUTH_DIR, "auth.json");

export function getAuth(): AuthData | null{
  try {
    const data = readFileSync(AUTH_FILE, "utf-8");
    const parsed = JSON.parse(data) as Partial<AuthData>;
    return typeof parsed.token ==="string" ? {token: parsed.token} : null;

  } catch (error) {
    return null;
  }
}
export function saveAuth(data: AuthData){
  if(!existsSync(AUTH_DIR)){
    mkdirSync(AUTH_DIR, {mode: 0o700});

  }
  try {
    writeFileSync(AUTH_FILE,JSON.stringify(data), {mode: 0o700});
  } catch (error) {
  }
}
export function clearAuth(){
  try {
    unlinkSync(AUTH_FILE); 
  } catch (error) {
    
  }
} 