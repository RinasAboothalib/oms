import React, { useMemo, useState } from 'react';
import {
  KeyRound,
  Mail,
  Shield,
  Check,
  Loader2,
  AlertCircle,
  Send,
  Lock,
} from 'lucide-react';
import {
  changeOwnEmail,
  changeOwnPassword,
  getCurrentAuthProviders,
  parseFriendlyError,
  sendOwnPasswordReset,
} from '../../services/firebase';
import { isAdminRole, type AppRole } from '../../types/oms';

interface AccountCredentialsPanelProps {
  role: AppRole;
  currentEmail: string;
  currentDisplayName: string;
  onSyncMetadata?: (email: string, displayName: string) => Promise<void>;
}

export const AccountCredentialsPanel: React.FC<AccountCredentialsPanelProps> = ({
  role,
  currentEmail,
  currentDisplayName,
  onSyncMetadata,
}) => {
  const providers = useMemo(() => getCurrentAuthProviders(), []);
  const hasPasswordProvider = providers.includes('password');
  const hasGoogleProvider = providers.includes('google.com');

  // Password reset state
  const [sendingReset, setSendingReset] = useState(false);
  const [resetMessage, setResetMessage] = useState('');
  const [resetError, setResetError] = useState('');

  // Change password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [updatingPassword, setUpdatingPassword] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState('');
  const [passwordError, setPasswordError] = useState('');

  // Change email state
  const [newEmail, setNewEmail] = useState('');
  const [emailConfirmPassword, setEmailConfirmPassword] = useState('');
  const [updatingEmail, setUpdatingEmail] = useState(false);
  const [emailMessage, setEmailMessage] = useState('');
  const [emailError, setEmailError] = useState('');

  // Admin metadata sync (displayName / email)
  const [syncName, setSyncName] = useState(currentDisplayName);
  const [syncingMeta, setSyncingMeta] = useState(false);
  const [metaMessage, setMetaMessage] = useState('');
  const [metaError, setMetaError] = useState('');

  const handleSendReset = async () => {
    setResetError('');
    setResetMessage('');
    setSendingReset(true);
    try {
      await sendOwnPasswordReset(currentEmail);
      setResetMessage(`Password reset email sent to ${currentEmail}. Check your inbox and spam folder.`);
    } catch (error) {
      setResetError(parseFriendlyError(error));
    } finally {
      setSendingReset(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError('');
    setPasswordMessage('');
    if (!currentPassword) {
      setPasswordError('Enter your current password to verify your identity.');
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('New password and confirmation do not match.');
      return;
    }
    setUpdatingPassword(true);
    try {
      await changeOwnPassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordMessage('Your password has been updated securely in Firebase Authentication.');
    } catch (error) {
      setPasswordError(parseFriendlyError(error));
    } finally {
      setUpdatingPassword(false);
    }
  };

  const handleEmailChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailError('');
    setEmailMessage('');
    const trimmed = newEmail.trim().toLowerCase();
    if (!trimmed || !trimmed.includes('@')) {
      setEmailError('Please enter a valid new email address.');
      return;
    }
    if (hasPasswordProvider && !emailConfirmPassword) {
      setEmailError('Enter your current password to authorize this email change.');
      return;
    }
    setUpdatingEmail(true);
    try {
      await changeOwnEmail(emailConfirmPassword, trimmed);
      setEmailConfirmPassword('');
      setNewEmail('');
      setEmailMessage(
        `Verification link sent to ${trimmed}. Your sign-in email updates only after you click the verification link; your profile metadata will sync on your next sign-in.`
      );
    } catch (error) {
      setEmailError(parseFriendlyError(error));
    } finally {
      setUpdatingEmail(false);
    }
  };

  const handleSyncMeta = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSyncMetadata) return;
    setMetaError('');
    setMetaMessage('');
    const cleanName = syncName.trim();
    if (!cleanName) {
      setMetaError('Display name cannot be empty.');
      return;
    }
    setSyncingMeta(true);
    try {
      await onSyncMetadata(currentEmail, cleanName);
      setMetaMessage('Account display metadata synchronized.');
    } catch (error) {
      setMetaError(parseFriendlyError(error));
    } finally {
      setSyncingMeta(false);
    }
  };

  const providerLabel = [
    hasGoogleProvider ? 'Google Sign-In' : null,
    hasPasswordProvider ? 'Email & Password' : null,
  ]
    .filter(Boolean)
    .join(' · ') || 'Firebase Authentication';

  return (
    <section className="cb-pane overflow-hidden">
      <div className="px-6 py-4 border-b border-[var(--cb-line)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className="h-9 w-9 rounded-[12px] flex items-center justify-center shrink-0"
            style={{ backgroundColor: 'var(--cb-primary-soft)', color: 'var(--cb-primary-ink)' }}
          >
            <KeyRound className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h3 className="text-base font-display font-bold text-[var(--cb-text)]">
              Account Credentials & Security
            </h3>
            <p className="text-xs cb-faint">
              Managed directly through Firebase Authentication · Passwords are never stored in Firestore
            </p>
          </div>
        </div>
        <div className="text-xs font-medium cb-muted flex items-center gap-1.5">
          <Shield className="h-3.5 w-3.5 text-[var(--cb-primary-ink)]" aria-hidden="true" />
          <span>{providerLabel}</span>
        </div>
      </div>

      <div className="p-6 space-y-6">
        {/* Password Reset Email Bar */}
        <div className="p-4 rounded-[18px] cb-well flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-display font-bold text-[var(--cb-text)]">
              Password Reset Email
            </div>
            <p className="text-xs cb-muted mt-0.5 leading-relaxed">
              Send a secure password reset or initial password setup link to{' '}
              <strong className="text-[var(--cb-text)]">{currentEmail}</strong>.
            </p>
          </div>
          <button
            type="button"
            onClick={handleSendReset}
            disabled={sendingReset}
            className="cb-btn h-9 px-4 text-xs shrink-0 cursor-pointer disabled:opacity-60"
          >
            {sendingReset ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
            <span>{sendingReset ? 'Sending...' : 'Send Reset Link'}</span>
          </button>
        </div>

        {resetMessage && (
          <div className="rounded-[14px] px-4 py-2.5 text-xs font-medium flex items-start gap-2" style={{ backgroundColor: 'var(--cb-up-soft)', color: 'var(--cb-up)' }}>
            <Check className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{resetMessage}</span>
          </div>
        )}
        {resetError && (
          <div role="alert" className="rounded-[14px] px-4 py-2.5 text-xs font-medium flex items-start gap-2" style={{ backgroundColor: 'var(--cb-down-soft)', color: 'var(--cb-down)' }}>
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{resetError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Change Password */}
          <form onSubmit={handlePasswordChange} className="space-y-3.5">
            <div className="flex items-center gap-2 text-xs font-display font-bold text-[var(--cb-text)]">
              <Lock className="h-3.5 w-3.5 cb-muted" />
              <span>Change Password</span>
            </div>

            {!hasPasswordProvider && (
              <p className="text-xs cb-faint leading-relaxed rounded-[14px] p-3 border border-[var(--cb-line)]">
                This session is signed in with Google only. To use an email password as well, use{' '}
                <strong className="text-[var(--cb-text)]">Send Reset Link</strong> above after Email/Password sign-in is enabled in Firebase Console.
              </p>
            )}

            {passwordMessage && (
              <div className="rounded-[14px] px-3.5 py-2.5 text-xs font-medium" style={{ backgroundColor: 'var(--cb-up-soft)', color: 'var(--cb-up)' }}>
                {passwordMessage}
              </div>
            )}
            {passwordError && (
              <div role="alert" className="rounded-[14px] px-3.5 py-2.5 text-xs font-medium" style={{ backgroundColor: 'var(--cb-down-soft)', color: 'var(--cb-down)' }}>
                {passwordError}
              </div>
            )}

            <div>
              <label htmlFor="cred-current-password" className="block text-xs font-semibold cb-muted mb-1">
                Current Password
              </label>
              <input
                id="cred-current-password"
                type="password"
                autoComplete="current-password"
                disabled={!hasPasswordProvider || updatingPassword}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter current password"
                className="cb-input disabled:opacity-60"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="cred-new-password" className="block text-xs font-semibold cb-muted mb-1">
                  New Password
                </label>
                <input
                  id="cred-new-password"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  disabled={!hasPasswordProvider || updatingPassword}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min. 8 characters"
                  className="cb-input disabled:opacity-60"
                />
              </div>
              <div>
                <label htmlFor="cred-confirm-password" className="block text-xs font-semibold cb-muted mb-1">
                  Confirm New Password
                </label>
                <input
                  id="cred-confirm-password"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  disabled={!hasPasswordProvider || updatingPassword}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repeat new password"
                  className="cb-input disabled:opacity-60"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={!hasPasswordProvider || updatingPassword}
              className="cb-btn cb-btn-ink h-9 px-4 text-xs cursor-pointer disabled:opacity-50"
            >
              {updatingPassword && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{updatingPassword ? 'Updating...' : 'Update Password'}</span>
            </button>
          </form>

          {/* Change Email (verifyBeforeUpdateEmail) */}
          <form onSubmit={handleEmailChange} className="space-y-3.5">
            <div className="flex items-center gap-2 text-xs font-display font-bold text-[var(--cb-text)]">
              <Mail className="h-3.5 w-3.5 cb-muted" />
              <span>Change Sign-In Email</span>
            </div>

            <p className="text-xs cb-faint leading-relaxed">
              Firebase sends a verification link to your new email before making the switch active. Current email:{' '}
              <strong className="text-[var(--cb-text)]">{currentEmail}</strong>
            </p>

            {emailMessage && (
              <div className="rounded-[14px] px-3.5 py-2.5 text-xs font-medium" style={{ backgroundColor: 'var(--cb-up-soft)', color: 'var(--cb-up)' }}>
                {emailMessage}
              </div>
            )}
            {emailError && (
              <div role="alert" className="rounded-[14px] px-3.5 py-2.5 text-xs font-medium" style={{ backgroundColor: 'var(--cb-down-soft)', color: 'var(--cb-down)' }}>
                {emailError}
              </div>
            )}

            <div>
              <label htmlFor="cred-new-email" className="block text-xs font-semibold cb-muted mb-1">
                New Email Address
              </label>
              <input
                id="cred-new-email"
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="name@company.com"
                disabled={updatingEmail}
                className="cb-input"
              />
            </div>

            {hasPasswordProvider && (
              <div>
                <label htmlFor="cred-email-password" className="block text-xs font-semibold cb-muted mb-1">
                  Current Password (for re-authentication)
                </label>
                <input
                  id="cred-email-password"
                  type="password"
                  autoComplete="current-password"
                  value={emailConfirmPassword}
                  onChange={(e) => setEmailConfirmPassword(e.target.value)}
                  placeholder="Confirm current password"
                  disabled={updatingEmail}
                  className="cb-input"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={updatingEmail}
              className="cb-btn h-9 px-4 text-xs cursor-pointer disabled:opacity-60"
            >
              {updatingEmail && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{updatingEmail ? 'Sending Verification...' : 'Verify & Change Email'}</span>
            </button>
          </form>
        </div>

        {/* Optional Admin Display Name Metadata Sync */}
        {isAdminRole(role) && onSyncMetadata && (
          <form onSubmit={handleSyncMeta} className="pt-5 border-t border-[var(--cb-line)] flex flex-col sm:flex-row sm:items-end gap-3">
            <div className="flex-1 min-w-0">
              <label htmlFor="cred-admin-name" className="block text-xs font-semibold cb-muted mb-1">
                Administrator Display Name (synced to directory & audit logs)
              </label>
              <input
                id="cred-admin-name"
                type="text"
                value={syncName}
                onChange={(e) => setSyncName(e.target.value)}
                className="cb-input"
              />
              {metaMessage && (
                <p className="text-xs mt-1.5" style={{ color: 'var(--cb-up)' }}>{metaMessage}</p>
              )}
              {metaError && (
                <p className="text-xs mt-1.5" style={{ color: 'var(--cb-down)' }}>{metaError}</p>
              )}
            </div>
            <button
              type="submit"
              disabled={syncingMeta}
              className="cb-btn h-10 px-4 text-xs shrink-0 cursor-pointer disabled:opacity-60"
            >
              {syncingMeta && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Update Display Name</span>
            </button>
          </form>
        )}
      </div>
    </section>
  );
};
