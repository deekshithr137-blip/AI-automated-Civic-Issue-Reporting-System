import React, { createContext, useContext, useEffect, useState } from 'react';
import { Link, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { LayoutDashboard, FilePlus, ClipboardList, MapPin, ChartNoAxesCombined, LogOut, ShieldCheck, Bell } from 'lucide-react';
import api from './api';
import { Landing, Login, Report, Complaints, ComplaintDetailPage } from './WorkflowPages';
import { Register, Dashboard, Admin, Analytics, IssueMap, AIAssistant } from './Pages';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

function Notifications() {
  const [data, setData] = useState({ notifications: [], unread: 0 });
  const [open, setOpen] = useState(false);

  useEffect(() => {
    api.get('/notifications').then(response => setData(response.data)).catch(() => {});
  }, []);

  async function markRead() {
    await api.patch('/notifications/read').catch(() => {});
    setData(current => ({
      ...current,
      unread: 0,
      notifications: current.notifications.map(notification => ({ ...notification, is_read: true })),
    }));
  }

  return (
    <div className="notification-wrap">
      <button className="icon-button" aria-label="Notifications" onClick={() => { setOpen(value => !value); if (!open) markRead(); }}>
        <Bell size={19} />
        {data.unread > 0 && <span className="notification-badge">{data.unread}</span>}
      </button>
      {open && <div className="notification-menu">
        <b className="block px-3 py-2">Notifications</b>
        {data.notifications.length
          ? data.notifications.map(notification => <div className="notification-item" key={notification.id}><small>{notification.message}</small></div>)
          : <p className="muted px-3 py-2 text-sm">No notifications yet.</p>}
      </div>}
    </div>
  );
}

function Protected({ children, admin = false }) {
  const { user, authLoading, setUser } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileDetails, setProfileDetails] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState('');

  async function toggleProfile() {
    if (profileOpen) {
      setProfileOpen(false);
      return;
    }

    setProfileOpen(true);
    setProfileLoading(true);
    setProfileError('');
    try {
      const response = await api.get('/auth/me');
      setProfileDetails(response.data);
    } catch (requestError) {
      setProfileError(requestError.response?.data?.error || 'Could not load account details.');
    } finally {
      setProfileLoading(false);
    }
  }

  if (authLoading) return <p className="muted p-8 text-center">Loading account…</p>;
  if (!user) return <Navigate to="/login" state={{ from: location }} replace />;
  if (admin && user.role !== 'admin') return <Navigate to="/dashboard" replace />;

  const items = user.role === 'admin'
    ? [['Admin', '/admin', ShieldCheck], ['All reports', '/complaints', ClipboardList], ['Issue map', '/map', MapPin], ['Analytics', '/analytics', ChartNoAxesCombined]]
    : [['Dashboard', '/dashboard', LayoutDashboard], ['Report issue', '/report', FilePlus], ['All reports', '/complaints', ClipboardList], ['Issue map', '/map', MapPin], ['Analytics', '/analytics', ChartNoAxesCombined]];

  return (
    <div className="app-shell md:flex">
      <aside className="sidebar p-5 md:w-64 md:min-h-screen">
        <Link className="flex items-center gap-3 no-underline text-slate-900" to="/">
          <span className="brand-mark">⌂</span>
          <span><b className="block text-lg leading-tight">CivicPulse</b><small className="text-slate-400">City operations</small></span>
        </Link>
        <nav className="mt-10">{items.map(([name, path, Icon]) => (
          <Link className="nav-link" to={path} key={path}><Icon size={19} />{name}</Link>
        ))}</nav>
        <button className="nav-link w-full mt-10 text-left" onClick={() => { localStorage.removeItem('token'); setUser(null); navigate('/', { replace: true }); }}>
          <LogOut size={18} /> Sign out
        </button>
      </aside>
      <section className="workspace-main flex-1">
        <header className="topbar">
          <div><small className="block text-slate-400">Civic services</small><b className="text-sm text-slate-700">Workspace</b></div>
          <AIAssistant />
          <div className="flex items-center gap-3">
            <Notifications />
            <div className="text-right hidden sm:block">
              <b className="block text-sm">{user.full_name || user.email}</b>
              <small className="text-slate-400">{user.role === 'admin' ? 'Administrator' : 'Citizen'}</small>
            </div>
            <div className="relative">
              <button
                className="avatar cursor-pointer"
                type="button"
                aria-label="Show account details"
                aria-haspopup="dialog"
                aria-expanded={profileOpen}
                onClick={toggleProfile}
              >
                {(user.full_name || user.email || 'U').charAt(0).toUpperCase()}
              </button>
              {profileOpen && (
                <section className="absolute right-0 top-full z-50 mt-2 w-72 rounded-xl border border-slate-200 bg-white p-4 shadow-xl" role="dialog" aria-label="Account details">
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="font-bold">Account details</h2>
                    <button className="text-sm text-blue-700" type="button" onClick={() => setProfileOpen(false)}>Close</button>
                  </div>
                  {profileLoading ? <p className="muted mt-3 text-sm">Loading account details…</p> : profileError
                    ? <p className="mt-3 text-sm text-red-700" role="alert">{profileError}</p>
                    : profileDetails && (
                      <dl className="mt-3 space-y-3 text-sm">
                        <div><dt className="muted">Name</dt><dd className="font-semibold">{profileDetails.full_name || user.full_name || user.email}</dd></div>
                        <div><dt className="muted">Email</dt><dd className="break-all">{profileDetails.email || user.email}</dd></div>
                        <div><dt className="muted">Mobile</dt><dd>{profileDetails.mobile || 'Not provided'}</dd></div>
                        <div><dt className="muted">Account type</dt><dd>{profileDetails.role === 'admin' ? 'Administrator' : 'Citizen'}</dd></div>
                      </dl>
                    )}
                </section>
              )}
            </div>
          </div>
        </header>
        <main className="p-5 md:p-8 max-w-7xl mx-auto">{children}</main>
      </section>
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    if (!localStorage.getItem('token')) {
      setAuthLoading(false);
      return;
    }
    api.get('/auth/me')
      .then(response => setUser(response.data))
      .catch(() => localStorage.removeItem('token'))
      .finally(() => setAuthLoading(false));
  }, []);

  return (
    <AuthContext.Provider value={{ user, setUser, authLoading }}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/dashboard" element={<Protected><Dashboard /></Protected>} />
        <Route path="/report" element={<Protected><Report /></Protected>} />
        <Route path="/complaints" element={<Protected><Complaints /></Protected>} />
        <Route path="/complaints/:code" element={<Protected><ComplaintDetailPage /></Protected>} />
        <Route path="/admin" element={<Protected admin><Admin /></Protected>} />
        <Route path="/analytics" element={<Protected><Analytics /></Protected>} />
        <Route path="/map" element={<Protected><IssueMap /></Protected>} />
      </Routes>
    </AuthContext.Provider>
  );
}
