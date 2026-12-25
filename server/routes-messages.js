import express from 'express';
import { db, nowISO, notify } from './db.js';
import { requireUser } from './auth.js';

export const messagesRouter = express.Router();

function getOrder(id) {
  return db.prepare('SELECT * FROM orders WHERE id = ?').get(Number(id));
}
function isParty(o, user) {
  return user && o && (o.creator_id === user.id || o.runner_id === user.id);
}

messagesRouter.get('/:id', requireUser, (req, res) => {
  const o = getOrder(req.params.id);
  if (!o) return res.status(404).json({ error: '订单不存在' });
  if (!isParty(o, req.user)) return res.status(403).json({ error: '只有订单当事人可以查看' });
  const rows = db.prepare(`SELECT m.*, u.name AS sender_name FROM messages m JOIN users u ON u.id = m.sender_id WHERE m.order_id = ? ORDER BY m.id`).all(o.id);
  res.json({ messages: rows });
});

messagesRouter.post('/:id', requireUser, (req, res) => {
  const o = getOrder(req.params.id);
  if (!o) return res.status(404).json({ error: '订单不存在' });
  if (!isParty(o, req.user)) return res.status(403).json({ error: '只有订单当事人可以发送消息' });
  if (['confirmed', 'cancelled', 'disputed'].includes(o.status)) return res.status(409).json({ error: '订单已结束，不能再发消息' });
  const body = String(req.body?.body || '').trim();
  if (!body) return res.status(400).json({ error: '消息不能为空' });
  if (body.length > 1000) return res.status(400).json({ error: '消息过长' });
  db.prepare('INSERT INTO messages (order_id, sender_id, body, created_at) VALUES (?, ?, ?, ?)')
    .run(o.id, req.user.id, body, nowISO());
  const other = req.user.id === o.creator_id ? o.runner_id : o.creator_id;
  if (other) notify(other, '新消息', `订单 #${o.id} 有一条新消息`, `/orders/${o.id}`);
  res.json({ ok: true });
});
