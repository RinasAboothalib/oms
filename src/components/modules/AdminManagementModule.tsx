import React, { useMemo, useState } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  UserPlus,
  UserCog,
  UserX,
  UserCheck,
  Trash2,
  Loader2,
  Check,
  AlertTriangle,
  History,
  Lock,
} from 'lucide-react';
import type {
  ActivityLog,
  AdminRecord,
  AdminRole,
  AdminStatus,
  SecuritySettings,
} from '../../types/oms';
import { BOOTSTRAPPED_ADMIN_EMAIL } from '../../services/firebase';
import { makeInitials } from '../../utils/dateTime';
import { Avatar } from '../common/Avatar';
import { Modal } from '../common/Modal';
import { Select } from '../common/Select';
import { StatusText } from '../common/StatusText';
import { AccountCredentialsPanel } from './AccountCredentialsPanel';

interface AdminManagementModuleProps {
  currentUid: string;
  currentEmail: string;
  currentDisplayName: string;
  admins: AdminRecord[];
  securitySettings: SecuritySettings;
  activities: ActivityLog[];
  onAddAdmin: (input: {
    mode: 'provision' | 'link';
    uid: string;
    displayName: string;
    email: string;
    role: AdminRole;
  }) => Promise<void>;
  onUpdateAdmin: (
    target: AdminRecord,
    updates: {
      displayName?: string;
      email?: string;
      role?: AdminRole;
      status?: AdminStatus;
    }
  ) => Promise<void>;
  onRemoveAdmin: (target: AdminRecord) => Promise<void>;
  onDisableBootstrap: () => Promise<void>;
  onSyncOwnMetadata: (email: string, displayName: string) => Promise<void>;
}

const ROLE_OPTIONS = [
  { value: 'admin' as AdminRole, label: 'Admin (Operations)' },
  { value: 'super_admin' as AdminRole, label: 'Super Admin (Full Governance)' },
];

const STATUS_OPTIONS = [
  { value: 'Active' as AdminStatus, label: 'Active' },
  { value: 'Inactive' as AdminStatus, label: 'Inactive (Revoked)' },
];

function formatDateTime(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const AdminManagementModule: React.FC<AdminManagementModuleProps> = ({
  currentUid,
  currentEmail,
  currentDisplayName,
  admins,
  securitySettings,
  activities,
  onAddAdmin,
  onUpdateAdmin,
  onRemoveAdmin,
  onDisableBootstrap,
  onSyncOwnMetadata,
}) => {
  // Add Admin Modal State
  const [addOpen, setAddOpen] = useState(false);
  const [addMode, setAddMode] = useState<'provision' | 'link'>('provision');
  const [addName, setAddName] = useState('');
  const [addEmail, setAddEmail] = useState('');
  const [addUid, setAddUid] = useState('');
  const [addRole, setAddRole] = useState<AdminRole>('admin');
  const [addError, setAddError] = useState('');
  const [submittingAdd, setSubmittingAdd] = useState(false);

  // Edit Admin Modal State
  const [editing, setEditing] = useState<AdminRecord | null>(null);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editRole, setEditRole] = useState<AdminRole>('admin');
  const [editStatus, setEditStatus] = useState<AdminStatus>('Active');
  const [editError, setEditError] = useState('');
  const [submittingEdit, setSubmittingEdit] = useState(false);

  // Confirmation Dialog State
  const [confirmAction, setConfirmAction] = useState<
    | { type: 'remove'; target: AdminRecord }
    | { type: 'deactivate'; target: AdminRecord }
    | { type: 'disable-bootstrap' }
    | null
  >(null);
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [confirmError, setConfirmError] = useState('');

  const activeSuperAdmins = useMemo(
    () => admins.filter((a) => a.role === 'super_admin' && a.status === 'Active'),
    [admins]
  );

  const activeStandardAdmins = useMemo(
    () => admins.filter((a) => a.role === 'admin' && a.status === 'Active'),
    [admins]
  );

  const replacementSuperAdmins = useMemo(
    () =>
      activeSuperAdmins.filter(
        (a) => a.email.toLowerCase() !== BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()
      ),
    [activeSuperAdmins]
  );

  const adminAuditLogs = useMemo(
    () =>
      activities
        .filter((act) => act.module === 'Admins' || act.module === 'Security')
        .slice(0, 12),
    [activities]
  );

  const canDisableBootstrap =
    !securitySettings.bootstrapEmailDisabled && replacementSuperAdmins.length > 0;

  const openAddModal = () => {
    setAddMode('provision');
    setAddName('');
    setAddEmail('');
    setAddUid('');
    setAddRole('admin');
    setAddError('');
    setAddOpen(true);
  };

  const openEditModal = (admin: AdminRecord) => {
    setEditing(admin);
    setEditName(admin.displayName);
    setEditEmail(admin.email);
    setEditRole(admin.role);
    setEditStatus(admin.status);
    setEditError('');
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddError('');
    if (!addName.trim() || !addEmail.trim()) {
      setAddError('Administrator name and email address are required.');
      return;
    }
    if (addMode === 'link' && !addUid.trim()) {
      setAddError('Enter the existing Firebase Auth UID to link.');
      return;
    }
    setSubmittingAdd(true);
    try {
      await onAddAdmin({
        mode: addMode,
        uid: addUid.trim(),
        displayName: addName.trim(),
        email: addEmail.trim().toLowerCase(),
        role: addRole,
      });
      setAddOpen(false);
    } catch (error) {
      setAddError(error instanceof Error ? error.message : 'Unable to add administrator.');
    } finally {
      setSubmittingAdd(false);
    }
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setEditError('');
    if (!editName.trim() || !editEmail.trim()) {
      setEditError('Name and email address are required.');
      return;
    }
    setSubmittingEdit(true);
    try {
      await onUpdateAdmin(editing, {
        displayName: editName.trim(),
        email: editEmail.trim().toLowerCase(),
        role: editRole,
        status: editStatus,
      });
      setEditing(null);
    } catch (error) {
      setEditError(error instanceof Error ? error.message : 'Unable to update administrator.');
    } finally {
      setSubmittingEdit(false);
    }
  };

  const handleExecuteConfirm = async () => {
    if (!confirmAction) return;
    setConfirmError('');
    setConfirmLoading(true);
    try {
      if (confirmAction.type === 'remove') {
        await onRemoveAdmin(confirmAction.target);
      } else if (confirmAction.type === 'deactivate') {
        await onUpdateAdmin(confirmAction.target, { status: 'Inactive' });
      } else if (confirmAction.type === 'disable-bootstrap') {
        await onDisableBootstrap();
      }
      setConfirmAction(null);
    } catch (error) {
      setConfirmError(error instanceof Error ? error.message : 'Action failed.');
    } finally {
      setConfirmLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* KPI Summary Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="cb-pane p-5">
          <div className="text-xs font-medium cb-faint">Total Admin Accounts</div>
          <div className="text-2xl font-display font-bold text-[var(--cb-text)] mt-1 tabular-nums">
            {admins.length}
          </div>
          <div className="text-[11.5px] cb-muted mt-1">
            {admins.filter((a) => a.status === 'Inactive').length} inactive / revoked
          </div>
        </div>
        <div className="cb-pane p-5">
          <div className="text-xs font-medium cb-faint">Active Super Admins</div>
          <div className="text-2xl font-display font-bold text-[var(--cb-text)] mt-1 tabular-nums">
            {activeSuperAdmins.length}
          </div>
          <div className="text-[11.5px] cb-muted mt-1">Full governance access</div>
        </div>
        <div className="cb-pane p-5">
          <div className="text-xs font-medium cb-faint">Active Operations Admins</div>
          <div className="text-2xl font-display font-bold text-[var(--cb-text)] mt-1 tabular-nums">
            {activeStandardAdmins.length}
          </div>
          <div className="text-[11.5px] cb-muted mt-1">No admin management access</div>
        </div>
        <div className="cb-pane p-5">
          <div className="text-xs font-medium cb-faint">Authorization Mode</div>
          <div
            className="text-base font-display font-bold mt-2"
            style={{
              color: securitySettings.bootstrapEmailDisabled ? 'var(--cb-up)' : 'var(--cb-warn)',
            }}
          >
            {securitySettings.bootstrapEmailDisabled ? 'UID-Only Strict' : 'Bootstrap Active'}
          </div>
          <div className="text-[11.5px] cb-muted mt-1 truncate">
            {securitySettings.bootstrapEmailDisabled
              ? 'Email fallback disabled'
              : BOOTSTRAPPED_ADMIN_EMAIL}
          </div>
        </div>
      </section>

      {/* Admin Accounts Directory */}
      <section className="cb-pane overflow-hidden">
        <div className="px-6 py-4 border-b border-[var(--cb-line)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="h-9 w-9 rounded-[12px] cb-well text-[var(--cb-text)] flex items-center justify-center shrink-0">
              <ShieldCheck className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-display font-bold text-[var(--cb-text)]">
                Admin Accounts & Permissions
              </h2>
              <p className="text-xs cb-faint">
                Only active Super Admins can manage administrator accounts and roles
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={openAddModal}
            className="cb-btn cb-btn-ink h-9 px-4 text-xs self-start sm:self-auto cursor-pointer"
          >
            <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add New Admin</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs min-w-[780px]">
            <thead>
              <tr className="border-b border-[var(--cb-line)] cb-faint">
                <th className="py-3 pl-6 pr-4 font-semibold">Administrator</th>
                <th className="py-3 px-4 font-semibold">Role</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold">Created</th>
                <th className="py-3 px-4 font-semibold">Last Login</th>
                <th className="py-3 pl-4 pr-6 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--cb-line)]">
              {admins.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 px-6 text-center cb-muted">
                    No administrator records loaded yet.
                  </td>
                </tr>
              ) : (
                admins.map((admin) => {
                  const isSelf = admin.uid === currentUid;
                  const isLastActiveSuper =
                    admin.role === 'super_admin' &&
                    admin.status === 'Active' &&
                    activeSuperAdmins.length <= 1;
                  const isProtected = isSelf || isLastActiveSuper;

                  return (
                    <tr key={admin.uid} className="hover:bg-[var(--cb-well)]/40 transition-colors">
                      <td className="py-3.5 pl-6 pr-4">
                        <div className="flex items-center gap-3 min-w-0">
                          <Avatar
                            name={admin.displayName}
                            initials={makeInitials(admin.displayName)}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <div className="font-display font-bold text-[13px] text-[var(--cb-text)] flex items-center gap-1.5">
                              <span className="truncate">{admin.displayName}</span>
                              {isSelf && (
                                <span className="text-[10.5px] font-semibold text-[var(--cb-primary-ink)]">
                                  (You)
                                </span>
                              )}
                            </div>
                            <div className="text-[11.5px] cb-faint truncate">{admin.email}</div>
                            <div className="text-[10.5px] cb-faint font-mono truncate opacity-75">
                              UID: {admin.uid}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-semibold whitespace-nowrap">
                        <span
                          style={{
                            color:
                              admin.role === 'super_admin'
                                ? 'var(--cb-primary-ink)'
                                : 'var(--cb-text)',
                          }}
                        >
                          {admin.role === 'super_admin' ? 'Super Admin' : 'Admin'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <StatusText status={admin.status} />
                      </td>
                      <td className="py-3.5 px-4 cb-muted whitespace-nowrap tabular-nums">
                        {formatDateTime(admin.createdAt)}
                      </td>
                      <td className="py-3.5 px-4 cb-muted whitespace-nowrap tabular-nums">
                        {formatDateTime(admin.lastLoginAt)}
                      </td>
                      <td className="py-3.5 pl-4 pr-6 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(admin)}
                            title={isSelf ? 'Edit display name & email metadata' : 'Edit role & details'}
                            aria-label={`Edit ${admin.displayName}`}
                            className="h-8 w-8 rounded-full inline-flex items-center justify-center cb-muted hover:text-[var(--cb-text)] hover:bg-[var(--cb-well)] transition-colors cursor-pointer"
                          >
                            <UserCog className="h-4 w-4" />
                          </button>

                          {admin.status === 'Active' ? (
                            <button
                              type="button"
                              disabled={isProtected}
                              onClick={() => {
                                setConfirmError('');
                                setConfirmAction({ type: 'deactivate', target: admin });
                              }}
                              title={
                                isSelf
                                  ? 'Cannot deactivate your own account'
                                  : isLastActiveSuper
                                    ? 'Cannot deactivate the last active Super Admin'
                                    : 'Deactivate Admin'
                              }
                              aria-label={`Deactivate ${admin.displayName}`}
                              className="h-8 w-8 rounded-full inline-flex items-center justify-center cb-muted hover:bg-[var(--cb-warn-soft)] transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                              style={{ color: isProtected ? undefined : 'var(--cb-warn)' }}
                            >
                              <UserX className="h-4 w-4" />
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                onUpdateAdmin(admin, { status: 'Active' }).catch(() => {
                                  // Error toast already displayed by App handler
                                });
                              }}
                              title="Reactivate Admin"
                              aria-label={`Reactivate ${admin.displayName}`}
                              className="h-8 w-8 rounded-full inline-flex items-center justify-center hover:bg-[var(--cb-up-soft)] transition-colors cursor-pointer"
                              style={{ color: 'var(--cb-up)' }}
                            >
                              <UserCheck className="h-4 w-4" />
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={isProtected}
                            onClick={() => {
                              setConfirmError('');
                              setConfirmAction({ type: 'remove', target: admin });
                            }}
                            title={
                              isSelf
                                ? 'Cannot remove your own privileges'
                                : isLastActiveSuper
                                  ? 'Cannot remove the last active Super Admin'
                                  : 'Remove Admin privileges'
                            }
                            aria-label={`Remove ${admin.displayName}`}
                            className="h-8 w-8 rounded-full inline-flex items-center justify-center cb-muted hover:bg-[var(--cb-down-soft)] transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                            style={{ color: isProtected ? undefined : 'var(--cb-down)' }}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Bootstrap Admin Migration Panel */}
      <section className="cb-pane p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <span
              className="h-9 w-9 rounded-[12px] flex items-center justify-center shrink-0"
              style={{
                backgroundColor: securitySettings.bootstrapEmailDisabled
                  ? 'var(--cb-up-soft)'
                  : 'var(--cb-warn-soft)',
                color: securitySettings.bootstrapEmailDisabled
                  ? 'var(--cb-up)'
                  : 'var(--cb-warn)',
              }}
            >
              {securitySettings.bootstrapEmailDisabled ? (
                <Lock className="h-4.5 w-4.5" aria-hidden="true" />
              ) : (
                <ShieldAlert className="h-4.5 w-4.5" aria-hidden="true" />
              )}
            </span>
            <div>
              <h3 className="text-base font-display font-bold text-[var(--cb-text)]">
                Bootstrap Admin Migration
              </h3>
              <p className="text-xs cb-muted mt-0.5 leading-relaxed max-w-2xl">
                {securitySettings.bootstrapEmailDisabled
                  ? `Completed. Hardcoded bootstrap email access for ${BOOTSTRAPPED_ADMIN_EMAIL} is disabled in Firestore Security Rules. Only active UID-based Super Admin records in /admins/{uid} grant governance privileges.`
                  : `Initial bootstrap access currently recognizes verified email ${BOOTSTRAPPED_ADMIN_EMAIL}. Provision and sign in with a replacement Super Admin account first, then permanently switch to strict UID-based authorization.`}
              </p>
            </div>
          </div>

          {!securitySettings.bootstrapEmailDisabled && (
            <button
              type="button"
              disabled={!canDisableBootstrap}
              onClick={() => {
                setConfirmError('');
                setConfirmAction({ type: 'disable-bootstrap' });
              }}
              className="cb-btn h-9 px-4 text-xs shrink-0 self-start sm:self-auto cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Disable Email Bootstrap</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-3.5 rounded-[14px] cb-well flex items-start gap-2.5">
            <Check
              className="h-4 w-4 shrink-0 mt-0.5"
              style={{ color: 'var(--cb-up)' }}
            />
            <div>
              <div className="font-semibold text-[var(--cb-text)]">1. Bootstrap Preserved</div>
              <div className="cb-faint mt-0.5">Original account remains accessible until migration completes.</div>
            </div>
          </div>
          <div className="p-3.5 rounded-[14px] cb-well flex items-start gap-2.5">
            <Check
              className="h-4 w-4 shrink-0 mt-0.5"
              style={{
                color: replacementSuperAdmins.length > 0 ? 'var(--cb-up)' : 'var(--cb-faint)',
              }}
            />
            <div>
              <div className="font-semibold text-[var(--cb-text)]">2. Replacement Super Admin</div>
              <div className="cb-faint mt-0.5">
                {replacementSuperAdmins.length > 0
                  ? `${replacementSuperAdmins.length} active replacement UID ready.`
                  : 'Add and verify another Super Admin first.'}
              </div>
            </div>
          </div>
          <div className="p-3.5 rounded-[14px] cb-well flex items-start gap-2.5">
            <Check
              className="h-4 w-4 shrink-0 mt-0.5"
              style={{
                color: securitySettings.bootstrapEmailDisabled ? 'var(--cb-up)' : 'var(--cb-faint)',
              }}
            />
            <div>
              <div className="font-semibold text-[var(--cb-text)]">3. UID-Only Rules Active</div>
              <div className="cb-faint mt-0.5">
                {securitySettings.bootstrapEmailDisabled
                  ? `Switched ${formatDateTime(securitySettings.migratedAt)}.`
                  : 'Pending final confirmation.'}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Own Credentials & Security Panel */}
      <AccountCredentialsPanel
        role="super_admin"
        currentEmail={currentEmail}
        currentDisplayName={currentDisplayName}
        onSyncMetadata={onSyncOwnMetadata}
      />

      {/* Admin & Security Audit History */}
      <section className="cb-pane overflow-hidden">
        <div className="px-6 py-4 border-b border-[var(--cb-line)] flex items-center gap-3">
          <span className="h-9 w-9 rounded-[12px] cb-well text-[var(--cb-text)] flex items-center justify-center shrink-0">
            <History className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h3 className="text-base font-display font-bold text-[var(--cb-text)]">
              Sensitive Action Audit Log
            </h3>
            <p className="text-xs cb-faint">Immutable append-only trail of admin and security changes</p>
          </div>
        </div>

        <div className="divide-y divide-[var(--cb-line)]">
          {adminAuditLogs.length === 0 ? (
            <div className="px-6 py-8 text-xs cb-muted text-center">
              No administrative or security events recorded yet.
            </div>
          ) : (
            adminAuditLogs.map((log) => (
              <div key={log.id} className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <div className="font-semibold text-[var(--cb-text)]">{log.summary}</div>
                  <div className="cb-faint mt-0.5">
                    By {log.actorName} · {log.action}
                  </div>
                </div>
                <div className="cb-faint tabular-nums whitespace-nowrap shrink-0">
                  {formatDateTime(log.createdAt)}
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Add Admin Modal */}
      <Modal
        open={addOpen}
        onClose={() => !submittingAdd && setAddOpen(false)}
        title="Add New Administrator"
        subtitle="Provision a Firebase Auth account & assign role, or link an existing Auth UID"
      >
        <form onSubmit={handleAddSubmit} className="space-y-4">
          {addError && (
            <div
              role="alert"
              className="rounded-[14px] p-3 text-xs font-medium"
              style={{ backgroundColor: 'var(--cb-down-soft)', color: 'var(--cb-down)' }}
            >
              {addError}
            </div>
          )}

          <div className="flex items-center gap-1 p-1 cb-well rounded-full">
            <button
              type="button"
              onClick={() => setAddMode('provision')}
              className={`flex-1 py-1.5 px-3 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                addMode === 'provision'
                  ? 'bg-[var(--cb-pill)] text-[var(--cb-on-pill)]'
                  : 'cb-muted hover:text-[var(--cb-text)]'
              }`}
            >
              Create Login & Send Setup Email
            </button>
            <button
              type="button"
              onClick={() => setAddMode('link')}
              className={`flex-1 py-1.5 px-3 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                addMode === 'link'
                  ? 'bg-[var(--cb-pill)] text-[var(--cb-on-pill)]'
                  : 'cb-muted hover:text-[var(--cb-text)]'
              }`}
            >
              Link Existing Auth UID
            </button>
          </div>

          <p className="text-xs cb-faint leading-relaxed">
            {addMode === 'provision'
              ? 'Creates a Firebase Auth account in an isolated secondary session with a random ephemeral password, adds the UID to Firestore admins, and emails a password setup link. Requires Email/Password enabled in Firebase Console.'
              : 'Assigns Admin permissions directly to a Firebase Auth UID (useful for users who already signed in with Google or were created in Firebase Console).'}
          </p>

          <div>
            <label htmlFor="add-admin-name" className="block text-xs font-semibold cb-muted mb-1">
              Administrator Full Name *
            </label>
            <input
              id="add-admin-name"
              type="text"
              required
              value={addName}
              onChange={(e) => setAddName(e.target.value)}
              placeholder="e.g. Nadia Perera"
              className="cb-input"
            />
          </div>

          <div>
            <label htmlFor="add-admin-email" className="block text-xs font-semibold cb-muted mb-1">
              Corporate Email Address *
            </label>
            <input
              id="add-admin-email"
              type="email"
              required
              value={addEmail}
              onChange={(e) => setAddEmail(e.target.value)}
              placeholder="nadia@company.com"
              className="cb-input"
            />
          </div>

          {addMode === 'link' && (
            <div>
              <label htmlFor="add-admin-uid" className="block text-xs font-semibold cb-muted mb-1">
                Firebase Authentication UID *
              </label>
              <input
                id="add-admin-uid"
                type="text"
                required
                value={addUid}
                onChange={(e) => setAddUid(e.target.value)}
                placeholder="Paste UID from Firebase Auth Users table"
                className="cb-input font-mono text-xs"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold cb-muted mb-1">Admin Role *</label>
            <Select
              variant="field"
              value={addRole}
              onChange={setAddRole}
              options={ROLE_OPTIONS}
              ariaLabel="Select administrator role"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              disabled={submittingAdd}
              onClick={() => setAddOpen(false)}
              className="cb-btn h-9 px-4 text-xs cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submittingAdd}
              className="cb-btn cb-btn-ink h-9 px-4 text-xs cursor-pointer disabled:opacity-60"
            >
              {submittingAdd && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{submittingAdd ? 'Provisioning...' : 'Grant Admin Access'}</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Admin Modal */}
      <Modal
        open={Boolean(editing)}
        onClose={() => !submittingEdit && setEditing(null)}
        title="Edit Administrator"
        subtitle={editing ? `UID: ${editing.uid}` : undefined}
      >
        {editing && (
          <form onSubmit={handleEditSubmit} className="space-y-4">
            {editError && (
              <div
                role="alert"
                className="rounded-[14px] p-3 text-xs font-medium"
                style={{ backgroundColor: 'var(--cb-down-soft)', color: 'var(--cb-down)' }}
              >
                {editError}
              </div>
            )}

            <div>
              <label htmlFor="edit-admin-name" className="block text-xs font-semibold cb-muted mb-1">
                Display Name *
              </label>
              <input
                id="edit-admin-name"
                type="text"
                required
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="cb-input"
              />
            </div>

            <div>
              <label htmlFor="edit-admin-email" className="block text-xs font-semibold cb-muted mb-1">
                Email Address (Directory Metadata) *
              </label>
              <input
                id="edit-admin-email"
                type="email"
                required
                value={editEmail}
                onChange={(e) => setEditEmail(e.target.value)}
                className="cb-input"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold cb-muted mb-1">Role</label>
                {editing.uid === currentUid ? (
                  <div className="cb-input flex items-center opacity-70 text-xs">
                    Super Admin (Self-demotion locked)
                  </div>
                ) : (
                  <Select
                    variant="field"
                    value={editRole}
                    onChange={setEditRole}
                    options={ROLE_OPTIONS}
                    ariaLabel="Edit administrator role"
                  />
                )}
              </div>
              <div>
                <label className="block text-xs font-semibold cb-muted mb-1">Status</label>
                {editing.uid === currentUid ? (
                  <div className="cb-input flex items-center opacity-70 text-xs">
                    Active (Self-deactivation locked)
                  </div>
                ) : (
                  <Select
                    variant="field"
                    value={editStatus}
                    onChange={setEditStatus}
                    options={STATUS_OPTIONS}
                    ariaLabel="Edit administrator status"
                  />
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={submittingEdit}
                onClick={() => setEditing(null)}
                className="cb-btn h-9 px-4 text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingEdit}
                className="cb-btn cb-btn-ink h-9 px-4 text-xs cursor-pointer disabled:opacity-60"
              >
                {submittingEdit && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Save Changes</span>
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Confirmation Dialog */}
      <Modal
        open={Boolean(confirmAction)}
        onClose={() => !confirmLoading && setConfirmAction(null)}
        title={
          confirmAction?.type === 'remove'
            ? 'Remove Administrator Privileges'
            : confirmAction?.type === 'deactivate'
              ? 'Deactivate Administrator Account'
              : 'Disable Hardcoded Bootstrap Email'
        }
        maxWidthClass="max-w-md"
      >
        {confirmAction && (
          <div className="space-y-4">
            {confirmError && (
              <div
                role="alert"
                className="rounded-[14px] p-3 text-xs font-medium"
                style={{ backgroundColor: 'var(--cb-down-soft)', color: 'var(--cb-down)' }}
              >
                {confirmError}
              </div>
            )}

            <div className="flex items-start gap-3">
              <span
                className="h-9 w-9 rounded-full flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: 'var(--cb-down-soft)',
                  color: 'var(--cb-down)',
                }}
              >
                <AlertTriangle className="h-4.5 w-4.5" />
              </span>
              <p className="text-xs cb-muted leading-relaxed">
                {confirmAction.type === 'remove' ? (
                  <>
                    Permanently remove Admin privileges for{' '}
                    <strong className="text-[var(--cb-text)]">{confirmAction.target.displayName}</strong>{' '}
                    ({confirmAction.target.email})? This deletes their{' '}
                    <code className="font-mono">/admins/{confirmAction.target.uid}</code> entry and takes
                    effect immediately in Firestore Security Rules.
                  </>
                ) : confirmAction.type === 'deactivate' ? (
                  <>
                    Deactivate{' '}
                    <strong className="text-[var(--cb-text)]">{confirmAction.target.displayName}</strong>{' '}
                    ({confirmAction.target.email})? They will immediately lose Admin permissions in
                    Firestore Security Rules until reactivated.
                  </>
                ) : (
                  <>
                    This disables email-based bootstrap authorization for{' '}
                    <strong className="text-[var(--cb-text)]">{BOOTSTRAPPED_ADMIN_EMAIL}</strong> inside
                    Firestore Security Rules. Make sure you have already signed in and verified your
                    replacement Super Admin account works before confirming.
                  </>
                )}
              </p>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                disabled={confirmLoading}
                onClick={() => setConfirmAction(null)}
                className="cb-btn h-9 px-4 text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={confirmLoading}
                onClick={handleExecuteConfirm}
                className="cb-btn h-9 px-4 text-xs font-semibold cursor-pointer disabled:opacity-60"
                style={{
                  backgroundColor: 'var(--cb-down)',
                  color: '#ffffff',
                }}
              >
                {confirmLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>
                  {confirmAction.type === 'remove'
                    ? 'Remove Privileges'
                    : confirmAction.type === 'deactivate'
                      ? 'Deactivate Admin'
                      : 'Confirm Migration'}
                </span>
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
