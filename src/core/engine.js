// Plan, approve, apply. Nothing reaches a platform without an approved plan.
import { adapter, FIELDS } from "../adapters/index.js";
import { openStore } from "./store.js";
import { loadSecret, saveSecret, deleteSecret, redact } from "./secrets.js";
import { readIdentity, identityFile, bioFor } from "./identity.js";
import { inspectMedia, fitImage } from "./media.js";
import { inHome } from "./home.js";
import { length, trim } from "./text.js";

const DAILY_CAP = 20;
const LATE_LIMIT = 6 * 3600_000;
const STALE = 30 * 60_000;

export function createEngine({
  fetch = globalThis.fetch,
  sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
  now = () => Date.now(),
  store = openStore(),
} = {}) {
  /** The platform's rules, adjusted by what this account's server told us. */
  function rulesFor(platform) {
    const a = adapter(platform);
    const account = store.getAccount(platform);
    return account && a.forAccount ? a.forAccount(a, account.config) : a;
  }

  async function context(platform) {
    const account = store.getAccount(platform);
    if (!account) throw new Error(`${adapter(platform).name} is not connected. Run: everyhandle connect ${platform}`);
    return { config: account.config, secret: (await loadSecret(platform)) ?? {}, fetch, sleep };
  }

  async function connect(platform, values = {}) {
    const a = adapter(platform);
    const config = {};
    const secret = {};
    for (const field of a.fields) {
      const value = String(values[field.key] ?? "").trim();
      if (!value) throw new Error(`Missing: ${field.label}`);
      (field.secret ? secret : config)[field.key] = value;
    }
    let name = null;
    if (a.whoami) {
      try {
        name = await a.whoami({ config, secret, fetch, sleep });
      } catch (error) {
        throw new Error(redact(error.message, secret));
      }
    }
    const where = Object.keys(secret).length ? await saveSecret(platform, secret) : "nowhere";
    store.saveAccount(platform, config, name);
    return { platform, name, secretsIn: where, verified: Boolean(a.whoami) };
  }

  async function disconnect(platform) {
    adapter(platform);
    store.removeAccount(platform);
    await deleteSecret(platform);
  }

  const accounts = () => store.listAccounts().map((a) => ({ platform: a.platform, name: a.name }));

  async function doctor() {
    const report = [];
    for (const { platform } of store.listAccounts()) {
      const a = adapter(platform);
      if (!a.whoami) {
        report.push({ platform, ok: null, message: "Cannot be checked without posting." });
        continue;
      }
      let ctx;
      try {
        ctx = await context(platform);
        report.push({ platform, ok: true, message: `Signed in as ${await a.whoami(ctx)}` });
      } catch (error) {
        report.push({ platform, ok: false, message: redact(error.message, ctx?.secret) });
      }
    }
    return report;
  }

  const targets = (list) => {
    const chosen = list?.length ? [...new Set(list)] : store.listAccounts().map((a) => a.platform);
    if (!chosen.length) throw new Error("No platforms connected. Try: everyhandle connect demo");
    chosen.forEach(adapter);
    return chosen;
  };

  function checkPost(a, text, media) {
    const issues = [];
    const rules = a.post;
    if (!store.getAccount(a.id)) issues.push("Not connected.");
    if (!text && !media.length) issues.push("Nothing to post.");
    const max = media.length && rules.textWithMedia ? rules.textWithMedia : rules.text;
    if (length(text) > max) issues.push(`Text is ${length(text)} characters; the limit is ${max}.`);
    if (rules.needsMedia && !media.length) issues.push(rules.videoOnly ? "Needs a video." : "Needs a picture or video.");
    const videos = media.filter((m) => m.video);
    const images = media.length - videos.length;
    if (videos.length && !rules.video) issues.push("Video is not supported here.");
    if (videos.length > 1 || (videos.length && images)) issues.push("Use one video on its own.");
    if (rules.videoOnly && images) issues.push("Only video is supported here.");
    const imageLimit = rules.needsUrl ? 1 : rules.images;
    if (!rules.videoOnly && images > imageLimit) {
      issues.push(imageLimit ? `Too many pictures; the limit here is ${imageLimit}.` : "Pictures are not supported here yet.");
    }
    if (rules.needsUrl && media.some((m) => !m.url?.startsWith("https://"))) issues.push("Needs a public https address for each file.");
    if (!rules.needsUrl && media.some((m) => !m.path)) issues.push("Needs a file on this computer.");
    if (videos.some((m) => rules.videoBytes && m.size > rules.videoBytes)) issues.push("The video is too large.");
    return issues;
  }

  /** media: [{ path, alt }] for files, [{ url, alt, video }] for platforms that fetch from the web. */
  async function planPost({ text = "", textFor = {}, platforms, media = [], at = null, title, privacy }) {
    const files = media.map((m) => {
      if (m.path) {
        const info = inspectMedia(m.path);
        return { ...info, url: m.url, alt: m.alt ?? "", video: info.type.startsWith("video/") };
      }
      return { url: m.url, alt: m.alt ?? "", video: Boolean(m.video) };
    });
    let runAt = null;
    if (at) {
      runAt = new Date(at).getTime();
      if (Number.isNaN(runAt)) throw new Error(`Could not read the time "${at}". Use 2026-12-11T18:00.`);
      if (runAt < now() - 60_000) throw new Error("That time is in the past.");
    }
    const items = [];
    for (const platform of targets(platforms)) {
      const a = rulesFor(platform);
      const body = textFor[platform] ?? text;
      if (!a.post) {
        items.push({ platform, text: body, media: files, handoff: true, url: a.editUrl, issues: [] });
        continue;
      }
      const item = { platform, text: body, media: files, title, privacy, issues: checkPost(a, body, files) };
      if (a.warning) item.warning = a.warning;
      if (a.cost) item.cost = a.cost(body);
      if (platform === "youtube") item.warning = `Visibility will be ${privacy || "private"}.`;
      items.push(item);
    }
    return store.addPlan("post", items, runAt);
  }

  async function planProfile({ platforms, fields = FIELDS, values } = {}) {
    const identity = values ?? readIdentity();
    const bad = fields.filter((f) => !FIELDS.includes(f));
    if (bad.length) throw new Error(`Unknown profile field: ${bad.join(", ")}`);
    const images = {};
    for (const key of ["avatar", "banner"]) {
      if (fields.includes(key) && identity[key]) images[key] = inspectMedia(identityFile(identity[key]));
    }
    const items = [];
    for (const platform of targets(platforms)) {
      const a = rulesFor(platform);
      const item = { platform, set: {}, manual: {}, url: a.editUrl, issues: [] };
      for (const field of fields) {
        const rule = a.profile[field];
        if (field === "name" && identity.name) {
          if (rule) item.set.name = trim(identity.name, rule.max);
          else item.manual.name = identity.name;
        } else if (field === "bio") {
          const bio = bioFor(identity, rule?.max ?? a.bioLimit);
          if (bio) (rule ? item.set : item.manual).bio = bio;
        } else if (images[field]) {
          if (rule) item.set[field] = images[field];
          else if (field === "avatar") item.manual.avatar = images.avatar;
        }
      }
      if (Object.keys(item.set).length && !store.getAccount(platform)) item.issues.push("Not connected.");
      if (Object.keys(item.set).length || Object.keys(item.manual).length) items.push(item);
    }
    if (!items.length) throw new Error("Nothing to change. Fill in your identity first: everyhandle identity set --name ...");
    return store.addPlan("profile", items);
  }

  /** What differs between the identity file and each live profile. */
  async function profileDiff(platforms) {
    const identity = readIdentity();
    const report = [];
    for (const platform of targets(platforms)) {
      const a = rulesFor(platform);
      if (!a.getProfile || !store.getAccount(platform)) {
        report.push({ platform, readable: false });
        continue;
      }
      let ctx;
      try {
        ctx = await context(platform);
        const live = await a.getProfile(ctx);
        const differs = [];
        if ("name" in live && a.profile.name && identity.name && live.name !== trim(identity.name, a.profile.name.max)) {
          differs.push("name");
        }
        const bio = bioFor(identity, a.profile.bio?.max);
        if (a.profile.bio && bio && live.bio.trim() !== bio.trim()) differs.push("bio");
        report.push({ platform, readable: true, live, differs });
      } catch (error) {
        report.push({ platform, readable: false, error: redact(error.message, ctx?.secret) });
      }
    }
    return report;
  }

  async function handoff(plan, item) {
    const a = adapter(item.platform);
    const extra = { url: item.url, steps: [], files: [] };
    if (item.manual?.name) extra.steps.push(`Set your name to: ${item.manual.name}`);
    if (item.manual?.bio) extra.steps.push(`Paste this bio: ${item.manual.bio}`);
    if (item.manual?.avatar) {
      const size = a.handoffImage ?? { width: 800, height: 800 };
      const out = await fitImage(item.manual.avatar, size, inHome("handoff", plan.id), `${item.platform}-photo`);
      extra.files.push(out.path);
      extra.steps.push(`Upload this photo: ${out.path}`);
    }
    if (item.handoff) {
      extra.steps.push(`Post this yourself: ${item.text}`);
      for (const m of item.media ?? []) extra.steps.push(`Attach: ${m.path ?? m.url}`);
    }
    return extra;
  }

  async function runItem(plan, item) {
    const a = adapter(item.platform);
    const set = (result) => store.setResult(plan.id, item.platform, result);
    if (item.issues?.length) return set({ status: "not_possible", message: item.issues.join(" ") });
    let ctx;
    let sent = false;
    let kept = null;
    try {
      if (plan.kind === "post") {
        if (item.handoff) return set({ status: "waiting", message: "You finish this one.", extra: await handoff(plan, item) });
        if (store.sentSince(item.platform, now() - 86_400_000) >= DAILY_CAP) {
          return set({ status: "failed", message: `Daily safety limit of ${DAILY_CAP} reached. Nothing was sent.` });
        }
        ctx = await context(item.platform);
        const media = [];
        for (const [i, m] of (item.media ?? []).entries()) {
          const limit = a.post.imageBytes;
          const convert = !a.post.needsUrl && m.path && !m.video && limit && m.size > limit;
          media.push(convert
            ? { ...(await fitImage(m, { width: 2048, maxBytes: limit }, inHome("tmp", plan.id), `${item.platform}-${i}`)), alt: m.alt }
            : m);
        }
        set({ status: "sending", message: "Sending" });
        sent = true;
        const made = await a.publish(ctx, { ...item, media, key: `${plan.id}-${item.platform}` });
        return set({ status: "done", message: made.note ?? "Posted.", remoteId: made.id, url: made.url });
      }

      if (plan.kind === "delete") {
        ctx = await context(item.platform);
        await a.remove(ctx, item.remoteId);
        return set({ status: "done", message: "Deleted." });
      }

      // Profile change: do what the platform allows, hand over the rest.
      const manual = Object.keys(item.manual ?? {}).length ? await handoff(plan, item) : null;
      let before = null;
      const changed = Object.keys(item.set);
      if (changed.length) {
        ctx = await context(item.platform);
        before = a.getProfile ? await a.getProfile(ctx) : null;
        const values = { ...item.set };
        for (const key of ["avatar", "banner"]) {
          if (values[key]) values[key] = await fitImage(values[key], a.profile[key], inHome("tmp", plan.id), `${item.platform}-${key}`);
        }
        // Keep the old values even if only part of the change goes through.
        kept = { before, changed };
        set({ status: "sending", message: "Sending", extra: kept });
        sent = true;
        await a.setProfile(ctx, values);
      }
      const done = changed.length ? `Changed: ${changed.join(", ")}.` : "";
      return set(manual
        ? { status: "waiting", message: `${done} You finish: ${Object.keys(item.manual).join(", ")}.`.trim(), extra: { ...manual, before, changed } }
        : { status: "done", message: done, extra: { before, changed } });
    } catch (error) {
      if (ctx && (error.status === 401 || error.code === "ExpiredToken")) a.forget?.(ctx);
      const unsure = sent && !error.status ? " It may or may not have gone through: check before trying again." : "";
      return set({ status: "failed", message: redact(error.message, ctx?.secret) + unsure, extra: kept });
    }
  }

  async function execute(id) {
    if (store.get("paused") === "yes") return store.getPlan(id);
    if (!store.move(id, "approved", "running", now())) return store.getPlan(id);
    const plan = store.getPlan(id);
    for (const item of plan.items) {
      // Keeps a long run from being mistaken for a dead one.
      store.move(id, "running", "running", now());
      await runItem(plan, item);
    }
    store.move(id, "running", "finished");
    return store.getPlan(id);
  }

  const need = (id) => {
    const plan = store.getPlan(id);
    if (!plan) throw new Error(`No plan with id ${id}.`);
    return plan;
  };

  /**
   * Only a person may call this. The CLI asks for it in a real terminal;
   * the MCP server has no tool that reaches it.
   */
  async function approve(id) {
    const plan = need(id);
    if (!store.move(id, "pending", "approved")) throw new Error(`Plan ${id} is ${plan.status}, not waiting for approval.`);
    if (plan.run_at && plan.run_at > now()) return store.getPlan(id);
    return execute(id);
  }

  function cancel(id) {
    const plan = need(id);
    if (!store.move(id, "pending", "cancelled") && !store.move(id, "approved", "cancelled")) {
      throw new Error(`Plan ${id} is ${plan.status} and cannot be cancelled.`);
    }
    return store.getPlan(id);
  }

  /** Run what is due. Called by the worker and by the MCP server while it is open. */
  async function tick() {
    for (const plan of store.plansIn("running")) {
      if (now() - plan.claimed < STALE) continue;
      for (const item of plan.items) {
        const result = plan.results.find((r) => r.platform === item.platform);
        if (!result || result.status === "sending") {
          store.setResult(plan.id, item.platform, {
            status: "failed", message: "Interrupted. Check the platform before trying again.", extra: result?.extra,
          });
        }
      }
      store.move(plan.id, "running", "finished");
    }
    const ran = [];
    if (store.get("paused") === "yes") return ran;
    for (const plan of store.plansIn("approved")) {
      if (plan.run_at && plan.run_at > now()) continue;
      if (plan.run_at && now() - plan.run_at > LATE_LIMIT) {
        store.move(plan.id, "approved", "missed");
        continue;
      }
      ran.push(await execute(plan.id));
    }
    return ran;
  }

  /** The user says a hand-off step is finished. */
  function markDone(id, platform) {
    const result = need(id).results.find((r) => r.platform === platform);
    if (result?.status !== "waiting") throw new Error(`Nothing is waiting for ${platform} on plan ${id}.`);
    store.setResult(id, platform, { status: "done", message: "You finished it.", extra: result.extra });
    return store.getPlan(id);
  }

  /** Makes a new plan that reverses an old one. It needs approval like any other. */
  function planUndo(id) {
    const plan = need(id);
    const items = [];
    const cannot = [];
    for (const r of plan.results) {
      const a = adapter(r.platform);
      if (plan.kind === "post" && r.status === "done" && r.remote_id) {
        if (a.remove) items.push({ platform: r.platform, remoteId: r.remote_id, url: r.url, issues: [] });
        else cannot.push(`${r.platform}: delete it yourself`);
      }
      if (plan.kind === "profile" && r.extra?.before) {
        const set = {};
        for (const key of r.extra.changed) {
          if (key in r.extra.before) set[key] = r.extra.before[key];
          else cannot.push(`${r.platform}: put the old ${key} back yourself`);
        }
        if (Object.keys(set).length) items.push({ platform: r.platform, set, manual: {}, issues: [] });
      }
    }
    if (!items.length) throw new Error(`Nothing on plan ${id} can be undone automatically. ${cannot.join("; ")}`.trim());
    return { ...store.addPlan(plan.kind === "post" ? "delete" : "profile", items), cannot };
  }

  return {
    connect, disconnect, accounts, doctor, planPost, planProfile, profileDiff,
    approve, cancel, tick, markDone, planUndo,
    getPlan: (id) => need(id),
    history: (limit) => store.listPlans(limit),
    queue: () => [...store.plansIn("pending"), ...store.plansIn("approved")],
    pause: (on) => store.set("paused", on ? "yes" : "no"),
    paused: () => store.get("paused") === "yes",
    close: () => store.close(),
  };
}
