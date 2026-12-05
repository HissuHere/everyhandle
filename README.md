# EveryHandle

Your AI agent prepares social posts and profile changes. **You approve. Then it sends.**
Open source (MIT). Runs on your computer.

## Try it in two minutes
Built and tested on Node 26 (Node 22.13 or newer should work). Nothing leaves your computer.
```
git clone https://github.com/HissuHere/everyhandle.git
cd everyhandle
npm install
npm install -g .
everyhandle init
everyhandle connect demo
everyhandle post "Hello"
everyhandle approve <id>     (type: yes)
```

## Add it to your AI
Claude Code:
```
claude mcp add everyhandle -- everyhandle mcp
```
Other MCP apps:
```json
{ "mcpServers": { "everyhandle": { "command": "everyhandle", "args": ["mcp"] } } }
```
If a Windows app cannot start it, use `"command": "cmd", "args": ["/c", "everyhandle", "mcp"]`.

Then ask: *"Prepare a post saying we shipped, for Bluesky."* Your AI shows a plan with an id. You run `everyhandle approve <id>`.

## Connect your accounts
| Platform | Setup guide | Posts | Profile changes |
| --- | --- | --- | --- |
| Bluesky | [guide](docs/setup/bluesky.md) | Text, pictures | Name, bio, photo, banner |
| Mastodon | [guide](docs/setup/mastodon.md) | Text, pictures, video | Name, bio, photo, banner |
| Telegram channel | [guide](docs/setup/telegram.md) | Text, picture, video | Description, photo |
| Instagram | [guide](docs/setup/instagram.md) | Picture, Reel | By hand |
| Facebook Page | [guide](docs/setup/facebook.md) | Text, picture | About line |
| Threads | [guide](docs/setup/threads.md) | Text, picture, video | By hand |
| X (paid) | [guide](docs/setup/x.md) | Text | By hand |
| LinkedIn | [guide](docs/setup/linkedin.md) | Text | By hand |
| YouTube | [guide](docs/setup/youtube.md) | Video | Description |
| TikTok | [guide](docs/setup/tiktok.md) | Video (private) | By hand |
| Pinterest | | By hand | By hand |

"By hand" means EveryHandle prepares it and you finish.

## Commands
```
everyhandle help                 all commands
everyhandle identity set --name "Sam" --bio "Builder" --avatar me.jpg
everyhandle profile diff         what differs
everyhandle profile sync         prepare the changes
everyhandle post "text" --to bluesky,mastodon --file photo.jpg --at 2026-12-11T18:00
everyhandle queue                waiting plans
everyhandle approve <id>         send
everyhandle cancel <id>
everyhandle undo <id>
everyhandle pause                stop all sending
everyhandle worker               keep running for scheduled posts
```

## Good to know
- Scheduled posts need your computer on, with your AI app or `everyhandle worker` running. More than 6 hours late is not sent.
- At most 20 posts per platform per day.
- Undo deletes posts where the platform allows it, and restores old name and bio. Old photos you put back yourself.
- An AI that is allowed to type into your terminal could get around approval. Do not allow it to run `everyhandle approve`.

## If something fails
| Message | What to do |
| --- | --- |
| `... is not connected` | Run `everyhandle connect <platform>` |
| `said 401` or `said 403` | The token is wrong, expired or missing a permission. Connect again |
| `Approval needs you at a real terminal` | Run approve yourself, in a normal terminal window |
| `may or may not have gone through` | Check the platform before trying again |

## For developers
`npm run lint`, `npm test`, `node scripts/smoke.mjs`, `npm run site:build`. See [AGENTS.md](AGENTS.md), [SECURITY.md](SECURITY.md) and the [planning notes](docs/plan/).
