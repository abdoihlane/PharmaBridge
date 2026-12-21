const sqlite3 = require('sqlite3').verbose();
const path = require('node:path');
const { mkdirSync } = require('node:fs');

const dbPath = path.resolve(__dirname, process.env.DATABASE_PATH || '.local/pharmabridge.sqlite');
mkdirSync(path.dirname(dbPath), { recursive: true, mode: 0o700 });

let db;
const opened = new Promise((resolve, reject) => {
  db = new sqlite3.Database(dbPath, (err) => err ? reject(err) : resolve());
});

// Don't accept requests until the new database has been initialized.
db.ready = opened.then(() => new Promise((resolve, reject) => {
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS exam_results (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      exam_id TEXT NOT NULL,
      exam_title TEXT NOT NULL,
      score INTEGER NOT NULL,
      total_questions INTEGER NOT NULL,
      passed BOOLEAN NOT NULL,
      submitted_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS exam_attempts (
      id TEXT PRIMARY KEY,
      user_id INTEGER REFERENCES users(id),
      exam_id TEXT NOT NULL,
      exam_snapshot TEXT NOT NULL,
      expires_at INTEGER NOT NULL,
      submitted_at INTEGER,
      result_json TEXT
    );
    CREATE INDEX IF NOT EXISTS exam_attempts_owner ON exam_attempts(user_id, submitted_at);
    CREATE INDEX IF NOT EXISTS exam_attempts_expiry ON exam_attempts(expires_at);
  `, (err) => err ? reject(err) : resolve());
}));

module.exports = db;
