import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check } from 'lucide-react';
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

export function RegisterPage() {
  const { register } = useAuth();
  const { notifyError, notifySuccess } = useToast();
  const navigate = useNavigate();

  const [organizationName, setOrganizationName] = useState('');
  const [organizationGstin, setOrganizationGstin] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const pwRules = [
    { label: 'At least 8 characters', ok: password.length >= 8 },
    { label: 'One uppercase letter', ok: /[A-Z]/.test(password) },
    { label: 'One lowercase letter', ok: /[a-z]/.test(password) },
    { label: 'One number', ok: /\d/.test(password) },
  ];

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      await register({
        email,
        full_name: fullName,
        password,
        organization_name: organizationName,
        organization_gstin: organizationGstin.trim() || undefined,
      });
      notifySuccess('Organization created! You are signed in as Organization Admin.');
      navigate('/dashboard');
    } catch (err) {
      const msg = err instanceof ApiClientError ? err.message : 'Registration failed.';
      setErrorMsg(msg);
      notifyError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      eyebrow="Account / Register"
      title="Create your organization"
      subtitle="You'll be the Organization Admin of a new, isolated workspace."
      panelLabel="New workspace"
      panelNote="Set up takes about a minute"
      headline={
        <>
          Start with
          <br />
          your first invoice.
        </>
      }
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className={authLink}>
            Sign in
          </Link>
        </>
      }
    >
      {errorMsg && <AuthError>{errorMsg}</AuthError>}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div>
          <label htmlFor="org-name" className={authLabel}>
            Organization name
          </label>
          <input
            id="org-name"
            type="text"
            required
            minLength={2}
            autoComplete="organization"
            value={organizationName}
            onChange={(e) => setOrganizationName(e.target.value)}
            placeholder="Acme Finance Pvt Ltd"
            className={authInput}
          />
        </div>

        <div>
          <label htmlFor="org-gstin" className={authLabel}>
            Organization GSTIN <span className="text-night-muted">(optional)</span>
          </label>
          <input
            id="org-gstin"
            type="text"
            maxLength={20}
            value={organizationGstin}
            onChange={(e) => setOrganizationGstin(e.target.value.toUpperCase())}
            placeholder="27AAACA1234A1Z5"
            className={`${authInput} font-mono`}
          />
        </div>

        <div>
          <label htmlFor="full-name" className={authLabel}>
            Your full name
          </label>
          <input
            id="full-name"
            type="text"
            required
            minLength={2}
            autoComplete="name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Priya Sharma"
            className={authInput}
          />
        </div>

        <div>
          <label htmlFor="email" className={authLabel}>
            Work email
          </label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="priya@acmecorp.com"
            className={authInput}
          />
        </div>

        <div>
          <label htmlFor="password" className={authLabel}>
            Password
          </label>
          <input
            id="password"
            type="password"
            required
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Create a strong password"
            className={authInput}
          />
          <ul className="mt-3 grid grid-cols-2 gap-1.5">
            {pwRules.map((rule) => (
              <li
                key={rule.label}
                className={`flex items-center gap-1.5 text-[11px] ${
                  rule.ok ? 'text-cyan' : 'text-night-muted'
                }`}
              >
                <Check className="h-3 w-3 shrink-0" strokeWidth={rule.ok ? 2.5 : 1.5} />
                <span>{rule.label}</span>
              </li>
            ))}
          </ul>
        </div>

        <button type="submit" disabled={submitting} className={`${authButton} !mt-6`}>
          {submitting ? 'Creating workspace...' : 'Create organization'}
        </button>
      </form>
    </AuthShell>
  );
}
