# Instagram

**Harder. Needs your own Meta app.**

**You can:** post one picture or one Reel, now or later.
**You cannot:** change bio, name or photo (EveryHandle prepares them and you finish), post stories or carousels, handle highlights or messages, or delete posts.

**You need**
- A Business or Creator account.
- A Meta app of type Business at developers.facebook.com.
- Your picture (JPEG) or video already online at a public `https` address.

**Steps**
1. In the app dashboard, add Instagram, then open **API setup with Instagram business login**.
2. Click **Generate token** next to your account, log in, and copy the token. If your account is not listed, you may need to add it as an Instagram tester under App roles.
3. The app needs `instagram_business_basic` and `instagram_business_content_publish`.
4. Run `everyhandle connect instagram` and paste the token. Your account ID is found for you.

**Post**
```
everyhandle post "New photo" --to instagram --url https://example.com/photo.jpg
```

**The token lasts 60 days.** Make a new one the same way and connect again.

Official guide: https://developers.facebook.com/docs/instagram-platform/instagram-api-with-instagram-login/get-started

Check it with `everyhandle doctor`. Remove it with `everyhandle disconnect instagram`.
