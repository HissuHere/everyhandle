import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { adapters, capabilities } from "../src/adapters/index.js";
import { VERSION } from "../src/core/version.js";
import * as icons from "simple-icons";

const SITE = "https://everyhandle.hissu.me";
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const FAQ = [
  ["Is EveryHandle free?", "The code is free and MIT licensed. Some platforms charge for their API. X charges for every post."],
  ["Can it change my Instagram bio, photo or highlights?", "No. We found no official way to do that. EveryHandle prepares the photo and text and you finish it on Instagram. Highlights are not handled."],
  ["Will my TikTok posts be public?", "Not with your own unaudited TikTok app. Those posts are visible only to you."],
  ["Can my agent post without asking me?", "It has no tool that can approve. You approve in your own terminal. An agent you allow to control your terminal could get around this, so keep an eye on what it may run."],
  ["Do I need developer accounts?", "Not for Bluesky, Mastodon or a Telegram bot. Meta, X, LinkedIn, YouTube and TikTok need your own developer app and tokens, and some tokens expire often."],
  ["Can I use it without any accounts?", "Yes. Connect the demo platform. Nothing leaves your computer."],
];

// Bare platform marks from Simple Icons. It carries no LinkedIn mark, so LinkedIn is shown by name only.
function icon(name) {
  const key = name.split(" ")[0];
  const mark = icons[`si${key[0]}${key.slice(1).toLowerCase()}`];
  if (!mark) return '<span class="ico"></span>';
  return `<svg class="ico" style="--brand:#${mark.hex}" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="${mark.path}"/></svg>`;
}

const part = (name) => readFileSync(new URL(`parts/${name}.html`, import.meta.url), "utf8").trim();

// The setup guides in docs/setup are the source, so the website cannot drift from them. They use only simple Markdown.
const inline = (s) =>
  esc(s)
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/https:\/\/[^\s<]+[^\s<.,)]/g, (url) => (url.includes("example.com") ? url : `<a href="${url}" rel="noreferrer">${url}</a>`));
function markdown(text) {
  return text.split(/^```.*$/m).map((chunk, i) => {
    if (i % 2) return `<pre><code>${esc(chunk.trim())}</code></pre>`;
    return chunk.split(/\n{2,}/).map((block) => block.trim()).filter(Boolean).map((block) => {
      const lines = block.split("\n");
      const items = lines.filter((l) => /^(\d+\.|-) /.test(l));
      if (!items.length) return `<p>${inline(lines.join(" "))}</p>`;
      const lead = lines.slice(0, lines.indexOf(items[0]));
      const tag = items[0].startsWith("-") ? "ul" : "ol";
      return `${lead.length ? `<p>${inline(lead.join(" "))}</p>` : ""}<${tag}>${items.map((l) => `<li>${inline(l.replace(/^(\d+\.|-) /, ""))}</li>`).join("")}</${tag}>`;
    }).join("\n");
  }).join("\n");
}
function guides() {
  const dir = new URL("../docs/setup/", import.meta.url);
  // Easiest first.
  const order = ["bluesky", "mastodon", "telegram"];
  const rank = (f) => (order.indexOf(f.slice(0, -3)) + 1 || 9);
  return readdirSync(dir).filter((f) => f.endsWith(".md")).sort((a, b) => rank(a) - rank(b)).map((file) => {
    const [first, ...rest] = readFileSync(new URL(file, dir), "utf8").replace(/\r\n/g, "\n").split("\n");
    const title = first.replace(/^# /, "");
    return `<details id="setup-${file.slice(0, -3)}"><summary><span class="tag">${icon(title)}${esc(title)}</span></summary>\n${markdown(rest.join("\n"))}\n</details>`;
  }).join("\n");
}
function limits() {
  const rows = capabilities().map((c) => `<tr><th scope="row">${esc(c.name)}</th><td>${c.textLimit ? c.textLimit.toLocaleString("en-US") : "By hand"}</td><td>${adapters[c.id].remove ? "Yes" : "No"}</td></tr>`);
  return `<table><thead><tr><th scope="col">Platform</th><th scope="col">Characters per post</th><th scope="col">Can delete</th></tr></thead><tbody>${rows.join("")}</tbody></table>`;
}

// The tables come from the same data the tool uses.
function table() {
  const cell = (ok) => (ok ? '<td class="yes">Agent</td>' : '<td class="no">By hand</td>');
  const rows = capabilities().map((c) => `<tr><th scope="row"><span class="tag">${icon(c.name)}${esc(c.name)}</span></th>
<td>${esc(c.post)}${c.warning ? " (private only)" : ""}</td>${cell(c.profile.name)}${cell(c.profile.bio)}${cell(c.profile.avatar)}</tr>`);
  return `<table><thead><tr><th scope="col">Platform</th><th scope="col">Posting</th><th scope="col">Name</th><th scope="col">Bio</th><th scope="col">Photo</th></tr></thead><tbody>${rows.join("\n")}</tbody></table>`;
}

const jsonLd = () => ({
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "Organization", "@id": `${SITE}/#org`, name: "EveryHandle", url: `${SITE}/`, logo: `${SITE}/icon-512.png` },
    { "@type": "WebSite", url: `${SITE}/`, name: "EveryHandle", publisher: { "@id": `${SITE}/#org` } },
    {
      "@type": "SoftwareApplication", name: "EveryHandle", url: `${SITE}/`, softwareVersion: VERSION,
      applicationCategory: "DeveloperApplication", operatingSystem: "Windows, macOS, Linux",
      description: "Open-source MCP server and CLI that lets an AI agent prepare social posts and profile changes for you to approve.",
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      image: `${SITE}/og-image.png`,
      license: "https://opensource.org/license/mit",
      sameAs: ["https://github.com/HissuHere/everyhandle"],
      softwareHelp: `${SITE}/docs`,
      author: { "@type": "Person", name: "Hasnain Amer", url: "https://hasnain.hissu.me/" },
    },
    { "@type": "FAQPage", mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
  ],
});

const safeJson = (value) => JSON.stringify(value).replace(/</g, "\\u003c");

export default defineConfig({
  plugins: [react(), {
    name: "everyhandle-content",
    transformIndexHtml: (html) =>
      html
        .replace("<!--HEADER-->", () => part("header"))
        .replace("<!--FOOTER-->", () => part("footer"))
        .replace("<!--GUIDES-->", guides)
        .replace("<!--LIMITS-->", limits)
        .replace("<!--JSONLD-->", () => `<script type="application/ld+json">${safeJson(jsonLd())}</script>`)
        .replace("<!--TABLE-->", table)
        .replace(/<!--ICON:(\w+)-->/g, (_, name) => icon(name))
        .replace("<!--FAQ-->", () => FAQ.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join("\n")),
  }],
  build: {
    rollupOptions: {
      input: Object.fromEntries(["index", "docs", "privacy", "terms"].map((p) => [p, fileURLToPath(new URL(`${p}.html`, import.meta.url))])),
    },
  },
  server: { port: 5210 },
});
