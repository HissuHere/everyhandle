import { request, bearer } from "./http.js";
import { readApproved } from "../core/media.js";

const base = (ctx) => ctx.config.service || "https://bsky.social";
const xrpc = (ctx, name, host = base(ctx)) => `${host}/xrpc/${name}`;

/** The server that actually holds the account, as the sign-in reply names it. */
function accountServer(ctx, s) {
  const url = s.didDoc?.service?.find((entry) => entry.id?.endsWith("#atproto_pds"))?.serviceEndpoint;
  return url?.startsWith("https://") ? url : base(ctx);
}

// Signing in is rate limited, so one sign-in is reused for a while.
const sessions = new WeakMap();

async function session(ctx) {
  const key = [base(ctx), ctx.config.handle, ctx.secret.appPassword].join("\n");
  if (!sessions.has(ctx.fetch)) sessions.set(ctx.fetch, new Map());
  const cache = sessions.get(ctx.fetch);
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < 30 * 60_000) return hit.value;
  const value = await request(ctx, xrpc(ctx, "com.atproto.server.createSession"), {
    method: "POST", json: { identifier: ctx.config.handle, password: ctx.secret.appPassword },
  });
  cache.set(key, { at: Date.now(), value });
  return value;
}

const upload = async (ctx, s, media) =>
  (await request(ctx, xrpc(ctx, "com.atproto.repo.uploadBlob", accountServer(ctx, s)), {
    method: "POST", headers: { ...bearer(s.accessJwt), "Content-Type": media.type }, body: readApproved(media),
  })).blob;

/** Bluesky counts link positions in bytes, not characters. */
export function linkFacets(text) {
  const bytes = (s) => Buffer.byteLength(s, "utf8");
  return [...text.matchAll(/https?:\/\/[^\s]+[^\s.,;:!?)\]]/g)].map((m) => ({
    index: { byteStart: bytes(text.slice(0, m.index)), byteEnd: bytes(text.slice(0, m.index + m[0].length)) },
    features: [{ $type: "app.bsky.richtext.facet#link", uri: m[0] }],
  }));
}

async function profileRecord(ctx, s) {
  const url = `${xrpc(ctx, "com.atproto.repo.getRecord", accountServer(ctx, s))}?repo=${encodeURIComponent(s.did)}&collection=app.bsky.actor.profile&rkey=self`;
  try {
    return await request(ctx, url, { headers: bearer(s.accessJwt) });
  } catch (error) {
    if (error.code === "RecordNotFound") return { value: {} };
    throw error;
  }
}

export default {
  id: "bluesky",
  name: "Bluesky",
  fields: [
    { key: "handle", label: "Handle (like name.bsky.social)" },
    { key: "appPassword", label: "App password (not your main password)", secret: true },
  ],
  help: "Bluesky: Settings > Privacy and security > App passwords > Add. Never use your main password.",
  editUrl: "https://bsky.app/settings",
  post: { text: 300, images: 4, imageBytes: 1_000_000, video: false },
  profile: { name: { max: 64 }, bio: { max: 256 }, avatar: { width: 1000, height: 1000, maxBytes: 1_000_000 }, banner: { width: 1500, height: 500, maxBytes: 1_000_000 } },

  /** Forget a sign-in the server no longer accepts. */
  forget(ctx) {
    sessions.delete(ctx.fetch);
  },
  async whoami(ctx) {
    return (await session(ctx)).handle;
  },
  async publish(ctx, post) {
    const s = await session(ctx);
    const record = { $type: "app.bsky.feed.post", text: post.text, createdAt: new Date().toISOString() };
    const facets = linkFacets(post.text);
    if (facets.length) record.facets = facets;
    if (post.media.length) {
      const images = [];
      for (const media of post.media) images.push({ alt: media.alt || "", image: await upload(ctx, s, media) });
      record.embed = { $type: "app.bsky.embed.images", images };
    }
    const made = await request(ctx, xrpc(ctx, "com.atproto.repo.createRecord", accountServer(ctx, s)), {
      method: "POST", headers: bearer(s.accessJwt), json: { repo: s.did, collection: "app.bsky.feed.post", record },
    });
    return { id: made.uri, url: `https://bsky.app/profile/${s.handle}/post/${made.uri.split("/").at(-1)}` };
  },
  async remove(ctx, id) {
    const s = await session(ctx);
    await request(ctx, xrpc(ctx, "com.atproto.repo.deleteRecord", accountServer(ctx, s)), {
      method: "POST", headers: bearer(s.accessJwt),
      json: { repo: s.did, collection: "app.bsky.feed.post", rkey: id.split("/").at(-1) },
    });
  },
  async getProfile(ctx) {
    const { value } = await profileRecord(ctx, await session(ctx));
    return { name: value.displayName ?? "", bio: value.description ?? "" };
  },
  async setProfile(ctx, changes) {
    const s = await session(ctx);
    const current = await profileRecord(ctx, s);
    // The whole record is replaced, so start from what is there.
    const record = { ...current.value, $type: "app.bsky.actor.profile" };
    if (changes.name !== undefined) record.displayName = changes.name;
    if (changes.bio !== undefined) record.description = changes.bio;
    if (changes.avatar) record.avatar = await upload(ctx, s, changes.avatar);
    if (changes.banner) record.banner = await upload(ctx, s, changes.banner);
    await request(ctx, xrpc(ctx, "com.atproto.repo.putRecord", accountServer(ctx, s)), {
      method: "POST", headers: bearer(s.accessJwt),
      json: { repo: s.did, collection: "app.bsky.actor.profile", rkey: "self", record, ...(current.cid && { swapRecord: current.cid }) },
    });
  },
};
