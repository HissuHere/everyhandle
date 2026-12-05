# Roadmap

0. **Validate** (before code): ask 5 to 10 people, read Reddit by hand, confirm every "Check" row, test the name.
1. **Core + Bluesky + Mastodon:** identity file, preview, approve, post, profile sync. No developer app needed, so it proves the idea fast.
2. **Telegram, Facebook Pages, Instagram posting, Threads, hand-off kit, scheduler.**
3. **LinkedIn, YouTube, X (show cost), Pinterest.** TikTok only with an honest private-only warning.
4. **Website launch** (a simple page can ship with phase 1).
5. Later: desktop app, hosted version, analytics, inbox.

## Decisions
| Decision | Recommendation |
| --- | --- |
| Where it runs | **Decided (5 Dec 2026):** on each user's own computer, with their own developer apps. No hosted version for now |
| Name | **Decided (5 Dec 2026):** EveryHandle. Trademark, domain and handle checks still to do |
| Logo and colour | **Decided (5 Dec 2026):** branching E, violet `#5B45E0` |
| Licence | **Decided (5 Dec 2026):** MIT |

## Accounts and costs to expect
Developer accounts per platform; X charges per post; domain optional.

## Built in 0.1 (5 December 2026)
Core, CLI, MCP server, demo platform, adapters for the platforms above, hand-off kit, scheduler, undo, website.

## Not built
Browser sign-in (tokens are pasted by hand and some expire quickly), carousels outside Bluesky and Mastodon, Pinterest API, analytics, inbox, desktop app, drift alerts, brand voice notes.

## Known issues
- Not tried on Node 22; it may print an "experimental SQLite" warning there. Built and tested on Node 26.
- An agent that is allowed to drive an interactive terminal could get past the approval prompt.

## Before launch
1. Try each platform with a real test account.
2. Publish to npm and make the GitHub repository.
3. Deploy the website and set up everyhandle.hissu.me.
4. Check trademarks.
