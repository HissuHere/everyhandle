import { request, formData } from "./http.js";
import { readApproved } from "../core/media.js";

const call = async (ctx, method, options) => {
  const data = await request(ctx, `https://api.telegram.org/bot${ctx.secret.botToken}/${method}`, { method: "POST", ...options });
  return data.result;
};
const file = (media) => ({ bytes: readApproved(media), type: media.type, name: media.path.split(/[\\/]/).at(-1) });
const chat = (ctx) => call(ctx, "getChat", { json: { chat_id: ctx.config.chatId } });

export default {
  id: "telegram",
  name: "Telegram channel",
  fields: [
    { key: "chatId", label: "Channel (like @mychannel)" },
    { key: "botToken", label: "Bot token from @BotFather", secret: true },
  ],
  help: "Make a bot with @BotFather, then add it to your channel as an admin that can post and change channel info.",
  editUrl: "https://web.telegram.org",
  post: { text: 4096, textWithMedia: 1024, images: 1, video: true, videoBytes: 50_000_000, imageBytes: 10_000_000 },
  profile: { bio: { max: 255 }, avatar: { width: 640, height: 640, maxBytes: 10_000_000 } },

  async whoami(ctx) {
    await call(ctx, "getMe", {});
    return (await chat(ctx)).title;
  },
  async publish(ctx, post) {
    const [media] = post.media;
    let made;
    if (!media) made = await call(ctx, "sendMessage", { json: { chat_id: ctx.config.chatId, text: post.text } });
    else {
      const video = media.type.startsWith("video/");
      made = await call(ctx, video ? "sendVideo" : "sendPhoto", {
        form: formData({ chat_id: ctx.config.chatId, caption: post.text, [video ? "video" : "photo"]: file(media) }),
      });
    }
    const name = String(ctx.config.chatId);
    return { id: String(made.message_id), url: name.startsWith("@") ? `https://t.me/${name.slice(1)}/${made.message_id}` : null };
  },
  async remove(ctx, id) {
    await call(ctx, "deleteMessage", { json: { chat_id: ctx.config.chatId, message_id: Number(id) } });
  },
  async getProfile(ctx) {
    return { bio: (await chat(ctx)).description ?? "" };
  },
  async setProfile(ctx, changes) {
    if (changes.bio !== undefined) await call(ctx, "setChatDescription", { json: { chat_id: ctx.config.chatId, description: changes.bio } });
    if (changes.avatar) await call(ctx, "setChatPhoto", { form: formData({ chat_id: ctx.config.chatId, photo: file(changes.avatar) }) });
  },
};
