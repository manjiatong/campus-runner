import { NavLink } from 'react-router-dom';

export default function TabBar() {
  return (
    <nav className="tabbar">
      <NavLink to="/" end className={({ isActive }) => (isActive ? 'active' : '')}>
        <span className="ic">🏠</span>大厅
      </NavLink>
      <NavLink to="/create" className={({ isActive }) => (isActive ? 'active' : '')}>
        <span className="ic">➕</span>发单
      </NavLink>
      <NavLink to="/notifications" className={({ isActive }) => (isActive ? 'active' : '')}>
        <span className="ic">🔔</span>消息
      </NavLink>
      <NavLink to="/me" className={({ isActive }) => (isActive ? 'active' : '')}>
        <span className="ic">👤</span>我的
      </NavLink>
    </nav>
  );
}
