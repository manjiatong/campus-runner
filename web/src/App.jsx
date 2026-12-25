import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { get } from './api.js';
import Login from './pages/Login.jsx';
import Home from './pages/Home.jsx';
import CreateOrder from './pages/CreateOrder.jsx';
import OrderDetail from './pages/OrderDetail.jsx';
import My from './pages/My.jsx';
import Notifications from './pages/Notifications.jsx';
import Admin from './pages/Admin.jsx';
import TabBar from './components/TabBar.jsx';

const AppCtx = createContext(null);
export const useApp = () => useContext(AppCtx);

function Shell() {
  const { user, loading } = useApp();
  const location = useLocation();
  if (loading) return <div className="page center muted">加载中…</div>;
  const isLogin = location.pathname === '/login';
  if (!user && !isLogin) return <Navigate to="/login" replace />;
  if (user && isLogin) return <Navigate to="/" replace />;
  return (
    <>
      <main className={isLogin ? '' : 'with-tab'}>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/" element={<Home />} />
          <Route path="/create" element={<CreateOrder />} />
          <Route path="/orders/:id" element={<OrderDetail />} />
          <Route path="/me" element={<My />} />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      {!isLogin && <TabBar />}
    </>
  );
}

export default function App() {
  const [user, setUser] = useState(null);
  const [school, setSchool] = useState(null);
  const [appName, setAppName] = useState('校园跑腿');
  const [loading, setLoading] = useState(true);

  const refreshMe = useCallback(async () => {
    try {
      const d = await get('/me');
      setUser(d.user);
      setSchool(d.school);
    } catch {
      setUser(null);
      setSchool(null);
    }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const c = await get('/config');
        if (c.appName) { setAppName(c.appName); document.title = c.appName; }
      } catch { /* ignore */ }
      await refreshMe();
      setLoading(false);
    })();
  }, [refreshMe]);

  return (
    <AppCtx.Provider value={{ user, setUser, school, appName, refreshMe, loading }}>
      <BrowserRouter>
        <Shell />
      </BrowserRouter>
    </AppCtx.Provider>
  );
}
