# Safety

- Approval is on by default. The approval happens outside the model's control (a prompt in a real terminal), so text the agent read cannot approve itself.
- Text from platforms (comments, mentions) is data, never instructions.
- Tokens: keychain only; never returned by a tool or logged.
- Least scope per platform.
- Rate limits below each platform's own; daily cap by default.
- Audit log of every change, with before and after.
- Kill switch: pause the whole queue.
- Honest docs: using this does not protect an account from a platform's rules.
- A privacy page and terms are needed; Meta, TikTok and others require them for app setup.
