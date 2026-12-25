// 数据库：Node 24 自带 node:sqlite，零外部依赖。
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { paths } from './config.js';

fs.mkdirSync(paths.dataDir, { recursive: true });

export const db = new DatabaseSync(paths.dbFile);
db.exec('PRAGMA journal_mode = WAL;');

export function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      school_id TEXT NOT NULL,
      verified_at TEXT,
      completed_count INTEGER NOT NULL DEFAULT 0,
      complaints INTEGER NOT NULL DEFAULT 0,
      banned INTEGER NOT NULL DEFAULT 0,
      is_admin INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
  `);
}

initSchema();

export function nowISO() {
  return new Date().toISOString();
}
