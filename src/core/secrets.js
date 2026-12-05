// Tokens go to the system keychain. Where there is none, a user-only file.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { home, inHome } from "./home.js";

let keyring;
async function entry(id) {
  if (process.env.EVERYHANDLE_NO_KEYRING) return null;
  if (keyring === undefined) {
    keyring = await import("@napi-rs/keyring").then((m) => m.Entry, () => null);
  }
  if (!keyring) return null;
  // A separate keychain name per home folder, so test setups never collide.
  const scope = createHash("sha256").update(home()).digest("hex").slice(0, 8);
  return new keyring(`everyhandle-${scope}`, id);
}

const file = () => inHome("secrets.json");
const readFileStore = () => (existsSync(file()) ? JSON.parse(readFileSync(file(), "utf8")) : {});
const writeFileStore = (data) => writeFileSync(file(), JSON.stringify(data, null, 2), { mode: 0o600 });

function dropFromFile(id) {
  const data = readFileStore();
  if (!data[id]) return;
  delete data[id];
  writeFileStore(data);
}

/** Returns "keychain" or "file", so the user can be told where tokens went. */
export async function saveSecret(id, value) {
  const e = await entry(id);
  if (e) {
    try {
      e.setPassword(JSON.stringify(value));
      dropFromFile(id);
      return "keychain";
    } catch {
      // No usable keychain (headless Linux, very long token): use the file.
    }
  }
  writeFileStore({ ...readFileStore(), [id]: value });
  return "file";
}

export async function loadSecret(id) {
  const stored = readFileStore()[id];
  if (stored) return stored;
  const e = await entry(id);
  try {
    const text = e?.getPassword();
    return text ? JSON.parse(text) : null;
  } catch {
    return null;
  }
}

export async function deleteSecret(id) {
  dropFromFile(id);
  try {
    (await entry(id))?.deletePassword();
  } catch {
    // Nothing stored.
  }
}

/** Strips token values from anything that might be printed or saved. */
export function redact(text, secret) {
  let out = String(text);
  for (const value of Object.values(secret ?? {})) {
    if (typeof value === "string" && value.length >= 6) out = out.split(value).join("[hidden]");
  }
  return out;
}
