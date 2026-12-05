// Plain-text views shared by the CLI and the MCP server.
import { adapter } from "../adapters/index.js";

const when = (ms) => new Date(ms).toLocaleString();
const LABEL = { done: "Done", waiting: "Waiting for you", failed: "Failed", not_possible: "Not possible", sending: "Sending" };
const show = (value) => (value?.path ? value.path : JSON.stringify(value));
// Platform errors and text must not be able to draw over the approval screen.
// oxlint-disable-next-line no-control-regex
const clean = (s) => s.replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, "?");

export function describePlan(plan) {
  const lines = [`Plan ${plan.id} (${plan.kind}) - ${plan.status}${plan.run_at ? `, set for ${when(plan.run_at)}` : ""}`];
  for (const item of plan.items) {
    const a = adapter(item.platform);
    const result = plan.results.find((r) => r.platform === item.platform);
    lines.push("", a.name);
    if (result) {
      lines.push(`  ${LABEL[result.status]}: ${result.message}`);
      if (result.url) lines.push(`  ${result.url}`);
      if (result.status === "waiting" && result.extra?.steps) {
        lines.push(`  Open ${result.extra.url}`, ...result.extra.steps.map((s) => `  - ${s}`),
          `  Then run: everyhandle done ${plan.id} ${item.platform}`);
      }
      continue;
    }
    if (item.text !== undefined) lines.push(`  Text: ${JSON.stringify(item.text)}`);
    for (const m of item.media ?? []) lines.push(`  File: ${m.path ?? ""} ${m.url ?? ""}`.trimEnd());
    for (const [k, v] of Object.entries(item.set ?? {})) lines.push(`  Change ${k}: ${show(v)}`);
    for (const [k, v] of Object.entries(item.manual ?? {})) lines.push(`  You do ${k} by hand: ${show(v)}`);
    if (item.handoff) lines.push("  You post this one by hand.");
    if (item.remoteId) lines.push(`  Delete post: ${item.url ?? item.remoteId}`);
    if (item.title) lines.push(`  Title: ${JSON.stringify(item.title)}`);
    if (item.cost) lines.push(`  Cost: ${item.cost}`);
    if (item.warning) lines.push(`  Warning: ${item.warning}`);
    for (const issue of item.issues ?? []) lines.push(`  Will not run: ${issue}`);
  }
  if (plan.status === "missed") {
    lines.push("", "This was not sent: the computer was off or asleep for more than 6 hours past its time.");
  }
  return clean(lines.join("\n"));
}

export const describeList = (plans) =>
  plans.length
    ? plans.map((p) => `${p.id}  ${p.status.padEnd(9)} ${p.kind.padEnd(7)} ${when(p.run_at ?? p.created)}  ${p.items.map((i) => i.platform).join(", ")}`).join("\n")
    : "Nothing here.";
