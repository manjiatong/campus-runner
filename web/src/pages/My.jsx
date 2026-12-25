import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { post } from '../api.js';
import { useApp } from '../App.jsx';

export default function My() {
  const { user, school, refreshMe } = useApp();
  const nav = useNavigate();
  const [busy, setBusy] = useState(false);

  async function logout() {
    setBusy(true);
    try {
      await post('/auth/logout');
      await refreshMe();
      nav('/login');
    } finally { setBusy(false); }
  }

  if (!user) return null;
  return (
    <div className="page">
      <header className="topbar"><div className="brand">我的</div></header>

      <div className="card profile">
        <div className="avatar">{user.name.slice(0, 1)}</div>
        <div>
          <div className="order-title">{user.name}</div>
          <div className="muted small">{school?.name}</div>
          <div className="muted small">完成 {user.completedCount} 单 · 投诉 {user.complaints} 次</div>
        </div>
      </div>

      <Link to="/?tab=created" className="btn ghost block">我发的</Link>
      <Link to="/?tab=accepted" className="btn ghost block">我接的</Link>
      {user.isAdmin && <Link to="/admin" className="btn ghost block">管理后台</Link>}
      <button className="btn ghost block" disabled={busy} onClick={logout}>退出登录</button>
    </div>
  );
}
