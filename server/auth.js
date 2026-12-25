// 鉴权：验证码登录（新邮箱自动注册）；会话 token 存库 + HttpOnly cookie。
// 登录长期保持：会话 180 天有效，用户不主动退出就一直登录。
import crypto from 'node:crypto';
import { db, nowISO } from './db.js';
import { config } from './config.js';

export const SESSION_COOKIE = 'cr_session';
const SESSION_TTL_DAYS = 180;

export function randomCode() {
  return String(crypto.randomInt(0, 1000000)).padStart(6, '0');
}

export function createSession(userId) {
  const token = crypto.randomBytes(32).toString('hex');
  const expires = new Date(Date.now() + SESSION_TTL_DAYS * 86400000).toISOString();
  db.prepare('INSERT INTO sessions (token, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)')
    .run(token, userId, expires, nowISO());
  return token;
}

export function setSessionCookie(res, token) {
  const maxAge = SESSION_TTL_DAYS * 24 * 3600;
  res.setHeader('Set-Cookie', `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}`);
}

export function clearSessionCookie(res) {
  res.setHeader('Set-Cookie', `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
}

export function userFromRequest(req) {
  const raw = req.headers.cookie || '';
  const m = raw.match(new RegExp(`${SESSION_COOKIE}=([^;]+)`));
  if (!m) return null;
  const row = db.prepare(
    `SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ? AND s.expires_at > ?`
  ).get(m[1], nowISO());
  return row || null;
}

export function requireUser(req, res, next) {
  // 被封禁的账号：旧会话立即失效（返回 401，和“未登录”一致，让前端回到登录页）
  const user = userFromRequest(req);
  if (!user || user.banned) return res.status(401).json({ error: user ? '账号已被封禁' : '未登录' });
  req.user = user;
  next();
}

export function requireAdmin(req, res, next) {
  const user = userFromRequest(req);
  if (!user || !user.is_admin) return res.status(403).json({ error: '需要管理员权限' });
  req.user = user;
  next();
}

export function publicUser(u) {
  if (!u) return null;
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    schoolId: u.school_id,
    completedCount: u.completed_count,
    complaints: u.complaints,
    banned: !!u.banned,
    isAdmin: !!u.is_admin,
  };
}
