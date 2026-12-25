import express from 'express';
import { db, nowISO } from './db.js';
import { requireUser } from './auth.js';

export const notificationsRouter = express.Router();

notificationsRouter.get('/', requireUser, (req, res) => {
  const rows = db.prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 100').all(req.user.id);
  const unread = db.prepare('SELECT COUNT(*) AS c FROM notifications WHERE user_id = ? AND read_at IS NULL').get(req.user.id).c;
  res.json({ notifications: rows, unread });
});

notificationsRouter.post('/:id/read', requireUser, (req, res) => {
  db.prepare('UPDATE notifications SET read_at = ? WHERE id = ? AND user_id = ?').run(nowISO(), Number(req.params.id), req.user.id);
  res.json({ ok: true });
});

notificationsRouter.post('/read-all', requireUser, (req, res) => {
  db.prepare('UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL').run(nowISO(), req.user.id);
  res.json({ ok: true });
});
