import { useCallback, useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  Bell,
  Building2,
  CheckCheck,
  CheckSquare,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  Menu,
  PlugZap,
  ShieldCheck,
  UserCircle,
  Users,
  X,
} from 'lucide-react';
import { Button } from '../ui/Button';
import { apiRequest } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import type { DetailedHealthResponse, NotificationResponse } from '../../types/api';
import { formatDateTime } from '../../utils/format';

const ICON = { size: 16, strokeWidth: 1.5 } as const;

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  permission?: string;
}

const NAV_ITEMS: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, permission: 'analytics:read' },
  { to: '/invoices', label: 'Invoices', icon: FileSpreadsheet, permission: 'invoices:read' },
  { to: '/action-center', label: 'Action center', icon: AlertTriangle, permission: 'invoices:read' },
  { to: '/approvals', label: 'Approvals queue', icon: CheckSquare, permission: 'approvals:review' },
  { to: '/vendors', label: 'Vendors', icon: Building2, permission: 'invoices:read' },
  { to: '/erp', label: 'ERP sync', icon: PlugZap, permission: 'erp:export' },
  { to: '/users', label: 'Team and roles', icon: Users, permission: 'users:read' },
  { to: '/organization', label: 'Organization', icon: ShieldCheck },
  { to: '/audit-logs', label: 'Audit logs', icon: Activity, permission: 'audit:read' },
  { to: '/profile', label: 'Profile and security', icon: UserCircle },
];

export function AppLayout() {
  const {
    user,
    logout,
    hasPermission,
    activeOrganizationId,
    availableOrganizations,
    setActiveOrganizationId,
  } = useAuth();
  const navigate = useNavigate();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationResponse[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [health, setHealth] = useState<DetailedHealthResponse | null>(null);

  const loadHeaderSignals = useCallback(async () => {
    try {
      const [notifRes, healthRes] = await Promise.all([
        apiRequest<{ items: NotificationResponse[]; unread_count: number }>(
          '/api/v1/notifications',
          { params: { limit: 15 } }
        ),
        apiRequest<DetailedHealthResponse>('/api/v1/health', { auth: false }),
      ]);
      setNotifications(notifRes.items);
      setUnreadCount(notifRes.unread_count);
      setHealth(healthRes);
    } catch {
      // Keep UI responsive even if polling fails temporarily
    }
  }, []);

  useEffect(() => {
    void loadHeaderSignals();
    const timer = window.setInterval(() => {
      void loadHeaderSignals();
    }, 30000);
    return () => window.clearInterval(timer);
  }, [loadHeaderSignals]);

  const handleMarkRead = async (id: number) => {
    try {
      await apiRequest(`/api/v1/notifications/${id}/read`, { method: 'POST' });
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch {
      // ignore
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await apiRequest('/api/v1/notifications/read-all', { method: 'POST' });
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setUnreadCount(0);
    } catch {
      // ignore
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const visibleNav = NAV_ITEMS.filter(
    (item) => !item.permission || hasPermission(item.permission)
  );

  return (
    <div className="flex min-h-screen bg-canvas text-ink">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/60 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-line bg-surface transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-line px-5">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-sm font-bold text-night">
              IM
            </div>
            <div>
              <div className="text-xl font-semibold leading-none tracking-tight text-ink">InvoMind</div>
              <div className="mt-1 text-xs text-ink-3">Invoice processing</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-ink-3 hover:bg-sunken hover:text-ink lg:hidden"
            aria-label="Close menu"
          >
            <X {...ICON} />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
                    isActive
                      ? 'bg-sunken font-medium text-ink shadow-[inset_2px_0_0_var(--color-accent)]'
                      : 'text-ink-2 hover:bg-sunken hover:text-ink'
                  }`
                }
              >
                <Icon {...ICON} className="shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-line p-4">
          <div className="text-xs">
            <div className="truncate text-sm font-medium text-ink">{user?.full_name}</div>
            <div className="mt-1 truncate text-ink-3">{user?.email}</div>
            <div className="mt-1 text-ink-2">{user?.role_display_name || user?.role_name}</div>
          </div>
          <Button
            variant="ghost"
            icon={LogOut}
            onClick={handleLogout}
            className="mt-4 w-full !justify-start !px-3 !text-sm"
          >
            Sign out
          </Button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-line bg-surface px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-line text-ink-2 hover:bg-sunken lg:hidden"
              aria-label="Open menu"
            >
              <Menu {...ICON} />
            </button>

            {user?.organization ? (
              <div className="flex items-center gap-2 text-sm">
                <Building2 {...ICON} className="text-ink-3" />
                <span className="font-medium text-ink">{user.organization.name}</span>
                <span className="hidden text-xs text-ink-3 sm:inline">({user.organization.slug})</span>
              </div>
            ) : (
              availableOrganizations.length > 0 && (
                <div className="flex items-center gap-2 text-sm">
                  <Building2 {...ICON} className="text-ink-3" />
                  <select
                    value={activeOrganizationId ?? ''}
                    onChange={(e) =>
                      setActiveOrganizationId(e.target.value ? Number(e.target.value) : null)
                    }
                    className="h-10 rounded-lg border border-line-strong bg-surface px-3 text-sm text-ink"
                  >
                    {availableOrganizations.map((org) => (
                      <option key={org.id} value={org.id}>
                        {org.name} (#{org.id})
                      </option>
                    ))}
                  </select>
                </div>
              )
            )}
          </div>

          <div className="flex items-center gap-4">
            {health && (
              <div className="hidden items-center gap-2 text-xs text-ink-2 sm:flex">
                <span
                  className={`h-2 w-2 rounded-full ${
                    health.status === 'ok' ? 'bg-signal-ok' : 'bg-signal-warn'
                  }`}
                  aria-hidden="true"
                />
                <span>API {health.status}</span>
              </div>
            )}

            {/* Notifications popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                className="relative flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-surface text-ink-2 transition-colors hover:bg-sunken"
                aria-label="Notifications"
              >
                <Bell {...ICON} />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-md bg-accent px-1 text-xs font-medium tabular-nums text-night">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-xl border border-line bg-surface shadow-lg shadow-black/40">
                  <div className="flex items-center justify-between border-b border-line px-4 py-3">
                    <span className="text-xs font-medium text-ink">
                      Notifications ({unreadCount} unread)
                    </span>
                    <div className="flex items-center gap-3">
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={() => void handleMarkAllRead()}
                          className="text-xs text-ink-2 hover:text-ink"
                        >
                          Mark all read
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setNotifOpen(false)}
                        className="text-xs text-ink-3 hover:text-ink"
                      >
                        Close
                      </button>
                    </div>
                  </div>
                  <div className="max-h-80 divide-y divide-line overflow-y-auto">
                    {notifications.length === 0 ? (
                      <div className="px-4 py-4 text-center text-xs text-ink-3">No notifications yet.</div>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.id}
                          className={`px-4 py-3 text-xs ${n.is_read ? 'bg-surface' : 'bg-sunken'}`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-medium text-ink">{n.title}</span>
                            {!n.is_read && (
                              <button
                                type="button"
                                onClick={() => void handleMarkRead(n.id)}
                                title="Mark as read"
                                aria-label="Mark as read"
                                className="text-ink-3 hover:text-ink"
                              >
                                <CheckCheck {...ICON} />
                              </button>
                            )}
                          </div>
                          <p className="mt-1 text-ink-2">{n.message}</p>
                          <div className="mt-2 flex items-center justify-between">
                            <span className="text-xs text-ink-3">{formatDateTime(n.created_at)}</span>
                            {n.invoice_id && (
                              <button
                                type="button"
                                onClick={() => {
                                  if (!n.is_read) void handleMarkRead(n.id);
                                  setNotifOpen(false);
                                  navigate(`/invoices/${n.invoice_id}`);
                                }}
                                className="text-xs font-medium text-ink hover:underline"
                              >
                                Open invoice #{n.invoice_id}
                              </button>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
