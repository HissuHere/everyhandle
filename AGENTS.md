# Working on EveryHandle

Version 0.1 is built (5 December 2026). Read `docs/plan/product.md`, `docs/plan/platforms.md` and `docs/plan/safety.md` first.

## House rules
- Commit straight to `main`; push only when asked. No `Co-Authored-By` trailer.
- Big installs and caches go under `G:\dev`.
- User-facing text is plain: short sentences, no jargon.
- Never commit tokens, app secrets or real account data.

## Product rules (do not break)
- Official APIs only. No scraping or browser automation. Never ask for a main password; a Bluesky app password is fine.
- Public pages carry no "experimental" labels (owner's choice, 5 December 2026). `docs/plan/platforms.md` records what is confirmed on live accounts; confirm each platform before publishing.
- Nothing publishes or changes a profile without a preview and the user's approval (default).
- Report each platform's result separately. Never report a partial success as success.
- Tokens stay on the user's machine and never appear in tool output or logs.

## Map
| Area | Where |
| --- | --- |
| Plan, approve, send, undo | `src/core/engine.js` |
| Platforms and what each can do | `src/adapters/` (`index.js` lists them) |
| CLI and MCP server | `src/cli/index.js`, `src/mcp/server.js` |
| Website | `site/` (shared header and footer in `site/parts/`; table, FAQ, demo data and the docs setup guides are filled in by `site/vite.config.js`; docs page text is `site/docs.html`) |

User guides are in `docs/setup/`. Keep them in step with the connectors.

## Check your work
`npm run lint`, `npm test`, `node scripts/smoke.mjs`, `npm run site:build`, `node scripts/shots.mjs <folder>`.
Tests never touch a real platform.
