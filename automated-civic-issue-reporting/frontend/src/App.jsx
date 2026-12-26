import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  ChartNoAxesCombined,
  ClipboardList,
  FilePlus,
  LayoutDashboard,
  LogOut,
  MapPin,
  ShieldCheck,
} from 'lucide-react';

import api from './api';
import { AIAssistant, Admin, Analytics, Dashboard, IssueMap, Register } from './Pages';
import { ComplaintDetailPage, Complaints, Landing, Login, Report } from './WorkflowPages';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

function Notifications() {
  const [data, setData] = useState({ notifications: [], unread: 0 });
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  function loadNotifications() {
    return api.get('/notifications')
      .then(response => setData(response.data))
      .catch(() => {});
  }

  useEffect(() => {
    loadNotifications();
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    function handleOutsideClick(event) {
      if (wrapRef.current && !wrapRef.current.contains(event.target)) {
        setOpen(false);
      }
    }
    function handleKeyDown(event) {
      if (event.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  async function markRead() {
    await api.patch('/notifications/read').catch(() => {});
    setData(current => ({
      ...current,
      unread: 0,
      notifications: current.notifications.map(notification => ({ ...notification, is_read: true })),
    }));
  }

  async function toggleNotifications() {
    const nextOpen = !open;
    setOpen(nextOpen);
    if (nextOpen) {
      await loadNotifications();
      markRead();
    }
  }

  return (
    <div className="notification-wrap" ref={wrapRef}>
      <button
        className="icon-button"
        type="button"
        aria-label="Notifications"
        aria-expanded={open}
        onClick={toggleNotifications}
      >
        <Bell size={19} />
        {data.unread > 0 && <span className="notification-badge">{data.unread}</span>}
      </button>
      {open && (
        <div className="notification-menu">
          <b className="block px-3 py-2">Notifications</b>
          {data.notifications.length ? (
            data.notifications.map(notification => (
              <div className="notification-item" key={notification.id}>
                <small>{notification.message}</small>
              </div>
            ))
          ) : (
            <p className="muted px-3 py-2 text-sm">No notifications yet.</p>
          )}
        </div>
      )}
    </div>
  );
}

function NotFound() {
  return (
    <div className="max-w-lg mx-auto mt-24 card text-center">
      <p className="eyebrow">404</p>
      <h1 className="text-3xl font-bold mt-4">Page not found</h1>
      <p className="muted mt-2">The page you requested does not exist.</p>
      <Link className="btn mt-6" to="/">Back to home</Link>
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
    ? [
        ['Admin', '/admin', ShieldCheck],
        ['All reports', '/complaints', ClipboardList],
        ['Issue map', '/map', MapPin],
        ['Analytics', '/analytics', ChartNoAxesCombined],
      ]
    : [
        ['Dashboard', '/dashboard', LayoutDashboard],
        ['Report issue', '/report', FilePlus],
        ['All reports', '/complaints', ClipboardList],
        ['Issue map', '/map', MapPin],
        ['Analytics', '/analytics', ChartNoAxesCombined],
      ];

  return (
    <div className="app-shell md:flex">
      <aside className="sidebar p-5 md:w-64 md:min-h-screen">
        <Link className="flex items-center gap-3 no-underline text-slate-900" to="/">
          <span className="brand-mark">⌂</span>
          <span>
            <b className="block text-lg leading-tight">CivicPulse</b>
            <small className="text-slate-400">City operations</small>
          </span>
        </Link>
        <nav className="mt-10" aria-label="Main navigation">
          {items.map(([name, path, Icon]) => (
            <NavLink
              className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
              to={path}
              key={path}
            >
              <Icon size={19} />
              {name}
            </NavLink>
          ))}
        </nav>
        <button
          className="nav-link w-full mt-10 text-left"
          type="button"
          onClick={async () => {
            await api.post('/auth/logout').catch(() => {});
            localStorage.removeItem('token');
            setUser(null);
            navigate('/', { replace: true });
          }}
        >
          <LogOut size={18} /> Sign out
        </button>
      </aside>
      <section className="workspace-main flex-1">
        <header className="topbar">
          <div>
            <small className="block text-slate-400">Civic services</small>
            <b className="text-sm text-slate-700">Workspace</b>
          </div>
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
                <section
                  className="absolute right-0 top-full z-50 mt-2 w-72 rounded-xl border border-slate-200 bg-white p-4 shadow-xl"
                  role="dialog"
                  aria-label="Account details"
                >
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="font-bold">Account details</h2>
                    <button
                      className="text-sm text-blue-700"
                      type="button"
                      onClick={() => setProfileOpen(false)}
                    >
                      Close
                    </button>
                  </div>
                  {profileLoading ? (
                    <p className="muted mt-3 text-sm">Loading account details…</p>
                  ) : profileError ? (
                    <p className="mt-3 text-sm text-red-700" role="alert">{profileError}</p>
                  ) : (
                    profileDetails && (
                      <dl className="mt-3 space-y-3 text-sm">
                        <div>
                          <dt className="muted">Name</dt>
                          <dd className="font-semibold">{profileDetails.full_name || user.full_name || user.email}</dd>
                        </div>
                        <div>
                          <dt className="muted">Email</dt>
                          <dd className="break-all">{profileDetails.email || user.email}</dd>
                        </div>
                        <div>
                          <dt className="muted">Mobile</dt>
                          <dd>{profileDetails.mobile || 'Not provided'}</dd>
                        </div>
                        <div>
                          <dt className="muted">Account type</dt>
                          <dd>{profileDetails.role === 'admin' ? 'Administrator' : 'Citizen'}</dd>
                        </div>
                      </dl>
                    )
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
        <Route path="*" element={<NotFound />} />
      </Routes>
    </AuthContext.Provider>
  );
}
