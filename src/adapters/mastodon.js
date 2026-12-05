import { request, bearer, formData } from "./http.js";
import { readApproved } from "../core/media.js";

function api(ctx, path) {
  const url = new URL(ctx.config.instance.includes("://") ? ctx.config.instance : `https://${ctx.config.instance}`);
  if (url.protocol !== "https:") throw new Error("The Mastodon server address must use https.");
  return `${url.origin}${path}`;
}
const auth = (ctx) => bearer(ctx.secret.token);
const file = (media) => ({ bytes: readApproved(media), type: media.type, name: media.path.split(/[\\/]/).at(-1) });
const unescape = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");

async function uploadMedia(ctx, media) {
  const { data, res } = await request(ctx, api(ctx, "/api/v2/media"), {
    method: "POST", headers: auth(ctx), form: formData({ file: file(media), description: media.alt || undefined }), raw: true,
  });
  if (res.status !== 202) return data.id;
  for (let i = 0; i < 30; i++) {
    await ctx.sleep(2000);
    const check = await request(ctx, api(ctx, `/api/v1/media/${data.id}`), { headers: auth(ctx), raw: true });
    if (check.res.status === 200) return data.id;
  }
  throw new Error("Mastodon did not finish processing the file.");
}

export default {
  id: "mastodon",
  name: "Mastodon",
  fields: [
    { key: "instance", label: "Server (like mastodon.social)" },
    { key: "token", label: "Access token", secret: true },
  ],
  help: "On your server: Preferences > Development > New application. Allow read:accounts, write:accounts, write:statuses, write:media. Copy the access token.",
  editUrl: "https://joinmastodon.org",
  post: { text: 500, images: 4, video: true },
  profile: { name: { max: 40 }, bio: { max: 500 }, avatar: { width: 400, height: 400, maxBytes: 2_000_000 }, banner: { width: 1500, height: 500, maxBytes: 2_000_000 } },

  async whoami(ctx) {
    const me = await request(ctx, api(ctx, "/api/v1/accounts/verify_credentials"), { headers: auth(ctx) });
    // Every server sets its own limits. Remember this one's, if it says.
    const info = await request(ctx, api(ctx, "/api/v2/instance")).catch(() => null);
    const c = info?.configuration;
    if (c) {
      ctx.config.limits = {
        text: c.statuses?.max_characters, images: c.statuses?.max_media_attachments,
        name: c.accounts?.max_display_name_length, bio: c.accounts?.max_note_length,
      };
    }
    return me.acct;
  },
  /** This account's own limits and settings page. */
  forAccount(base, config) {
    const { text, images, name, bio } = config.limits ?? {};
    return {
      ...base,
      editUrl: new URL("/settings/profile", api({ config }, "/")).href,
      post: { ...base.post, ...(text && { text }), ...(images && { images }) },
      profile: { ...base.profile, ...(name && { name: { max: name } }), ...(bio && { bio: { max: bio } }) },
    };
  },
  async publish(ctx, post) {
    const form = formData({ status: post.text });
    for (const media of post.media) form.append("media_ids[]", await uploadMedia(ctx, media));
    const made = await request(ctx, api(ctx, "/api/v1/statuses"), {
      method: "POST", headers: { ...auth(ctx), "Idempotency-Key": post.key }, form,
    });
    return { id: made.id, url: made.url };
  },
  async remove(ctx, id) {
    await request(ctx, api(ctx, `/api/v1/statuses/${encodeURIComponent(id)}`), { method: "DELETE", headers: auth(ctx) });
  },
  async getProfile(ctx) {
    const me = await request(ctx, api(ctx, "/api/v1/accounts/verify_credentials"), { headers: auth(ctx) });
    // `source.note` is the bio as typed; `note` is HTML.
    return { name: me.display_name ?? "", bio: me.source?.note ?? unescape((me.note ?? "").replace(/<[^>]+>/g, "")) };
  },
  async setProfile(ctx, changes) {
    await request(ctx, api(ctx, "/api/v1/accounts/update_credentials"), {
      method: "PATCH", headers: auth(ctx),
      form: formData({
        display_name: changes.name, note: changes.bio,
        avatar: changes.avatar && file(changes.avatar), header: changes.banner && file(changes.banner),
      }),
    });
  },
};
