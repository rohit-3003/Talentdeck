const fs = require('fs');
const path = require('path');
const initSqlJs = require('sql.js');

const DB_DIR = path.join(__dirname, '../data');
const DB_FILE = path.join(DB_DIR, 'talentdeck.db');
if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true });

let db;
let transactionDepth = 0;

const ready = initSqlJs({
  locateFile: (filename) => path.join(__dirname, '../node_modules/sql.js/dist', filename),
})
  .then((SQL) => {
    const fileBuffer = fs.existsSync(DB_FILE) ? fs.readFileSync(DB_FILE) : null;
    db = fileBuffer ? new SQL.Database(new Uint8Array(fileBuffer)) : new SQL.Database();
    db.exec('PRAGMA journal_mode = WAL;');
    db.exec('PRAGMA foreign_keys = ON;');
    db.exec(`
      CREATE TABLE IF NOT EXISTS jobs (
        id          TEXT PRIMARY KEY,
        employer_id TEXT DEFAULT '',
        source      TEXT DEFAULT 'local',
        title       TEXT NOT NULL,
        company     TEXT NOT NULL,
        category    TEXT NOT NULL,
        type        TEXT DEFAULT 'Full-time',
        location    TEXT NOT NULL,
        salary      TEXT DEFAULT 'Competitive',
        remote      INTEGER DEFAULT 0,
        featured    INTEGER DEFAULT 0,
        description TEXT NOT NULL,
        requirements TEXT DEFAULT '[]',
        apply_url   TEXT DEFAULT '',
        company_url TEXT DEFAULT '',
        logo_url    TEXT DEFAULT '',
        tags        TEXT DEFAULT '[]',
        status      TEXT DEFAULT 'active',
        views       INTEGER DEFAULT 0,
        created_at  TEXT DEFAULT (datetime('now')),
        expires_at  TEXT DEFAULT (datetime('now', '+30 days')),
        employer_email TEXT DEFAULT '',
        razorpay_payment_id TEXT DEFAULT '',
        FOREIGN KEY (employer_id) REFERENCES employers(id)
      );

      CREATE TABLE IF NOT EXISTS applications (
        id          TEXT PRIMARY KEY,
        job_id      TEXT NOT NULL,
        name        TEXT NOT NULL,
        email       TEXT NOT NULL,
        phone       TEXT DEFAULT '',
        linkedin    TEXT DEFAULT '',
        portfolio   TEXT DEFAULT '',
        cover_letter TEXT DEFAULT '',
        resume_path TEXT DEFAULT '',
        status      TEXT DEFAULT 'new',
        created_at  TEXT DEFAULT (datetime('now')),
        FOREIGN KEY (job_id) REFERENCES jobs(id)
      );

      CREATE TABLE IF NOT EXISTS employers (
        id          TEXT PRIMARY KEY,
        company     TEXT NOT NULL,
        email       TEXT NOT NULL UNIQUE,
        plan        TEXT DEFAULT 'free',
        api_key     TEXT DEFAULT '',
        jobs_posted INTEGER DEFAULT 0,
        created_at  TEXT DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS job_views (
        id      TEXT PRIMARY KEY,
        job_id  TEXT NOT NULL,
        ip      TEXT DEFAULT '',
        viewed_at TEXT DEFAULT (datetime('now'))
      );

      CREATE INDEX IF NOT EXISTS idx_jobs_status     ON jobs(status);
      CREATE INDEX IF NOT EXISTS idx_jobs_category   ON jobs(category);
      CREATE INDEX IF NOT EXISTS idx_jobs_remote     ON jobs(remote);
      CREATE INDEX IF NOT EXISTS idx_jobs_type       ON jobs(type);
      CREATE INDEX IF NOT EXISTS idx_jobs_created    ON jobs(created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_apps_job        ON applications(job_id);
      CREATE INDEX IF NOT EXISTS idx_apps_email      ON applications(email);
    `);
    save();
    return db;
  })
  .catch((err) => {
    console.error('Failed to initialize database:', err);
    throw err;
  });

function normalizeParams(args) {
  if (args.length === 0) return [];
  if (args.length === 1 && Array.isArray(args[0])) return args[0];
  return Array.from(args);
}

function save() {
  if (!db) return;
  const data = db.export();
  fs.writeFileSync(DB_FILE, Buffer.from(data));
}

function prepare(sql) {
  return {
    async get(...args) {
      await ready;
      const params = normalizeParams(args);
      const stmt = db.prepare(sql);
      stmt.bind(params);
      const hasRow = stmt.step();
      const row = hasRow ? stmt.getAsObject() : undefined;
      stmt.free();
      return row;
    },

    async all(...args) {
      await ready;
      const params = normalizeParams(args);
      const stmt = db.prepare(sql);
      stmt.bind(params);
      const rows = [];
      while (stmt.step()) {
        rows.push(stmt.getAsObject());
      }
      stmt.free();
      return rows;
    },

    async run(...args) {
      await ready;
      const params = normalizeParams(args);
      const stmt = db.prepare(sql);
      stmt.bind(params);
      stmt.step();
      stmt.free();
      if (transactionDepth === 0) save();
    },
  };
}

async function exec(sql) {
  await ready;
  const result = db.exec(sql);
  if (transactionDepth === 0) save();
  return result;
}

function transaction(fn) {
  return async (...args) => {
    await ready;
    try {
      transactionDepth += 1;
      db.exec('BEGIN');
      const result = await fn(...args);
      db.exec('COMMIT');
      return result;
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    } finally {
      transactionDepth -= 1;
      if (transactionDepth === 0) save();
    }
  };
}

module.exports = {
  ready,
  prepare,
  exec,
  transaction,
};
