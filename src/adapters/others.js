// X, LinkedIn, YouTube, TikTok and Pinterest. Written from the platforms' docs.
import { request, bearer } from "./http.js";
import { readApproved } from "../core/media.js";

export const x = {
  id: "x",
  name: "X",
  fields: [{ key: "token", label: "OAuth 2.0 user access token (tweet.read tweet.write users.read)", secret: true }],
  help: "Create an app at developer.x.com and buy credits. X charges for every post. User tokens are short-lived, so you will need to paste a new one often.",
  editUrl: "https://x.com/settings/profile",
  post: { text: 280, images: 0, video: false },
  profile: {},
  handoffImage: { width: 400, height: 400 },
  bioLimit: 160,
  cost: (text) => (/https?:\/\//.test(text) ? "about $0.20 (post with a link)" : "about $0.015"),

  async publish(ctx, post) {
    const made = await request(ctx, "https://api.x.com/2/tweets", { method: "POST", headers: bearer(ctx.secret.token), json: { text: post.text } });
    return { id: made.data.id, url: `https://x.com/i/status/${made.data.id}` };
  },
  async remove(ctx, id) {
    await request(ctx, `https://api.x.com/2/tweets/${encodeURIComponent(id)}`, { method: "DELETE", headers: bearer(ctx.secret.token) });
  },
};

/** LinkedIn versions its API by month and retires old ones. */
const linkedinVersion = () => {
  const d = new Date();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() - 1);
  return `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
};
// These characters are formatting marks in LinkedIn's post text.
const linkedinText = (text) => text.replace(/[\\|{}@[\]()<>#*_~]/g, (c) => (c === "#" ? c : `\\${c}`));

export const linkedin = {
  id: "linkedin",
  name: "LinkedIn",
  fields: [
    { key: "author", label: "Your URN (urn:li:person:... )" },
    { key: "token", label: "Access token with w_member_social", secret: true },
  ],
  help: "Create an app at linkedin.com/developers, add 'Share on LinkedIn', and make a token with w_member_social.",
  editUrl: "https://www.linkedin.com/in/me/",
  post: { text: 3000, images: 0, video: false },
  profile: {},
  handoffImage: { width: 800, height: 800 },
  bioLimit: 220,

  async publish(ctx, post) {
    const { res } = await request(ctx, "https://api.linkedin.com/rest/posts", {
      method: "POST", raw: true,
      headers: { ...bearer(ctx.secret.token), "X-Restli-Protocol-Version": "2.0.0", "Linkedin-Version": linkedinVersion() },
      json: {
        author: ctx.config.author, commentary: linkedinText(post.text), visibility: "PUBLIC",
        distribution: { feedDistribution: "MAIN_FEED", targetEntities: [], thirdPartyDistributionChannels: [] },
        lifecycleState: "PUBLISHED", isReshareDisabledByAuthor: false,
      },
    });
    const id = res.headers.get("x-restli-id");
    return { id, url: id ? `https://www.linkedin.com/feed/update/${id}/` : null };
  },
};

async function googleToken(ctx) {
  const { clientId } = ctx.config;
  const { clientSecret, refreshToken } = ctx.secret;
  const data = await request(ctx, "https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({ grant_type: "refresh_token", client_id: clientId, client_secret: clientSecret, refresh_token: refreshToken }),
  });
  return data.access_token;
}
const myChannel = async (ctx, token) =>
  (await request(ctx, "https://youtube.googleapis.com/youtube/v3/channels?part=brandingSettings&mine=true", { headers: bearer(token) })).items?.[0];

export const youtube = {
  id: "youtube",
  name: "YouTube",
  fields: [
    { key: "clientId", label: "Google OAuth client ID" },
    { key: "clientSecret", label: "Google OAuth client secret", secret: true },
    { key: "refreshToken", label: "Refresh token (youtube.upload and youtube.force-ssl)", secret: true },
  ],
  help: "In Google Cloud, enable YouTube Data API v3, create an OAuth client, and make a refresh token. Uploads from unreviewed projects may be restricted.",
  editUrl: "https://studio.youtube.com/",
  post: { text: 5000, images: 0, video: true, needsMedia: true, videoOnly: true },
  profile: { bio: { max: 1000 } },
  handoffImage: { width: 800, height: 800 },

  async publish(ctx, post) {
    const token = await googleToken(ctx);
    const [media] = post.media;
    const bytes = readApproved(media);
    const { res } = await request(ctx, "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", {
      method: "POST", raw: true,
      headers: { ...bearer(token), "X-Upload-Content-Length": String(bytes.length), "X-Upload-Content-Type": media.type },
      json: {
        snippet: { title: (post.title || post.text.split("\n")[0] || "New video").slice(0, 100), description: post.text },
        status: { privacyStatus: post.privacy || "private" },
      },
    });
    const session = res.headers.get("location");
    if (!session || new URL(session).hostname !== "www.googleapis.com") throw new Error("YouTube did not give a safe upload address.");
    const video = await request(ctx, session, { method: "PUT", headers: { ...bearer(token), "Content-Type": media.type }, body: bytes });
    return { id: video.id, url: `https://youtu.be/${video.id}`, note: `Visibility: ${post.privacy || "private"}` };
  },
  async getProfile(ctx) {
    const channel = await myChannel(ctx, await googleToken(ctx));
    return { bio: channel?.brandingSettings?.channel?.description ?? "" };
  },
  async setProfile(ctx, changes) {
    const token = await googleToken(ctx);
    const channel = await myChannel(ctx, token);
    if (!channel) throw new Error("No YouTube channel found for this account.");
    // Fields left out are cleared by YouTube, so send the existing ones back.
    await request(ctx, "https://youtube.googleapis.com/youtube/v3/channels?part=brandingSettings", {
      method: "PUT", headers: bearer(token),
      json: { id: channel.id, brandingSettings: { channel: { ...channel.brandingSettings?.channel, description: changes.bio } } },
    });
  },
};

export const tiktok = {
  id: "tiktok",
  name: "TikTok",
  warning: "Until TikTok audits your app, posts are visible only to you.",
  fields: [{ key: "token", label: "User access token with video.publish", secret: true }],
  help: "Create an app at developers.tiktok.com with the Content Posting API. Unaudited apps can only post privately.",
  editUrl: "https://www.tiktok.com/setting",
  post: { text: 2200, images: 0, video: true, needsMedia: true, videoOnly: true, videoBytes: 64_000_000 },
  profile: {},
  handoffImage: { width: 1080, height: 1080 },
  bioLimit: 80,

  async publish(ctx, post) {
    const [media] = post.media;
    const bytes = readApproved(media);
    const started = await request(ctx, "https://open.tiktokapis.com/v2/post/publish/video/init/", {
      method: "POST", headers: bearer(ctx.secret.token),
      json: {
        post_info: { title: post.text, privacy_level: "SELF_ONLY" },
        source_info: { source: "FILE_UPLOAD", video_size: bytes.length, chunk_size: bytes.length, total_chunk_count: 1 },
      },
    });
    if (started.error?.code && started.error.code !== "ok") throw new Error(`TikTok: ${started.error.message || started.error.code}`);
    await request(ctx, started.data.upload_url, {
      method: "PUT", body: bytes,
      headers: { "Content-Type": media.type, "Content-Range": `bytes 0-${bytes.length - 1}/${bytes.length}` },
    });
    return { id: started.data.publish_id, url: null, note: "Sent to TikTok as private. Check the TikTok app." };
  },
};

export const pinterest = {
  id: "pinterest",
  name: "Pinterest",
  fields: [],
  help: "Pinterest is hand-off only for now: its API could not be checked.",
  editUrl: "https://www.pinterest.com/settings/",
  post: null,
  profile: {},
  handoffImage: { width: 800, height: 800 },
  bioLimit: 500,
};
