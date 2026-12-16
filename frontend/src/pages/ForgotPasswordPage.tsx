import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiRequest, ApiClientError } from '../api/client';
import { useToast } from '../components/ui/Toast';
import {
  AuthShell,
  authInput,
  authLabel,
  authButton,
  authLink,
} from '../components/layout/AuthShell';

export function ForgotPasswordPage() {
  const { notifyError, notifySuccess } = useToast();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'request' | 'reset'>('request');
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRequest = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setInfoMessage('');
    try {
      const res = await apiRequest<{ message: string; detail?: string }>(
        '/api/v1/auth/forgot-password',
        { method: 'POST', auth: false, body: { email } }
      );
      setInfoMessage([res.message, res.detail].filter(Boolean).join(' '));
      notifySuccess('Password reset request processed.');
    } catch (err) {
      notifyError(err instanceof ApiClientError ? err.message : 'Request failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await apiRequest('/api/v1/auth/reset-password', {
        method: 'POST',
        auth: false,
        body: { token, new_password: newPassword },
      });
      notifySuccess('Password reset successfully. Please sign in.');
      navigate('/login');
    } catch (err) {
      notifyError(err instanceof ApiClientError ? err.message : 'Reset failed.');
    } finally {
      setLoading(false);
    }
  };

  const tab = (active: boolean) =>
    `flex-1 rounded px-3 py-2 text-xs font-medium transition-colors ${
      active ? 'bg-night-line text-night-text' : 'text-night-muted hover:text-night-text'
    }`;

  return (
    <AuthShell
      eyebrow="Account / Recovery"
      title="Reset your password"
      subtitle="Request a reset token, then use it to choose a new password."
      panelLabel="Locked out"
      panelNote="Reset tokens are single use"
      headline={
        <>
          Back in
          <br />
          a minute.
        </>
      }
      footer={
        <Link to="/login" className={authLink}>
          Back to sign in
        </Link>
      }
    >
      <div className="mt-6 flex gap-1 rounded-md border border-night-line bg-night-field p-1">
        <button type="button" onClick={() => setMode('request')} className={tab(mode === 'request')}>
          Request reset
        </button>
        <button type="button" onClick={() => setMode('reset')} className={tab(mode === 'reset')}>
          Enter reset token
        </button>
      </div>

      {infoMessage && (
        <div
          role="status"
          className="mt-5 rounded-md border border-cyan/30 bg-cyan/10 px-3 py-2.5 text-xs text-night-text"
        >
          {infoMessage}
        </div>
      )}

      {mode === 'request' ? (
        <form onSubmit={handleRequest} className="mt-6 space-y-5">
          <div>
            <label htmlFor="email" className={authLabel}>
              Account email
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              className={authInput}
            />
          </div>
          <button type="submit" disabled={loading} className={authButton}>
            {loading ? 'Sending...' : 'Send reset instructions'}
          </button>
        </form>
      ) : (
        <form onSubmit={handleReset} className="mt-6 space-y-5">
          <div>
            <label htmlFor="token" className={authLabel}>
              Reset token
            </label>
            <input
              id="token"
              type="text"
              required
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="Paste reset token"
              className={`${authInput} font-mono text-xs`}
            />
          </div>
          <div>
            <label htmlFor="new-password" className={authLabel}>
              New password
            </label>
            <input
              id="new-password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="8+ characters with upper, lower, number"
              className={authInput}
            />
          </div>
          <button type="submit" disabled={loading} className={authButton}>
            {loading ? 'Updating...' : 'Reset password'}
          </button>
        </form>
      )}
    </AuthShell>
  );
}
