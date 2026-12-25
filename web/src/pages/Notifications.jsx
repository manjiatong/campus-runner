import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { get, post } from '../api.js';

export default function Notifications() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    const d = await get('/notifications');
    setItems(d.notifications);
    setLoading(false);
  }
  useEffect(() => { load(); }, []);

  async function markAll() {
    await post('/notifications/read-all');
    await load();
  }

  return (
    <div className="page">
      <header className="topbar">
        <div className="brand">消息</div>
        <button className="btn ghost sm" onClick={markAll}>全部已读</button>
      </header>
      {loading && <div className="empty muted">加载中…</div>}
      {!loading && items.length === 0 && <div className="empty muted">暂无消息</div>}
      <div className="list">
        {items.map((n) => (
          <div key={n.id} className={n.read_at ? 'card notice-item' : 'card notice-item unread'}>
            <div className="order-title small">{n.title}</div>
            <div className="muted small">{n.body}</div>
            {n.link && <Link className="small" to={n.link}>查看 →</Link>}
          </div>
        ))}
      </div>
    </div>
  );
}
