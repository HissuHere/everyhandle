import bluesky from "./bluesky.js";
import mastodon from "./mastodon.js";
import telegram from "./telegram.js";
import { facebook, instagram, threads } from "./meta.js";
import { x, linkedin, youtube, tiktok, pinterest } from "./others.js";
import demo from "./demo.js";

export const adapters = Object.fromEntries(
  [bluesky, mastodon, telegram, facebook, instagram, threads, x, linkedin, youtube, tiktok, pinterest, demo].map((a) => [a.id, a]),
);

export const FIELDS = ["name", "bio", "avatar", "banner"];

export function adapter(id) {
  const found = Object.hasOwn(adapters, id) ? adapters[id] : null;
  if (!found) throw new Error(`Unknown platform "${id}". Known: ${Object.keys(adapters).join(", ")}`);
  return found;
}

function postSummary(post) {
  if (!post) return "By hand";
  if (post.videoOnly) return "Video";
  const pictures = post.needsUrl || post.images > 0;
  return ["Text", pictures && "pictures", post.video && "video"].filter(Boolean).join(", ");
}

/** What each platform can do. The CLI, docs and website table all come from this. */
export function capabilities() {
  return Object.values(adapters).filter((a) => a.id !== "demo").map((a) => ({
    id: a.id,
    name: a.name,
    support: a.post ? "agent" : "handoff",
    post: postSummary(a.post),
    profile: Object.fromEntries(FIELDS.map((f) => [f, Boolean(a.profile[f])])),
    textLimit: a.post?.text ?? null,
    warning: a.warning ?? null,
  }));
}
