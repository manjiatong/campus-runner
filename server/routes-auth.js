import express from 'express';
import { createLimiter } from './rate-limit.js';
import { sendVerificationCode } from './mail.js';
import { db, nowISO, notify } from './db.js';
import { config, schoolForEmail, schoolById } from './config.js';
import {
  randomCode, createSession, setSessionCookie, clearSessionCookie,
  userFromRequest, publicUser,
} from './auth.js';

export const authRouter = express.Router();

// 防刷：同一 IP 每分钟最多 5 次发验证码、10 次登录尝试
const sendCodeLimiter = createLimiter({ windowMs: 60 * 1000, max: 5 });
const loginLimiter = createLimiter({ windowMs: 60 * 1000, max: 10 });

// 前端拿基础信息（应用名）
authRouter.get('/config', (req, res) => {
  res.json({ appName: config.appName });
});

// 发送验证码：新邮箱也允许（验证通过自动注册）
authRouter.post('/auth/send-code', sendCodeLimiter, async (req, res) => {
  const { email } = req.body || {};
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: '邮箱格式不正确' });
  }
  const school = schoolForEmail(email);
  if (!school) return res.status(400).json({ error: '暂不支持这个学校' });

  // 冷却：同一邮箱 60 秒内只发一次
  const last = db.prepare(`SELECT id, created_at FROM email_codes WHERE email = ? AND used = 0 ORDER BY id DESC LIMIT 1`).get(email.toLowerCase());
  if (last) {
    const age = Date.now() - new Date(last.created_at).getTime();
    if (age < config.codeCooldownSeconds * 1000) {
      return res.status(429).json({ error: `请 ${Math.ceil((config.codeCooldownSeconds * 1000 - age) / 1000)} 秒后再试` });
    }
  }

  const code = randomCode();
  const expires = new Date(Date.now() + config.codeTTLMinutes * 60000).toISOString();
  db.prepare('INSERT INTO email_codes (email, code, expires_at, created_at) VALUES (?, ?, ?, ?)')
    .run(email.toLowerCase(), code, expires, nowISO());

  // 始终走真实 SMTP 发信；发不出去就明确报错，不静默成功
  try {
    await sendVerificationCode(email, code);
  } catch (e) {
    console.error('[email-code] 发送失败', e.message);
    return res.status(502).json({ error: '验证码邮件发送失败，请稍后再试' });
  }
  res.json({ ok: true, note: '验证码已发送，请查收邮件' });
});

// 验证码登录：验证通过即登录（新邮箱自动注册）
authRouter.post('/auth/login', loginLimiter, (req, res) => {
  const { email, code, name } = req.body || {};
  if (!email || !code) return res.status(400).json({ error: '请填写邮箱和验证码' });
  const lower = email.toLowerCase();
  const school = schoolForEmail(lower);
  if (!school) return res.status(400).json({ error: '暂不支持这个学校' });

  const row = db.prepare(
    `SELECT * FROM email_codes WHERE email = ? AND code = ? AND used = 0 ORDER BY id DESC LIMIT 1`
  ).get(lower, String(code).trim());
  if (!row) return res.status(401).json({ error: '验证码不正确' });
  if (row.expires_at < nowISO()) return res.status(401).json({ error: '验证码已过期，请重新获取' });

  db.prepare('UPDATE email_codes SET used = 1 WHERE id = ?').run(row.id);

  let user = db.prepare('SELECT * FROM users WHERE email = ?').get(lower);
  let isNew = false;
  if (!user) {
    const nickname = (name && String(name).trim()) || lower.split('@')[0].slice(0, 12);
    const info = db.prepare(
      `INSERT INTO users (email, name, school_id, verified_at, created_at) VALUES (?, ?, ?, ?, ?)`
    ).run(lower, nickname, school.id, nowISO(), nowISO());
    user = db.prepare('SELECT * FROM users WHERE id = ?').get(Number(info.lastInsertRowid));
    isNew = true;
  } else if (!user.verified_at) {
    db.prepare('UPDATE users SET verified_at = ? WHERE id = ?').run(nowISO(), user.id);
    user.verified_at = nowISO();
  }
  if (user.banned) return res.status(403).json({ error: '账号已被封禁，无法登录' });

  const token = createSession(user.id);
  setSessionCookie(res, token);
  if (isNew) notify(user.id, '欢迎使用', `欢迎加入${school.name}！`, '/');
  res.json({ user: publicUser(user), school: { id: school.id, name: school.name } });
});

authRouter.post('/auth/logout', (req, res) => {
  const raw = req.headers.cookie || '';
  const m = raw.match(/cr_session=([^;]+)/);
  if (m) db.prepare('DELETE FROM sessions WHERE token = ?').run(m[1]);
  clearSessionCookie(res);
  res.json({ ok: true });
});

authRouter.get('/me', (req, res) => {
  const user = userFromRequest(req);
  // 被封禁后旧会话立即失效（PRD：封禁后 401）
  if (!user || user.banned) return res.status(401).json({ error: user ? '账号已被封禁' : '未登录' });
  const school = schoolById(user.school_id);
  const unread = db.prepare('SELECT COUNT(*) AS c FROM notifications WHERE user_id = ? AND read_at IS NULL').get(user.id).c;
  res.json({ user: publicUser(user), school: school ? { id: school.id, name: school.name } : null, unread });
});
