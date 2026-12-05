// A real end-to-end run: the CLI and the MCP server as separate processes, demo platform only.
import { spawnSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const cli = fileURLToPath(new URL("../src/cli/index.js", import.meta.url));
const env = { ...process.env, EVERYHANDLE_HOME: mkdtempSync(join(tmpdir(), "eh-smoke-")), EVERYHANDLE_NO_KEYRING: "1" };
const run = (...args) => {
  const r = spawnSync(process.execPath, [cli, ...args], { env, encoding: "utf8", input: "yes\n" });
  console.log(`$ everyhandle ${args.join(" ")}\n${r.stdout}${r.stderr}`);
  return r;
};

run("help");
run("init");
run("connect", "demo");
run("identity", "set", "--name", "Sam", "--bio", "Builder", "--avatar", "brand/logo-preview.png");
run("platforms");
run("doctor");
run("profile", "diff");
const planned = run("post", "Hello from the smoke test");
const id = planned.stdout.match(/approve (\w+)/)[1];
const approve = run("approve", id);
assert.equal(approve.status, 1, "piping yes must not approve");
assert.match(approve.stderr, /real terminal/);

const client = new Client({ name: "smoke", version: "1" });
await client.connect(new StdioClientTransport({ command: process.execPath, args: [cli, "mcp"], env, stderr: "inherit" }));
console.log("MCP tools:", (await client.listTools()).tools.map((t) => t.name).join(", "));
const out = await client.callTool({ name: "profile_plan", arguments: {} });
console.log(out.content[0].text);
assert.match(out.content[0].text, /NOT SENT/);
await client.close();
console.log("SMOKE OK");
