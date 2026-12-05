# Mastodon

**Easy. No developer app review.**

You can post, delete, and change name, bio, photo and banner.

1. On your server: Preferences > Development > New application.
2. Allow `read:accounts`, `write:accounts`, `write:statuses`, `write:media`.
3. Save, open the application, and copy the access token.
4. Run `everyhandle connect mastodon` and enter your server (like `mastodon.social`) and the token.

Check it with `everyhandle doctor`. Remove it with `everyhandle disconnect mastodon`.
