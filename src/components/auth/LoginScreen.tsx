import React, { useState } from 'react';
import {
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
} from 'firebase/auth';
import {
  Building2,
  ShieldCheck,
  UserCircle2,
  Eye,
  EyeOff,
  Loader2,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  Lock,
} from 'lucide-react';
import { motion } from 'motion/react';
import { auth, googleProvider, parseFriendlyError } from '../../services/firebase';
import type { AppRole, CorbelPalette, CorbelTheme } from '../../types/oms';

interface LoginScreenProps {
  theme: CorbelTheme;
  palette: CorbelPalette;
  onAuthError?: (message: string) => void;
  roleNotice?: string;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  theme,
  palette,
  roleNotice,
}) => {
  const [portal, setPortal] = useState<AppRole>('admin');
  const [mode, setMode] = useState<'login' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');
  const [resetSent, setResetSent] = useState(false);

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid corporate email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      sessionStorage.setItem('oms-selected-portal', portal);
      await signInWithEmailAndPassword(auth, trimmedEmail, password);
    } catch (err) {
      setError(parseFriendlyError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setResetSent(false);
    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter the email address associated with your account.');
      return;
    }

    setSubmitting(true);
    try {
      await sendPasswordResetEmail(auth, trimmedEmail);
      setResetSent(true);
    } catch (err) {
      setError(parseFriendlyError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setGoogleLoading(true);
    try {
      sessionStorage.setItem('oms-selected-portal', portal);
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setError(parseFriendlyError(err));
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <div
      data-theme={theme}
      data-palette={palette}
      className="cb relative isolate min-h-screen w-full overflow-x-clip flex flex-col items-center justify-center p-4 sm:p-6"
    >
      {/* Ambient Mesh Background */}
      <div className="cb-mesh pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-[460px] cb-pane p-7 sm:p-9 space-y-6"
      >
        {/* Brand Header */}
        <div className="flex items-center gap-3.5">
          <div className="h-12 w-12 rounded-[14px] bg-[var(--cb-pill)] text-[var(--cb-on-pill)] flex items-center justify-center shrink-0 shadow-[0_8px_20px_-10px_rgba(15,23,42,0.5)]">
            <Building2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <h1 className="font-display font-bold text-[20px] tracking-[-0.025em] text-[var(--cb-text)] leading-tight">
              Office Management System
            </h1>
            <p className="text-[13px] cb-muted font-medium mt-0.5">
              ABC Company · Secure Workspace Access
            </p>
          </div>
        </div>

        {/* Role Portal Selector (UI guidance only; real access verified server-side by Firestore rules) */}
        {mode === 'login' && (
          <div
            role="tablist"
            aria-label="Access portal"
            className="grid grid-cols-2 gap-1 p-1 cb-well rounded-full"
          >
            <button
              type="button"
              role="tab"
              aria-selected={portal === 'admin'}
              onClick={() => {
                setPortal('admin');
                setError('');
              }}
              className={`h-9 rounded-full text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                portal === 'admin'
                  ? 'bg-[var(--cb-pill)] text-[var(--cb-on-pill)] shadow-xs'
                  : 'cb-muted hover:text-[var(--cb-text)]'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Admin Access</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={portal === 'employee'}
              onClick={() => {
                setPortal('employee');
                setError('');
              }}
              className={`h-9 rounded-full text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                portal === 'employee'
                  ? 'bg-[var(--cb-pill)] text-[var(--cb-on-pill)] shadow-xs'
                  : 'cb-muted hover:text-[var(--cb-text)]'
              }`}
            >
              <UserCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Employee Portal</span>
            </button>
          </div>
        )}

        {roleNotice && (
          <div
            className="rounded-[14px] px-3.5 py-2.5 text-xs font-medium flex items-start gap-2"
            style={{ backgroundColor: 'var(--cb-warn-soft)', color: 'var(--cb-warn)' }}
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{roleNotice}</span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-[14px] px-3.5 py-2.5 text-xs font-medium flex items-start gap-2"
            style={{ backgroundColor: 'var(--cb-down-soft)', color: 'var(--cb-down)' }}
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {mode === 'login' ? (
          <>
            <p className="text-xs cb-faint leading-relaxed -mt-2">
              {portal === 'admin'
                ? 'Authorized administrators manage employees, attendance, leave approvals, working hours, and office announcements.'
                : 'Sign in with your company account to view your attendance, working hours, announcements, and submit leave requests.'}
            </p>

            {/* Google Sign-In */}
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={googleLoading || submitting}
              className="w-full h-11 rounded-[14px] bg-[var(--cb-glass-3)] border border-[var(--cb-line-2)] hover:border-[var(--cb-text)]/40 text-sm font-semibold text-[var(--cb-text)] flex items-center justify-center gap-2.5 transition-all cursor-pointer disabled:opacity-60"
            >
              {googleLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  />
                </svg>
              )}
              <span>Continue with Google</span>
            </button>

            <div className="flex items-center gap-3 text-[11px] font-medium cb-faint uppercase tracking-wider">
              <span className="h-px flex-1 bg-[var(--cb-line)]" />
              <span>or email & password</span>
              <span className="h-px flex-1 bg-[var(--cb-line)]" />
            </div>

            <form onSubmit={handleEmailLogin} className="space-y-4">
              <div>
                <label htmlFor="oms-login-email" className="block text-xs font-semibold cb-muted mb-1.5">
                  Corporate Email
                </label>
                <input
                  id="oms-login-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@company.com"
                  className="cb-input"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="oms-login-password" className="block text-xs font-semibold cb-muted">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('reset');
                      setError('');
                      setResetSent(false);
                    }}
                    className="text-xs font-semibold text-[var(--cb-primary-ink)] hover:underline cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <input
                    id="oms-login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="cb-input pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 cb-faint hover:text-[var(--cb-text)] transition-colors cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || googleLoading}
                className="w-full cb-btn cb-btn-ink h-11 rounded-[14px] text-sm cursor-pointer disabled:opacity-60"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{portal === 'admin' ? 'Sign In to Admin Dashboard' : 'Sign In to Employee Portal'}</span>
              </button>
            </form>
          </>
        ) : (
          <form onSubmit={handlePasswordReset} className="space-y-4">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
                setResetSent(false);
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold cb-muted hover:text-[var(--cb-text)] cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to sign in
            </button>

            <div>
              <h2 className="text-base font-display font-bold text-[var(--cb-text)]">
                Reset your password
              </h2>
              <p className="text-xs cb-faint mt-1">
                Enter your registered company email address to receive a password reset link.
              </p>
            </div>

            {resetSent && (
              <div
                className="rounded-[14px] px-3.5 py-2.5 text-xs font-medium flex items-start gap-2"
                style={{ backgroundColor: 'var(--cb-up-soft)', color: 'var(--cb-up)' }}
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                <span>Password reset email sent. Check your inbox and spam folder.</span>
              </div>
            )}

            <div>
              <label htmlFor="oms-reset-email" className="block text-xs font-semibold cb-muted mb-1.5">
                Corporate Email
              </label>
              <input
                id="oms-reset-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.com"
                className="cb-input"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full cb-btn cb-btn-ink h-11 rounded-[14px] text-sm cursor-pointer disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Send Reset Link</span>
            </button>
          </form>
        )}

        <div className="pt-4 border-t border-[var(--cb-line)] flex items-center justify-center gap-2 text-[11.5px] cb-faint">
          <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Role permissions are strictly verified by Firebase Security Rules</span>
        </div>
      </motion.div>
    </div>
  );
};
