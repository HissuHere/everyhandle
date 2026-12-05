# LinkedIn

**Needs your own developer app.**

Text posts only.

1. Create an app at linkedin.com/developers and add **Share on LinkedIn**.
2. Make an access token with `w_member_social`, and find your URN (`urn:li:person:...`). See https://learn.microsoft.com/en-us/linkedin/shared/authentication/authentication
3. Run `everyhandle connect linkedin`.

Check it with `everyhandle doctor`. Remove it with `everyhandle disconnect linkedin`.
