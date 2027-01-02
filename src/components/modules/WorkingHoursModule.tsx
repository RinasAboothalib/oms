import React, { useMemo, useState } from 'react';
import {
  Clock3,
  Timer,
  CheckCircle2,
  AlertCircle,
  Search,
  Plus,
  RefreshCw,
  PencilLine,
  Loader2,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import {
  isAdminRole,
  type AppRole,
  type AttendanceRecord,
  type CompanySettings,
  type Department,
  type Employee,
  type WorkingHoursLog,
} from '../../types/oms';
import { StatCard } from '../common/StatCard';
import { Select } from '../common/Select';
import { Modal } from '../common/Modal';
import { getMonthPrefix, getSriLankaToday } from '../../utils/dateTime';

interface WorkingHoursModuleProps {
  role: AppRole;
  employees: Employee[];
  attendance: AttendanceRecord[];
  workingHours: WorkingHoursLog[];
  settings: CompanySettings;
  onToggleOvertimeApproval: (log: WorkingHoursLog) => Promise<void>;
  onSaveWorkingHours: (log: WorkingHoursLog, isNew: boolean) => Promise<void>;
  onSyncFromAttendance: (monthPrefix: string) => Promise<void>;
}

const DEPARTMENTS: Department[] = [
  'Executive & Strategy',
  'Engineering',
  'Product & Design',
  'Operations',
  'Finance & Legal',
  'Human Resources',
];

export const WorkingHoursModule: React.FC<WorkingHoursModuleProps> = ({
  role,
  employees,
  attendance,
  workingHours,
  settings,
  onToggleOvertimeApproval,
  onSaveWorkingHours,
  onSyncFromAttendance,
}) => {
  const isAdmin = isAdminRole(role);
  const today = getSriLankaToday();
  const [searchQuery, setSearchQuery] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState<'All' | Department>('All');

  // Admin Create/Edit & Sync state
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [syncMonth, setSyncMonth] = useState(getMonthPrefix(today));
  const [syncing, setSyncing] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<WorkingHoursLog | null>(null);
  const [formEmpId, setFormEmpId] = useState('');
  const [formLabel, setFormLabel] = useState('');
  const [formScheduled, setFormScheduled] = useState('40');
  const [formRegular, setFormRegular] = useState('40');
  const [formOvertime, setFormOvertime] = useState('0');
  const [formBreak, setFormBreak] = useState('60');
  const [formApproved, setFormApproved] = useState(false);
  const [formNotes, setFormNotes] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const activeEmployees = useMemo(
    () => employees.filter((e) => e.employmentStatus !== 'Inactive'),
    [employees]
  );

  const summary = useMemo(() => {
    const dailyTotal = attendance.reduce((s, a) => s + a.workingHours, 0);
    const totalRegular = workingHours.reduce((s, item) => s + item.regularHours, 0);
    const totalOvertime = workingHours.reduce((s, item) => s + item.overtimeHours, 0);
    const approvedOvertime = workingHours
      .filter((item) => item.overtimeApproved)
      .reduce((s, item) => s + item.overtimeHours, 0);
    const pendingApprovals = workingHours.filter(
      (item) => item.overtimeHours > 0 && !item.overtimeApproved
    ).length;

    return {
      dailyTotal: dailyTotal.toFixed(1),
      totalRegular: totalRegular.toFixed(1),
      totalOvertime: totalOvertime.toFixed(1),
      approvedOvertime: approvedOvertime.toFixed(1),
      pendingApprovals,
    };
  }, [attendance, workingHours]);

  // Compute chart directly from real Firestore workingHours records
  const chartData = useMemo(() => {
    const buckets = new Map<string, { regularHours: number; overtimeHours: number }>();
    workingHours.forEach((log) => {
      const label = log.department.replace(' & ', ' / ');
      const cur = buckets.get(label) ?? { regularHours: 0, overtimeHours: 0 };
      cur.regularHours += log.regularHours;
      cur.overtimeHours += log.overtimeHours;
      buckets.set(label, cur);
    });
    return Array.from(buckets.entries()).map(([department, vals]) => ({
      department,
      regularHours: Number(vals.regularHours.toFixed(1)),
      overtimeHours: Number(vals.overtimeHours.toFixed(1)),
    }));
  }, [workingHours]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return workingHours.filter((log) => {
      const matchesDept =
        !isAdmin || departmentFilter === 'All' || log.department === departmentFilter;
      const matchesSearch =
        q.length === 0 ||
        log.employeeName.toLowerCase().includes(q) ||
        log.employeeId.toLowerCase().includes(q) ||
        log.notes.toLowerCase().includes(q);
      return matchesDept && matchesSearch;
    });
  }, [workingHours, searchQuery, departmentFilter, isAdmin]);

  const openCreateModal = () => {
    setEditing(null);
    setFormEmpId(activeEmployees[0]?.employeeId ?? '');
    setFormLabel(`${getMonthPrefix(today)} Manual Entry`);
    setFormScheduled(String((settings.standardDailyHours || 8) * 5));
    setFormRegular(String((settings.standardDailyHours || 8) * 5));
    setFormOvertime('0');
    setFormBreak('60');
    setFormApproved(false);
    setFormNotes('');
    setFormError('');
    setFormOpen(true);
  };

  const openEditModal = (log: WorkingHoursLog) => {
    setEditing(log);
    setFormEmpId(log.employeeId);
    setFormLabel(log.weekLabel);
    setFormScheduled(String(log.scheduledHours));
    setFormRegular(String(log.regularHours));
    setFormOvertime(String(log.overtimeHours));
    setFormBreak(String(log.breakMinutesAvg));
    setFormApproved(log.overtimeApproved);
    setFormNotes(log.notes);
    setFormError('');
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const emp = employees.find((item) => item.employeeId === formEmpId);
    if (!editing && !emp) {
      setFormError('Please select an employee.');
      return;
    }
    if (!formLabel.trim()) {
      setFormError('Period label is required.');
      return;
    }

    const payload: WorkingHoursLog = editing
      ? {
          ...editing,
          regularHours: Math.max(0, Math.min(200, Number(formRegular) || 0)),
          overtimeHours: Math.max(0, Math.min(200, Number(formOvertime) || 0)),
          overtimeApproved: formApproved,
          notes: formNotes.trim(),
        }
      : {
          id: `WH-${emp!.employeeId}-${Date.now().toString().slice(-6)}`,
          employeeId: emp!.employeeId,
          employeeUid: emp!.uid,
          employeeName: emp!.fullName,
          department: emp!.department,
          weekLabel: formLabel.trim(),
          periodStart: `${getMonthPrefix(today)}-01`,
          periodEnd: today,
          scheduledHours: Math.max(0, Math.min(200, Number(formScheduled) || 0)),
          regularHours: Math.max(0, Math.min(200, Number(formRegular) || 0)),
          overtimeHours: Math.max(0, Math.min(200, Number(formOvertime) || 0)),
          breakMinutesAvg: Math.max(0, Math.min(240, Number(formBreak) || 0)),
          overtimeApproved: formApproved,
          notes: formNotes.trim(),
        };

    setSaving(true);
    try {
      await onSaveWorkingHours(payload, !editing);
      setFormOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleSync = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!syncMonth) return;
    setSyncing(true);
    try {
      await onSyncFromAttendance(syncMonth);
      setSyncModalOpen(false);
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          index={0}
          tone="sky"
          label={isAdmin ? 'Logged Regular Hours' : 'My Regular Hours'}
          value={`${summary.totalRegular} hrs`}
          detail={`Standard shift: ${settings.standardDailyHours} hrs/day`}
          icon={Clock3}
        />
        <StatCard
          index={1}
          tone="ocean"
          label="Total Overtime Logged"
          value={`${summary.totalOvertime} hrs`}
          detail="Calculated from attendance logs"
          icon={Timer}
        />
        <StatCard
          index={2}
          tone="mint"
          label="Approved Overtime"
          value={`${summary.approvedOvertime} hrs`}
          detail={`Cleared at ${settings.overtimeMultiplier}x multiplier`}
          icon={CheckCircle2}
        />
        <StatCard
          index={3}
          tone="lemon"
          label="Pending OT Review"
          value={summary.pendingApprovals}
          detail={isAdmin ? 'Requires Admin sign-off' : 'Awaiting Admin review'}
          icon={AlertCircle}
        />
      </div>

      {/* Department Hours Comparison Chart */}
      {isAdmin && chartData.length > 0 && (
        <div className="cb-pane p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-display font-bold text-[var(--cb-text)]">
                Regular vs. Overtime Hours by Department
              </h2>
              <p className="text-xs cb-faint mt-0.5">
                Calculated from Firestore working hours logs
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs cb-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs" style={{ backgroundColor: 'var(--cb-c1)' }} />
                Regular Hours
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs" style={{ backgroundColor: 'var(--cb-c2)' }} />
                Overtime Hours
              </span>
            </div>
          </div>

          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }} barSize={24}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--cb-line)" />
                <XAxis dataKey="department" tick={{ fill: 'var(--cb-faint)', fontSize: 12 }} axisLine={{ stroke: 'var(--cb-line)' }} tickLine={false} />
                <YAxis tick={{ fill: 'var(--cb-faint)', fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--cb-float)',
                    borderRadius: '14px',
                    borderColor: 'var(--cb-line-2)',
                    color: 'var(--cb-text)',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="regularHours" name="Regular Hours" fill="var(--cb-c1)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="overtimeHours" name="Overtime Hours" fill="var(--cb-c2)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Timesheet Table */}
      <div className="cb-pane overflow-hidden">
        {isAdmin && (
          <div className="p-4 border-b border-[var(--cb-line)] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 flex-1">
              <div className="relative flex-1 min-w-[200px] max-w-sm">
                <Search className="h-4 w-4 cb-faint absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search working hours logs..."
                  aria-label="Search working hours"
                  className="cb-input rounded-full pl-9 h-[38px]"
                />
              </div>
              <Select
                value={departmentFilter}
                onChange={(val) => setDepartmentFilter(val)}
                ariaLabel="Filter working hours by department"
                menuMinWidth={210}
                options={[
                  { value: 'All', label: 'All Departments' },
                  ...DEPARTMENTS.map((dept) => ({ value: dept, label: dept })),
                ]}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setSyncMonth(getMonthPrefix(today));
                  setSyncModalOpen(true);
                }}
                className="cb-btn h-9 px-3.5 text-xs cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sync from Attendance</span>
              </button>
              <button
                type="button"
                disabled={activeEmployees.length === 0}
                onClick={openCreateModal}
                className="cb-btn cb-btn-ink h-9 px-3.5 text-xs cursor-pointer disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Log Hours</span>
              </button>
            </div>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--cb-line)] bg-[var(--cb-surface-2)] text-[12px] font-semibold cb-muted">
                <th className="py-3 px-6 whitespace-nowrap">Employee</th>
                <th className="py-3 px-4 whitespace-nowrap">Period</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Scheduled</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Regular</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Overtime</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Avg Break</th>
                <th className="py-3 px-4 whitespace-nowrap">Notes</th>
                <th className="py-3 px-6 text-right whitespace-nowrap">OT Approval</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--cb-line)] text-sm">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 px-6 text-center text-sm cb-faint">
                    {isAdmin
                      ? 'No working hours logs yet. Click "Sync from Attendance" or "Log Hours" to generate timesheets.'
                      : 'No working hours logs recorded for your account yet.'}
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => (
                  <tr key={log.id} className="cb-row">
                    <td className="py-3 px-6 whitespace-nowrap">
                      <div className="font-display font-bold text-[var(--cb-text)]">{log.employeeName}</div>
                      <div className="text-xs cb-faint">{log.employeeId} · {log.department}</div>
                    </td>
                    <td className="py-3 px-4 text-xs tabular-nums cb-muted whitespace-nowrap">{log.weekLabel}</td>
                    <td className="py-3 px-4 text-right text-xs tabular-nums cb-muted whitespace-nowrap">{log.scheduledHours.toFixed(1)}h</td>
                    <td className="py-3 px-4 text-right text-xs tabular-nums text-[var(--cb-text)] whitespace-nowrap">{log.regularHours.toFixed(1)}h</td>
                    <td className="py-3 px-4 text-right text-xs tabular-nums font-bold text-[var(--cb-primary-ink)] whitespace-nowrap">+{log.overtimeHours.toFixed(1)}h</td>
                    <td className="py-3 px-4 text-right text-xs tabular-nums cb-muted whitespace-nowrap">{log.breakMinutesAvg}m</td>
                    <td className="py-3 px-4 text-xs cb-muted max-w-xs truncate">{log.notes}</td>
                    <td className="py-3 px-6 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-2.5">
                        {log.overtimeHours === 0 ? (
                          <span className="text-xs cb-faint">No OT</span>
                        ) : isAdmin ? (
                          <button
                            type="button"
                            onClick={() => onToggleOvertimeApproval(log)}
                            className="px-3 py-1 rounded-full text-xs font-semibold transition-opacity hover:opacity-85 cursor-pointer"
                            style={
                              log.overtimeApproved
                                ? { backgroundColor: 'var(--cb-up-soft)', color: 'var(--cb-up)' }
                                : { backgroundColor: 'var(--cb-warn-soft)', color: 'var(--cb-warn)' }
                            }
                          >
                            {log.overtimeApproved ? 'Approved' : 'Approve OT'}
                          </button>
                        ) : (
                          <span
                            className="text-xs font-semibold"
                            style={{ color: log.overtimeApproved ? 'var(--cb-up)' : 'var(--cb-warn)' }}
                          >
                            {log.overtimeApproved ? 'Approved' : 'Pending Review'}
                          </span>
                        )}
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => openEditModal(log)}
                            aria-label={`Edit hours for ${log.employeeName}`}
                            className="cb-faint hover:text-[var(--cb-text)] cursor-pointer"
                          >
                            <PencilLine className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Sync from Attendance Modal (Admin Only) */}
      {isAdmin && (
        <Modal
          open={syncModalOpen}
          onClose={() => setSyncModalOpen(false)}
          title="Sync Working Hours from Attendance"
          subtitle="Aggregates daily attendance logs for the selected month into working hours records while preserving existing OT approvals."
          maxWidthClass="max-w-md"
        >
          <form onSubmit={handleSync} className="space-y-4">
            <div>
              <label htmlFor="sync-wh-month" className="block text-xs font-semibold cb-muted mb-1">
                Select Month (YYYY-MM)
              </label>
              <input
                id="sync-wh-month"
                type="month"
                value={syncMonth}
                onChange={(e) => setSyncMonth(e.target.value)}
                required
                className="cb-input tabular-nums"
              />
            </div>
            <p className="text-xs cb-faint leading-relaxed">
              Regular hours are capped at {settings.standardDailyHours} hrs/day; excess hours from attendance check-out logs are categorized as overtime pending your review.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button type="button" onClick={() => setSyncModalOpen(false)} className="cb-btn cb-btn-ghost cursor-pointer">
                Cancel
              </button>
              <button type="submit" disabled={syncing} className="cb-btn cb-btn-ink cursor-pointer disabled:opacity-60">
                {syncing && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Sync Month</span>
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Create / Edit Working Hours Modal (Admin Only) */}
      {isAdmin && (
        <Modal
          open={formOpen}
          onClose={() => setFormOpen(false)}
          title={editing ? `Edit Hours · ${editing.employeeName}` : 'Log Working Hours'}
          subtitle="Record or adjust regular and overtime hours in Cloud Firestore."
        >
          <form onSubmit={handleSave} className="space-y-4">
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
                {editing ? (
                  <div className="cb-input flex items-center opacity-80">
                    {editing.employeeName} ({editing.employeeId})
                  </div>
                ) : (
                  <Select
                    value={formEmpId}
                    onChange={(val) => setFormEmpId(val)}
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
                <label className="block text-xs font-semibold cb-muted mb-1">Period Label *</label>
                <input
                  type="text"
                  value={formLabel}
                  disabled={editing !== null}
                  onChange={(e) => setFormLabel(e.target.value)}
                  placeholder="e.g. 2027-01 Week 1"
                  className="cb-input disabled:opacity-70"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {!editing && (
                <div>
                  <label className="block text-xs font-semibold cb-muted mb-1">Scheduled (h)</label>
                  <input
                    type="number"
                    min={0}
                    max={200}
                    step={0.5}
                    value={formScheduled}
                    onChange={(e) => setFormScheduled(e.target.value)}
                    className="cb-input tabular-nums"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold cb-muted mb-1">Regular (h)</label>
                <input
                  type="number"
                  min={0}
                  max={200}
                  step={0.5}
                  value={formRegular}
                  onChange={(e) => setFormRegular(e.target.value)}
                  className="cb-input tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold cb-muted mb-1">Overtime (h)</label>
                <input
                  type="number"
                  min={0}
                  max={200}
                  step={0.5}
                  value={formOvertime}
                  onChange={(e) => setFormOvertime(e.target.value)}
                  className="cb-input tabular-nums"
                />
              </div>
              {!editing && (
                <div>
                  <label className="block text-xs font-semibold cb-muted mb-1">Avg Break (m)</label>
                  <input
                    type="number"
                    min={0}
                    max={240}
                    value={formBreak}
                    onChange={(e) => setFormBreak(e.target.value)}
                    className="cb-input tabular-nums"
                  />
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold cb-muted mb-1">Notes</label>
              <textarea
                rows={3}
                value={formNotes}
                onChange={(e) => setFormNotes(e.target.value)}
                placeholder="Shift summary or overtime justification..."
                className="cb-input h-auto py-2.5"
              />
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-medium cb-muted cursor-pointer">
              <input
                type="checkbox"
                checked={formApproved}
                onChange={(e) => setFormApproved(e.target.checked)}
                className="accent-[var(--cb-primary)]"
              />
              <span>Approve overtime hours for payroll calculation</span>
            </label>

            <div className="pt-4 border-t border-[var(--cb-line)] flex items-center justify-end gap-2.5">
              <button type="button" onClick={() => setFormOpen(false)} className="cb-btn cb-btn-ghost cursor-pointer">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="cb-btn cb-btn-ink cursor-pointer disabled:opacity-60">
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{editing ? 'Save Changes' : 'Save Log'}</span>
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
