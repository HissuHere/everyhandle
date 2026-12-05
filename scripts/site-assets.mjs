// Makes the website's icons, social card, font copy, privacy/terms pages and crawler files.
import { copyFileSync, mkdirSync, writeFileSync, readFileSync } from "node:fs";
import sharp from "sharp";

const SITE = "https://everyhandle.hissu.me";
const out = (path) => new URL(`../site/${path}`, import.meta.url);
mkdirSync(out("public/fonts"), { recursive: true });

copyFileSync(new URL("../node_modules/@fontsource-variable/schibsted-grotesk/files/schibsted-grotesk-latin-wght-normal.woff2", import.meta.url), out("public/fonts/schibsted.woff2"));

const logo = readFileSync(new URL("../brand/logo.svg", import.meta.url));
// Tiny sizes get heavier lines so the mark does not blur into a list icon.
const favicon = logo.toString().replace('stroke-width="5"', 'stroke-width="7"').replaceAll('r="6"', 'r="6.5"');
writeFileSync(out("public/favicon.svg"), favicon);
for (const [name, size] of [["icon-512.png", 512], ["apple-touch-icon.png", 180]]) {
  await sharp(logo, { density: 900 }).resize(size, size).png().toFile(out(`public/${name}`).pathname.replace(/^\/(\w:)/, "$1"));
}

const card = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
<rect width="1200" height="630" fill="#5B45E0"/>
<g font-family="Segoe UI, Arial" fill="#fff"><text x="90" y="350" font-size="96" font-weight="800">Change it once.</text>
<text x="90" y="430" font-size="38">Open-source MCP server for your social accounts.</text>
<text x="200" y="154" font-size="44" font-weight="700">EveryHandle</text></g>
<g transform="translate(90 90) scale(1.4)"><path d="M44 16H19V48H44M19 32H44" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><g fill="#fff"><circle cx="45" cy="16" r="6"/><circle cx="45" cy="32" r="6"/><circle cx="45" cy="48" r="6"/></g></g></svg>`);
await sharp(card).png().toFile(out("public/og-image.png").pathname.replace(/^\/(\w:)/, "$1"));

const page = (slug, title, description, body) => `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${title} | EveryHandle</title><meta name="description" content="${description}" />
<link rel="canonical" href="${SITE}/${slug}" /><link rel="icon" type="image/svg+xml" href="/favicon.svg" />
<link rel="stylesheet" href="/style.css" />
</head>
<body>
<header class="top"><a class="brand" href="/"><img src="/favicon.svg" alt="" width="32" height="32" />EveryHandle</a></header>
<main class="plain"><h1>${title}</h1>
${body}
<p>Last updated 5 December 2026.</p></main>
</body>
</html>
`;
writeFileSync(out("privacy.html"), page("privacy", "Privacy", "What EveryHandle stores and where.", `
<p>EveryHandle runs on your own computer. We run no server that receives your accounts, tokens, posts or profile.</p>
<h2>What the tool keeps on your computer</h2>
<p>Your identity file, connected account IDs, plans, results and a copy of a profile's old values so a change can be undone. Prepared photos are saved beside them. Tokens go to your system keychain, or to a private file where there is none. All of this is in the <code>.everyhandle</code> folder in your home folder, apart from keychain entries.</p>
<p>Running <code>everyhandle disconnect</code> removes that account's token. Deleting the folder removes the rest.</p>
<h2>Where data goes</h2>
<p>To the platforms you connect, when you check a login, compare profiles or approve a plan. Their own privacy terms apply. Your AI app also sees what the tool returns to it.</p>
<h2>This website</h2>
<p>This website has no analytics and sets no cookies. The web host may keep ordinary request logs.</p>`));
writeFileSync(out("terms.html"), page("terms", "Terms", "Terms for using EveryHandle.", `
<p>EveryHandle is open-source software under the MIT licence, provided as is, with no warranty.</p>
<p>You are responsible for what you publish, for the developer apps and tokens you create, for any fees a platform charges you, and for following each platform's rules. A platform can limit or close an account; this tool cannot prevent that.</p>
<p>EveryHandle is not connected to or endorsed by any platform it names.</p>`));

writeFileSync(out("public/robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
writeFileSync(out("public/sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${["", "docs", "privacy", "terms"].map((p) => `  <url><loc>${SITE}/${p}</loc><lastmod>2026-12-05</lastmod></url>`).join("\n")}
</urlset>\n`);
writeFileSync(out("public/llms.txt"), `# EveryHandle

> Open-source (MIT) MCP server and CLI. An AI agent prepares social posts and profile changes; the user approves each one in a terminal. Runs on the user's computer. Official APIs only.

- Docs: ${SITE}/docs
- Source code: https://github.com/HissuHere/everyhandle
- Platforms and limits: ${SITE}/#platforms
- Set up: ${SITE}/#setup
- Questions: ${SITE}/#questions
`);
console.log("Site assets written.");
