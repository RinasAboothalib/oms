import React, { useMemo, useState } from 'react';
import {
  Search,
  Plus,
  Check,
  X,
  CalendarClock,
  CheckCircle2,
  XCircle,
  CalendarDays,
  Loader2,
  Ban,
} from 'lucide-react';
import {
  isAdminRole,
  type AppRole,
  type Employee,
  type LeaveRequest,
  type LeaveStatus,
  type LeaveType,
} from '../../types/oms';
import { StatCard } from '../common/StatCard';
import { Avatar } from '../common/Avatar';
import { StatusText } from '../common/StatusText';
import { Modal } from '../common/Modal';
import { Select } from '../common/Select';
import {
  dateRangesOverlap,
  daysBetweenInclusive,
  getSriLankaToday,
} from '../../utils/dateTime';

interface LeaveManagementModuleProps {
  role: AppRole;
  currentEmployee: Employee | null;
  leaveRequests: LeaveRequest[];
  employees: Employee[];
  onReviewLeave: (id: string, status: 'Approved' | 'Rejected', adminRemarks: string) => Promise<void>;
  onCancelLeave: (id: string) => Promise<void>;
  onAddLeaveRequest: (request: LeaveRequest) => Promise<void>;
}

const LEAVE_TYPES: LeaveType[] = [
  'Annual Leave',
  'Casual Leave',
  'Medical Leave',
  'Unpaid Leave',
  'Other',
];

export const LeaveManagementModule: React.FC<LeaveManagementModuleProps> = ({
  role,
  currentEmployee,
  leaveRequests,
  employees,
  onReviewLeave,
  onCancelLeave,
  onAddLeaveRequest,
}) => {
  const isAdmin = isAdminRole(role);
  const today = getSriLankaToday();

  const [statusTab, setStatusTab] = useState<'All' | LeaveStatus>('All');
  const [typeFilter, setTypeFilter] = useState<'All' | LeaveType>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  // Admin Review Modal
  const [reviewTarget, setReviewTarget] = useState<{
    req: LeaveRequest;
    decision: 'Approved' | 'Rejected';
  } | null>(null);
  const [adminRemarks, setAdminRemarks] = useState('');
  const [reviewError, setReviewError] = useState('');
  const [saving, setSaving] = useState(false);

  // New leave form
  const [selectedEmpId, setSelectedEmpId] = useState(
    currentEmployee?.employeeId ?? employees[0]?.employeeId ?? ''
  );
  const [leaveType, setLeaveType] = useState<LeaveType>('Annual Leave');
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [reason, setReason] = useState('');
  const [formError, setFormError] = useState('');

  const counts = useMemo(() => {
    const pending = leaveRequests.filter((r) => r.status === 'Pending').length;
    const approved = leaveRequests.filter((r) => r.status === 'Approved').length;
    const rejected = leaveRequests.filter((r) => r.status === 'Rejected').length;
    const totalDaysApproved = leaveRequests
      .filter((r) => r.status === 'Approved')
      .reduce((sum, r) => sum + r.days, 0);
    return { pending, approved, rejected, totalDaysApproved };
  }, [leaveRequests]);

  const filteredRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return leaveRequests.filter((req) => {
      const matchesStatus = statusTab === 'All' || req.status === statusTab;
      const matchesType = typeFilter === 'All' || req.leaveType === typeFilter;
      const matchesSearch =
        q.length === 0 ||
        req.employeeName.toLowerCase().includes(q) ||
        req.employeeId.toLowerCase().includes(q) ||
        req.department.toLowerCase().includes(q) ||
        req.reason.toLowerCase().includes(q);
      return matchesStatus && matchesType && matchesSearch;
    });
  }, [leaveRequests, statusTab, typeFilter, searchQuery]);

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const emp = isAdmin
      ? employees.find((item) => item.employeeId === selectedEmpId)
      : currentEmployee;

    if (!emp) {
      setFormError('No employee profile is linked to submit a leave request.');
      return;
    }
    if (!startDate || !endDate || reason.trim().length < 3) {
      setFormError('Please select valid dates and enter a brief reason (minimum 3 characters).');
      return;
    }
    if (endDate < startDate) {
      setFormError('End date cannot be earlier than start date.');
      return;
    }

    // Prevent overlapping approved leave requests for the same employee
    const hasOverlap = leaveRequests.some(
      (existing) =>
        existing.employeeId === emp.employeeId &&
        existing.status === 'Approved' &&
        dateRangesOverlap(startDate, endDate, existing.startDate, existing.endDate)
    );
    if (hasOverlap) {
      setFormError('This date range overlaps with an already approved leave request.');
      return;
    }

    const days = daysBetweenInclusive(startDate, endDate);
    const newReq: LeaveRequest = {
      id: `LVR-${Date.now().toString().slice(-6)}`,
      employeeId: emp.employeeId,
      employeeUid: emp.uid,
      employeeName: emp.fullName,
      department: emp.department,
      avatarUrl: emp.avatarUrl,
      initials: emp.initials,
      leaveType,
      startDate,
      endDate,
      days,
      reason: reason.trim(),
      status: 'Pending',
      submittedAt: today,
    };

    setSaving(true);
    try {
      await onAddLeaveRequest(newReq);
      setReason('');
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewTarget) return;
    setReviewError('');

    if (reviewTarget.decision === 'Approved') {
      const overlaps = leaveRequests.some(
        (existing) =>
          existing.id !== reviewTarget.req.id &&
          existing.employeeId === reviewTarget.req.employeeId &&
          existing.status === 'Approved' &&
          dateRangesOverlap(
            reviewTarget.req.startDate,
            reviewTarget.req.endDate,
            existing.startDate,
            existing.endDate
          )
      );
      if (overlaps) {
        setReviewError(
          `Cannot approve: these dates overlap with an already approved leave request for ${reviewTarget.req.employeeName}.`
        );
        return;
      }
    }

    setSaving(true);
    try {
      await onReviewLeave(reviewTarget.req.id, reviewTarget.decision, adminRemarks.trim());
      setReviewTarget(null);
      setAdminRemarks('');
      setReviewError('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          index={0}
          tone="lemon"
          label="Pending Requests"
          value={counts.pending}
          detail="Awaiting Admin decision"
          icon={CalendarClock}
        />
        <StatCard
          index={1}
          tone="mint"
          label="Approved"
          value={counts.approved}
          detail="Active & scheduled leave"
          icon={CheckCircle2}
        />
        {isAdmin || !currentEmployee ? (
          <>
            <StatCard
              index={2}
              tone="sky"
              label="Approved Leave Days"
              value={`${counts.totalDaysApproved} days`}
              detail="Total approved duration"
              icon={CalendarDays}
            />
            <StatCard
              index={3}
              tone="coral"
              label="Rejected"
              value={counts.rejected}
              detail="Declined applications"
              icon={XCircle}
            />
          </>
        ) : (
          <>
            <StatCard
              index={2}
              tone="sky"
              label="Annual Leave Balance"
              value={`${currentEmployee.annualLeaveBalance} days`}
              detail="Remaining annual entitlement"
              icon={CalendarDays}
            />
            <StatCard
              index={3}
              tone="ocean"
              label="Medical Leave Balance"
              value={`${currentEmployee.sickLeaveBalance} days`}
              detail="Remaining medical entitlement"
              icon={CheckCircle2}
            />
          </>
        )}
      </div>

      {/* Filter Bar */}
      <div className="cb-pane p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="h-4 w-4 cb-faint absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search leave requests..."
              aria-label="Search leave requests"
              className="cb-input rounded-full pl-9 h-[38px]"
            />
          </div>

          <Select
            value={typeFilter}
            onChange={(val) => setTypeFilter(val)}
            ariaLabel="Filter by leave type"
            menuMinWidth={185}
            options={[
              { value: 'All', label: 'All Leave Types' },
              ...LEAVE_TYPES.map((lt) => ({ value: lt, label: lt })),
            ]}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-3">
          <div className="flex items-center gap-1 p-1 cb-well rounded-full overflow-x-auto">
            {(['All', 'Pending', 'Approved', 'Rejected', 'Cancelled'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusTab(tab)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-full transition-colors whitespace-nowrap cursor-pointer ${
                  statusTab === tab
                    ? 'bg-[var(--cb-glass-3)] text-[var(--cb-text)] shadow-xs'
                    : 'cb-muted hover:text-[var(--cb-text)]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={!isAdmin && !currentEmployee}
            onClick={() => {
              setSelectedEmpId(currentEmployee?.employeeId ?? employees[0]?.employeeId ?? '');
              setFormError('');
              setModalOpen(true);
            }}
            className="cb-btn cb-btn-ink cursor-pointer disabled:opacity-50"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Submit Leave Request</span>
          </button>
        </div>
      </div>

      {/* Leave Table */}
      <div className="cb-pane overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--cb-line)] bg-[var(--cb-surface-2)] text-[12px] font-semibold cb-muted">
                <th className="py-3 px-6 whitespace-nowrap">Employee</th>
                <th className="py-3 px-4 whitespace-nowrap">Leave Type</th>
                <th className="py-3 px-4 whitespace-nowrap">Date Range</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Days</th>
                <th className="py-3 px-4 whitespace-nowrap">Reason</th>
                <th className="py-3 px-4 whitespace-nowrap">Status</th>
                <th className="py-3 px-6 text-right whitespace-nowrap">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--cb-line)] text-sm">
              {filteredRequests.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 px-6 text-center text-sm cb-faint">
                    No leave requests match the current filters.
                  </td>
                </tr>
              ) : (
                filteredRequests.map((req) => (
                  <tr key={req.id} className="cb-row">
                    <td className="py-3.5 px-6 whitespace-nowrap">
                      <div className="flex items-center gap-3">
                        <Avatar src={req.avatarUrl} name={req.employeeName} initials={req.initials} size="sm" />
                        <div>
                          <div className="font-display font-bold text-[var(--cb-text)]">{req.employeeName}</div>
                          <div className="text-xs cb-faint">
                            {req.employeeId} · {req.department}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-[var(--cb-text)] whitespace-nowrap">{req.leaveType}</td>
                    <td className="py-3.5 px-4 text-xs tabular-nums cb-muted whitespace-nowrap">
                      {req.startDate === req.endDate ? req.startDate : `${req.startDate} → ${req.endDate}`}
                    </td>
                    <td className="py-3.5 px-4 text-right text-xs tabular-nums text-[var(--cb-text)] font-bold whitespace-nowrap">
                      {req.days} {req.days === 1 ? 'day' : 'days'}
                    </td>
                    <td className="py-3.5 px-4 text-xs cb-muted max-w-xs">
                      <div className="truncate">{req.reason}</div>
                      {req.adminRemarks && (
                        <div className="text-[11px] text-[var(--cb-primary-ink)] truncate mt-0.5">
                          Admin: {req.adminRemarks}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <StatusText status={req.status} />
                    </td>
                    <td className="py-3.5 px-6 text-right whitespace-nowrap">
                      {req.status === 'Pending' && isAdmin ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setAdminRemarks('');
                              setReviewError('');
                              setReviewTarget({ req, decision: 'Approved' });
                            }}
                            className="px-3 py-1 rounded-full text-xs font-semibold inline-flex items-center gap-1 cursor-pointer hover:opacity-85"
                            style={{ backgroundColor: 'var(--cb-up-soft)', color: 'var(--cb-up)' }}
                          >
                            <Check className="h-3.5 w-3.5" />
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setAdminRemarks('');
                              setReviewError('');
                              setReviewTarget({ req, decision: 'Rejected' });
                            }}
                            className="px-3 py-1 rounded-full cb-well cb-muted hover:text-[var(--cb-down)] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" />
                            Reject
                          </button>
                        </div>
                      ) : req.status === 'Pending' && !isAdmin ? (
                        <button
                          type="button"
                          onClick={() => onCancelLeave(req.id)}
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-full cb-well text-xs font-semibold hover:text-[var(--cb-down)] cursor-pointer"
                        >
                          <Ban className="h-3.5 w-3.5" />
                          Cancel
                        </button>
                      ) : (
                        <span className="text-xs cb-faint">
                          {req.reviewedBy ? `By ${req.reviewedBy}` : req.status}
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Submit Leave Request Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Submit Leave Request"
        subtitle="Dates are validated to prevent invalid ranges and approved-leave overlaps."
      >
        <form onSubmit={handleSubmitRequest} className="space-y-4">
          {formError && (
            <div
              className="p-3 rounded-[14px] text-xs font-semibold"
              style={{ backgroundColor: 'var(--cb-down-soft)', color: 'var(--cb-down)' }}
            >
              {formError}
            </div>
          )}

          {isAdmin && (
            <div>
              <label className="block text-xs font-semibold cb-muted mb-1">Employee *</label>
              <Select
                value={selectedEmpId}
                onChange={(val) => setSelectedEmpId(val)}
                ariaLabel="Employee"
                variant="field"
                options={employees.map((emp) => ({
                  value: emp.employeeId,
                  label: `${emp.employeeId} — ${emp.fullName}`,
                }))}
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold cb-muted mb-1">Leave Type *</label>
            <Select
              value={leaveType}
              onChange={(val) => setLeaveType(val)}
              ariaLabel="Leave type"
              variant="field"
              options={LEAVE_TYPES.map((lt) => ({ value: lt, label: lt }))}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold cb-muted mb-1">Start Date *</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="cb-input tabular-nums"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold cb-muted mb-1">End Date *</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="cb-input tabular-nums"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold cb-muted mb-1">Reason *</label>
            <textarea
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Provide reason and handover details..."
              className="cb-input h-auto py-2.5"
              required
            />
          </div>

          <div className="pt-4 border-t border-[var(--cb-line)] flex items-center justify-end gap-2.5">
            <button type="button" onClick={() => setModalOpen(false)} className="cb-btn cb-btn-ghost cursor-pointer">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="cb-btn cb-btn-ink cursor-pointer disabled:opacity-60">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Submit Request</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Admin Decision Modal */}
      {isAdmin && (
        <Modal
          open={reviewTarget !== null}
          onClose={() => setReviewTarget(null)}
          title={reviewTarget?.decision === 'Approved' ? 'Approve Leave Request' : 'Reject Leave Request'}
          subtitle={
            reviewTarget
              ? `${reviewTarget.req.employeeName} · ${reviewTarget.req.leaveType} (${reviewTarget.req.startDate} → ${reviewTarget.req.endDate})`
              : undefined
          }
          maxWidthClass="max-w-md"
        >
          {reviewTarget && (
            <form onSubmit={handleConfirmReview} className="space-y-4">
              {reviewError && (
                <div
                  role="alert"
                  className="p-3 rounded-[14px] text-xs font-semibold"
                  style={{ backgroundColor: 'var(--cb-down-soft)', color: 'var(--cb-down)' }}
                >
                  {reviewError}
                </div>
              )}

              <div className="p-3.5 rounded-[14px] cb-well text-xs cb-muted leading-relaxed">
                <strong className="text-[var(--cb-text)] block mb-1">Employee Reason</strong>
                {reviewTarget.req.reason}
              </div>

              <div>
                <label className="block text-xs font-semibold cb-muted mb-1">Admin Remarks (optional)</label>
                <textarea
                  rows={3}
                  value={adminRemarks}
                  onChange={(e) => setAdminRemarks(e.target.value)}
                  placeholder="Add notes regarding coverage or decision..."
                  className="cb-input h-auto py-2.5"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button type="button" onClick={() => setReviewTarget(null)} className="cb-btn cb-btn-ghost cursor-pointer">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="cb-btn cb-btn-ink cursor-pointer disabled:opacity-60">
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>Confirm {reviewTarget.decision === 'Approved' ? 'Approval' : 'Rejection'}</span>
                </button>
              </div>
            </form>
          )}
        </Modal>
      )}
    </div>
  );
};
