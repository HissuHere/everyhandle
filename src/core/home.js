import { mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

/** Everything EveryHandle keeps lives in one folder on this computer. */
export function home() {
  const dir = process.env.EVERYHANDLE_HOME || join(homedir(), ".everyhandle");
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  return dir;
}

export const inHome = (...parts) => join(home(), ...parts);
