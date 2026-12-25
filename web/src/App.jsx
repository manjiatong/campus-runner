import React, { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';

function Shell() {
  const [loading, setLoading] = useState(false);
  const [user, setUser] = useState(null);
  const location = useLocation();

  if (loading) return <div className="page center muted">加载中…</div>;
  const isLogin = location.pathname === '/login';
  if (!user && !isLogin) return <Navigate to="/login" replace />;
  if (user && isLogin) return <Navigate to="/" replace />;

  return (
    <>
      <main className={isLogin ? '' : 'with-tab'}>
        <Routes>
          <Route path="/login" element={<div className="page center muted">登录页</div>} />
          <Route path="/" element={<div className="page center muted">大厅</div>} />
          <Route path="/create" element={<div className="page center muted">发单</div>} />
          <Route path="/orders/:id" element={<div className="page center muted">订单详情</div>} />
          <Route path="/me" element={<div className="page center muted">我的</div>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Shell />
    </BrowserRouter>
  );
}
