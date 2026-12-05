# YouTube

**Needs your own Google Cloud project.**

You can upload a video (private unless you pass `--privacy public`) and change the channel description. Uploads from unreviewed projects may be restricted.

1. In Google Cloud, enable **YouTube Data API v3** and set up the consent screen.
2. Create an OAuth client (Desktop app).
3. Make a refresh token with the `youtube.upload` and `youtube.force-ssl` scopes. See https://developers.google.com/identity/protocols/oauth2
4. Run `everyhandle connect youtube`.

While your app is in **Testing**, the refresh token expires after 7 days.

Check it with `everyhandle doctor`. Remove it with `everyhandle disconnect youtube`.
