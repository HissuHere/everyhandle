// Serves the built site, opens it in headless Edge, checks width and the demo, saves screenshots, exits.
import { preview } from "vite";
import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const outDir = process.argv[2] ?? tmpdir();
const server = await preview({ root: "site", configFile: "site/vite.config.js", preview: { port: 5299 } });
const edge = ["C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe"].find(existsSync);
const browser = spawn(edge, ["--headless=new", "--remote-debugging-port=9377", `--user-data-dir=${mkdtempSync(join(tmpdir(), "eh-edge-"))}`, "about:blank"]);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let target;
for (let i = 0; i < 40 && !target; i++) {
  await wait(250);
  target = await fetch("http://127.0.0.1:9377/json").then((r) => r.json()).then((l) => l.find((t) => t.type === "page"), () => null);
}
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r, { once: true }));
let id = 0;
const waiting = new Map();
const errors = [];
ws.addEventListener("message", (e) => {
  const m = JSON.parse(e.data);
  if (m.id) waiting.get(m.id)?.(m.result);
  if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.text);
  if (m.method === "Log.entryAdded" && m.params.entry.level === "error") errors.push(`${m.params.entry.text} ${m.params.entry.url ?? ""}`);
});
const send = (method, params = {}) => new Promise((r) => { waiting.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
const evaluate = async (expression) => (await send("Runtime.evaluate", { expression, returnByValue: true })).result.value;
await send("Runtime.enable");
await send("Log.enable");
await send("Page.enable");
// Reduced motion shows every animation in its finished state, so screenshots are complete.
await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });

for (const [name, width, height] of [["desktop", 1280, 900], ["mobile", 360, 780]]) {
  await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: width < 500 });
  for (const [page, path] of [["", ""], ["docs-", "docs"]]) {
    await send("Page.navigate", { url: `http://localhost:5299/${path}` });
    await wait(1500);
    if (!page) {
      // Bring the terminal demo into view so it loads.
      await evaluate("document.getElementById('how').scrollIntoView({ behavior: 'instant' })");
      await wait(1500);
      await evaluate("scrollTo({ top: 0, behavior: 'instant' })");
      await wait(500);
    }
    console.log(name, path || "home", "overflow px:", await evaluate("document.documentElement.scrollWidth - innerWidth"),
      "unfilled:", await evaluate("(document.documentElement.innerHTML.match(/<!--[A-Z]+/g) ?? []).length"));
    const full = await evaluate("document.documentElement.scrollHeight");
    for (const [suffix, clipHeight] of [["top", height], ["full", full]]) {
      const shot = await send("Page.captureScreenshot", { captureBeyondViewport: true, clip: { x: 0, y: 0, width, height: clipHeight, scale: suffix === "full" ? 0.6 : 1 } });
      writeFileSync(join(outDir, `${page}${name}-${suffix}.png`), Buffer.from(shot.data, "base64"));
    }
  }
}
await send("Page.navigate", { url: "http://localhost:5299/" });
await wait(1500);
// One pass with motion on, so errors from the animations are caught too.
await send("Emulation.setEmulatedMedia", { features: [] });
await send("Page.navigate", { url: "http://localhost:5299/" });
await wait(800);
await evaluate("document.getElementById('how').scrollIntoView({ behavior: 'instant' })");
await wait(5000);
for (const path of ["docs", "privacy", "terms", "robots.txt", "sitemap.xml", "llms.txt", "og-image.png"]) console.log(path, (await fetch(`http://localhost:5299/${path}`)).status);
console.log("errors:", errors);
ws.close();
browser.kill();
await server.close();
process.exit(0);
