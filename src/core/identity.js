import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, resolve } from "node:path";
import { parse, stringify } from "yaml";
import { inHome } from "./home.js";
import { length, trim } from "./text.js";

export const identityPath = () => inHome("identity.yaml");

const EMPTY = { name: "", bio: { short: "", medium: "", long: "" }, link: "", avatar: "", banner: "" };

export function readIdentity() {
  const data = existsSync(identityPath()) ? parse(readFileSync(identityPath(), "utf8")) || {} : {};
  const bio = typeof data.bio === "string" ? { short: data.bio } : data.bio;
  return { ...EMPTY, ...data, bio: { ...EMPTY.bio, ...bio } };
}

export function writeIdentity(patch) {
  const now = readIdentity();
  const next = { ...now, ...patch, bio: { ...now.bio, ...(typeof patch.bio === "string" ? { short: patch.bio } : patch.bio) } };
  writeFileSync(identityPath(), stringify(next));
  return next;
}

/** Image paths in the file are relative to the file itself. */
export const identityFile = (value) =>
  value ? (isAbsolute(value) ? value : resolve(dirname(identityPath()), value)) : "";

/** The longest bio that fits, or the shortest one cut down. */
export function bioFor(identity, max) {
  const all = Object.values(identity.bio).filter(Boolean).sort((a, b) => length(b) - length(a));
  if (!all.length) return "";
  return all.find((b) => !max || length(b) <= max) ?? trim(all.at(-1), max);
}
