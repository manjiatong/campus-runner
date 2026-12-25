// 邮件发送：验证码走真实 SMTP（nodemailer）。
// 配置分两处：
//   config.json    smtp: { host, port, secure, user, from }  —— 非机密
//   .env / 环境变量 SMTP_PASS（发送方密码或应用专用密码）    —— 机密，绝不进 git
// 另外支持 SMTP_TRANSPORT=json 用于本地联调：不连网络，只把邮件写到日志/文件，
// 只在非生产环境生效。
import fs from 'node:fs';
import path from 'node:path';
import nodemailer from 'nodemailer';
import { config, paths } from './config.js';

const smtpConfig = config.smtp || {};
const transportMode = String(process.env.SMTP_TRANSPORT || '').toLowerCase();

export function mailConfigured() {
  // json 联调只在非生产环境生效；生产必须真配 SMTP
  const json = transportMode === 'json' && process.env.NODE_ENV !== 'production';
  return json || Boolean(smtpConfig.host && smtpConfig.from);
}

let transporter = null;
export function getTransporter() {
  if (transporter) return transporter;
  if (transportMode === 'json' && process.env.NODE_ENV !== 'production') {
    // 本地联调：把邮件内容写到 data/mail/ 下，不真发
    fs.mkdirSync(path.join(paths.dataDir, 'mail'), { recursive: true });
    transporter = nodemailer.createTransport({
      streamTransport: true,
      newline: 'unix',
    });
    return transporter;
  }
  const port = Number(smtpConfig.port || 587);
  const secure = smtpConfig.secure ?? port === 465;
  const pass = process.env.SMTP_PASS ?? smtpConfig.pass ?? '';
  transporter = nodemailer.createTransport({
    host: smtpConfig.host,
    port,
    secure,
    // 587 端口用 STARTTLS；465 直接 TLS
    requireTLS: !secure,
    auth: smtpConfig.user ? { user: smtpConfig.user, pass } : undefined,
    connectionTimeout: 10000,
    greetingTimeout: 10000,
  });
  return transporter;
}

// 把 streamTransport 返回的 message 流读成完整文本（流读完会结束，可直接 await）
async function readStream(stream) {
  const chunks = [];
  for await (const chunk of stream) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
  return Buffer.concat(chunks);
}

// 发一封纯文本邮件；失败抛出带原因的 Error（调用方决定怎么回复用户）
export async function sendMail({ to, subject, text }) {
  const from = smtpConfig.from;
  if (!mailConfigured()) throw new Error('邮件服务未配置（config.json 的 smtp.host/from）');
  const info = await getTransporter().sendMail({ from, to, subject, text });
  // json 模式：把邮件内容落盘，方便测试/联调核对
  if (transportMode === 'json' && process.env.NODE_ENV !== 'production') {
    const dir = path.join(paths.dataDir, 'mail');
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, `${Date.now()}-${String(to).replace(/[^a-z0-9._-]/gi, '_')}.eml`);
    if (info.message) fs.writeFileSync(file, await readStream(info.message));
    console.log(`[mail:json] ${to} | ${subject}`);
  }
  return info;
}

export function sendVerificationCode(email, code) {
  const ttl = config.codeTTLMinutes;
  const subject = `【${config.appName}】验证码 ${code}`;
  const text = [
    `你的${config.appName}登录验证码是：${code}`,
    '',
    `验证码 ${ttl} 分钟内有效，请勿转给他人。`,
    '如果不是你本人操作，忽略本邮件即可。',
  ].join('\n');
  return sendMail({ to: email, subject, text });
}

// 启动时自检：配置了 SMTP 就验证一次连接；没配置时打印明确警告（不静默失败）
export async function verifyMailer() {
  if (!mailConfigured()) {
    console.warn('[mail] 未配置 SMTP：请在 config.json 填 smtp.host/from，并在环境变量 SMTP_PASS 提供密码');
    return false;
  }
  if (transportMode === 'json' && process.env.NODE_ENV !== 'production') {
    console.log('[mail] SMTP_TRANSPORT=json：验证码邮件写入 data/mail/（仅本地联调）');
    return true;
  }
  try {
    await getTransporter().verify();
    console.log(`[mail] SMTP 连接正常：${smtpConfig.host}:${smtpConfig.port || 587}`);
    return true;
  } catch (e) {
    console.warn(`[mail] SMTP 连接失败：${e.message}`);
    return false;
  }
}
