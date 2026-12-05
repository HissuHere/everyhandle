# What each platform allows

Status: **Docs** = official documentation seen. **Reported** = third-party only. **Check** = not confirmed. Re-verify every row against official docs before writing its adapter.

| Platform | Post | Change profile via API | Status | Notes |
| --- | --- | --- | --- | --- |
| Bluesky | Yes | Name, bio, avatar, banner | Docs | Easiest. No developer app |
| Mastodon | Yes | Name, bio, avatar, header | Docs | Limits differ per server |
| Telegram | Channels via bot | Bot profile; managed business account bio, photo, stories | Docs | Not an ordinary personal account |
| Facebook Pages | Yes | About, description, cover settings | Docs (partly) | Pages only, not personal profiles. Profile picture write: Check |
| Instagram | Professional accounts, up to 100 per 24h | None found | Reported | Bio, photo, highlights: treat as hand-off |
| Threads | Yes, 250 per 24h | None found | Reported | |
| TikTok | Yes, but private-only until the app passes audit | None found | Docs (posting) | See risk below |
| X | Yes, paid per post (about $0.015; about $0.20 with a link) | Old v1.1 endpoints may exist | Reported / Check | No free tier |
| LinkedIn | Member posting self-serve; Company Pages gated | Edit API only for approved developers | Docs (edit), Reported (posting) | Hand-off for profile |
| YouTube | 100 uploads a day per project | Description and banner; not avatar | Reported | Unverified-project upload rules: sources conflict |
| Pinterest | Yes | Check | Check | |

Sources: [Bluesky](https://bsky.network/docs/bluesky-api/profiles/), [Mastodon](https://docs.joinmastodon.org/methods/accounts/), [Telegram](https://core.telegram.org/bots/api), [Facebook Page](https://developers.facebook.com/docs/graph-api/reference/v20.0/page), [TikTok](https://developers.tiktok.com/docs/en/content-posting-api-reference-direct-post), [LinkedIn](https://learn.microsoft.com/en-us/linkedin/shared/integrations/people/profile-edit-api), [X pricing (third party)](https://www.outstand.so/blog/x-api-pricing).

## The big risks
- **TikTok:** with your own unaudited app, posts are private only. Third parties also report TikTok does not accept audits for personal or internal tools. Do not promise public TikTok posting.
- **Instagram and Facebook:** your own accounts can work without App Review (reported). Serving other people needs Review and Business Verification.
- **Highlights:** no API found. We will not fake it with a bot.

## Hand-off (what happens instead)
For anything without an API: crop the image to that platform's size, trim the bio to its limit, copy it, open the edit page, and list the taps. Mark it "waiting for you" until the user confirms.

## What the code does (version 0.1)
None of this has been run against a live account.

| Platform | Request shapes checked against | Not confirmed |
| --- | --- | --- |
| Mastodon | Official docs | |
| Bluesky | Official lexicons for login and records | Post, embed, link and profile fields; 300 / 256 / 64 character and 1 MB limits |
| Telegram | Type definitions mirroring the Bot API | The official page could not be read |
| Facebook, Instagram, Threads, TikTok, YouTube | Official docs | YouTube token refresh; TikTok one-chunk upload limit |
| X | Official docs for create and delete | Media upload (so text only); login check |
| LinkedIn | Official docs for text posts | Login check; image upload (so text only) |
| Pinterest | Not readable | Hand-off only |

Character limits for Mastodon, Facebook, Instagram, X, LinkedIn, YouTube, TikTok and profile fields come from general knowledge. Check them.

## Checked against live public data, 5 December 2026 (no login)
- Bluesky: profile fields, link facet and image embed shapes match the code. Lexicon limits: post 300 characters, name 64, bio 256, avatar and banner 1 MB, post image 2 MB, 4 images.
- Mastodon (mastodon.social, 5.0.0): post 500, 4 attachments, name 40, bio 500. Read per server at connect.
- Signing in and writing are still not confirmed on any platform.
