// 数据库：Node 24 自带 node:sqlite，零外部依赖。
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { config, paths } from './config.js';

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

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS email_codes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL,
      code TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      used INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      school_id TEXT NOT NULL,
      creator_id INTEGER NOT NULL,
      runner_id INTEGER,
      title TEXT NOT NULL,          -- 订单内容
      detail TEXT NOT NULL,         -- 订单信息（取件时怎么认）
      pickup TEXT NOT NULL,         -- 取货地点
      addr_public TEXT NOT NULL,    -- 送货地址（对外）
      addr_private TEXT NOT NULL,   -- 详细地址（仅接单人可见）
      fee REAL NOT NULL,
      contact TEXT,                 -- 联系方式（选填，接单后可见）
      status TEXT NOT NULL DEFAULT 'open',
      created_at TEXT NOT NULL,
      accepted_at TEXT,
      delivered_at TEXT,
      confirmed_at TEXT,
      cancelled_at TEXT
    );

    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      sender_id INTEGER NOT NULL,
      body TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS complaints (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      reporter_id INTEGER NOT NULL,
      target_id INTEGER NOT NULL,
      reason TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open', -- open / upheld / rejected
      note TEXT,
      created_at TEXT NOT NULL,
      resolved_at TEXT
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      link TEXT,
      read_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_orders_school ON orders(school_id, status);
    CREATE INDEX IF NOT EXISTS idx_orders_creator ON orders(creator_id);
    CREATE INDEX IF NOT EXISTS idx_orders_runner ON orders(runner_id);
    CREATE INDEX IF NOT EXISTS idx_messages_order ON messages(order_id);
    CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, read_at);
    CREATE INDEX IF NOT EXISTS idx_codes_email ON email_codes(email);
  `);
}

initSchema();

export function nowISO() {
  return new Date().toISOString();
}

export function notify(userId, title, body, link) {
  db.prepare('INSERT INTO notifications (user_id, title, body, link, created_at) VALUES (?, ?, ?, ?, ?)')
    .run(userId, title, body, link || null, nowISO());
}

// 送达后超时自动确认（保护跑腿）；送达后超时无人确认进争议；每个请求前跑一遍即可
export function runAutomations() {
  const now = nowISO();
  const autoHours = Number(process.env.AUTO_CONFIRM_HOURS ?? config.autoConfirmHours ?? 24);
  const disputeHours = Number(process.env.DISPUTE_HOURS ?? config.disputeHours ?? 48);
  const rows = db.prepare(`SELECT * FROM orders WHERE status = 'delivered' AND delivered_at IS NOT NULL`).all();
  for (const o of rows) {
    const age = new Date(now).getTime() - new Date(o.delivered_at).getTime();
    // 自动确认先于争议生效：只要配置了自动确认，超时即完成（保护跑腿）；
    // 只有自动确认关闭（0）时，才由 disputeHours 把订单送进争议。
    if (autoHours > 0 && age >= autoHours * 3600000) {
      db.prepare(`UPDATE orders SET status = 'confirmed', confirmed_at = ? WHERE id = ?`).run(now, o.id);
      db.prepare('UPDATE users SET completed_count = completed_count + 1 WHERE id IN (?, ?)').run(o.creator_id, o.runner_id || 0);
      notify(o.creator_id, '订单已自动确认', `订单 #${o.id} 超时未确认，已自动完成`, `/orders/${o.id}`);
      if (o.runner_id) notify(o.runner_id, '订单已自动确认', `订单 #${o.id} 已自动完成`, `/orders/${o.id}`);
      continue;
    }
    if (autoHours === 0 && disputeHours > 0 && age >= disputeHours * 3600000) {
      db.prepare(`UPDATE orders SET status = 'disputed' WHERE id = ?`).run(o.id);
      notify(o.creator_id, '订单进入争议', `订单 #${o.id} 送达后超时未确认，已进入争议`, `/orders/${o.id}`);
      if (o.runner_id) notify(o.runner_id, '订单进入争议', `订单 #${o.id} 送达后超时未确认，已进入争议`, `/orders/${o.id}`);
    }
  }
}
