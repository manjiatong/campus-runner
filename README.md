# 校园跑腿 Web App

一个学校一个圈子：学生用**校园邮箱 + 验证码**登录，发一条“帮我取个东西、放在哪”的单，同校的人接单去取、送达。平台只做撮合和订单内沟通，**不碰钱、不抽成**。

需求文档见 [`docs/v0.2/PRD.md`](docs/v0.2/PRD.md)，页面草图见 [`docs/v0.2/PAGES.md`](docs/v0.2/PAGES.md)。

## 快速开始

```bash
npm install
npm run build      # 构建前端到 web/dist
npm start          # 启动后端，同时托管前端，默认 http://localhost:8787
```

开发模式（前后端分离）：

```bash
npm run dev        # 后端 :8787（node --watch）
npx vite --config web/vite.config.js   # 前端 :5173，已代理 /api
```

首次启动会创建一个管理员账号（`admin@school.edu.cn`，学校取 `config.json` 第一个）。
**登录方式统一为邮箱验证码**，验证码通过 SMTP 真实发信到邮箱（见下文「邮件」）。

## 配置

`config.json`：

```json
{
  "appName": "校园跑腿",
  "schools": [
    { "id": "demo1", "name": "示例大学（东区）", "emailDomains": ["edu.cn"] },
    { "id": "demo2", "name": "示例大学（西区）", "emailDomains": ["edu.hk"] }
  ],
  "smtp": { "host": "smtp.qq.com", "port": 465, "secure": true, "user": "noreply@xx.edu.cn", "from": "校园跑腿 <noreply@xx.edu.cn>" },
  "codeTTLMinutes": 10,
  "codeCooldownSeconds": 60,
  "autoConfirmHours": 24
}
```

- `schools`：每所学校一个 id + 名称 + 邮箱域名；**邮箱域名决定学校**（一个学校一个圈子）。
- `smtp`：真实发信配置；密码**不写这里**，放环境变量 `SMTP_PASS`（见下文）。
- 学校隔离：所有查询按 `school_id` 过滤，跨校访问返回 403。

## 邮件（SMTP）

验证码通过 nodemailer 走 SMTP 发出。非机密配置在 `config.json` 的 `smtp` 字段，密码只从环境变量读：

1. 复制 `.env.example` 为 `.env`，填 `SMTP_PASS=你的密码`（QQ/163 邮箱是「授权码」，不是登录密码）。`.env` 已被 `.gitignore` 忽略，不会提交。
2. 在 `config.json` 填 `smtp.host / port / user / from`（465 端口 `secure: true`，587 端口 `secure: false` 走 STARTTLS）。
3. `npm start`，看启动日志：`[mail] SMTP 连接正常` 即配好；`[mail] SMTP 连接失败` 会写明原因。

**未配置 SMTP 时，发验证码接口会明确返回 502「验证码邮件发送失败」，不会静默成功**，也不会把验证码打到日志里。
本地联调如果不想连真实邮箱，可临时用 `SMTP_TRANSPORT=json npm start`：邮件内容写到 `data/mail/*.eml`（仅非生产环境生效）。

## 功能（v0.2）

- [x] 校园邮箱验证码登录（新邮箱自动注册；邮箱域名决定学校）
- [x] 登录长期保持（会话 180 天，直到主动退出）
- [x] 发单：订单内容、订单信息（怎么认）、取货地点、送货地址、**详细地址**、酬劳、联系方式
- [x] 大厅只列**本校**待接单；卡片只显示订单内容 / 取货地点 / 送货地址 / 酬劳 / 发单人
- [x] **详细地址 + 联系方式只在接单后对当事人可见**
- [x] 状态机：待接单 → 已接单 → 已送达 → 已完成（发单人单方确认）；发单人可取消（待接单/已接单）
- [x] 订单内站内信（仅当事人；结束只读；快捷短语）
- [x] 投诉（未完成订单，当事人发起）→ 管理员裁决（成立/驳回）→ 成立计数，满 3 次封禁
- [x] 管理后台（投诉裁决、用户封禁/解封）
- [x] 站内通知
- [x] 送达超时自动确认（默认 24h，可配）；关闭自动确认时，超时按 `disputeHours` 进争议
- [x] 限流（验证码发送 5 次/分/IP，登录 10 次/分/IP）

## 目录

```
campus-runner/
├── config.json          学校配置（换学校只改这个）
├── server/
│   ├── index.js         入口：路由挂载、静态托管、启动
│   ├── config.js        读取配置、邮箱 → 学校
│   ├── db.js            schema、通知、自动确认
│   ├── auth.js          验证码、会话、权限中间件
│   ├── routes-auth.js   发验证码 / 验证码登录 / me / 退出
│   ├── routes-orders.js 订单状态机 + 学校隔离 + 地址分级
│   ├── routes-messages.js 站内信
│   ├── routes-admin.js  投诉 + 管理后台
│   └── routes-notifications.js
├── web/
│   ├── vite.config.js
│   └── src/             React 页面（Login/Home/CreateOrder/OrderDetail/My/Admin）
└── data/app.db          SQLite（自动生成，勿提交）
```

## 尚未做

- 图片凭证
- PWA / 多校运营后台
