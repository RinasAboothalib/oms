import React, { useEffect, useState } from 'react';
import {
  UserCircle2,
  Briefcase,
  Lock,
  Check,
  Loader2,
  Mail,
  Phone,
  Home,
} from 'lucide-react';
import { isAdminRole, type AppRole, type Employee, type UserAccount } from '../../types/oms';
import { Avatar } from '../common/Avatar';
import { StatusText } from '../common/StatusText';
import { makeInitials } from '../../utils/dateTime';
import { AccountCredentialsPanel } from './AccountCredentialsPanel';

interface ProfileModuleProps {
  role: AppRole;
  userAccount: UserAccount;
  employee: Employee | null;
  onUpdateOwnPersonalInfo: (fields: { phone: string; address: string; avatarUrl: string }) => Promise<void>;
  onSyncOwnMetadata?: (email: string, displayName: string) => Promise<void>;
}

export const ProfileModule: React.FC<ProfileModuleProps> = ({
  role,
  userAccount,
  employee,
  onUpdateOwnPersonalInfo,
  onSyncOwnMetadata,
}) => {
  const [phone, setPhone] = useState(employee?.phone ?? '');
  const [address, setAddress] = useState(employee?.address ?? '');
  const [avatarUrl, setAvatarUrl] = useState(employee?.avatarUrl ?? userAccount.photoUrl ?? '');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setPhone(employee?.phone ?? '');
    setAddress(employee?.address ?? '');
    setAvatarUrl(employee?.avatarUrl ?? userAccount.photoUrl ?? '');
    setError(null);
  }, [employee, userAccount.photoUrl]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!employee) return;
    setError(null);
    const trimmedAvatar = avatarUrl.trim();
    if (trimmedAvatar) {
      try {
        const parsed = new URL(trimmedAvatar);
        if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
          setError('Profile photo URL must start with https:// or http://.');
          return;
        }
        if (trimmedAvatar.length > 500) {
          setError('Profile photo URL must be 500 characters or fewer.');
          return;
        }
      } catch {
        setError('Please enter a valid https:// or http:// image URL.');
        return;
      }
    }
    setSaving(true);
    setSaved(false);
    try {
      await onUpdateOwnPersonalInfo({
        phone: phone.trim(),
        address: address.trim(),
        avatarUrl: trimmedAvatar,
      });
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2500);
    } finally {
      setSaving(false);
    }
  };

  const displayName = employee?.fullName ?? userAccount.displayName;
  const initials = makeInitials(displayName);

  return (
    <div className="space-y-5">
      {/* Header Card */}
      <section className="cb-pane p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Avatar
            src={avatarUrl || undefined}
            name={displayName}
            initials={initials}
            size="xl"
          />
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-xl font-display font-bold text-[var(--cb-text)]">{displayName}</h2>
              {employee && <StatusText status={employee.employmentStatus} />}
            </div>
            <p className="text-sm cb-muted">
              {employee
                ? `${employee.designation} · ${employee.department}`
                : role === 'super_admin'
                  ? 'Super Administrator'
                  : isAdminRole(role)
                    ? 'System Administrator'
                    : 'Pending Employee Onboarding'}
            </p>
            <p className="text-xs cb-faint mt-0.5 flex items-center gap-1.5">
              <Mail className="h-3.5 w-3.5" />
              <span>{userAccount.email}</span>
            </p>
          </div>
        </div>
        <div className="text-xs cb-faint sm:text-right">
          <div>Employee ID</div>
          <div className="text-base font-display font-bold text-[var(--cb-text)] tabular-nums">
            {employee?.employeeId ?? 'Not Linked'}
          </div>
          <div className="mt-1 text-[var(--cb-primary-ink)] font-semibold">
            Role: {role === 'super_admin' ? 'Super Admin' : role === 'admin' ? 'Admin' : 'Employee'}
          </div>
        </div>
      </section>

      {!employee ? (
        <div className="cb-pane p-6 text-sm cb-muted leading-relaxed">
          No employee directory record is currently linked to <strong className="text-[var(--cb-text)]">{userAccount.email}</strong>. Once an Admin creates an employee record with this verified email address (or initializes the sample dataset as Admin), your complete profile details will appear here automatically.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Editable Personal Details */}
          <form onSubmit={handleSave} className="lg:col-span-7 cb-pane overflow-hidden">
            <div className="px-6 py-4 border-b border-[var(--cb-line)] flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <UserCircle2 className="h-4.5 w-4.5 text-[var(--cb-primary-ink)]" />
                <div>
                  <h3 className="text-base font-display font-bold text-[var(--cb-text)]">
                    Personal Details
                  </h3>
                  <p className="text-xs cb-faint">You may update your phone, address, and photo URL</p>
                </div>
              </div>
              <button
                type="submit"
                disabled={saving}
                className="cb-btn cb-btn-ink h-9 px-4 cursor-pointer disabled:opacity-60"
              >
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : saved ? (
                  <Check className="h-3.5 w-3.5" />
                ) : null}
                <span>{saved ? 'Saved' : 'Save Changes'}</span>
              </button>
            </div>

            <div className="p-6 space-y-4">
              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-[var(--cb-bad)]/30 bg-[var(--cb-bad)]/8 px-3.5 py-2.5 text-xs font-medium text-[var(--cb-bad)]"
                >
                  {error}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold cb-muted mb-1">Full Name (Read-only)</label>
                  <div className="cb-input flex items-center opacity-75">{employee.fullName}</div>
                </div>
                <div>
                  <label className="block text-xs font-semibold cb-muted mb-1">Corporate Email (Read-only)</label>
                  <div className="cb-input flex items-center opacity-75 truncate">{employee.email}</div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="profile-phone" className="block text-xs font-semibold cb-muted mb-1 flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5" /> Phone Number
                  </label>
                  <input
                    id="profile-phone"
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+94 77 000 0000"
                    className="cb-input tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="profile-avatar" className="block text-xs font-semibold cb-muted mb-1">
                    Profile Photo URL (https://...)
                  </label>
                  <input
                    id="profile-avatar"
                    type="url"
                    value={avatarUrl}
                    onChange={(e) => setAvatarUrl(e.target.value)}
                    placeholder="https://..."
                    className="cb-input"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="profile-address" className="block text-xs font-semibold cb-muted mb-1 flex items-center gap-1.5">
                  <Home className="h-3.5 w-3.5" /> Residential Address
                </label>
                <textarea
                  id="profile-address"
                  rows={3}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Enter your residential address..."
                  className="cb-input h-auto py-2.5"
                />
              </div>
            </div>
          </form>

          {/* Read-Only Employment Information */}
          <div className="lg:col-span-5 cb-pane overflow-hidden">
            <div className="px-6 py-4 border-b border-[var(--cb-line)] flex items-center gap-2.5">
              <Briefcase className="h-4.5 w-4.5 text-[var(--cb-primary-ink)]" />
              <div>
                <h3 className="text-base font-display font-bold text-[var(--cb-text)]">
                  Employment Information
                </h3>
                <p className="text-xs cb-faint flex items-center gap-1">
                  <Lock className="h-3 w-3" /> Managed by Admin only
                </p>
              </div>
            </div>

            <div className="p-6 space-y-3 text-sm">
              {[
                ['Employee ID', employee.employeeId],
                ['Department', employee.department],
                ['Designation', employee.designation],
                ['Joining Date', employee.joinDate],
                ['Employment Type', employee.employmentType],
                ['Employment Status', employee.employmentStatus],
                ['Reporting Manager', employee.managerName],
                ['Work Schedule', employee.workSchedule],
                ['Annual Leave Balance', `${employee.annualLeaveBalance} days`],
                ['Medical Leave Balance', `${employee.sickLeaveBalance} days`],
              ].map(([label, val]) => (
                <div
                  key={label}
                  className="flex items-center justify-between gap-4 py-2 border-b border-[var(--cb-line)] last:border-b-0 text-xs"
                >
                  <span className="cb-faint">{label}</span>
                  <span className="font-semibold text-[var(--cb-text)] text-right">{val}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <AccountCredentialsPanel
        role={role}
        currentEmail={userAccount.email}
        currentDisplayName={displayName}
        onSyncMetadata={isAdminRole(role) ? onSyncOwnMetadata : undefined}
      />
    </div>
  );
};
