# Research (5 December 2026)

## Limits of this research
- **No Reddit threads were read.** Web search returned none, and Reddit is blocked in the in-app browser. Nothing here is a direct quote of what Reddit users want. Do this by hand before building (questions at the end).
- Most sources are vendor blogs and review sites with their own interests. Check official docs before building.

## What people complain about
| Signal | Strength | Source |
| --- | --- | --- |
| Hootsuite and Buffer get expensive with more accounts | Several reviews, small sample | [G2](https://www.g2.com/products/buffer/reviews_and_filters), [Capterra](https://capterra.com/p/143492/Buffer/reviews/) |
| Accounts disconnect | One review | Capterra |
| Same text everywhere performs badly; people want per-platform edits | Vendor guides | [Planable](https://planable.io/blog/schedule-social-media-posts/) |
| Self-hosting means registering a developer app on each platform; this is the main pain | Several guides | [Postiz guide](https://bababuilds.com/blog/postiz-setup-guide/), [cost write-up](https://www.nodesparks.com/blog/self-hosted-social-media-scheduler) |
| An agent with publish access can make a costly mistake in one turn | One developer | [postiz-mcp](https://solomonneas.dev/projects/postiz-mcp) |
| Fear of bans from browser automation and high volume | Several vendor and news pieces | [rulebook](https://www.blotato.com/research/social-media-automation-rulebook) |

## What we infer users want (not proven)
1. Free or cheap, no per-channel price.
2. Setup that does not take an evening.
3. Posts that do not fail silently.
4. A version per platform from one idea.
5. Control: preview before anything goes out.
6. No risk to their accounts.
7. One place to change name, bio, photo and link. We found little evidence either way (one hobby script, preview tools).

## Competitors
Posting through MCP is already crowded. "Another scheduler" will not stand out.

| Project | Notes |
| --- | --- |
| [Postiz](https://postiz.com/) | Open source, MCP and CLI, hosted plans. The leader to compare against |
| [TryPost](https://github.com/trypostit/trypost) | Open source (AGPL), MCP with many tools |
| OpenPost | Self-hosted, MCP |
| Mixpost | Self-hosted; a third party says API and MCP are paid |
| [social-mcp](https://github.com/carlosmezquita/social-mcp) | Small Go server |
| Hosted: PostEverywhere, Minopa, Publer, Upload-Post, Ayrshare | Paid services with MCP |

## Our gap
1. **Profile sync** across platforms. We saw no maintained tool doing it (not an exhaustive search).
2. **One command to install**, no server, database or Docker.
3. **Honest capability reporting** with a hand-off for what APIs cannot do.

## Questions to check on Reddit and with 5 to 10 real users
Where: r/selfhosted, r/SaaS, r/socialmedia, r/SideProject, r/ClaudeAI, r/mcp.
- What did you last do by hand across several accounts?
- Would you create your own developer app for each platform? Where would you give up?
- Would you let an agent publish without approving?
- How often do you change your photo or bio? Is sync worth installing something for?
