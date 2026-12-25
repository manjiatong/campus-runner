import './env.js';
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { config, paths } from './config.js';
import { db, runAutomations, nowISO } from './db.js';
import { authRouter } from './routes-auth.js';
import { ordersRouter } from './routes-orders.js';
import { messagesRouter } from './routes-messages.js';
import { complaintsRouter, adminRouter } from './routes-admin.js';
import { notificationsRouter } from './routes-notifications.js';
import { verifyMailer } from './mail.js';

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

app.use((req, res, next) => {
  try { runAutomations(); } catch (e) { console.error('automation error', e); }
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
  next();
});

app.get('/api/health', (req, res) => res.json({ ok: true }));

app.use('/api', authRouter);
app.use('/api/orders', ordersRouter);
app.use('/api/messages', messagesRouter);
app.use('/api/complaints', complaintsRouter);
app.use('/api/notifications', notificationsRouter);
app.use('/api/admin', adminRouter);

if (fs.existsSync(paths.webDist)) {
  app.use(express.static(paths.webDist));
  app.get(/^(?!\/api).*/, (req, res) => {
    res.sendFile(path.join(paths.webDist, 'index.html'));
  });
}

app.use((err, req, res, next) => {
  console.error(err);
  if (res.headersSent) return next(err);
  res.status(500).json({ error: '服务器内部错误' });
});

// 种子：默认管理员（方便验收；上线前改掉或设置 SEED_ADMIN=0）
function seed() {
  const count = db.prepare('SELECT COUNT(*) AS c FROM users').get().c;
  if (count === 0 && process.env.SEED_ADMIN !== '0') {
    const email = process.env.ADMIN_EMAIL || 'admin@school.edu.cn';
    const schoolId = config.schools[0]?.id || 'demo1';
    db.prepare('INSERT INTO users (email, name, school_id, verified_at, is_admin, created_at) VALUES (?, ?, ?, ?, 1, ?)')
      .run(email, '管理员', schoolId, nowISO(), nowISO());
    console.log(`[seed] 管理员 ${email}（验证码登录，开发模式下验证码见日志）`);
  }
}
seed();

verifyMailer();

const port = Number(process.env.PORT || 8787);
app.listen(port, () => {
  console.log(`[server] ${config.appName} 运行在 http://localhost:${port}`);
  console.log(`[server] 学校: ${config.schools.map((s) => `${s.name}(${s.emailDomains.join('/')})`).join('、')}`);
});
