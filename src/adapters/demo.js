// A pretend platform, so anyone can try everything with no account and no keys.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { inHome } from "../core/home.js";

const file = () => inHome("demo-platform.json");
const read = () => (existsSync(file()) ? JSON.parse(readFileSync(file(), "utf8")) : { profile: { name: "Demo user", bio: "" }, posts: [] });
const write = (data) => writeFileSync(file(), JSON.stringify(data, null, 2));

export default {
  id: "demo",
  name: "Demo (pretend)",
  fields: [],
  help: "Nothing leaves your computer.",
  editUrl: "https://everyhandle.hissu.me",
  post: { text: 300, images: 4, video: true },
  profile: { name: { max: 50 }, bio: { max: 160 }, avatar: { width: 400, height: 400 }, banner: { width: 1500, height: 500 } },
  async whoami() {
    return "demo";
  },
  async publish(_ctx, post) {
    const data = read();
    const id = randomUUID();
    data.posts.push({ id, text: post.text });
    write(data);
    return { id, url: null, note: "Pretend post. Nothing was published." };
  },
  async remove(_ctx, id) {
    const data = read();
    data.posts = data.posts.filter((p) => p.id !== id);
    write(data);
  },
  async getProfile() {
    const { name, bio } = read().profile;
    return { name, bio };
  },
  async setProfile(_ctx, changes) {
    const data = read();
    for (const [key, value] of Object.entries(changes)) data.profile[key] = value?.path ?? value;
    write(data);
  },
};
