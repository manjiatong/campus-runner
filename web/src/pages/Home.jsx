import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { get } from '../api.js';
import { useApp } from '../App.jsx';

const TABS = [
  { key: 'open', label: '待接单', q: '/orders' },
  { key: 'created', label: '我发的', q: '/orders?mine=created' },
  { key: 'accepted', label: '我接的', q: '/orders?mine=accepted' },
];

export default function Home() {
  const { appName, school } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const tab = TABS.some((t) => t.key === tabParam) ? tabParam : 'open';
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    get(TABS.find((t) => t.key === tab).q)
      .then((d) => alive && setOrders(d.orders))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [tab]);

  return (
    <div className="page">
      <header className="topbar">
        <div>
          <div className="brand">{appName}</div>
          <div className="muted small">{school?.name || ''}</div>
        </div>
        <Link to="/create" className="btn primary sm">发单</Link>
      </header>

      <div className="segmented">
        {TABS.map((t) => (
          <button key={t.key} className={tab === t.key ? 'seg active' : 'seg'} onClick={() => setSearchParams(t.key === 'open' ? {} : { tab: t.key })}>
            {t.label}
          </button>
        ))}
      </div>

      {loading && <div className="empty muted">加载中…</div>}
      {!loading && orders.length === 0 && (
        <div className="empty muted">
          {tab === 'open' ? '暂时没有单，去发一单吧' : '还没有订单'}
        </div>
      )}
      <div className="list">
        {orders.map((o) => (
          <Link key={o.id} to={`/orders/${o.id}`} className="card order-card">
            <div className="order-row">
              <span className="tag pickup">代取</span>
              <span className={o.status === 'disputed' ? 'status warn' : o.status === 'confirmed' ? 'status ok' : 'status'}>{o.statusLabel}</span>
            </div>
            <div className="order-title">{o.title}</div>
            <div className="muted small">{o.pickup} → {o.addrPublic}</div>
            <div className="order-foot">
              <span className="fee">¥{o.fee}</span>
              <span className="muted small">{o.creatorName}</span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
