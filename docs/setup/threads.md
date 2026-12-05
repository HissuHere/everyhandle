# Threads

**Needs your own Meta app.**

You can post text, or one picture or video from a public `https` address. No profile changes.

1. Create a Meta app with the **Threads** use case.
2. Add yourself under App roles > Roles as a Threads Tester, then accept in Threads: Settings > Account > Website permissions.
3. Get a token with `threads_basic` and `threads_content_publish`, and your Threads user ID. Follow Meta's guide: https://developers.facebook.com/docs/threads/get-started
4. Run `everyhandle connect threads`.

Long-lived tokens last 60 days.

Check it with `everyhandle doctor`. Remove it with `everyhandle disconnect threads`.
