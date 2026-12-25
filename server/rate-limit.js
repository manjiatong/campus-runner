// 限流：纯内存滑动窗口，按 IP 计数。校园规模（几百用户）足够用。
// 超出阈值返回 429，带一句话提示（前端直接显示）。
export function createLimiter({ windowMs, max }) {
  const hits = new Map(); // ip -> { start, count }

  return (req, res, next) => {
    const ip = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    let entry = hits.get(ip);
    if (!entry || now - entry.start > windowMs) {
      entry = { start: now, count: 0 };
      hits.set(ip, entry);
    }
    entry.count += 1;
    // 顺手清理过期条目，避免 Map 无限增长
    if (hits.size > 5000) {
      for (const [k, v] of hits) if (now - v.start > windowMs) hits.delete(k);
    }
    if (entry.count > max) {
      const wait = Math.ceil((windowMs - (now - entry.start)) / 1000);
      return res.status(429).json({ error: `操作太频繁，请 ${wait} 秒后再试` });
    }
    next();
  };
}
