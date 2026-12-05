// Facebook Pages, Instagram and Threads. Written from Meta's docs.
import { request, bearer, formData } from "./http.js";
import { readApproved } from "../core/media.js";

const FB = "https://graph.facebook.com/v27.0";
const IG = "https://graph.instagram.com/v27.0";
const TH = "https://graph.threads.com/v1.0";
const id = (value) => encodeURIComponent(value);

export const facebook = {
  id: "facebook",
  name: "Facebook Page",
  fields: [
    { key: "pageId", label: "Page ID" },
    { key: "token", label: "Page access token", secret: true },
  ],
  help: "Create an app at developers.facebook.com and make a Page access token with pages_manage_posts, pages_read_engagement, pages_show_list and pages_manage_metadata. Personal profiles are not supported by Meta.",
  editUrl: "https://www.facebook.com/pages/?category=your_pages",
  post: { text: 63206, images: 1, video: false },
  profile: { bio: { max: 100 } },

  async whoami(ctx) {
    return (await request(ctx, `${FB}/${id(ctx.config.pageId)}?fields=name`, { headers: bearer(ctx.secret.token) })).name;
  },
  async publish(ctx, post) {
    const [media] = post.media;
    const page = `${FB}/${id(ctx.config.pageId)}`;
    const made = media
      ? await request(ctx, `${page}/photos`, {
          method: "POST", headers: bearer(ctx.secret.token),
          form: formData({ caption: post.text, source: { bytes: readApproved(media), type: media.type, name: "photo.jpg" } }),
        })
      : await request(ctx, `${page}/feed`, { method: "POST", headers: bearer(ctx.secret.token), json: { message: post.text } });
    const postId = made.post_id || made.id;
    return { id: postId, url: `https://www.facebook.com/${postId}` };
  },
  async remove(ctx, postId) {
    await request(ctx, `${FB}/${id(postId)}`, { method: "DELETE", headers: bearer(ctx.secret.token) });
  },
  async getProfile(ctx) {
    const page = await request(ctx, `${FB}/${id(ctx.config.pageId)}?fields=about`, { headers: bearer(ctx.secret.token) });
    return { bio: page.about ?? "" };
  },
  async setProfile(ctx, changes) {
    await request(ctx, `${FB}/${id(ctx.config.pageId)}`, { method: "POST", headers: bearer(ctx.secret.token), json: { about: changes.bio } });
  },
};

export const instagram = {
  id: "instagram",
  name: "Instagram",
  fields: [
    { key: "token", label: "Instagram user access token", secret: true },
  ],
  help: "Needs a Business or Creator account. In your Meta app, add Instagram with instagram_business_basic and instagram_business_content_publish, and add yourself as a tester. Pictures must be JPEG at a public https address.",
  editUrl: "https://www.instagram.com/accounts/edit/",
  post: { text: 2200, images: 1, video: true, needsMedia: true, needsUrl: true, perDay: 100, jpegOnly: true },
  profile: {},
  handoffImage: { width: 1080, height: 1080 },
  bioLimit: 150,

  async whoami(ctx) {
    const me = await request(ctx, `${IG}/me?fields=user_id,username`, { headers: bearer(ctx.secret.token) });
    if (!me.user_id) throw new Error("Instagram did not return an account ID. Is this a Business or Creator account?");
    ctx.config.userId = me.user_id;
    return me.username;
  },
  async publish(ctx, post) {
    const [media] = post.media;
    const headers = bearer(ctx.secret.token);
    const user = `${IG}/${id(ctx.config.userId)}`;
    const body = media.video ? { media_type: "REELS", video_url: media.url } : { image_url: media.url, ...(media.alt && { alt_text: media.alt }) };
    const container = await request(ctx, `${user}/media`, { method: "POST", headers, json: { ...body, caption: post.text } });
    for (let i = 0; ; i++) {
      const state = await request(ctx, `${IG}/${container.id}?fields=status_code`, { headers });
      if (state.status_code === "FINISHED") break;
      if (state.status_code === "ERROR" || state.status_code === "EXPIRED" || i >= 30) {
        throw new Error(`Instagram could not process the media (${state.status_code}). Nothing was posted.`);
      }
      await ctx.sleep(10_000);
    }
    const made = await request(ctx, `${user}/media_publish`, { method: "POST", headers, json: { creation_id: container.id } });
    return { id: made.id, url: null };
  },
};

export const threads = {
  id: "threads",
  name: "Threads",
  fields: [
    { key: "userId", label: "Threads user ID" },
    { key: "token", label: "Threads access token", secret: true },
  ],
  help: "In your Meta app, add the Threads use case with threads_basic and threads_content_publish, and add yourself as a Threads tester.",
  editUrl: "https://www.threads.com/",
  post: { text: 500, images: 1, video: true, needsUrl: true, perDay: 250 },
  profile: {},
  handoffImage: { width: 1080, height: 1080 },
  bioLimit: 150,

  async publish(ctx, post) {
    const [media] = post.media;
    const user = `${TH}/${id(ctx.config.userId)}`;
    const fields = { access_token: ctx.secret.token, text: post.text, media_type: "TEXT" };
    if (media) Object.assign(fields, media.video ? { media_type: "VIDEO", video_url: media.url } : { media_type: "IMAGE", image_url: media.url });
    const container = await request(ctx, `${user}/threads`, { method: "POST", body: new URLSearchParams(fields) });
    // Meta asks for a pause so it can fetch the media.
    if (media) await ctx.sleep(30_000);
    const made = await request(ctx, `${user}/threads_publish`, {
      method: "POST", body: new URLSearchParams({ creation_id: container.id, access_token: ctx.secret.token }),
    });
    return { id: made.id, url: null };
  },
};
