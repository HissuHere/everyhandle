# Architecture

Built as plain JavaScript (ES modules, no compile step). Approval is a CLI prompt in a real terminal; there is no local confirm page. The keychain is used where it works, otherwise a private file.

- **JavaScript on Node**, to be shipped on npm (not published yet). Official MCP SDK. stdio first; local HTTP later.
- **One core, two faces:** MCP server and CLI call the same functions.
- **Adapters**, one per platform, each declaring its capabilities and limits as data. The preview, docs and website table are generated from that data, so they cannot drift.
- **Storage:** SQLite for queue and history; identity file as YAML; tokens in the OS keychain.
- **Scheduler:** use the platform's own scheduling where it exists. Otherwise a local background worker. **A computer that is off cannot post**; say so when scheduling. Optional self-hosted always-on mode later.
- **Media upload:** some platforms (Instagram) fetch media from a public URL. This needs temporary hosting that the user configures. Open problem.
- **OAuth:** the user's own developer app, redirect to localhost where the platform allows it. Check each one.
- **Retries:** safe against double posting (one key per post and platform).
- **Tests:** a fake adapter and recorded responses; no real accounts in CI.
- **Licence:** MIT (decided 5 Dec 2026).

```
agent / terminal -> MCP or CLI -> core (plan, approve, queue) -> adapters -> official APIs
                                       |-> keychain, SQLite, identity.yaml
```
