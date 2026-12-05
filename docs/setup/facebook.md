# Facebook Page

**Needs your own Meta app. Pages only, not personal profiles.**

You can post text or one picture, delete posts, and change the Page's short "about" line.

1. Create an app at developers.facebook.com.
2. In the Graph API Explorer, ask for `pages_show_list`, `pages_manage_posts`, `pages_read_engagement` and `pages_manage_metadata`.
3. Call `me/accounts`. Copy your Page's `id` and `access_token`.
4. Run `everyhandle connect facebook`.

This token can be short-lived. See Meta's guide for longer ones: https://developers.facebook.com/docs/pages-api/getting-started/

Check it with `everyhandle doctor`. Remove it with `everyhandle disconnect facebook`.
