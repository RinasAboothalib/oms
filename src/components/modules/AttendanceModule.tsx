import React, { useMemo, useState } from 'react';
import { Search, PencilLine, Calendar, Plus, Loader2, UserCheck } from 'lucide-react';
import {
  isAdminRole,
  type AppRole,
  type AttendanceRecord,
  type AttendanceStatus,
  type CompanySettings,
  type Employee,
} from '../../types/oms';
import { Avatar } from '../common/Avatar';
import { StatusText } from '../common/StatusText';
import { Modal } from '../common/Modal';
import { Select } from '../common/Select';
import {
  SRI_LANKA_TIMEZONE,
  calculateShiftHours,
  getMonthPrefix,
  getSriLankaToday,
  isLateArrival,
} from '../../utils/dateTime';

interface AttendanceModuleProps {
  role: AppRole;
  employees: Employee[];
  attendance: AttendanceRecord[];
  settings: CompanySettings;
  onSaveAttendance: (record: AttendanceRecord, isNew: boolean) => Promise<void>;
  onMarkUnmarkedPresent: (date: string, unmarkedEmployees: Employee[]) => Promise<void>;
}

const ATTENDANCE_STATUSES: AttendanceStatus[] = [
  'Present',
  'Absent',
  'Late',
  'Half Day',
  'On Leave',
  'Holiday',
  'Weekly Off',
];

const NON_WORKING_STATUSES: AttendanceStatus[] = [
  'Absent',
  'On Leave',
  'Holiday',
  'Weekly Off',
];

export const AttendanceModule: React.FC<AttendanceModuleProps> = ({
  role,
  employees,
  attendance,
  settings,
  onSaveAttendance,
  onMarkUnmarkedPresent,
}) => {
  const isAdmin = isAdminRole(role);
  const today = getSriLankaToday();

  const [viewMode, setViewMode] = useState<'daily' | 'monthly'>('daily');
  const [selectedDate, setSelectedDate] = useState<string>(today);
  const [selectedMonth, setSelectedMonth] = useState<string>(getMonthPrefix(today));
  const [statusFilter, setStatusFilter] = useState<'All' | AttendanceStatus>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [bulkMarking, setBulkMarking] = useState(false);

  // Modal state (Admin only)
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<AttendanceRecord | null>(null);
  const [formEmployeeId, setFormEmployeeId] = useState('');
  const [formDate, setFormDate] = useState(today);
  const [formStatus, setFormStatus] = useState<AttendanceStatus>('Present');
  const [formCheckIn, setFormCheckIn] = useState(settings.standardStartTime);
  const [formCheckOut, setFormCheckOut] = useState(settings.standardEndTime);
  const [formRemarks, setFormRemarks] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const activeEmployees = useMemo(
    () => employees.filter((e) => e.employmentStatus !== 'Inactive'),
    [employees]
  );

  const unmarkedForSelectedDate = useMemo(() => {
    if (!selectedDate) return [];
    const markedSet = new Set(
      attendance.filter((r) => r.date === selectedDate).map((r) => r.employeeId)
    );
    return activeEmployees.filter((e) => !markedSet.has(e.employeeId));
  }, [activeEmployees, attendance, selectedDate]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return attendance.filter((rec) => {
      const matchesTime =
        viewMode === 'daily'
          ? selectedDate === '' || rec.date === selectedDate
          : rec.date.startsWith(selectedMonth);
      const matchesStatus = statusFilter === 'All' || rec.status === statusFilter;
      const matchesSearch =
        q.length === 0 ||
        rec.employeeName.toLowerCase().includes(q) ||
        rec.employeeId.toLowerCase().includes(q) ||
        rec.remarks.toLowerCase().includes(q);
      return matchesTime && matchesStatus && matchesSearch;
    });
  }, [attendance, viewMode, selectedDate, selectedMonth, statusFilter, searchQuery]);

  const summaryCounts = useMemo(() => {
    return {
      total: filteredRecords.length,
      present: filteredRecords.filter((r) => r.status === 'Present').length,
      late: filteredRecords.filter((r) => r.status === 'Late').length,
      absent: filteredRecords.filter((r) => r.status === 'Absent').length,
      onLeave: filteredRecords.filter((r) => r.status === 'On Leave').length,
      totalHours: filteredRecords.reduce((s, r) => s + r.workingHours, 0).toFixed(1),
    };
  }, [filteredRecords]);

  const openMarkModal = () => {
    setEditingRecord(null);
    setFormEmployeeId(activeEmployees[0]?.employeeId ?? '');
    setFormDate(selectedDate || today);
    setFormStatus('Present');
    setFormCheckIn(settings.standardStartTime);
    setFormCheckOut('');
    setFormRemarks('');
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (record: AttendanceRecord) => {
    setEditingRecord(record);
    setFormEmployeeId(record.employeeId);
    setFormDate(record.date);
    setFormStatus(record.status);
    setFormCheckIn(record.checkIn === '—' ? settings.standardStartTime : record.checkIn);
    setFormCheckOut(record.checkOut === '—' ? '' : record.checkOut);
    setFormRemarks(record.remarks);
    setFormError('');
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!isAdmin) return;

    const emp = employees.find((item) => item.employeeId === formEmployeeId);
    if (!emp) {
      setFormError('Please select an employee.');
      return;
    }
    if (!formDate) {
      setFormError('Please select an attendance date.');
      return;
    }

    const recordId = `${emp.employeeId}_${formDate}`;
    const existingDuplicate = attendance.find((r) => r.id === recordId);
    if (!editingRecord && existingDuplicate) {
      setFormError(`Attendance for ${emp.fullName} on ${formDate} already exists. Use Edit to update it.`);
      return;
    }

    const isNonWorking = NON_WORKING_STATUSES.includes(formStatus);
    const finalCheckIn = isNonWorking ? '—' : formCheckIn.trim() || '—';
    const finalCheckOut = isNonWorking ? '—' : formCheckOut.trim() || '—';

    let workingHours = 0;
    let overtimeHours = 0;
    let finalStatus = formStatus;

    if (!isNonWorking && finalCheckIn !== '—') {
      const calc = calculateShiftHours(
        finalCheckIn,
        finalCheckOut === '—' ? '' : finalCheckOut,
        settings.standardDailyHours || 8
      );
      if (calc.invalidRange) {
        setFormError('Check-out time must be later than check-in time.');
        return;
      }
      workingHours = calc.workingHours;
      overtimeHours = calc.overtimeHours;
      if (
        formStatus === 'Present' &&
        isLateArrival(finalCheckIn, settings.standardStartTime, settings.lateGraceMinutes)
      ) {
        finalStatus = 'Late';
      }
    }

    const payload: AttendanceRecord = {
      id: recordId,
      employeeId: emp.employeeId,
      employeeUid: emp.uid,
      employeeName: emp.fullName,
      department: emp.department,
      avatarUrl: emp.avatarUrl,
      initials: emp.initials,
      date: formDate,
      checkIn: finalCheckIn,
      checkOut: finalCheckOut,
      status: finalStatus,
      workingHours,
      overtimeHours,
      remarks:
        formRemarks.trim() ||
        (!isNonWorking && finalCheckOut === '—' ? 'Awaiting check-out' : `${finalStatus} logged`),
      timezone: SRI_LANKA_TIMEZONE,
    };

    setSaving(true);
    try {
      await onSaveAttendance(payload, !editingRecord);
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Summary Strip */}
      <div className="cb-pane px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="text-xs cb-muted flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <span className="font-display font-bold text-[var(--cb-text)]">
            {viewMode === 'daily' ? `Date: ${selectedDate}` : `Month: ${selectedMonth}`}
          </span>
          <span className="opacity-30">|</span>
          <span>Present: <strong style={{ color: 'var(--cb-up)' }}>{summaryCounts.present}</strong></span>
          <span>· Late: <strong style={{ color: 'var(--cb-warn)' }}>{summaryCounts.late}</strong></span>
          <span>· On Leave: <strong style={{ color: 'var(--cb-sea)' }}>{summaryCounts.onLeave}</strong></span>
          <span>· Absent: <strong style={{ color: 'var(--cb-down)' }}>{summaryCounts.absent}</strong></span>
          <span>· Total Hours: <strong className="text-[var(--cb-text)] tabular-nums">{summaryCounts.totalHours}h</strong></span>
        </div>
        <span className="text-xs cb-faint">
          {isAdmin ? 'Admin controls enabled · Asia/Colombo (IST)' : 'Read-only personal log · Asia/Colombo (IST)'}
        </span>
      </div>

      {/* Filters Toolbar */}
      <div className="cb-pane p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="flex items-center gap-1 p-1 cb-well rounded-full">
            <button
              type="button"
              onClick={() => setViewMode('daily')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-full transition-colors cursor-pointer ${
                viewMode === 'daily'
                  ? 'bg-[var(--cb-glass-3)] text-[var(--cb-text)] shadow-xs'
                  : 'cb-muted hover:text-[var(--cb-text)]'
              }`}
            >
              Daily
            </button>
            <button
              type="button"
              onClick={() => setViewMode('monthly')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-full transition-colors cursor-pointer ${
                viewMode === 'monthly'
                  ? 'bg-[var(--cb-glass-3)] text-[var(--cb-text)] shadow-xs'
                  : 'cb-muted hover:text-[var(--cb-text)]'
              }`}
            >
              Monthly
            </button>
          </div>

          {viewMode === 'daily' ? (
            <div className="relative">
              <Calendar className="h-4 w-4 cb-faint absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                aria-label="Select attendance date"
                className="cb-input rounded-full pl-9 pr-4 h-[38px] w-[170px] tabular-nums"
              />
            </div>
          ) : (
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              aria-label="Select attendance month"
              className="cb-input rounded-full px-4 h-[38px] w-[170px] tabular-nums"
            />
          )}

          {isAdmin && (
            <div className="relative flex-1 min-w-[200px] max-w-xs">
              <Search className="h-4 w-4 cb-faint absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search employee or ID..."
                aria-label="Search attendance records"
                className="cb-input rounded-full pl-9 h-[38px]"
              />
            </div>
          )}

          <Select
            value={statusFilter}
            onChange={(val) => setStatusFilter(val)}
            ariaLabel="Filter by attendance status"
            menuMinWidth={165}
            options={[
              { value: 'All', label: 'All Statuses' },
              ...ATTENDANCE_STATUSES.map((status) => ({ value: status, label: status })),
            ]}
          />
        </div>

        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {viewMode === 'daily' && unmarkedForSelectedDate.length > 0 && (
              <button
                type="button"
                disabled={bulkMarking}
                onClick={async () => {
                  setBulkMarking(true);
                  try {
                    await onMarkUnmarkedPresent(selectedDate, unmarkedForSelectedDate);
                  } finally {
                    setBulkMarking(false);
                  }
                }}
                className="cb-btn h-9 px-3.5 text-xs cursor-pointer disabled:opacity-60"
              >
                {bulkMarking ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>Mark Unmarked Present ({unmarkedForSelectedDate.length})</span>
              </button>
            )}
            <button
              type="button"
              disabled={activeEmployees.length === 0}
              onClick={openMarkModal}
              className="cb-btn cb-btn-ink cursor-pointer shrink-0 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Mark Attendance</span>
            </button>
          </div>
        )}
      </div>

      {/* Attendance Table */}
      <div className="cb-pane overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--cb-line)] bg-[var(--cb-surface-2)] text-[12px] font-semibold cb-muted">
                <th className="py-3 px-6 whitespace-nowrap">Employee ID</th>
                <th className="py-3 px-4 whitespace-nowrap">Employee Name</th>
                <th className="py-3 px-4 whitespace-nowrap">Date</th>
                <th className="py-3 px-4 whitespace-nowrap">Check-in</th>
                <th className="py-3 px-4 whitespace-nowrap">Check-out</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Total Hours</th>
                <th className="py-3 px-4 whitespace-nowrap">Status</th>
                <th className="py-3 px-4 whitespace-nowrap">Remarks</th>
                {isAdmin && <th className="py-3 px-6 text-right whitespace-nowrap">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--cb-line)] text-sm">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 9 : 8} className="py-12 px-6 text-center text-sm cb-faint">
                    No attendance records found for this {viewMode === 'daily' ? 'date' : 'month'}.
                  </td>
                </tr>
              ) : (
                filteredRecords.map((rec) => (
                  <tr key={rec.id} className="cb-row">
                    <td className="py-3 px-6 text-xs tabular-nums cb-muted whitespace-nowrap">
                      {rec.employeeId}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-3">
                        <Avatar src={rec.avatarUrl} name={rec.employeeName} initials={rec.initials} size="sm" />
                        <div>
                          <div className="font-display font-bold text-[var(--cb-text)]">{rec.employeeName}</div>
                          <div className="text-xs cb-faint">{rec.department}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs tabular-nums cb-muted whitespace-nowrap">{rec.date}</td>
                    <td className="py-3 px-4 text-xs tabular-nums text-[var(--cb-text)] whitespace-nowrap">{rec.checkIn}</td>
                    <td className="py-3 px-4 text-xs tabular-nums text-[var(--cb-text)] whitespace-nowrap">
                      {rec.checkOut === '—' && !NON_WORKING_STATUSES.includes(rec.status)
                        ? <span style={{ color: 'var(--cb-warn)' }}>Pending</span>
                        : rec.checkOut}
                    </td>
                    <td className="py-3 px-4 text-right text-xs tabular-nums text-[var(--cb-text)] font-bold whitespace-nowrap">
                      {rec.workingHours > 0 ? `${rec.workingHours.toFixed(1)} hrs` : '—'}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap"><StatusText status={rec.status} /></td>
                    <td className="py-3 px-4 text-xs cb-muted max-w-xs truncate">{rec.remarks}</td>
                    {isAdmin && (
                      <td className="py-3 px-6 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEditModal(rec)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--cb-primary-ink)] hover:underline cursor-pointer"
                        >
                          <PencilLine className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mark / Edit Attendance Modal (Admin Only) */}
      {isAdmin && (
        <Modal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          title={editingRecord ? 'Edit Attendance Record' : 'Mark Daily Attendance'}
          subtitle="Timestamps are recorded in Sri Lanka Standard Time (Asia/Colombo)."
        >
          <form onSubmit={handleSubmit} className="space-y-4">
            {formError && (
              <div
                className="p-3 rounded-[14px] text-xs font-semibold"
                style={{ backgroundColor: 'var(--cb-down-soft)', color: 'var(--cb-down)' }}
              >
                {formError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold cb-muted mb-1">Employee *</label>
                {editingRecord ? (
                  <div className="cb-input flex items-center opacity-80">
                    {editingRecord.employeeName} ({editingRecord.employeeId})
                  </div>
                ) : (
                  <Select
                    value={formEmployeeId}
                    onChange={(val) => setFormEmployeeId(val)}
                    ariaLabel="Employee"
                    variant="field"
                    options={activeEmployees.map((emp) => ({
                      value: emp.employeeId,
                      label: `${emp.employeeId} — ${emp.fullName}`,
                    }))}
                  />
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold cb-muted mb-1">Date *</label>
                <input
                  type="date"
                  value={formDate}
                  disabled={editingRecord !== null}
                  onChange={(e) => setFormDate(e.target.value)}
                  className="cb-input tabular-nums disabled:opacity-70"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold cb-muted mb-1">Attendance Status *</label>
              <Select
                value={formStatus}
                onChange={(val) => setFormStatus(val)}
                ariaLabel="Attendance status"
                variant="field"
                options={ATTENDANCE_STATUSES.map((st) => ({ value: st, label: st }))}
              />
            </div>

            {!NON_WORKING_STATUSES.includes(formStatus) && (
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold cb-muted mb-1">Check-in Time (IST)</label>
                  <input
                    type="time"
                    value={formCheckIn}
                    onChange={(e) => setFormCheckIn(e.target.value)}
                    className="cb-input tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold cb-muted mb-1">
                    Check-out Time (optional)
                  </label>
                  <input
                    type="time"
                    value={formCheckOut}
                    onChange={(e) => setFormCheckOut(e.target.value)}
                    className="cb-input tabular-nums"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold cb-muted mb-1">Remarks</label>
              <textarea
                rows={3}
                value={formRemarks}
                onChange={(e) => setFormRemarks(e.target.value)}
                placeholder="Optional note about arrival, shift, or exception..."
                className="cb-input h-auto py-2.5"
              />
            </div>

            <div className="pt-4 border-t border-[var(--cb-line)] flex items-center justify-end gap-2.5">
              <button type="button" onClick={() => setModalOpen(false)} className="cb-btn cb-btn-ghost cursor-pointer">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="cb-btn cb-btn-ink cursor-pointer disabled:opacity-60">
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{editingRecord ? 'Save Update' : 'Mark Attendance'}</span>
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
