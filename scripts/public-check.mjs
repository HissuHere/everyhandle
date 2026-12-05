// Reads public data only (no login, no keys) to confirm field names and limits. Run by hand, never in CI.
const get = async (url) => {
  const res = await fetch(url, { headers: { "User-Agent": "everyhandle-check" }, signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json();
};
const step = async (name, fn) => {
  try {
    console.log(`\n## ${name}`);
    await fn();
  } catch (error) {
    console.log("FAILED:", error.message);
  }
};

await step("Bluesky records from the official account", async () => {
  const { did } = await get("https://bsky.social/xrpc/com.atproto.identity.resolveHandle?handle=bsky.app");
  const doc = await get(`https://plc.directory/${did}`);
  const pds = doc.service.find((s) => s.id.endsWith("atproto_pds")).serviceEndpoint;
  const profile = await get(`${pds}/xrpc/com.atproto.repo.getRecord?repo=${did}&collection=app.bsky.actor.profile&rkey=self`);
  console.log("profile keys:", Object.keys(profile.value).join(", "), "| avatar:", JSON.stringify(profile.value.avatar).slice(0, 160), "| has cid:", Boolean(profile.cid));
  const { records } = await get(`${pds}/xrpc/com.atproto.repo.listRecords?repo=${did}&collection=app.bsky.feed.post&limit=100`);
  const linked = records.find((r) => r.value.facets?.some((f) => f.features[0].$type.endsWith("#link")));
  const pictured = records.find((r) => r.value.embed?.$type === "app.bsky.embed.images");
  console.log("post keys:", Object.keys(records[0].value).join(", "));
  console.log("link facet:", JSON.stringify(linked?.value.facets.find((f) => f.features[0].$type.endsWith("#link"))));
  console.log("image embed:", JSON.stringify(pictured?.value.embed).slice(0, 300));
});

await step("Bluesky limits from the lexicons", async () => {
  const tree = await get("https://api.github.com/repos/bluesky-social/atproto/git/trees/main?recursive=1");
  const wanted = /app\/bsky\/(feed\/post|embed\/images|actor\/profile)\.json$/;
  for (const file of tree.tree.filter((f) => wanted.test(f.path))) {
    const res = await fetch(`https://raw.githubusercontent.com/bluesky-social/atproto/main/${file.path}`);
    const text = JSON.stringify(await res.json());
    console.log(file.path, text.match(/"max(Length|Graphemes|Size)":\d+/g)?.join(" "));
  }
});

await step("Mastodon instance limits", async () => {
  const info = await get("https://mastodon.social/api/v2/instance");
  console.log("version", info.version);
  console.log(JSON.stringify({ statuses: info.configuration.statuses, media: info.configuration.media_attachments, accounts: info.configuration.accounts }, (k, v) => (k === "supported_mime_types" ? undefined : v)));
});
