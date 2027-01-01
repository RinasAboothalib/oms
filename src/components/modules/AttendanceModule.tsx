import React, { useMemo, useState } from 'react';
import { Search, PencilLine, Calendar } from 'lucide-react';
import type { AttendanceRecord, AttendanceStatus, Department } from '../../types/oms';
import { DEMO_TODAY_DATE } from '../../data/demoData';
import { Avatar } from '../common/Avatar';
import { StatusText } from '../common/StatusText';
import { Modal } from '../common/Modal';

interface AttendanceModuleProps {
  attendance: AttendanceRecord[];
  onUpdateAttendance: (updated: AttendanceRecord) => void;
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

const DEPARTMENTS: Department[] = [
  'Executive & Strategy',
  'Engineering',
  'Product & Design',
  'Operations',
  'Finance & Legal',
  'Human Resources',
];

function computeWorkingHours(checkIn: string, checkOut: string): number {
  const inMatch = /^(\d{2}):(\d{2})$/.exec(checkIn.trim());
  const outMatch = /^(\d{2}):(\d{2})$/.exec(checkOut.trim());
  if (!inMatch || !outMatch) return 0;

  const inMinutes = Number(inMatch[1]) * 60 + Number(inMatch[2]);
  const outMinutes = Number(outMatch[1]) * 60 + Number(outMatch[2]);
  if (outMinutes <= inMinutes) return 0;

  const rawHours = (outMinutes - inMinutes) / 60;
  const netHours = rawHours > 5.5 ? rawHours - 1 : rawHours;
  return Number(Math.max(0, netHours).toFixed(1));
}

export const AttendanceModule: React.FC<AttendanceModuleProps> = ({
  attendance,
  onUpdateAttendance,
}) => {
  const availableDates = useMemo(() => {
    return Array.from(new Set(attendance.map((a) => a.date))).sort((a, b) =>
      b.localeCompare(a)
    );
  }, [attendance]);

  const [selectedDate, setSelectedDate] = useState<string>(DEMO_TODAY_DATE);
  const [statusFilter, setStatusFilter] = useState<'All' | AttendanceStatus>('All');
  const [departmentFilter, setDepartmentFilter] = useState<'All' | Department>('All');
  const [searchQuery, setSearchQuery] = useState('');

  // Edit modal state
  const [editingRecord, setEditingRecord] = useState<AttendanceRecord | null>(null);
  const [editStatus, setEditStatus] = useState<AttendanceStatus>('Present');
  const [editCheckIn, setEditCheckIn] = useState('');
  const [editCheckOut, setEditCheckOut] = useState('');
  const [editRemarks, setEditRemarks] = useState('');

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return attendance.filter((rec) => {
      const matchesDate = selectedDate === 'All' || rec.date === selectedDate;
      const matchesStatus = statusFilter === 'All' || rec.status === statusFilter;
      const matchesDepartment =
        departmentFilter === 'All' || rec.department === departmentFilter;
      const matchesSearch =
        q.length === 0 ||
        rec.employeeName.toLowerCase().includes(q) ||
        rec.employeeId.toLowerCase().includes(q) ||
        rec.remarks.toLowerCase().includes(q);
      return matchesDate && matchesStatus && matchesDepartment && matchesSearch;
    });
  }, [attendance, selectedDate, statusFilter, departmentFilter, searchQuery]);

  const summaryCounts = useMemo(() => {
    const scope =
      selectedDate === 'All'
        ? attendance
        : attendance.filter((r) => r.date === selectedDate);
    return {
      total: scope.length,
      present: scope.filter((r) => r.status === 'Present').length,
      late: scope.filter((r) => r.status === 'Late').length,
      absent: scope.filter((r) => r.status === 'Absent').length,
      onLeave: scope.filter((r) => r.status === 'On Leave').length,
      halfDay: scope.filter((r) => r.status === 'Half Day').length,
    };
  }, [attendance, selectedDate]);

  const openEditor = (record: AttendanceRecord) => {
    setEditingRecord(record);
    setEditStatus(record.status);
    setEditCheckIn(record.checkIn === '—' ? '09:00' : record.checkIn);
    setEditCheckOut(record.checkOut === '—' ? '18:00' : record.checkOut);
    setEditRemarks(record.remarks);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRecord) return;

    const noTimeStatuses: AttendanceStatus[] = [
      'Absent',
      'On Leave',
      'Holiday',
      'Weekly Off',
    ];
    const isNonWorking = noTimeStatuses.includes(editStatus);
    const finalCheckIn = isNonWorking ? '—' : editCheckIn || '09:00';
    const finalCheckOut = isNonWorking ? '—' : editCheckOut || '18:00';
    const workingHours = isNonWorking
      ? 0
      : computeWorkingHours(finalCheckIn, finalCheckOut);
    const overtimeHours = workingHours > 8 ? Number((workingHours - 8).toFixed(1)) : 0;

    onUpdateAttendance({
      ...editingRecord,
      status: editStatus,
      checkIn: finalCheckIn,
      checkOut: finalCheckOut,
      workingHours,
      overtimeHours,
      remarks: editRemarks.trim() || 'Updated by HR / MD review',
      lastModifiedBy: 'Vikram Menon (Demo Session)',
    });

    setEditingRecord(null);
  };

  return (
    <div className="space-y-5">
      {/* Date Summary Strip */}
      <div className="cb-pane px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="text-xs cb-muted">
          <span className="font-display font-bold text-[var(--cb-text)]">
            {selectedDate === 'All' ? 'All Recorded Dates' : `Register Date: ${selectedDate}`}
          </span>
          <span className="mx-2 opacity-30" aria-hidden="true">|</span>
          <span className="font-mono tabular-nums">
            Present: <strong style={{ color: 'var(--cb-up)' }}>{summaryCounts.present}</strong>
          </span>
          <span className="mx-2 opacity-30" aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            Late: <strong style={{ color: 'var(--cb-warn)' }}>{summaryCounts.late}</strong>
          </span>
          <span className="mx-2 opacity-30" aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            Half Day: <strong style={{ color: 'var(--cb-primary-ink)' }}>{summaryCounts.halfDay}</strong>
          </span>
          <span className="mx-2 opacity-30" aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            On Leave: <strong style={{ color: 'var(--cb-sea)' }}>{summaryCounts.onLeave}</strong>
          </span>
          <span className="mx-2 opacity-30" aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            Absent: <strong style={{ color: 'var(--cb-down)' }}>{summaryCounts.absent}</strong>
          </span>
        </div>
        <span className="text-xs cb-faint">
          Edits immediately recalculate Overview KPIs
        </span>
      </div>

      {/* Filters Toolbar */}
      <div className="cb-pane p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="h-4 w-4 cb-faint absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search employee, ID, or remarks..."
              aria-label="Search attendance records"
              className="cb-input rounded-full pl-9"
            />
          </div>

          <div className="inline-flex items-center gap-2 cb-input w-auto rounded-full px-3.5">
            <Calendar className="h-4 w-4 cb-faint shrink-0" aria-hidden="true" />
            <select
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              aria-label="Filter by date"
              className="text-sm bg-transparent text-[var(--cb-text)] font-mono focus:outline-none"
            >
              {availableDates.map((d) => (
                <option key={d} value={d}>
                  {d === DEMO_TODAY_DATE ? `${d} (Today)` : d}
                </option>
              ))}
              <option value="All">All Dates</option>
            </select>
          </div>

          <select
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value as 'All' | Department)}
            aria-label="Filter by department"
            className="cb-input w-auto rounded-full px-4"
          >
            <option value="All">All Departments</option>
            {DEPARTMENTS.map((dept) => (
              <option key={dept} value={dept}>
                {dept}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'All' | AttendanceStatus)}
            aria-label="Filter by attendance status"
            className="cb-input w-auto rounded-full px-4"
          >
            <option value="All">All Statuses</option>
            {ATTENDANCE_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Attendance Table */}
      <div className="cb-pane overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--cb-line)] bg-[var(--cb-surface-2)] text-[12px] font-semibold cb-muted">
                <th className="py-3 px-6 whitespace-nowrap">Employee</th>
                <th className="py-3 px-4 whitespace-nowrap">Employee ID</th>
                <th className="py-3 px-4 whitespace-nowrap">Date</th>
                <th className="py-3 px-4 whitespace-nowrap">Check-in</th>
                <th className="py-3 px-4 whitespace-nowrap">Check-out</th>
                <th className="py-3 px-4 whitespace-nowrap">Status</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Working Hours</th>
                <th className="py-3 px-4 whitespace-nowrap">Remarks</th>
                <th className="py-3 px-6 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--cb-line)] text-sm">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 px-6 text-center text-sm cb-faint">
                    No attendance records found for the selected date and filters.
                  </td>
                </tr>
              ) : (
                filteredRecords.map((rec) => (
                  <tr key={rec.id} className="cb-row">
                    <td className="py-3 px-6 whitespace-nowrap">
                      <div className="flex items-center gap-3">
                        <Avatar
                          src={rec.avatarUrl}
                          name={rec.employeeName}
                          initials={rec.initials}
                          size="sm"
                        />
                        <div>
                          <div className="font-display font-bold text-[var(--cb-text)]">{rec.employeeName}</div>
                          <div className="text-xs cb-faint">{rec.department}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs tabular-nums cb-muted whitespace-nowrap">
                      {rec.employeeId}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs tabular-nums cb-muted whitespace-nowrap">
                      {rec.date}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs tabular-nums text-[var(--cb-text)] whitespace-nowrap">
                      {rec.checkIn}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs tabular-nums text-[var(--cb-text)] whitespace-nowrap">
                      {rec.checkOut}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <StatusText status={rec.status} />
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-[var(--cb-text)] font-bold whitespace-nowrap">
                      {rec.workingHours > 0 ? `${rec.workingHours.toFixed(1)} hrs` : '—'}
                    </td>
                    <td className="py-3 px-4 text-xs cb-muted max-w-xs truncate">
                      {rec.remarks}
                    </td>
                    <td className="py-3 px-6 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEditor(rec)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--cb-primary-ink)] hover:underline"
                      >
                        <PencilLine className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Edit</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Attendance Edit Modal */}
      <Modal
        open={editingRecord !== null}
        onClose={() => setEditingRecord(null)}
        title="Edit Attendance Record"
        subtitle={
          editingRecord
            ? `${editingRecord.employeeName} (${editingRecord.employeeId}) · ${editingRecord.date}`
            : undefined
        }
      >
        {editingRecord && (
          <form onSubmit={handleSaveEdit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold cb-muted mb-1">
                Attendance Status
              </label>
              <select
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value as AttendanceStatus)}
                className="cb-input"
              >
                {ATTENDANCE_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            {!['Absent', 'On Leave', 'Holiday', 'Weekly Off'].includes(editStatus) && (
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold cb-muted mb-1">
                    Check-in (HH:mm)
                  </label>
                  <input
                    type="time"
                    value={editCheckIn}
                    onChange={(e) => setEditCheckIn(e.target.value)}
                    className="cb-input font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold cb-muted mb-1">
                    Check-out (HH:mm)
                  </label>
                  <input
                    type="time"
                    value={editCheckOut}
                    onChange={(e) => setEditCheckOut(e.target.value)}
                    className="cb-input font-mono"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold cb-muted mb-1">
                Remarks / Exception Note
              </label>
              <textarea
                rows={3}
                value={editRemarks}
                onChange={(e) => setEditRemarks(e.target.value)}
                placeholder="Enter reason or supervisor note..."
                className="cb-input h-auto py-2.5"
              />
            </div>

            <div className="pt-4 border-t border-[var(--cb-line)] flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setEditingRecord(null)}
                className="cb-btn cb-btn-ghost"
              >
                Cancel
              </button>
              <button type="submit" className="cb-btn cb-btn-ink">
                Save Attendance Update
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
