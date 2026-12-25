import express from 'express';
import { db, nowISO, notify } from './db.js';
import { requireUser } from './auth.js';

export const ordersRouter = express.Router();

const STATUS_LABEL = {
  open: '待接单',
  accepted: '已接单',
  delivered: '已送达',
  disputed: '争议中',
  confirmed: '已完成',
  cancelled: '已取消',
};

const ORDER_SELECT = `SELECT o.*, c.name AS creator_name, r.name AS runner_name
  FROM orders o JOIN users c ON c.id = o.creator_id LEFT JOIN users r ON r.id = o.runner_id`;

function getOrder(id) {
  return db.prepare(`${ORDER_SELECT} WHERE o.id = ?`).get(Number(id));
}

// 序列化：详细地址和联系方式只给当事人；列表里未接单的人看不到
function serializeOrder(o, viewer) {
  const isParty = viewer && (viewer.id === o.creator_id || viewer.id === o.runner_id);
  const myRole = viewer && viewer.id === o.creator_id ? 'creator' : viewer && viewer.id === o.runner_id ? 'runner' : null;
  return {
    id: o.id,
    title: o.title,
    detail: o.detail,
    pickup: o.pickup,
    addrPublic: o.addr_public,
    addrPrivate: isParty ? o.addr_private : null,
    contact: isParty ? o.contact : null,
    fee: o.fee,
    status: o.status,
    statusLabel: STATUS_LABEL[o.status] || o.status,
    creatorId: o.creator_id,
    creatorName: o.creator_name,
    runnerId: o.runner_id,
    runnerName: o.runner_name,
    myRole,
    isParty,
    createdAt: o.created_at,
    acceptedAt: o.accepted_at,
    deliveredAt: o.delivered_at,
    confirmedAt: o.confirmed_at,
  };
}

// 列表：只限本校（学校隔离）。?mine=created / ?mine=accepted 或默认待接单
ordersRouter.get('/', requireUser, (req, res) => {
  const { mine } = req.query;
  let rows;
  if (mine === 'created') {
    rows = db.prepare(`${ORDER_SELECT} WHERE o.creator_id = ? ORDER BY o.id DESC`).all(req.user.id);
  } else if (mine === 'accepted') {
    rows = db.prepare(`${ORDER_SELECT} WHERE o.runner_id = ? ORDER BY o.id DESC`).all(req.user.id);
  } else {
    rows = db.prepare(`${ORDER_SELECT} WHERE o.school_id = ? AND o.status = 'open' ORDER BY o.id DESC`).all(req.user.school_id);
  }
  res.json({ orders: rows.map((o) => serializeOrder(o, req.user)) });
});

// 发单
ordersRouter.post('/', requireUser, (req, res) => {
  const { title, detail, pickup, addrPublic, addrPrivate, fee, contact } = req.body || {};
  if (!title || !detail || !pickup || !addrPublic || !addrPrivate) {
    return res.status(400).json({ error: '请填写订单内容、订单信息、取货地点、送货地址和详细地址' });
  }
  const feeNum = Number(fee);
  if (!Number.isFinite(feeNum) || feeNum <= 0) return res.status(400).json({ error: '请填写合理的酬劳' });

  const info = db.prepare(`
    INSERT INTO orders (school_id, creator_id, title, detail, pickup, addr_public, addr_private, fee, contact, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?)
  `).run(
    req.user.school_id,
    req.user.id,
    String(title).slice(0, 60),
    String(detail).slice(0, 300),
    String(pickup).slice(0, 100),
    String(addrPublic).slice(0, 100),
    String(addrPrivate).slice(0, 200),
    feeNum,
    String(contact || '').slice(0, 100),
    nowISO(),
  );
  res.json({ order: { id: Number(info.lastInsertRowid) } });
});

// 详情：跨校访问一律拒绝（学校隔离）
ordersRouter.get('/:id', requireUser, (req, res) => {
  const o = getOrder(req.params.id);
  if (!o) return res.status(404).json({ error: '订单不存在' });
  if (o.school_id !== req.user.school_id) return res.status(403).json({ error: '不能查看其他学校的订单' });
  const isParty = req.user.id === o.creator_id || req.user.id === o.runner_id;
  const messages = isParty
    ? db.prepare(`SELECT m.*, u.name AS sender_name FROM messages m JOIN users u ON u.id = m.sender_id WHERE m.order_id = ? ORDER BY m.id`).all(o.id)
    : [];
  res.json({ order: serializeOrder(o, req.user), messages });
});

// 接单：非发单人、订单待接单
ordersRouter.post('/:id/accept', requireUser, (req, res) => {
  const o = getOrder(req.params.id);
  if (!o) return res.status(404).json({ error: '订单不存在' });
  if (o.school_id !== req.user.school_id) return res.status(403).json({ error: '不能接其他学校的单' });
  if (o.status !== 'open') return res.status(409).json({ error: '该订单已被接单或已结束' });
  if (o.creator_id === req.user.id) return res.status(400).json({ error: '不能接自己发的单' });
  const r = db.prepare(`UPDATE orders SET status = 'accepted', runner_id = ?, accepted_at = ? WHERE id = ? AND status = 'open'`)
    .run(req.user.id, nowISO(), o.id);
  if (r.changes === 0) return res.status(409).json({ error: '手慢了，已被接单' });
  notify(o.creator_id, '订单已被接单', `${req.user.name} 接下了你的「${o.title}」`, `/orders/${o.id}`);
  res.json({ ok: true });
});

// 我已送达：只有接单人
ordersRouter.post('/:id/deliver', requireUser, (req, res) => {
  const o = getOrder(req.params.id);
  if (!o) return res.status(404).json({ error: '订单不存在' });
  if (o.runner_id !== req.user.id) return res.status(403).json({ error: '只有接单人可以标记送达' });
  if (o.status !== 'accepted') return res.status(409).json({ error: '订单状态不对' });
  db.prepare(`UPDATE orders SET status = 'delivered', delivered_at = ? WHERE id = ?`).run(nowISO(), o.id);
  notify(o.creator_id, '订单已送达', `「${o.title}」已送达，请确认收货`, `/orders/${o.id}`);
  res.json({ ok: true });
});

// 确认收到：单方确认即可（发单人）
ordersRouter.post('/:id/confirm', requireUser, (req, res) => {
  const o = getOrder(req.params.id);
  if (!o) return res.status(404).json({ error: '订单不存在' });
  if (o.creator_id !== req.user.id) return res.status(403).json({ error: '只有发单人可以确认收货' });
  if (o.status !== 'delivered') return res.status(409).json({ error: '当前状态不能确认' });
  db.prepare(`UPDATE orders SET status = 'confirmed', confirmed_at = ? WHERE id = ?`).run(nowISO(), o.id);
  db.prepare('UPDATE users SET completed_count = completed_count + 1 WHERE id IN (?, ?)').run(o.creator_id, o.runner_id || 0);
  if (o.runner_id) notify(o.runner_id, '订单已完成', `「${o.title}」已被确认收货`, `/orders/${o.id}`);
  res.json({ ok: true });
});

// 取消：发单人，待接单/已接单
ordersRouter.post('/:id/cancel', requireUser, (req, res) => {
  const o = getOrder(req.params.id);
  if (!o) return res.status(404).json({ error: '订单不存在' });
  if (o.creator_id !== req.user.id) return res.status(403).json({ error: '只有发单人能取消' });
  if (!['open', 'accepted'].includes(o.status)) return res.status(409).json({ error: '当前状态不能取消' });
  db.prepare(`UPDATE orders SET status = 'cancelled', cancelled_at = ? WHERE id = ?`).run(nowISO(), o.id);
  if (o.runner_id) notify(o.runner_id, '订单已取消', `「${o.title}」被发单人取消`, `/orders/${o.id}`);
  res.json({ ok: true });
});
