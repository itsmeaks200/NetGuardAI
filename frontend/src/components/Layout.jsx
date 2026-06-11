import { NavLink, Outlet, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Spinner } from './ui';

const NAV = [
  { to: '/', label: 'Overview', end: true },
  { to: '/soc', label: 'SOC' },
  { to: '/traffic', label: 'Traffic Analytics' },
  { to: '/threats', label: 'Threat Detection' },
  { to: '/explorer', label: 'Traffic Explorer' },
  { to: '/intel', label: 'Threat Intelligence' },
  { to: '/rules', label: 'Rule Management', minRole: 'analyst' },
  { to: '/models', label: 'Model Insights' },
  { to: '/reports', label: 'Reports' },
];

const RANK = { viewer: 0, analyst: 1, admin: 2 };

export default function Layout() {
  const { user, loading, logout } = useAuth();
  if (loading) return <div className="p-8"><Spinner /></div>;
  if (!user) return <Navigate to="/login" replace />;

  return (
    <div className="min-h-screen flex">
      <aside className="w-60 bg-soc-panel border-r border-soc-border flex flex-col">
        <div className="px-5 py-4 border-b border-soc-border">
          <div className="text-lg font-bold text-white">NetGuard<span className="text-soc-info">AI</span></div>
          <div className="text-xs text-gray-500">Security Operations Center</div>
        </div>
        <nav className="flex-1 p-3 space-y-1">
          {NAV.filter((n) => !n.minRole || RANK[user.role] >= RANK[n.minRole]).map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              className={({ isActive }) =>
                `block px-3 py-2 rounded-lg text-sm ${isActive ? 'bg-soc-info/20 text-soc-info' : 'text-gray-400 hover:bg-white/5'}`
              }
            >
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="p-3 border-t border-soc-border text-xs text-gray-400">
          <div className="mb-2">{user.email} · <span className="uppercase">{user.role}</span></div>
          <button onClick={logout} className="text-soc-critical hover:underline">Sign out</button>
        </div>
      </aside>
      <main className="flex-1 p-6 overflow-y-auto h-screen">
        <Outlet />
      </main>
    </div>
  );
}
