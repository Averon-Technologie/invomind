import { useState, type FormEvent } from 'react';
import { apiRequest, ApiClientError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Badge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import { useToast } from '../components/ui/Toast';
import { Button } from '../components/ui/Button';

export function ProfilePage() {
  const { user, refreshProfile } = useAuth();
  const { notifyError, notifySuccess } = useToast();

  const [fullName, setFullName] = useState(user?.full_name || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPw, setSavingPw] = useState(false);

  const handleProfileSave = async (e: FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await apiRequest('/api/v1/users/me', {
        method: 'PATCH',
        body: { full_name: fullName },
      });
      await refreshProfile();
      notifySuccess('Profile updated.');
    } catch (err) {
      notifyError(err instanceof ApiClientError ? err.message : 'Update failed.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordChange = async (e: FormEvent) => {
    e.preventDefault();
    setSavingPw(true);
    try {
      await apiRequest('/api/v1/auth/change-password', {
        method: 'POST',
        body: { current_password: currentPassword, new_password: newPassword },
      });
      setCurrentPassword('');
      setNewPassword('');
      notifySuccess('Password changed successfully.');
    } catch (err) {
      notifyError(err instanceof ApiClientError ? err.message : 'Password change failed.');
    } finally {
      setSavingPw(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Profile &amp; Security</h1>
        <p className="text-sm text-slate-500">Update your profile details, view assigned permissions, and rotate your password.</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Profile Information">
          <form onSubmit={handleProfileSave} className="space-y-4 text-sm">
            <div>
              <label className="block text-xs font-semibold text-slate-600">Email</label>
              <input
                type="email"
                disabled
                value={user?.email || ''}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-slate-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600">Full Name</label>
              <input
                type="text"
                required
                minLength={2}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="font-semibold text-slate-600">Assigned Role:</span>
              <Badge tone="info">{user?.role_display_name}</Badge>
            </div>
            <Button variant="primary" size="sm" type="submit" disabled={savingProfile}>{savingProfile ? 'Saving...' : 'Save name'}</Button>
          </form>
        </Card>

        <Card title="Change Password">
          <form onSubmit={handlePasswordChange} className="space-y-4 text-sm">
            <div>
              <label className="block text-xs font-semibold text-slate-600">Current Password</label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600">New Password</label>
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <Button variant="primary" size="sm" type="submit" disabled={savingPw}>{savingPw ? 'Updating...' : 'Update password'}</Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
