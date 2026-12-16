import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ApiClientError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/Toast';
import {
  AuthShell,
  AuthError,
  authInput,
  authLabel,
  authButton,
  authLink,
} from '../components/layout/AuthShell';

export function LoginPage() {
  const { login } = useAuth();
  const { notifyError, notifySuccess } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      await login(email, password);
      notifySuccess('Signed in.');
      navigate('/invoices');
    } catch (err) {
      const msg =
        err instanceof ApiClientError ? err.message : 'Unable to connect to authentication server.';
      setErrorMsg(msg);
      notifyError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      eyebrow="Account / Sign in"
      title="Welcome back"
      subtitle="Sign in to continue to your account."
      panelLabel="Your next session"
      panelNote="Invoices, approvals and vendors"
      headline={
        <>
          Pick up
          <br />
          from here.
        </>
      }
      footer={
        <>
          Don&apos;t have an account?{' '}
          <Link to="/register" className={authLink}>
            Create account
          </Link>
        </>
      }
    >
      {errorMsg && <AuthError>{errorMsg}</AuthError>}

      <form onSubmit={handleSubmit} className="mt-6 space-y-5">
        <div>
          <label htmlFor="email" className={authLabel}>
            Email address
          </label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className={authInput}
          />
        </div>

        <div>
          <label htmlFor="password" className={authLabel}>
            Password
          </label>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className={`${authInput} pr-16`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-3 top-2 flex h-11 items-center text-xs font-medium text-cyan hover:text-cyan-hover"
            >
              {showPassword ? 'Hide' : 'Show'}
            </button>
          </div>
          <div className="mt-3 text-right text-xs">
            <Link to="/forgot-password" className={authLink}>
              Forgot password?
            </Link>
          </div>
        </div>

        <button type="submit" disabled={submitting} className={authButton}>
          {submitting ? 'Signing in...' : 'Sign in'}
        </button>
      </form>
    </AuthShell>
  );
}
