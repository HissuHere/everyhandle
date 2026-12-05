// Installs the packed tool into a throwaway folder and starts it the way an agent app would.
// Also does one real keychain save, load and delete with a made-up value.
import { execSync } from "node:child_process";
import { mkdtempSync, readdirSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, delimiter } from "node:path";
import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const dir = mkdtempSync(join(tmpdir(), "eh-install-"));
const cache = process.env.NPM_CACHE || "G:/dev/npm-cache";
execSync(`npm pack --pack-destination "${dir}"`, { stdio: "pipe" });
const tarball = join(dir, readdirSync(dir).find((f) => f.endsWith(".tgz")));
execSync(`npm install -g --prefix "${join(dir, "prefix")}" "${tarball}" --cache "${cache}"`, { stdio: "pipe" });
const bin = process.platform === "win32" ? join(dir, "prefix") : join(dir, "prefix", "bin");
console.log("installed:", readdirSync(bin).filter((f) => f.startsWith("everyhandle")).join(", "));

const env = { ...process.env, EVERYHANDLE_HOME: join(dir, "home"), EVERYHANDLE_NO_KEYRING: "1" };
const pathKey = Object.keys(env).find((k) => k.toLowerCase() === "path");
env[pathKey] = `${bin}${delimiter}${env[pathKey]}`;
console.log(execSync("everyhandle connect demo", { env, encoding: "utf8" }).trim());

const client = new Client({ name: "install-check", version: "1" });
try {
  await client.connect(new StdioClientTransport({ command: "everyhandle", args: ["mcp"], env }));
  console.log("bare command works:", (await client.listTools()).tools.length, "tools");
  await client.close();
} catch (error) {
  console.log("bare command FAILED:", error.message);
}

process.env.EVERYHANDLE_HOME = join(dir, "keys");
delete process.env.EVERYHANDLE_NO_KEYRING;
const { saveSecret, loadSecret, deleteSecret } = await import("../src/core/secrets.js");
const where = await saveSecret("selftest", { token: "not-a-real-token" });
assert.deepEqual(await loadSecret("selftest"), { token: "not-a-real-token" });
await deleteSecret("selftest");
assert.equal(await loadSecret("selftest"), null);
console.log("secret round trip ok, stored in:", where, "| file left behind:", existsSync(join(dir, "keys", "secrets.json")));
