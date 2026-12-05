# X

**Paid. Needs your own developer app.**

Text posts and deleting only. X charges for each post, and more for posts with links. The cost is shown before you approve.

1. Create an app at developer.x.com and buy credits.
2. Get an OAuth 2.0 **user** token with `tweet.read`, `tweet.write`, `users.read`. An app-only bearer token will not work. See https://docs.x.com/fundamentals/authentication/oauth-2-0/overview
3. Run `everyhandle connect x`.

User tokens expire quickly, so you will need to connect again often.

Check it with `everyhandle doctor`. Remove it with `everyhandle disconnect x`.
