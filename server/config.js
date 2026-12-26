// 学校配置：一个学校 = 一个圈子。换学校只改 config.json。
// 试点两个学校，各自有 name + emailDomains。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const configPath = process.env.CONFIG_PATH || path.join(ROOT, 'config.json');

const defaults = {
  appName: '校园跑腿',
  schools: [
    { id: 'demo1', name: '示例大学（东区）', emailDomains: ['edu.cn'] },
    { id: 'demo2', name: '示例大学（西区）', emailDomains: ['edu.hk'] },
    { id: 'hku', name: '香港大学', emailDomains: ['connect.hku.hk'] },
  ],
  // 发信：SMTP 服务器配置（非机密）。密码放环境变量 SMTP_PASS，不进仓库。
  // host/from 留空 = 未配置，验证码发不出去（启动时会警告）。
  smtp: {
    host: '',
    port: 587,
    secure: false,
    user: '',
    from: '',
  },
  // 验证码有效期（分钟）
  codeTTLMinutes: 10,
  // 验证码重发冷却（秒）
  codeCooldownSeconds: 60,
  // 订单送达后多久自动确认（小时）；0 = 不自动
  autoConfirmHours: 24,
  // 送达后多久无人确认自动进入争议（小时）；0 = 不自动
  disputeHours: 48,
};

let fileConfig = {};
try {
  if (fs.existsSync(configPath)) fileConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'));
} catch (e) {
  console.warn('[config] 读取 config.json 失败，使用默认值:', e.message);
}

export const config = { ...defaults, ...fileConfig };

export const paths = {
  root: ROOT,
  dataDir: path.join(ROOT, 'data'),
  dbFile: path.join(ROOT, 'data', 'app.db'),
  webDist: path.join(ROOT, 'web', 'dist'),
};

// 根据邮箱找到学校；找不到返回 null（提示“暂不支持这个学校”）
export function schoolForEmail(email) {
  const lower = String(email || '').toLowerCase();
  const at = lower.lastIndexOf('@');
  if (at < 0) return null;
  const host = lower.slice(at + 1);
  for (const s of config.schools) {
    for (const d of s.emailDomains || []) {
      const dd = String(d).toLowerCase();
      if (host === dd || host.endsWith('.' + dd)) return s;
    }
  }
  return null;
}

export function schoolById(id) {
  return config.schools.find((s) => s.id === id) || null;
}
