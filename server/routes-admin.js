import express from 'express';
import { db, nowISO, notify } from './db.js';
import { requireUser, requireAdmin, publicUser } from './auth.js';

export const complaintsRouter = express.Router();
export const adminRouter = express.Router();

function getOrder(id) {
  return db.prepare('SELECT * FROM orders WHERE id = ?').get(Number(id));
}

// 投诉：未完成订单的当事人可发起，填一句话理由
complaintsRouter.post('/', requireUser, (req, res) => {
  const { orderId, reason } = req.body || {};
  const o = getOrder(orderId);
  if (!o) return res.status(404).json({ error: '订单不存在' });
  const isCreator = o.creator_id === req.user.id;
  const isRunner = o.runner_id === req.user.id;
  if (!isCreator && !isRunner) return res.status(403).json({ error: '只有订单当事人可以投诉' });
  if (o.status === 'disputed') {
    const dup = db.prepare(`SELECT id FROM complaints WHERE order_id = ? AND reporter_id = ? AND status = 'open'`).get(o.id, req.user.id);
    return res.status(409).json({ error: dup ? '你已对该订单发起过投诉，等待处理' : '订单已进入争议，等待管理员处理' });
  }
  if (['confirmed', 'cancelled'].includes(o.status)) return res.status(409).json({ error: '订单已结束，不能投诉' });
  if (!o.runner_id) return res.status(409).json({ error: '还没人接单，无法投诉' });
  const target = isCreator ? o.runner_id : o.creator_id;
  if (!reason || !String(reason).trim()) return res.status(400).json({ error: '请填写投诉原因' });
  db.prepare('INSERT INTO complaints (order_id, reporter_id, target_id, reason, status, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .run(o.id, req.user.id, target, String(reason).slice(0, 500), 'open', nowISO());
  // 进入争议：订单锁定，不能再送达/确认/取消，等管理员裁决
  db.prepare(`UPDATE orders SET status = 'disputed' WHERE id = ?`).run(o.id);
  res.json({ ok: true });
});

// ---- 管理员 ----
adminRouter.get('/complaints', requireAdmin, (req, res) => {
  const rows = db.prepare(`
    SELECT c.*, r.name AS reporter_name, t.name AS target_name, o.title AS order_title
    FROM complaints c
    JOIN users r ON r.id = c.reporter_id
    JOIN users t ON t.id = c.target_id
    JOIN orders o ON o.id = c.order_id
    ORDER BY c.id DESC
  `).all();
  res.json({ complaints: rows });
});

// 裁决：upheld 投诉成立（被投诉人计数 +1，满 3 次封禁）；rejected 驳回
adminRouter.post('/complaints/:id/resolve', requireAdmin, (req, res) => {
  const { verdict, note } = req.body || {};
  if (!['upheld', 'rejected'].includes(verdict)) return res.status(400).json({ error: 'verdict 必须是 upheld 或 rejected' });
  const c = db.prepare('SELECT * FROM complaints WHERE id = ?').get(Number(req.params.id));
  if (!c) return res.status(404).json({ error: '投诉不存在' });
  if (c.status !== 'open') return res.status(409).json({ error: '该投诉已处理' });
  const now = nowISO();
  db.prepare('UPDATE complaints SET status = ?, note = ?, resolved_at = ? WHERE id = ?')
    .run(verdict, String(note || '').slice(0, 300), now, c.id);
  // 投诉裁决即订单结案：争议中的订单进入对应终态
  const order = getOrder(c.order_id);
  if (order && order.status === 'disputed') {
    if (verdict === 'upheld') db.prepare(`UPDATE orders SET status = 'confirmed', confirmed_at = ? WHERE id = ?`).run(now, order.id);
    else db.prepare(`UPDATE orders SET status = 'cancelled', cancelled_at = ? WHERE id = ?`).run(now, order.id);
  }

  let banned = false;
  if (verdict === 'upheld') {
    const u = db.prepare('SELECT complaints FROM users WHERE id = ?').get(c.target_id);
    const next = (u?.complaints || 0) + 1;
    const willBan = next >= 3 ? 1 : 0;
    db.prepare('UPDATE users SET complaints = ?, banned = CASE WHEN ? = 1 THEN 1 ELSE banned END WHERE id = ?')
      .run(next, willBan, c.target_id);
    banned = willBan === 1;
    notify(c.target_id, '投诉成立', `你的账号被裁定有一次投诉成立。${banned ? '已触发 3 次封禁。' : ''}`, '/me');
  } else {
    notify(c.reporter_id, '投诉被驳回', '你的投诉经核查不成立。', '/me');
  }
  res.json({ ok: true, banned });
});

adminRouter.get('/users', requireAdmin, (req, res) => {
  const rows = db.prepare('SELECT * FROM users ORDER BY id DESC').all();
  res.json({ users: rows.map(publicUser) });
});

adminRouter.post('/users/:id/ban', requireAdmin, (req, res) => {
  const banned = req.body?.banned ? 1 : 0;
  db.prepare('UPDATE users SET banned = ? WHERE id = ?').run(banned, Number(req.params.id));
  res.json({ ok: true });
});
