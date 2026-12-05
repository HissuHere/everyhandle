# Product

## Who it is for
1. **First:** developers and creator-founders who already use an AI agent.
2. **Later:** creators and small businesses who want it with no terminal.
3. **Not now:** large agencies with approval chains.

## Core ideas
- **Identity file** (`identity.yaml`): your name, handle, bios (short, medium, long), photo, banner, links. One source of truth.
- **Plan, approve, apply:** every change is first a preview showing per-platform text, crops, limits and what will be hand-off.
- **Honest result:** each platform ends as Done, Waiting for you, Failed (with reason) or Not possible.

## MCP tools
`accounts_list`, `accounts_check`, `identity_get`, `identity_set`, `profile_diff`, `profile_plan`, `post_plan`, `plan_status`, `queue_list`, `history_list`, `plan_cancel`, `plan_undo`

There is deliberately no tool that connects accounts, approves, publishes or resumes. Do not add one.

## CLI
Run `everyhandle help`. Times are written like `--at 2026-12-11T18:00`.

## Feature ideas (see roadmap.md for what is built)
- `doctor`: finds expired tokens and missing permissions before a post fails.
- Setup wizard per platform, with the exact steps for creating the developer app.
- Cost shown before posting to X.
- Image and video checks and automatic crops per platform.
- Profile snapshots, so any change can be rolled back.
- Drift alert: "your LinkedIn bio no longer matches".
- Alt text prompts.
- Scheduling in your time zone, with missed-time handling.
- Brand voice notes the agent reads.
- Dry run mode and a demo mode with fake accounts, so people can try it with no keys.
- Later: analytics, comment inbox, link-in-bio page, desktop app, hosted version.

## Never
Follow, like or DM bots; mass account creation; scraping; password login.

## What success looks like for v1
A new user goes from install to a real Bluesky post in under 5 minutes, and never sees a false "success".
