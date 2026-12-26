import { NavLink } from 'react-router-dom';
import { HomeIcon, PlusIcon, BellIcon, UserIcon } from './icons.jsx';

const TABS = [
  { to: '/', end: true, label: '大厅', Icon: HomeIcon },
  { to: '/create', label: '发单', Icon: PlusIcon },
  { to: '/notifications', label: '消息', Icon: BellIcon },
  { to: '/me', label: '我的', Icon: UserIcon },
];

export default function TabBar() {
  return (
    <nav className="tabbar">
      {TABS.map(({ to, end, label, Icon }) => (
        <NavLink key={to} to={to} end={end} className={({ isActive }) => (isActive ? 'active' : '')}>
          <Icon size={24} />
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
