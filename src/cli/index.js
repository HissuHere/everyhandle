#!/usr/bin/env node
import { existsSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { parseArgs } from "node:util";

// Node 22 and 23 warn that SQLite is experimental. Hide that one warning only.
const warn = process.emitWarning;
process.emitWarning = (warning, ...rest) => {
  if (!String(warning).includes("SQLite")) warn.call(process, warning, ...rest);
};

const HELP = `EveryHandle: your agent prepares, you approve.

  everyhandle init                      Create your identity file
  everyhandle connect <platform>        Connect an account (try: demo)
  everyhandle disconnect <platform>
  everyhandle platforms                 What each platform can do
  everyhandle doctor                    Check saved logins

  everyhandle identity [set] [--name x] [--bio x] [--link x] [--avatar file] [--banner file]
  everyhandle profile diff              What differs from your identity
  everyhandle profile sync [--to a,b] [--fields name,bio,avatar,banner]

  everyhandle post "text" [--to a,b] [--file f] [--url https://...] [--alt x]
                          [--at 2026-12-11T18:00] [--title x] [--privacy public]

  everyhandle queue | history | show <id>
  everyhandle approve <id>              Send it (asks first; needs a real terminal)
  everyhandle cancel <id>
  everyhandle done <id> <platform>      You finished a hand-off step
  everyhandle undo <id>
  everyhandle pause | resume            Stop or restart all sending
  everyhandle worker                    Keep running to send scheduled posts
  everyhandle mcp                       Start the MCP server (for your agent)`;

async function ask(question, { hidden = false } = {}) {
  let muted = false;
  const output = new Writable({
    write(chunk, encoding, done) {
      if (!muted) process.stdout.write(chunk, encoding);
      done();
    },
  });
  const rl = createInterface({ input: process.stdin, output, terminal: Boolean(process.stdin.isTTY) });
  const answer = rl.question(question);
  muted = hidden;
  try {
    return (await answer).trim();
  } finally {
    rl.close();
    if (hidden) process.stdout.write("\n");
  }
}

const list = (value) => value?.split(",").map((s) => s.trim()).filter(Boolean);

async function main(argv) {
  const [command = "help", ...rest] = argv;
  if (["help", "--help", "-h"].includes(command)) return console.log(HELP);
  if (command === "mcp") return (await import("../mcp/server.js")).serve();

  const text = { type: "string" };
  const { values, positionals } = parseArgs({
    args: rest,
    allowPositionals: true,
    options: {
      to: text, fields: text, file: { type: "string", multiple: true }, url: { type: "string", multiple: true },
      alt: text, at: text, title: text, privacy: text, name: text, bio: text, link: text, avatar: text, banner: text,
    },
  });

  const { createEngine } = await import("../core/engine.js");
  const { adapter, capabilities } = await import("../adapters/index.js");
  const { describePlan, describeList } = await import("../core/format.js");
  const identity = await import("../core/identity.js");
  const { resolve } = await import("node:path");
  const engine = createEngine();
  const [first, second] = positionals;
  const need = (value, what) => {
    if (!value) throw new Error(`Missing ${what}. Run: everyhandle help`);
    return value;
  };
  const show = (plan) => console.log(`\n${describePlan(plan)}\n`);
  const review = (plan) => {
    show(plan);
    console.log(`Nothing sent yet. To send: everyhandle approve ${plan.id}`);
  };

  switch (command) {
    case "init":
      if (!existsSync(identity.identityPath())) identity.writeIdentity({});
      console.log(`Identity file: ${identity.identityPath()}\nTry it with no accounts: everyhandle connect demo`);
      break;
    case "identity": {
      if (first === "set") {
        const patch = {};
        for (const key of ["name", "link"]) if (values[key] !== undefined) patch[key] = values[key];
        // Paths typed here are relative to where you are, not to the identity file.
        for (const key of ["avatar", "banner"]) if (values[key] !== undefined) patch[key] = values[key] && resolve(values[key]);
        if (values.bio !== undefined) patch.bio = { short: values.bio };
        identity.writeIdentity(patch);
      }
      console.log(`${identity.identityPath()}\n`);
      console.log(JSON.stringify(identity.readIdentity(), null, 2));
      break;
    }
    case "platforms":
      for (const c of capabilities()) {
        const can = Object.entries(c.profile).filter(([, v]) => v).map(([k]) => k).join(", ") || "none";
        console.log(`${c.id.padEnd(10)} post: ${c.post.padEnd(15)} profile: ${can.padEnd(26)}`);
      }
      break;
    case "connect": {
      const a = adapter(need(first, "a platform"));
      console.log(`${a.help}\n`);
      const answers = {};
      for (const field of a.fields) answers[field.key] = await ask(`${field.label}: `, { hidden: field.secret });
      const result = await engine.connect(a.id, answers);
      console.log(`Connected ${a.name}${result.name ? ` as ${result.name}` : ""}.`);
      if (result.secretsIn === "file") console.log("No system keychain was used: the token is in a private file in your EveryHandle folder.");
      if (!result.verified && a.fields.length) console.log("This login could not be checked. The first post will show whether it works.");
      break;
    }
    case "disconnect":
      await engine.disconnect(need(first, "a platform"));
      console.log("Disconnected and token removed.");
      break;
    case "doctor": {
      const report = await engine.doctor();
      for (const r of report) console.log(`${r.ok === false ? "FAIL" : r.ok ? "ok  " : "?   "} ${r.platform}: ${r.message}`);
      if (!report.length) console.log("No accounts connected.");
      if (report.some((r) => r.ok === false)) process.exitCode = 1;
      break;
    }
    case "profile":
      if (first === "diff") {
        for (const r of await engine.profileDiff(list(values.to))) {
          const state = r.error ?? (!r.readable ? "cannot be read" : r.differs.length ? `differs: ${r.differs.join(", ")}` : "matches");
          console.log(`${r.platform}: ${state}`);
        }
      } else if (first === "sync") review(await engine.planProfile({ platforms: list(values.to), fields: list(values.fields) }));
      else throw new Error("Use: everyhandle profile diff | sync");
      break;
    case "post": {
      const files = values.file ?? [];
      const urls = values.url ?? [];
      const media = [
        ...files.map((path, i) => ({ path, url: urls[i], alt: values.alt })),
        ...urls.slice(files.length).map((url) => ({ url, alt: values.alt, video: /\.(mp4|mov)(\?|$)/i.test(url) })),
      ];
      review(await engine.planPost({
        text: first ?? "", platforms: list(values.to), media, at: values.at, title: values.title, privacy: values.privacy,
      }));
      break;
    }
    case "approve": {
      const plan = engine.getPlan(need(first, "a plan id"));
      show(plan);
      // Commands an agent runs usually have no terminal, so it cannot say yes for you.
      if (!process.stdin.isTTY || !process.stdout.isTTY) throw new Error("Approval needs you at a real terminal. Nothing was sent.");
      if ((await ask('Type "yes" to send: ')) !== "yes") {
        console.log("Not sent.");
        break;
      }
      if (engine.paused()) console.log("Sending is paused. The plan is approved and goes after: everyhandle resume");
      const done = await engine.approve(plan.id);
      show(done);
      if (done.status === "approved" && done.run_at) console.log("Scheduled. Keep `everyhandle worker` running, or your agent open, at that time.");
      if (done.results.some((r) => r.status === "failed")) process.exitCode = 1;
      break;
    }
    case "show":
      show(engine.getPlan(need(first, "a plan id")));
      break;
    case "queue":
      console.log(describeList(engine.queue()));
      break;
    case "history":
      console.log(describeList(engine.history(30)));
      break;
    case "cancel":
      show(engine.cancel(need(first, "a plan id")));
      break;
    case "done":
      show(engine.markDone(need(first, "a plan id"), need(second, "a platform")));
      break;
    case "undo": {
      const plan = engine.planUndo(need(first, "a plan id"));
      review(plan);
      if (plan.cannot.length) console.log(`By hand: ${plan.cannot.join("; ")}`);
      break;
    }
    case "pause":
    case "resume":
      engine.pause(command === "pause");
      console.log(command === "pause" ? "Sending is paused." : "Sending is on.");
      break;
    case "worker":
      console.log("Sending approved posts when they are due. Press Ctrl+C to stop.");
      for (;;) {
        for (const plan of await engine.tick()) show(plan);
        await new Promise((r) => setTimeout(r, 30_000));
      }
    default:
      throw new Error(`Unknown command "${command}". Run: everyhandle help`);
  }
  engine.close();
}

main(process.argv.slice(2)).catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
