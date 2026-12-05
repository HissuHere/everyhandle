// The conversation, played on a real-looking terminal with the Stageshow kit (site/kit, MIT).
import { createRoot } from "react-dom/client";
import { Stage } from "./kit/stage";
import { Window, Prompt, Caret } from "./kit/window";

const ASK = "Post “Version 2 is out” to Bluesky and Mastodon on Friday at 6pm.";
const initial = { ask: "", plan: 0, command: "", yes: "", done: false };
const poster = {
  ask: ASK, plan: 4, command: "everyhandle approve 3f9a1c2e", yes: "yes", done: true,
};
const PLAN = [
  "Plan 3f9a1c2e, set for Friday 6pm. Not sent yet.",
  "  Bluesky   “Version 2 is out”",
  "  Mastodon  “Version 2 is out”",
  "To approve it, run: everyhandle approve 3f9a1c2e",
];

async function script(a) {
  await a.wait(500);
  await a.type("ask", ASK, { interval: 28 });
  await a.wait(500);
  for (let line = 1; line <= PLAN.length; line++) {
    await a.set({ plan: line });
    await a.wait(260);
  }
  await a.wait(900);
  await a.type("command", poster.command, { interval: 36 });
  await a.wait(500);
  await a.type("yes", "yes", { interval: 160 });
  await a.wait(400);
  await a.set({ done: true });
  await a.wait(1500);
}

function Scene({ s, layout }) {
  const compact = layout === "compact";
  return (
    <Window chrome="terminal" title="your agent, then your terminal" className="term" style={{ width: compact ? 340 : 660, height: compact ? 290 : 260 }}>
      <div className="term-line term-you">You: {s.ask}{!s.plan && <Caret still />}</div>
      {PLAN.slice(0, s.plan).map((line) => (
        <div className="term-line" key={line}>{line}</div>
      ))}
      {(s.command || s.done) && <Prompt path="~">{s.command}</Prompt>}
      {s.yes !== "" && <div className="term-line">Type “yes” to send: {s.yes}</div>}
      {s.done && <div className="term-line term-ok">Approved. It goes out Friday at 6pm.</div>}
    </Window>
  );
}

export function mount(node) {
  createRoot(node).render(
    <Stage
      width={660}
      height={260}
      compact={{ below: 560, width: 340, height: 290 }}
      initial={initial}
      poster={poster}
      script={script}
      play="once"
      theme="dark"
      accent="#5B45E0"
    >
      {(s, _rect, layout) => <Scene s={s} layout={layout} />}
    </Stage>,
  );
}
