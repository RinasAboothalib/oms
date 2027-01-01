import React, { useMemo, useState } from 'react';
import { Clock3, Timer, CheckCircle2, AlertCircle, Search } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import type { Department, WorkingHoursLog } from '../../types/oms';
import { DEPARTMENT_HOURS_SERIES } from '../../data/demoData';
import { StatCard } from '../common/StatCard';

interface WorkingHoursModuleProps {
  workingHours: WorkingHoursLog[];
  onToggleOvertimeApproval: (id: string) => void;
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
  workingHours,
  onToggleOvertimeApproval,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState<'All' | Department>('All');

  const summary = useMemo(() => {
    const totalRegular = workingHours.reduce((s, item) => s + item.regularHours, 0);
    const totalOvertime = workingHours.reduce((s, item) => s + item.overtimeHours, 0);
    const approvedOvertime = workingHours
      .filter((item) => item.overtimeApproved)
      .reduce((s, item) => s + item.overtimeHours, 0);
    const pendingApprovals = workingHours.filter(
      (item) => item.overtimeHours > 0 && !item.overtimeApproved
    ).length;

    return {
      totalRegular: totalRegular.toFixed(1),
      totalOvertime: totalOvertime.toFixed(1),
      approvedOvertime: approvedOvertime.toFixed(1),
      pendingApprovals,
    };
  }, [workingHours]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return workingHours.filter((log) => {
      const matchesDept =
        departmentFilter === 'All' || log.department === departmentFilter;
      const matchesSearch =
        q.length === 0 ||
        log.employeeName.toLowerCase().includes(q) ||
        log.employeeId.toLowerCase().includes(q) ||
        log.notes.toLowerCase().includes(q);
      return matchesDept && matchesSearch;
    });
  }, [workingHours, searchQuery, departmentFilter]);

  return (
    <div className="space-y-5">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          index={0}
          tone="sky"
          label="Logged Regular Hours"
          value={`${summary.totalRegular} hrs`}
          detail="Monitored weekly sample group (10 leads & staff)"
          icon={Clock3}
        />
        <StatCard
          index={1}
          tone="ocean"
          label="Total Overtime Logged"
          value={`${summary.totalOvertime} hrs`}
          detail="Dec 28 – Jan 01 payroll week"
          icon={Timer}
        />
        <StatCard
          index={2}
          tone="mint"
          label="Approved Overtime"
          value={`${summary.approvedOvertime} hrs`}
          detail="Cleared for 1.5x overtime calculation"
          icon={CheckCircle2}
        />
        <StatCard
          index={3}
          tone="lemon"
          label="Pending Overtime Sign-Off"
          value={summary.pendingApprovals}
          detail="Requires department lead verification"
          icon={AlertCircle}
        />
      </div>

      {/* Department Hours Comparison Chart */}
      <div className="cb-pane p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-display font-bold text-[var(--cb-text)]">
              Regular vs. Overtime Hours by Department
            </h2>
            <p className="text-xs cb-faint mt-0.5">
              Weekly departmental labor allocation (Dec 28 – Jan 01)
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
            <BarChart
              data={DEPARTMENT_HOURS_SERIES}
              margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
              barSize={24}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--cb-line)" />
              <XAxis
                dataKey="department"
                tick={{ fill: 'var(--cb-faint)', fontSize: 12 }}
                axisLine={{ stroke: 'var(--cb-line)' }}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: 'var(--cb-faint)', fontSize: 12 }}
                axisLine={false}
                tickLine={false}
              />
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

      {/* Filter & Timesheet Table */}
      <div className="cb-pane overflow-hidden">
        <div className="p-4 border-b border-[var(--cb-line)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="h-4 w-4 cb-faint absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search timesheet logs..."
              aria-label="Search working hours"
              className="cb-input rounded-full pl-9"
            />
          </div>
          <select
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value as 'All' | Department)}
            aria-label="Filter working hours by department"
            className="cb-input sm:w-auto rounded-full px-4"
          >
            <option value="All">All Departments</option>
            {DEPARTMENTS.map((dept) => (
              <option key={dept} value={dept}>
                {dept}
              </option>
            ))}
          </select>
        </div>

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
                <th className="py-3 px-6 text-right whitespace-nowrap">Overtime Sign-off</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--cb-line)] text-sm">
              {filteredLogs.map((log) => (
                <tr key={log.id} className="cb-row">
                  <td className="py-3 px-6 whitespace-nowrap">
                    <div className="font-display font-bold text-[var(--cb-text)]">{log.employeeName}</div>
                    <div className="text-xs cb-faint">
                      {log.employeeId} · {log.department}
                    </div>
                  </td>
                  <td className="py-3 px-4 font-mono text-xs tabular-nums cb-muted whitespace-nowrap">
                    {log.weekLabel}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs tabular-nums cb-muted whitespace-nowrap">
                    {log.scheduledHours.toFixed(1)}h
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-[var(--cb-text)] whitespace-nowrap">
                    {log.regularHours.toFixed(1)}h
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs tabular-nums font-bold text-[var(--cb-primary-ink)] whitespace-nowrap">
                    +{log.overtimeHours.toFixed(1)}h
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs tabular-nums cb-muted whitespace-nowrap">
                    {log.breakMinutesAvg}m
                  </td>
                  <td className="py-3 px-4 text-xs cb-muted max-w-xs truncate">
                    {log.notes}
                  </td>
                  <td className="py-3 px-6 text-right whitespace-nowrap">
                    {log.overtimeHours === 0 ? (
                      <span className="text-xs cb-faint">No Overtime</span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onToggleOvertimeApproval(log.id)}
                        className="px-3 py-1 rounded-full text-xs font-semibold transition-opacity hover:opacity-85"
                        style={
                          log.overtimeApproved
                            ? { backgroundColor: 'var(--cb-up-soft)', color: 'var(--cb-up)' }
                            : { backgroundColor: 'var(--cb-warn-soft)', color: 'var(--cb-warn)' }
                        }
                      >
                        {log.overtimeApproved ? 'Approved' : 'Approve OT'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
