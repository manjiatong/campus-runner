import { useEffect, useState } from 'react';
import { get, post } from '../api.js';

export default function Admin() {
  const [tab, setTab] = useState('complaints');
  const [complaints, setComplaints] = useState([]);
  const [users, setUsers] = useState([]);
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true); setErr('');
    try {
      if (tab === 'complaints') setComplaints((await get('/admin/complaints')).complaints);
      else setUsers((await get('/admin/users')).users);
    } catch (e) { setErr(e.message); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, [tab]);

  async function resolve(id, verdict) {
    try {
      await post(`/admin/complaints/${id}/resolve`, { verdict });
      await load();
    } catch (e) { setErr(e.message); }
  }

  async function toggleBan(u) {
    try {
      await post(`/admin/users/${u.id}/ban`, { banned: !u.banned });
      await load();
    } catch (e) { setErr(e.message); }
  }

  return (
    <div className="page">
      <header className="topbar"><div className="brand">管理后台</div></header>
      <div className="segmented">
        <button className={tab === 'complaints' ? 'seg active' : 'seg'} onClick={() => setTab('complaints')}>投诉</button>
        <button className={tab === 'users' ? 'seg active' : 'seg'} onClick={() => setTab('users')}>用户</button>
      </div>
      {err && <div className="error">{err}</div>}
      {loading && <div className="empty muted">加载中…</div>}

      {tab === 'complaints' && !loading && (
        <div className="list">
          {complaints.length === 0 && <div className="empty muted">暂无投诉</div>}
          {complaints.map((c) => (
            <div key={c.id} className="card">
              <div className="order-row">
                <span className="order-title small">{c.reporter_name} → {c.target_name}</span>
                <span className={c.status === 'open' ? 'status warn' : 'status'}>
                  {c.status === 'open' ? '待处理' : c.status === 'upheld' ? '成立' : '驳回'}
                </span>
              </div>
              <div className="muted small">订单：{c.order_title}</div>
              <div className="muted small">原因：{c.reason}</div>
              {c.status === 'open' && (
                <div className="row">
                  <button className="btn primary sm" onClick={() => resolve(c.id, 'upheld')}>投诉成立</button>
                  <button className="btn ghost sm" onClick={() => resolve(c.id, 'rejected')}>驳回</button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === 'users' && !loading && (
        <div className="list">
          {users.map((u) => (
            <div key={u.id} className="card">
              <div className="order-row">
                <span className="order-title small">{u.name} {u.banned ? '（已封禁）' : ''}</span>
                <button className="btn ghost sm" onClick={() => toggleBan(u)}>{u.banned ? '解封' : '封禁'}</button>
              </div>
              <div className="muted small">完成 {u.completedCount} 单 · 投诉 {u.complaints} 次</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
