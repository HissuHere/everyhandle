# TikTok

**Private posts only, unless TikTok audits your app.**

Uploads one video up to 64 MB. **Until your app passes TikTok's audit, only you can see the post.**

1. Create an app at developers.tiktok.com, add **Content Posting API**, and turn on Direct Post.
2. Get a user token with `video.publish`. See https://developers.tiktok.com/doc/content-posting-api-get-started
3. Run `everyhandle connect tiktok`.

Check it with `everyhandle doctor`. Remove it with `everyhandle disconnect tiktok`.
