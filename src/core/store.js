import { DatabaseSync } from "node:sqlite";
import { randomBytes } from "node:crypto";
import { inHome } from "./home.js";

export function openStore(path = inHome("data.db")) {
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA busy_timeout = 5000;
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS plans (
      id TEXT PRIMARY KEY, kind TEXT NOT NULL, status TEXT NOT NULL,
      created INTEGER NOT NULL, run_at INTEGER, claimed INTEGER, items TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS results (
      plan TEXT NOT NULL, platform TEXT NOT NULL, status TEXT NOT NULL, message TEXT,
      remote_id TEXT, url TEXT, extra TEXT, at INTEGER NOT NULL, PRIMARY KEY (plan, platform));
    CREATE TABLE IF NOT EXISTS accounts (platform TEXT PRIMARY KEY, config TEXT NOT NULL, name TEXT);
    CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT);
  `);

  const plan = (row) => row && { ...row, items: JSON.parse(row.items), results: results(row.id) };
  const results = (id) =>
    db.prepare("SELECT * FROM results WHERE plan = ? ORDER BY platform").all(id)
      .map((r) => ({ ...r, extra: r.extra ? JSON.parse(r.extra) : null }));

  return {
    close: () => db.close(),

    addPlan(kind, items, runAt = null) {
      const id = randomBytes(4).toString("hex");
      db.prepare("INSERT INTO plans (id, kind, status, created, run_at, items) VALUES (?, ?, 'pending', ?, ?, ?)")
        .run(id, kind, Date.now(), runAt, JSON.stringify(items));
      return this.getPlan(id);
    },
    getPlan: (id) => plan(db.prepare("SELECT * FROM plans WHERE id = ?").get(id)),
    listPlans: (limit = 30) =>
      db.prepare("SELECT * FROM plans ORDER BY created DESC, rowid DESC LIMIT ?").all(limit).map(plan),
    plansIn: (status) => db.prepare("SELECT * FROM plans WHERE status = ? ORDER BY created").all(status).map(plan),

    /** Moves a plan on only if it is still where we think it is, so two processes never both send it. */
    move(id, from, to, claimed = null) {
      return db.prepare("UPDATE plans SET status = ?, claimed = ? WHERE id = ? AND status = ?")
        .run(to, claimed, id, from).changes === 1;
    },

    setResult(planId, platform, { status, message = "", remoteId = null, url = null, extra = null }) {
      db.prepare(`INSERT OR REPLACE INTO results (plan, platform, status, message, remote_id, url, extra, at)
                  VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
        .run(planId, platform, status, message, remoteId, url, extra && JSON.stringify(extra), Date.now());
    },
    sentSince: (platform, since) =>
      db.prepare("SELECT COUNT(*) AS n FROM results WHERE platform = ? AND status = 'done' AND at >= ?").get(platform, since).n,

    saveAccount: (platform, config, name) =>
      db.prepare("INSERT OR REPLACE INTO accounts VALUES (?, ?, ?)").run(platform, JSON.stringify(config), name ?? null),
    getAccount(platform) {
      const row = db.prepare("SELECT * FROM accounts WHERE platform = ?").get(platform);
      return row && { ...row, config: JSON.parse(row.config) };
    },
    listAccounts: () =>
      db.prepare("SELECT * FROM accounts ORDER BY platform").all().map((r) => ({ ...r, config: JSON.parse(r.config) })),
    removeAccount: (platform) => db.prepare("DELETE FROM accounts WHERE platform = ?").run(platform),

    get: (key) => db.prepare("SELECT value FROM settings WHERE key = ?").get(key)?.value ?? null,
    set: (key, value) => db.prepare("INSERT OR REPLACE INTO settings VALUES (?, ?)").run(key, String(value)),
  };
}
