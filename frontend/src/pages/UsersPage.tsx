import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ChevronDown, Pencil, Plus, UserCheck, UserX, X } from 'lucide-react';
import { apiRequest, ApiClientError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import type { AdminRoleSummary, Paginated, UserResponse } from '../types/api';
import { Badge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import { Spinner } from '../components/ui/Spinner';
import { useToast } from '../components/ui/Toast';
import { formatDateTime, humanize } from '../utils/format';
import { Button } from '../components/ui/Button';

/** Groups "invoices:read" style permission keys by area: { Invoices: ['read', 'write'] }. */
function groupPermissions(permissions: string[]): [string, string[]][] {
  const groups = new Map<string, string[]>();
  for (const p of permissions) {
    const [area, ...rest] = p.split(':');
    const action = rest.join(':') || 'access';
    groups.set(area, [...(groups.get(area) ?? []), action]);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([area, actions]) => [humanize(area), actions.map(humanize)]);
}

function RoleRow({ role, memberCount }: { role: AdminRoleSummary; memberCount: number }) {
  const groups = groupPermissions(role.permissions);
  return (
    <details className="group py-1">
      <summary className="flex cursor-pointer list-none items-center gap-4 rounded-lg px-2 py-3 hover:bg-sunken [&::-webkit-details-marker]:hidden">
        <div className="min-w-0 flex-1">
          <div className="text-sm font-medium text-ink">{role.display_name}</div>
          {role.description && (
            <p className="mt-0.5 truncate text-xs text-ink-3">{role.description}</p>
          )}
        </div>
        <div className="hidden shrink-0 text-xs text-ink-3 sm:block">
          {memberCount} {memberCount === 1 ? 'member' : 'members'}
        </div>
        <div className="shrink-0 text-xs text-ink-2">
          {role.permissions.length} {role.permissions.length === 1 ? 'permission' : 'permissions'}
        </div>
        <ChevronDown
          size={16}
          strokeWidth={1.5}
          className="shrink-0 text-ink-3 transition-transform group-open:rotate-180"
          aria-hidden="true"
        />
      </summary>
      <dl className="mx-2 mb-3 grid gap-x-6 gap-y-2 rounded-lg bg-sunken px-4 py-3 text-xs sm:grid-cols-[9rem_1fr]">
        {groups.length === 0 ? (
          <dd className="text-ink-3 sm:col-span-2">No permissions assigned.</dd>
        ) : (
          groups.map(([area, actions]) => (
            <div key={area} className="contents">
              <dt className="text-ink-3">{area}</dt>
              <dd className="text-ink">{actions.join(', ')}</dd>
            </div>
          ))
        )}
      </dl>
    </details>
  );
}

export function UsersPage() {
  const { user, activeOrganizationId, hasPermission } = useAuth();
  const { notifyError, notifySuccess } = useToast();

  const [users, setUsers] = useState<UserResponse[]>([]);
  const [roles, setRoles] = useState<AdminRoleSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const [showCreate, setShowCreate] = useState(false);
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [roleName, setRoleName] = useState('employee');
  const [creating, setCreating] = useState(false);

  // Edit existing user state
  const [editingUser, setEditingUser] = useState<UserResponse | null>(null);
  const [editFullName, setEditFullName] = useState('');
  const [editRoleName, setEditRoleName] = useState('employee');
  const [updating, setUpdating] = useState(false);

  const orgParam = activeOrganizationId ? { organization_id: activeOrganizationId } : {};

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [usersRes, rolesRes] = await Promise.all([
        apiRequest<Paginated<UserResponse>>('/api/v1/users', {
          params: { page: 1, page_size: 100, ...orgParam },
        }),
        apiRequest<AdminRoleSummary[]>('/api/v1/admin/roles'),
      ]);
      setUsers(usersRes.items);
      setRoles(rolesRes);
    } catch (err) {
      notifyError(err instanceof ApiClientError ? err.message : 'Failed to load team users.');
    } finally {
      setLoading(false);
    }
  }, [activeOrganizationId, notifyError]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCreateUser = async (e: FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      await apiRequest('/api/v1/users', {
        method: 'POST',
        body: {
          email,
          full_name: fullName,
          password,
          role_name: roleName,
          organization_id: activeOrganizationId ?? undefined,
        },
      });
      notifySuccess(`Created user ${email}.`);
      setEmail('');
      setFullName('');
      setPassword('');
      setShowCreate(false);
      void loadData();
    } catch (err) {
      notifyError(err instanceof ApiClientError ? err.message : 'Unable to create user.');
    } finally {
      setCreating(false);
    }
  };

  const startEditUser = (target: UserResponse) => {
    setEditingUser(target);
    setEditFullName(target.full_name);
    setEditRoleName(target.role_name);
  };

  const handleUpdateUser = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setUpdating(true);
    try {
      await apiRequest(`/api/v1/users/${editingUser.id}`, {
        method: 'PATCH',
        body: {
          full_name: editFullName.trim(),
          role_name: editRoleName,
        },
      });
      notifySuccess(`Updated ${editingUser.email}.`);
      setEditingUser(null);
      void loadData();
    } catch (err) {
      notifyError(err instanceof ApiClientError ? err.message : 'Unable to update user.');
    } finally {
      setUpdating(false);
    }
  };

  const handleToggleActive = async (target: UserResponse) => {
    const endpoint = target.is_active ? 'deactivate' : 'activate';
    try {
      await apiRequest(`/api/v1/users/${target.id}/${endpoint}`, { method: 'POST' });
      notifySuccess(`User ${target.email} ${endpoint}d.`);
      void loadData();
    } catch (err) {
      notifyError(err instanceof ApiClientError ? err.message : 'Status update failed.');
    }
  };

  const assignableRoles = roles.filter(
    (r) => user?.role_name === 'super_admin' || r.name !== 'super_admin'
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Team &amp; RBAC Management</h1>
          <p className="text-sm text-slate-500">
            Manage organization members, assign role permissions, and activate/deactivate accounts.
          </p>
        </div>
        {hasPermission('users:manage') && (
          <Button variant="primary" size="sm" icon={Plus} type="button" onClick={() => setShowCreate((s) => !s)}>Invite / add user</Button>
        )}
      </div>

      {showCreate && (
        <Card title="Create Team Member">
          <form onSubmit={handleCreateUser} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Full Name"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="user@company.com"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Strong password (8+ chars)"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <select
              value={roleName}
              onChange={(e) => setRoleName(e.target.value)}
              className="rounded-lg border border-slate-300 bg-night-field px-3 py-2 text-sm"
            >
              {assignableRoles.map((r) => (
                <option key={r.name} value={r.name}>
                  {r.display_name}
                </option>
              ))}
            </select>
            <div className="sm:col-span-2 lg:col-span-4">
              <Button variant="primary" size="sm" type="submit" disabled={creating}>{creating ? 'Creating...' : 'Create user'}</Button>
            </div>
          </form>
        </Card>
      )}

      {editingUser && (
        <Card
          title={`Edit Member: ${editingUser.email}`}
          actions={
            <Button variant="ghost" size="sm" iconOnly icon={X} aria-label="Close" type="button" onClick={() => setEditingUser(null)} />
          }
        >
          <form onSubmit={handleUpdateUser} className="grid gap-4 sm:grid-cols-3 text-sm">
            <div>
              <label className="block text-xs font-semibold text-slate-600">Full Name</label>
              <input
                type="text"
                required
                minLength={2}
                value={editFullName}
                onChange={(e) => setEditFullName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600">Role</label>
              <select
                value={editRoleName}
                onChange={(e) => setEditRoleName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-night-field px-3 py-2 text-sm"
              >
                {assignableRoles.map((r) => (
                  <option key={r.name} value={r.name}>
                    {r.display_name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-end gap-2">
              <Button variant="primary" size="sm" type="submit" disabled={updating}>{updating ? 'Saving...' : 'Save role and name'}</Button>
              <Button variant="secondary" size="sm" type="button" onClick={() => setEditingUser(null)}>Cancel</Button>
            </div>
          </form>
        </Card>
      )}

      <Card title="Organization Users">
        {loading ? (
          <Spinner label="Loading team members..." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="pb-2.5 font-semibold">User</th>
                  <th className="pb-2.5 font-semibold">Role</th>
                  <th className="pb-2.5 font-semibold">Status</th>
                  <th className="pb-2.5 font-semibold">Last Login</th>
                  <th className="pb-2.5 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-3">
                      <div className="font-semibold text-slate-900">{u.full_name}</div>
                      <div className="text-slate-500">{u.email}</div>
                    </td>
                    <td className="py-3">
                      <Badge tone="info">{u.role_display_name}</Badge>
                    </td>
                    <td className="py-3">
                      <Badge tone={u.is_active ? 'success' : 'danger'}>
                        {u.is_active ? 'active' : 'inactive'}
                      </Badge>
                    </td>
                    <td className="py-3 text-slate-500">{formatDateTime(u.last_login_at)}</td>
                    <td className="py-3 text-right">
                      {hasPermission('users:manage') && u.id !== user?.id && (
                        <div className="flex items-center justify-end gap-2">
                          <Button variant="secondary" size="xs" icon={Pencil} type="button" onClick={() => startEditUser(u)}>Edit</Button>
                          <Button variant="secondary" size="xs" type="button" onClick={() => void handleToggleActive(u)}>{u.is_active ? (
                              <>
                                <UserX className="h-3.5 w-3.5 text-red-300" />
                                Deactivate
                              </>
                            ) : (
                              <>
                                <UserCheck className="h-3.5 w-3.5 text-emerald-400" />
                                Activate
                              </>
                            )}</Button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card title="Roles and permissions" subtitle="Select a role to see what it can do.">
        <div className="-my-2 divide-y divide-line">
          {roles.map((r) => (
            <RoleRow
              key={r.id}
              role={r}
              memberCount={users.filter((u) => u.role_name === r.name).length}
            />
          ))}
        </div>
      </Card>
    </div>
  );
}
