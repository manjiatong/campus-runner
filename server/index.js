import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { config, paths } from './config.js';
import { db } from './db.js';

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
  next();
});

app.get('/api/health', (req, res) => res.json({ ok: true }));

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

const port = Number(process.env.PORT || 8787);
app.listen(port, () => {
  console.log(`[server] ${config.appName} 运行在 http://localhost:${port}`);
});
