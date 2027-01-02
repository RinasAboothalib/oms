import React, { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, Check } from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import type {
  AttendanceRecord,
  Employee,
  LeaveRequest,
  PayrollRecord,
} from '../../types/oms';
import { getMonthPrefix, getSriLankaToday } from '../../utils/dateTime';

interface ReportsModuleProps {
  employees: Employee[];
  attendance: AttendanceRecord[];
  leaveRequests: LeaveRequest[];
  payrollRecords: PayrollRecord[];
}

function triggerCsvDownload(filename: string, headers: string[], rows: Array<Array<string | number>>) {
  const escapeCell = (val: string | number) => {
    const s = String(val);
    return s.includes(',') || s.includes('"') || s.includes('\n')
      ? `"${s.replace(/"/g, '""')}"`
      : s;
  };
  const csv = [headers.join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export const ReportsModule: React.FC<ReportsModuleProps> = ({
  employees,
  attendance,
  leaveRequests,
  payrollRecords,
}) => {
  const [downloadedId, setDownloadedId] = useState<string | null>(null);
  const today = getSriLankaToday();

  const monthlyTrendSeries = useMemo(() => {
    const buckets = new Map<string, { total: number; present: number }>();
    attendance.forEach((rec) => {
      const m = getMonthPrefix(rec.date);
      const entry = buckets.get(m) ?? { total: 0, present: 0 };
      entry.total += 1;
      if (['Present', 'Late', 'Half Day'].includes(rec.status)) entry.present += 1;
      buckets.set(m, entry);
    });
    return Array.from(buckets.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, c]) => ({
        month,
        attendanceRate: c.total > 0 ? Math.round((c.present / c.total) * 100) : 0,
      }));
  }, [attendance]);

  const departmentAttendanceRates = useMemo(() => {
    const scope = attendance.filter((a) => a.date === today);
    const deptMap = new Map<string, { total: number; present: number }>();
    (scope.length > 0 ? scope : attendance).forEach((rec) => {
      const entry = deptMap.get(rec.department) ?? { total: 0, present: 0 };
      entry.total += 1;
      if (['Present', 'Late', 'Half Day'].includes(rec.status)) entry.present += 1;
      deptMap.set(rec.department, entry);
    });
    return Array.from(deptMap.entries()).map(([department, counts]) => ({
      department: department.replace(' & ', ' / '),
      attendanceRate: counts.total > 0 ? Math.round((counts.present / counts.total) * 100) : 0,
    }));
  }, [attendance, today]);

  const handleExport = (reportKey: 'attendance' | 'employees' | 'payroll' | 'leave') => {
    if (reportKey === 'attendance') {
      triggerCsvDownload(
        `abc-company-attendance-${today}.csv`,
        ['Employee ID', 'Employee Name', 'Department', 'Date', 'Check-in', 'Check-out', 'Status', 'Working Hours', 'Overtime', 'Remarks'],
        attendance.map((r) => [
          r.employeeId,
          r.employeeName,
          r.department,
          r.date,
          r.checkIn,
          r.checkOut,
          r.status,
          r.workingHours,
          r.overtimeHours,
          r.remarks,
        ])
      );
    } else if (reportKey === 'employees') {
      triggerCsvDownload(
        `abc-company-employees-${today}.csv`,
        ['Employee ID', 'Full Name', 'Department', 'Designation', 'Email', 'Phone', 'Status', 'Join Date', 'Monthly Base Salary'],
        employees.map((e) => [
          e.employeeId,
          e.fullName,
          e.department,
          e.designation,
          e.email,
          e.phone,
          e.employmentStatus,
          e.joinDate,
          e.baseMonthlySalary,
        ])
      );
    } else if (reportKey === 'payroll') {
      triggerCsvDownload(
        `abc-company-payroll-${today}.csv`,
        ['Employee ID', 'Employee Name', 'Department', 'Pay Period', 'Base Salary', 'Overtime Pay', 'Allowances', 'Deductions', 'Net Pay', 'Status'],
        payrollRecords.map((p) => [
          p.employeeId,
          p.employeeName,
          p.department,
          p.payPeriod,
          p.baseSalary,
          p.overtimePay,
          p.allowances,
          p.deductions,
          p.netPay,
          p.status,
        ])
      );
    } else {
      triggerCsvDownload(
        `abc-company-leave-requests-${today}.csv`,
        ['Request ID', 'Employee ID', 'Employee Name', 'Department', 'Leave Type', 'Start Date', 'End Date', 'Days', 'Status', 'Admin Remarks'],
        leaveRequests.map((l) => [
          l.id,
          l.employeeId,
          l.employeeName,
          l.department,
          l.leaveType,
          l.startDate,
          l.endDate,
          l.days,
          l.status,
          l.adminRemarks ?? '',
        ])
      );
    }

    setDownloadedId(reportKey);
    window.setTimeout(() => setDownloadedId(null), 2200);
  };

  return (
    <div className="space-y-5">
      {/* Analytics Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 cb-pane p-6">
          <div className="mb-4">
            <h2 className="text-base font-display font-bold text-[var(--cb-text)]">
              Attendance Rate by Month (%)
            </h2>
            <p className="text-xs cb-faint mt-0.5">Calculated live from Firestore attendance logs</p>
          </div>
          {monthlyTrendSeries.length === 0 ? (
            <div className="h-60 flex items-center justify-center text-xs cb-faint">
              No attendance data logged yet.
            </div>
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={monthlyTrendSeries} margin={{ top: 8, right: 12, left: -14, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--cb-line)" />
                  <XAxis dataKey="month" tick={{ fill: 'var(--cb-faint)', fontSize: 12 }} axisLine={{ stroke: 'var(--cb-line)' }} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fill: 'var(--cb-faint)', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(value) => [`${value ?? 0}%`, 'Attendance Rate']}
                    contentStyle={{
                      backgroundColor: 'var(--cb-float)',
                      borderRadius: '14px',
                      borderColor: 'var(--cb-line-2)',
                      color: 'var(--cb-text)',
                      fontSize: '12px',
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="attendanceRate"
                    stroke="var(--cb-c1)"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: 'var(--cb-c1)', strokeWidth: 2, stroke: 'var(--cb-surface)' }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="lg:col-span-6 cb-pane p-6">
          <div className="mb-4">
            <h2 className="text-base font-display font-bold text-[var(--cb-text)]">
              Attendance Rate by Department (%)
            </h2>
            <p className="text-xs cb-faint mt-0.5">Calculated from current attendance register</p>
          </div>
          {departmentAttendanceRates.length === 0 ? (
            <div className="h-60 flex items-center justify-center text-xs cb-faint">
              No department attendance data logged yet.
            </div>
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={departmentAttendanceRates} margin={{ top: 8, right: 12, left: -14, bottom: 0 }} barSize={28}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--cb-line)" />
                  <XAxis dataKey="department" tick={{ fill: 'var(--cb-faint)', fontSize: 11 }} axisLine={{ stroke: 'var(--cb-line)' }} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fill: 'var(--cb-faint)', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(value) => [`${value ?? 0}%`, 'Attendance']}
                    contentStyle={{
                      backgroundColor: 'var(--cb-float)',
                      borderRadius: '14px',
                      borderColor: 'var(--cb-line-2)',
                      color: 'var(--cb-text)',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="attendanceRate" fill="var(--cb-c3)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Export Center */}
      <div className="cb-pane overflow-hidden">
        <div className="px-6 py-4 border-b border-[var(--cb-line)]">
          <h2 className="text-base font-display font-bold text-[var(--cb-text)]">CSV Report Exports</h2>
          <p className="text-xs cb-faint mt-0.5">Exports directly from live Cloud Firestore records.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-[var(--cb-line)]">
          {[
            {
              key: 'attendance' as const,
              title: 'Attendance Register Report',
              description: `${attendance.length} logged daily check-in, status, and hours records.`,
            },
            {
              key: 'employees' as const,
              title: 'Employee Directory Export',
              description: `${employees.length} employee profiles with departments, roles, and salaries.`,
            },
            {
              key: 'payroll' as const,
              title: 'Payroll Register Export',
              description: `${payrollRecords.length} compensation summaries with overtime and net pay.`,
            },
            {
              key: 'leave' as const,
              title: 'Leave Requests Log',
              description: `${leaveRequests.length} pending, approved, rejected, and cancelled applications.`,
            },
          ].map((report, index) => (
            <div
              key={report.key}
              className={`p-6 flex items-center justify-between gap-4 ${
                index >= 2 ? 'border-t border-[var(--cb-line)]' : ''
              }`}
            >
              <div className="flex items-start gap-3 min-w-0">
                <span className="h-9 w-9 rounded-[12px] cb-well text-[var(--cb-text)] flex items-center justify-center shrink-0">
                  <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-display font-bold text-[var(--cb-text)]">{report.title}</div>
                  <p className="text-xs cb-faint mt-0.5">{report.description}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleExport(report.key)}
                className="cb-btn h-9 px-3.5 text-xs shrink-0 cursor-pointer"
              >
                {downloadedId === report.key ? (
                  <>
                    <Check className="h-3.5 w-3.5" style={{ color: 'var(--cb-up)' }} />
                    <span style={{ color: 'var(--cb-up)' }}>Exported</span>
                  </>
                ) : (
                  <>
                    <Download className="h-3.5 w-3.5" />
                    <span>Download CSV</span>
                  </>
                )}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
