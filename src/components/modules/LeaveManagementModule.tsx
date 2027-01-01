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
} from 'lucide-react';
import type { Employee, LeaveRequest, LeaveStatus, LeaveType } from '../../types/oms';
import { StatCard } from '../common/StatCard';
import { Avatar } from '../common/Avatar';
import { StatusText } from '../common/StatusText';
import { Modal } from '../common/Modal';

interface LeaveManagementModuleProps {
  leaveRequests: LeaveRequest[];
  employees: Employee[];
  onReviewLeave: (id: string, status: 'Approved' | 'Declined') => void;
  onAddLeaveRequest: (request: LeaveRequest) => void;
}

const LEAVE_TYPES: LeaveType[] = [
  'Annual Leave',
  'Sick Leave',
  'Personal Leave',
  'Parental Leave',
  'Bereavement',
];

export const LeaveManagementModule: React.FC<LeaveManagementModuleProps> = ({
  leaveRequests,
  employees,
  onReviewLeave,
  onAddLeaveRequest,
}) => {
  const [statusTab, setStatusTab] = useState<'All' | LeaveStatus>('All');
  const [typeFilter, setTypeFilter] = useState<'All' | LeaveType>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const [employeeId, setEmployeeId] = useState(employees[0]?.id ?? 'EMP-1007');
  const [leaveType, setLeaveType] = useState<LeaveType>('Annual Leave');
  const [startDate, setStartDate] = useState('2027-01-12');
  const [endDate, setEndDate] = useState('2027-01-13');
  const [reason, setReason] = useState('');
  const [formError, setFormError] = useState('');

  const counts = useMemo(() => {
    const pending = leaveRequests.filter((r) => r.status === 'Pending').length;
    const approved = leaveRequests.filter((r) => r.status === 'Approved').length;
    const declined = leaveRequests.filter((r) => r.status === 'Declined').length;
    const totalDaysApproved = leaveRequests
      .filter((r) => r.status === 'Approved')
      .reduce((sum, r) => sum + r.days, 0);
    return { pending, approved, declined, totalDaysApproved };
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

  const handleSubmitRequest = (e: React.FormEvent) => {
    e.preventDefault();
    const emp = employees.find((item) => item.id === employeeId);
    if (!emp || !startDate || !endDate || !reason.trim()) {
      setFormError('Please select an employee, valid dates, and a brief reason.');
      return;
    }

    const startMs = new Date(startDate).getTime();
    const endMs = new Date(endDate).getTime();
    if (endMs < startMs) {
      setFormError('End date cannot be earlier than start date.');
      return;
    }

    const days = Math.max(1, Math.round((endMs - startMs) / (1000 * 60 * 60 * 24)) + 1);

    const newReq: LeaveRequest = {
      id: `LVR-${412 + leaveRequests.length}`,
      employeeId: emp.id,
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
      submittedAt: '2027-01-01',
      isDemoRecord: true,
    };

    onAddLeaveRequest(newReq);
    setReason('');
    setFormError('');
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          index={0}
          tone="lemon"
          label="Pending Approvals"
          value={counts.pending}
          detail="Awaiting Managing Director / HR review"
          icon={CalendarClock}
        />
        <StatCard
          index={1}
          tone="mint"
          label="Approved Requests"
          value={counts.approved}
          detail="Active & scheduled time off"
          icon={CheckCircle2}
        />
        <StatCard
          index={2}
          tone="sky"
          label="Approved Leave Days"
          value={`${counts.totalDaysApproved} days`}
          detail="Current cycle utilization"
          icon={CalendarDays}
        />
        <StatCard
          index={3}
          tone="coral"
          label="Declined Requests"
          value={counts.declined}
          detail="Conflicted with operational freeze"
          icon={XCircle}
        />
      </div>

      {/* Filter Bar */}
      <div className="cb-pane p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="h-4 w-4 cb-faint absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search employee, department, or reason..."
              aria-label="Search leave requests"
              className="cb-input rounded-full pl-9"
            />
          </div>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'All' | LeaveType)}
            aria-label="Filter by leave type"
            className="cb-input w-auto rounded-full px-4"
          >
            <option value="All">All Leave Types</option>
            {LEAVE_TYPES.map((lt) => (
              <option key={lt} value={lt}>
                {lt}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-3">
          <div className="flex items-center gap-1 p-1 cb-well rounded-full">
            {(['All', 'Pending', 'Approved', 'Declined'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusTab(tab)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-full transition-colors whitespace-nowrap ${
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
            onClick={() => setModalOpen(true)}
            className="cb-btn cb-btn-ink"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>New Leave Request</span>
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
                <th className="py-3 px-4 text-right whitespace-nowrap">Duration</th>
                <th className="py-3 px-4 whitespace-nowrap">Reason</th>
                <th className="py-3 px-4 whitespace-nowrap">Status</th>
                <th className="py-3 px-6 text-right whitespace-nowrap">Decision</th>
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
                        <Avatar
                          src={req.avatarUrl}
                          name={req.employeeName}
                          initials={req.initials}
                          size="sm"
                        />
                        <div>
                          <div className="font-display font-bold text-[var(--cb-text)]">{req.employeeName}</div>
                          <div className="text-xs cb-faint">
                            {req.employeeId} · {req.department}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-[var(--cb-text)] whitespace-nowrap">{req.leaveType}</td>
                    <td className="py-3.5 px-4 font-mono text-xs tabular-nums cb-muted whitespace-nowrap">
                      {req.startDate === req.endDate
                        ? req.startDate
                        : `${req.startDate} → ${req.endDate}`}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums text-[var(--cb-text)] font-bold whitespace-nowrap">
                      {req.days} {req.days === 1 ? 'day' : 'days'}
                    </td>
                    <td className="py-3.5 px-4 text-xs cb-muted max-w-xs truncate">
                      {req.reason}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <StatusText status={req.status} />
                    </td>
                    <td className="py-3.5 px-6 text-right whitespace-nowrap">
                      {req.status === 'Pending' ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onReviewLeave(req.id, 'Approved')}
                            className="px-3 py-1 rounded-full text-xs font-semibold inline-flex items-center gap-1 transition-opacity hover:opacity-85"
                            style={{ backgroundColor: 'var(--cb-up-soft)', color: 'var(--cb-up)' }}
                          >
                            <Check className="h-3.5 w-3.5" />
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => onReviewLeave(req.id, 'Declined')}
                            className="px-3 py-1 rounded-full cb-well cb-muted hover:text-[var(--cb-down)] text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                          >
                            <X className="h-3.5 w-3.5" />
                            Decline
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs cb-faint">
                          Reviewed by {req.reviewedBy ?? 'Executive'}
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

      {/* New Leave Request Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Log Leave Request"
        subtitle="Creates a demo leave request in the current browser session."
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

          <div>
            <label className="block text-xs font-semibold cb-muted mb-1">
              Employee
            </label>
            <select
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
              className="cb-input"
            >
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.id} — {emp.fullName} ({emp.department})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold cb-muted mb-1">
              Leave Type
            </label>
            <select
              value={leaveType}
              onChange={(e) => setLeaveType(e.target.value as LeaveType)}
              className="cb-input"
            >
              {LEAVE_TYPES.map((lt) => (
                <option key={lt} value={lt}>
                  {lt}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold cb-muted mb-1">
                Start Date
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="cb-input font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold cb-muted mb-1">
                End Date
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="cb-input font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold cb-muted mb-1">
              Reason / Handover Notes
            </label>
            <textarea
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Provide reason and coverage details..."
              className="cb-input h-auto py-2.5"
            />
          </div>

          <div className="pt-4 border-t border-[var(--cb-line)] flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="cb-btn cb-btn-ghost"
            >
              Cancel
            </button>
            <button type="submit" className="cb-btn cb-btn-ink">
              Submit Request
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
