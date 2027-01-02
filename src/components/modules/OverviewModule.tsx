import React, { useMemo } from 'react';
import {
  Users,
  UserCheck,
  UserX,
  CalendarOff,
  CalendarClock,
  ClockAlert,
  Timer,
  ArrowRight,
  Check,
  X,
  Database,
  Loader2,
  Activity,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { motion } from 'motion/react';
import {
  isAdminRole,
  type ActivityLog,
  type Announcement,
  type AppRole,
  type AttendanceRecord,
  type Employee,
  type LeaveRequest,
  type NavSection,
  type WorkingHoursLog,
} from '../../types/oms';
import {
  formatSriLankaDateTime,
  getMonthPrefix,
  getSriLankaToday,
} from '../../utils/dateTime';
import { StatCard } from '../common/StatCard';
import { Avatar } from '../common/Avatar';
import { StatusText } from '../common/StatusText';

interface OverviewModuleProps {
  role: AppRole;
  currentEmployee: Employee | null;
  employees: Employee[];
  attendance: AttendanceRecord[];
  leaveRequests: LeaveRequest[];
  workingHours: WorkingHoursLog[];
  announcements: Announcement[];
  activities: ActivityLog[];
  onNavigate: (section: NavSection) => void;
  onReviewLeave: (id: string, status: 'Approved' | 'Rejected') => void;
  onInitializeDemoData: () => void;
  seeding: boolean;
  demoSeeded: boolean;
}

const STATUS_COLORS: Record<string, string> = {
  'On Time': 'var(--cb-c1)',
  Late: 'var(--cb-c2)',
  'Half Day': 'var(--cb-c5)',
  'On Leave': 'var(--cb-c3)',
  Absent: 'var(--cb-c4)',
};

export const OverviewModule: React.FC<OverviewModuleProps> = ({
  role,
  currentEmployee,
  employees,
  attendance,
  leaveRequests,
  workingHours,
  announcements,
  activities,
  onNavigate,
  onReviewLeave,
  onInitializeDemoData,
  seeding,
  demoSeeded,
}) => {
  const isAdmin = isAdminRole(role);
  const today = getSriLankaToday();
  const currentMonth = getMonthPrefix(today);

  const todayRecords = useMemo(
    () => attendance.filter((rec) => rec.date === today),
    [attendance, today]
  );

  const pendingLeaves = useMemo(
    () => leaveRequests.filter((req) => req.status === 'Pending'),
    [leaveRequests]
  );

  const adminMetrics = useMemo(() => {
    const activeEmployees = employees.filter((e) => e.employmentStatus !== 'Inactive');
    const totalEmployees = activeEmployees.length;
    const onTimePresent = todayRecords.filter((r) => r.status === 'Present').length;
    const lateArrivals = todayRecords.filter((r) => r.status === 'Late').length;
    const halfDay = todayRecords.filter((r) => r.status === 'Half Day').length;
    const presentToday = onTimePresent + lateArrivals + halfDay;
    const absentToday = todayRecords.filter((r) => r.status === 'Absent').length;
    const onLeaveToday = todayRecords.filter((r) => r.status === 'On Leave').length;

    return {
      totalEmployees,
      onTimePresent,
      lateArrivals,
      halfDay,
      presentToday,
      absentToday,
      onLeaveToday,
      pendingLeaveCount: pendingLeaves.length,
      attendanceRate:
        totalEmployees > 0 ? Math.round((presentToday / totalEmployees) * 100) : 0,
    };
  }, [employees, todayRecords, pendingLeaves.length]);

  const employeeMetrics = useMemo(() => {
    const monthAtt = attendance.filter((r) => r.date.startsWith(currentMonth));
    const presentDays = monthAtt.filter((r) =>
      ['Present', 'Late', 'Half Day'].includes(r.status)
    ).length;
    const lateDays = monthAtt.filter((r) => r.status === 'Late').length;
    const totalHours = monthAtt.reduce((s, r) => s + r.workingHours, 0);
    const totalOvertime = workingHours.reduce((s, w) => s + w.overtimeHours, 0);
    return {
      presentDays,
      lateDays,
      totalHours: totalHours.toFixed(1),
      totalOvertime: totalOvertime.toFixed(1),
      pendingLeaves: pendingLeaves.length,
    };
  }, [attendance, workingHours, currentMonth, pendingLeaves.length]);

  // Compute Weekly Attendance Chart strictly from real Firestore attendance records
  const weeklyChartData = useMemo(() => {
    const dateMap = new Map<string, { present: number; late: number; leaveOrAbsent: number }>();
    const last7: string[] = [];
    const base = new Date(`${today}T00:00:00Z`);
    for (let i = 6; i >= 0; i--) {
      const dt = new Date(base);
      dt.setUTCDate(base.getUTCDate() - i);
      const ymd = dt.toISOString().slice(0, 10);
      last7.push(ymd);
      dateMap.set(ymd, { present: 0, late: 0, leaveOrAbsent: 0 });
    }

    attendance.forEach((rec) => {
      const entry = dateMap.get(rec.date);
      if (!entry) return;
      if (rec.status === 'Present' || rec.status === 'Half Day') entry.present += 1;
      else if (rec.status === 'Late') entry.late += 1;
      else if (rec.status === 'Absent' || rec.status === 'On Leave') entry.leaveOrAbsent += 1;
    });

    return last7.map((ymd) => {
      const label = new Date(`${ymd}T00:00:00Z`).toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        timeZone: 'UTC',
      });
      return {
        day: label.split(',')[0],
        ...dateMap.get(ymd)!,
      };
    });
  }, [attendance, today]);

  // Compute Monthly Attendance Statistics strictly from real Firestore records
  const monthlyStatsSeries = useMemo(() => {
    const monthBuckets = new Map<string, { total: number; present: number }>();
    attendance.forEach((rec) => {
      const key = getMonthPrefix(rec.date);
      const bucket = monthBuckets.get(key) ?? { total: 0, present: 0 };
      bucket.total += 1;
      if (['Present', 'Late', 'Half Day'].includes(rec.status)) bucket.present += 1;
      monthBuckets.set(key, bucket);
    });
    return Array.from(monthBuckets.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-6)
      .map(([month, counts]) => ({
        month,
        attendanceRate:
          counts.total > 0 ? Math.round((counts.present / counts.total) * 100) : 0,
      }));
  }, [attendance]);

  const overviewPieData = useMemo(() => {
    return [
      { name: 'On Time', value: adminMetrics.onTimePresent },
      { name: 'Late', value: adminMetrics.lateArrivals },
      { name: 'Half Day', value: adminMetrics.halfDay },
      { name: 'On Leave', value: adminMetrics.onLeaveToday },
      { name: 'Absent', value: adminMetrics.absentToday },
    ].filter((d) => d.value > 0);
  }, [adminMetrics]);

  const departmentDistribution = useMemo(() => {
    const counts = new Map<string, number>();
    employees
      .filter((e) => e.employmentStatus !== 'Inactive')
      .forEach((emp) => {
        counts.set(emp.department, (counts.get(emp.department) ?? 0) + 1);
      });
    const total = Array.from(counts.values()).reduce((s, n) => s + n, 0);
    return Array.from(counts.entries())
      .map(([department, count]) => ({
        department,
        count,
        share: total > 0 ? Math.round((count / total) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count);
  }, [employees]);

  const maxDeptCount = useMemo(
    () => Math.max(1, ...departmentDistribution.map((d) => d.count)),
    [departmentDistribution]
  );

  const recentAttendance = useMemo(() => {
    return [...attendance]
      .sort((a, b) => b.date.localeCompare(a.date) || b.checkIn.localeCompare(a.checkIn))
      .slice(0, 6);
  }, [attendance]);

  const latestAnnouncements = useMemo(
    () =>
      announcements
        .filter((a) => isAdmin || (a.published && (!a.expiryDate || a.expiryDate >= today)))
        .slice(0, 4),
    [announcements, isAdmin, today]
  );

  // Empty Admin Onboarding State (No hardcoded mock fallback!)
  if (isAdmin && employees.length === 0 && !demoSeeded) {
    return (
      <div className="cb-pane p-8 sm:p-12 text-center max-w-2xl mx-auto mt-6 space-y-5">
        <div
          className="h-14 w-14 rounded-2xl flex items-center justify-center mx-auto"
          style={{ backgroundColor: 'var(--cb-primary-soft)', color: 'var(--cb-primary-ink)' }}
        >
          <Database className="h-7 w-7" />
        </div>
        <div className="space-y-2">
          <h2 className="text-xl font-display font-bold text-[var(--cb-text)]">
            Your Cloud Firestore Workspace Is Ready
          </h2>
          <p className="text-sm cb-muted leading-relaxed">
            No employee records have been created yet. You can add your first employee manually from the Employees module, or initialize a fictional sample dataset (departments, 8 employees, attendance logs, leave requests, working hours, payroll, and announcements) to explore every workflow immediately.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={onInitializeDemoData}
            disabled={seeding}
            className="cb-btn cb-btn-ink h-10 px-5 cursor-pointer disabled:opacity-60"
          >
            {seeding && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{seeding ? 'Initializing Database...' : 'Initialize Sample Dataset'}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('employees')}
            className="cb-btn h-10 px-5 cursor-pointer"
          >
            Add First Employee
          </button>
        </div>
      </div>
    );
  }

  // Employee Self-Service Dashboard
  if (!isAdmin) {
    return (
      <div className="space-y-5">
        {!currentEmployee && (
          <div
            className="cb-pane px-5 py-4 text-xs cb-muted leading-relaxed"
            style={{ borderLeft: '3px solid var(--cb-warn)' }}
          >
            Your login account is active, but your Admin has not yet linked an employee profile to your email address. Contact your HR Administrator to complete onboarding.
          </div>
        )}

        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            index={0}
            tone="mint"
            label="Present Days (This Month)"
            value={employeeMetrics.presentDays}
            detail={`Recorded in Asia/Colombo (${currentMonth})`}
            icon={UserCheck}
          />
          <StatCard
            index={1}
            tone="sky"
            label="Hours Logged (This Month)"
            value={`${employeeMetrics.totalHours} hrs`}
            detail="Calculated from Admin attendance logs"
            icon={ClockAlert}
          />
          <StatCard
            index={2}
            tone="lemon"
            label="Pending Leave Requests"
            value={employeeMetrics.pendingLeaves}
            detail="Awaiting Admin decision"
            icon={CalendarClock}
          />
          <StatCard
            index={3}
            tone="ocean"
            label="Overtime Hours"
            value={`${employeeMetrics.totalOvertime} hrs`}
            detail="Subject to Admin approval"
            icon={Timer}
          />
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* My Recent Attendance */}
          <div className="lg:col-span-6 cb-pane overflow-hidden">
            <div className="px-6 py-4 border-b border-[var(--cb-line)] flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-display font-bold text-[var(--cb-text)]">
                  My Recent Attendance
                </h2>
                <p className="text-xs cb-faint mt-0.5">Read-only · Sri Lanka Standard Time</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('attendance')}
                className="text-xs font-semibold text-[var(--cb-primary-ink)] hover:underline cursor-pointer"
              >
                View All
              </button>
            </div>
            <div className="divide-y divide-[var(--cb-line)]">
              {recentAttendance.length === 0 ? (
                <div className="px-6 py-10 text-center text-xs cb-faint">
                  No attendance records logged yet.
                </div>
              ) : (
                recentAttendance.map((rec) => (
                  <div key={rec.id} className="px-6 py-3 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-display font-bold text-[var(--cb-text)] tabular-nums">
                        {rec.date}
                      </div>
                      <div className="text-xs cb-faint">
                        {rec.checkIn} – {rec.checkOut} · {rec.workingHours.toFixed(1)} hrs
                      </div>
                    </div>
                    <StatusText status={rec.status} />
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Latest Published Announcements */}
          <div className="lg:col-span-6 cb-pane overflow-hidden">
            <div className="px-6 py-4 border-b border-[var(--cb-line)] flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-display font-bold text-[var(--cb-text)]">
                  Latest Office Announcements
                </h2>
                <p className="text-xs cb-faint mt-0.5">Published notices from leadership</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('announcements')}
                className="text-xs font-semibold text-[var(--cb-primary-ink)] hover:underline cursor-pointer"
              >
                Board
              </button>
            </div>
            <div className="divide-y divide-[var(--cb-line)]">
              {latestAnnouncements.length === 0 ? (
                <div className="px-6 py-10 text-center text-xs cb-faint">
                  No published announcements yet.
                </div>
              ) : (
                latestAnnouncements.map((ann) => (
                  <div key={ann.id} className="px-6 py-3.5 space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <StatusText status={ann.priority} />
                      <span className="cb-faint tabular-nums">{ann.publishedDate}</span>
                    </div>
                    <div className="text-sm font-display font-bold text-[var(--cb-text)]">
                      {ann.title}
                    </div>
                    <p className="text-xs cb-muted line-clamp-2">{ann.summary}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Admin Executive Dashboard
  return (
    <div className="space-y-5">
      {/* 6 Executive KPI Tiles */}
      <section aria-label="Key workforce metrics" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-6 gap-4">
        <StatCard
          index={0}
          tone="sky"
          label="Total Employees"
          value={adminMetrics.totalEmployees}
          detail={`Across ${departmentDistribution.length} departments`}
          icon={Users}
        />
        <StatCard
          index={1}
          tone="mint"
          label="Present Today"
          value={adminMetrics.presentToday}
          detail={`${adminMetrics.attendanceRate}% rate (${adminMetrics.onTimePresent} on time)`}
          icon={UserCheck}
        />
        <StatCard
          index={2}
          tone="coral"
          label="Absent Today"
          value={adminMetrics.absentToday}
          detail="Marked absent today"
          icon={UserX}
        />
        <StatCard
          index={3}
          tone="lemon"
          label="Employees on Leave"
          value={adminMetrics.onLeaveToday}
          detail="Approved leave today"
          icon={CalendarOff}
        />
        <StatCard
          index={4}
          tone="glass"
          label="Pending Leave Requests"
          value={adminMetrics.pendingLeaveCount}
          detail="Awaiting Admin decision"
          icon={CalendarClock}
        />
        <StatCard
          index={5}
          tone="ocean"
          label="Late Arrivals"
          value={adminMetrics.lateArrivals}
          detail={`Check-in past grace (${today})`}
          icon={ClockAlert}
        />
      </section>

      {/* Weekly Chart & Today's Breakdown */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-7 cb-pane p-6"
        >
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-display font-bold text-[var(--cb-text)]">
                Weekly Attendance Chart
              </h2>
              <p className="text-xs cb-faint mt-0.5">
                Last 7 days calculated from Cloud Firestore ({today}, IST)
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs cb-muted shrink-0">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs" style={{ backgroundColor: 'var(--cb-c1)' }} />
                On Time
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs" style={{ backgroundColor: 'var(--cb-c2)' }} />
                Late
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs" style={{ backgroundColor: 'var(--cb-line-2)' }} />
                Leave / Absent
              </span>
            </div>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyChartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }} barSize={26}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--cb-line)" />
                <XAxis dataKey="day" tick={{ fill: 'var(--cb-faint)', fontSize: 12 }} axisLine={{ stroke: 'var(--cb-line)' }} tickLine={false} />
                <YAxis tick={{ fill: 'var(--cb-faint)', fontSize: 12 }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--cb-float)',
                    borderRadius: '14px',
                    borderColor: 'var(--cb-line-2)',
                    color: 'var(--cb-text)',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="present" name="On Time" stackId="a" fill="var(--cb-c1)" />
                <Bar dataKey="late" name="Late" stackId="a" fill="var(--cb-c2)" />
                <Bar dataKey="leaveOrAbsent" name="Leave / Absent" stackId="a" fill="var(--cb-line-2)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1], delay: 0.08 }}
          className="lg:col-span-5 cb-pane p-6 flex flex-col justify-between"
        >
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <h2 className="text-base font-display font-bold text-[var(--cb-text)]">
                Daily Attendance Overview
              </h2>
              <p className="text-xs cb-faint mt-0.5">Live status mix ({today})</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('attendance')}
              className="text-xs font-semibold text-[var(--cb-primary-ink)] hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Full Log</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          {overviewPieData.length === 0 ? (
            <div className="flex-1 flex items-center justify-center py-10 text-xs cb-faint">
              No attendance marked for {today} yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 items-center gap-4">
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={overviewPieData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={78}
                      paddingAngle={2}
                      stroke="var(--cb-surface)"
                      strokeWidth={2}
                    >
                      {overviewPieData.map((entry) => (
                        <Cell key={entry.name} fill={STATUS_COLORS[entry.name] ?? 'var(--cb-muted)'} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value) => [`${value ?? 0} employees`, 'Headcount']}
                      contentStyle={{
                        backgroundColor: 'var(--cb-float)',
                        borderRadius: '14px',
                        borderColor: 'var(--cb-line-2)',
                        color: 'var(--cb-text)',
                        fontSize: '12px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="space-y-2.5">
                {overviewPieData.map((item) => {
                  const pct =
                    todayRecords.length > 0
                      ? Math.round((item.value / todayRecords.length) * 100)
                      : 0;
                  return (
                    <div
                      key={item.name}
                      className="flex items-center justify-between text-xs py-1 border-b border-[var(--cb-line)] last:border-b-0"
                    >
                      <div className="flex items-center gap-2 cb-muted font-medium">
                        <span
                          className="h-2.5 w-2.5 rounded-xs shrink-0"
                          style={{ backgroundColor: STATUS_COLORS[item.name] ?? 'var(--cb-muted)' }}
                        />
                        <span>{item.name}</span>
                      </div>
                      <div className="tabular-nums text-[var(--cb-text)] font-bold">
                        {item.value} <span className="cb-faint font-normal">({pct}%)</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </motion.div>
      </section>

      {/* Monthly Stats & Department Distribution */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 cb-pane p-6">
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <h2 className="text-base font-display font-bold text-[var(--cb-text)]">
                Monthly Attendance Statistics
              </h2>
              <p className="text-xs cb-faint mt-0.5">Attendance rate calculated from database records</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="text-xs font-semibold text-[var(--cb-primary-ink)] hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Reports</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
          {monthlyStatsSeries.length === 0 ? (
            <div className="h-52 flex items-center justify-center text-xs cb-faint">
              Attendance trends will appear as records are logged.
            </div>
          ) : (
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={monthlyStatsSeries} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="omsMonthlyTrendFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--cb-primary)" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="var(--cb-primary)" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--cb-line)" />
                  <XAxis dataKey="month" tick={{ fill: 'var(--cb-faint)', fontSize: 12 }} axisLine={{ stroke: 'var(--cb-line)' }} tickLine={false} />
                  <YAxis domain={[0, 100]} tickFormatter={(v: number) => `${v}%`} tick={{ fill: 'var(--cb-faint)', fontSize: 12 }} axisLine={false} tickLine={false} />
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
                  <Area
                    type="monotone"
                    dataKey="attendanceRate"
                    stroke="var(--cb-primary)"
                    strokeWidth={2.5}
                    fill="url(#omsMonthlyTrendFill)"
                    dot={{ r: 4, fill: 'var(--cb-primary)', strokeWidth: 2, stroke: 'var(--cb-surface)' }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 cb-pane p-6 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <h2 className="text-base font-display font-bold text-[var(--cb-text)]">
                Department-wise Employee Distribution
              </h2>
              <p className="text-xs cb-faint mt-0.5">
                Active employees ({adminMetrics.totalEmployees} total)
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('employees')}
              className="text-xs font-semibold text-[var(--cb-primary-ink)] hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Directory</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
          <div className="space-y-3 my-auto">
            {departmentDistribution.map((dept, idx) => {
              const barWidth = Math.max(8, Math.round((dept.count / maxDeptCount) * 100));
              return (
                <div key={dept.department} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <span className="font-semibold text-[var(--cb-text)] truncate">
                      {dept.department}
                    </span>
                    <span className="tabular-nums cb-muted shrink-0">
                      <strong className="text-[var(--cb-text)]">{dept.count}</strong>{' '}
                      <span className="cb-faint">({dept.share}%)</span>
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full cb-well overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${barWidth}%` }}
                      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                      className="h-full rounded-full"
                      style={{
                        backgroundColor: idx === 0 ? 'var(--cb-primary)' : 'var(--cb-c1)',
                        opacity: idx === 0 ? 1 : Math.max(0.35, 0.88 - idx * 0.11),
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Operational Lists Row */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Recent Attendance Records */}
        <div className="xl:col-span-4 cb-pane overflow-hidden flex flex-col">
          <div className="px-6 py-4 border-b border-[var(--cb-line)] flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-display font-bold text-[var(--cb-text)]">
                Recent Attendance Records
              </h2>
              <p className="text-xs cb-faint mt-0.5">Latest entries (Asia/Colombo)</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('attendance')}
              className="text-xs font-semibold text-[var(--cb-primary-ink)] hover:underline cursor-pointer"
            >
              Manage
            </button>
          </div>
          <div className="divide-y divide-[var(--cb-line)] flex-1">
            {recentAttendance.length === 0 ? (
              <div className="px-6 py-10 text-center text-xs cb-faint">No attendance entries yet.</div>
            ) : (
              recentAttendance.map((record) => (
                <div key={record.id} className="px-6 py-3 flex items-center justify-between gap-3 cb-row">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar src={record.avatarUrl} name={record.employeeName} initials={record.initials} size="sm" />
                    <div className="min-w-0">
                      <div className="text-sm font-display font-bold text-[var(--cb-text)] truncate">
                        {record.employeeName}
                      </div>
                      <div className="text-xs cb-faint truncate tabular-nums">
                        {record.date} · {record.remarks}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs tabular-nums text-[var(--cb-text)] font-bold">{record.checkIn}</div>
                    <StatusText status={record.status} />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Pending Leave Requests */}
        <div className="xl:col-span-4 cb-pane overflow-hidden flex flex-col">
          <div className="px-6 py-4 border-b border-[var(--cb-line)] flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-display font-bold text-[var(--cb-text)]">
                Pending Leave Requests
              </h2>
              <p className="text-xs cb-faint mt-0.5">{pendingLeaves.length} awaiting Admin review</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('leave')}
              className="text-xs font-semibold text-[var(--cb-primary-ink)] hover:underline cursor-pointer"
            >
              View All
            </button>
          </div>
          <div className="divide-y divide-[var(--cb-line)] flex-1">
            {pendingLeaves.length === 0 ? (
              <div className="px-6 py-10 text-center text-xs cb-faint">
                All pending leave requests have been reviewed.
              </div>
            ) : (
              pendingLeaves.slice(0, 5).map((req) => (
                <div key={req.id} className="px-6 py-3.5 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-display font-bold text-[var(--cb-text)] truncate">
                        {req.employeeName}
                      </div>
                      <div className="text-xs cb-faint tabular-nums">
                        {req.leaveType} · {req.startDate} ({req.days}d)
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onReviewLeave(req.id, 'Approved')}
                        className="h-7 px-2.5 rounded-full text-xs font-semibold inline-flex items-center gap-1 cursor-pointer hover:opacity-85"
                        style={{ backgroundColor: 'var(--cb-up-soft)', color: 'var(--cb-up)' }}
                      >
                        <Check className="h-3.5 w-3.5" />
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => onReviewLeave(req.id, 'Rejected')}
                        aria-label={`Reject leave for ${req.employeeName}`}
                        className="h-7 w-7 rounded-full cb-well cb-muted hover:text-[var(--cb-down)] text-xs inline-flex items-center justify-center cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="text-xs cb-muted line-clamp-1">{req.reason}</p>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recent Activities & Announcements */}
        <div className="xl:col-span-4 space-y-5 flex flex-col">
          <div className="cb-pane overflow-hidden">
            <div className="px-6 py-3.5 border-b border-[var(--cb-line)] flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-[var(--cb-primary-ink)]" aria-hidden="true" />
                <h2 className="text-sm font-display font-bold text-[var(--cb-text)]">
                  Recent Employee Activities
                </h2>
              </div>
            </div>
            <div className="divide-y divide-[var(--cb-line)]">
              {activities.length === 0 ? (
                <div className="px-6 py-6 text-center text-xs cb-faint">No activity logged yet.</div>
              ) : (
                activities.slice(0, 4).map((act) => (
                  <div key={act.id} className="px-6 py-2.5 text-xs">
                    <div className="font-medium text-[var(--cb-text)] truncate">{act.summary}</div>
                    <div className="cb-faint mt-0.5 tabular-nums">
                      {act.actorName} · {formatSriLankaDateTime(act.createdAt)}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="cb-pane overflow-hidden flex-1">
            <div className="px-6 py-3.5 border-b border-[var(--cb-line)] flex items-center justify-between gap-4">
              <h2 className="text-sm font-display font-bold text-[var(--cb-text)]">
                Latest Office Announcements
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('announcements')}
                className="text-xs font-semibold text-[var(--cb-primary-ink)] hover:underline cursor-pointer"
              >
                Board
              </button>
            </div>
            <div className="divide-y divide-[var(--cb-line)]">
              {latestAnnouncements.length === 0 ? (
                <div className="px-6 py-6 text-center text-xs cb-faint">No announcements yet.</div>
              ) : (
                latestAnnouncements.slice(0, 2).map((ann) => (
                  <div key={ann.id} className="px-6 py-3 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <StatusText status={ann.priority} />
                      <span className="tabular-nums cb-faint">{ann.publishedDate}</span>
                    </div>
                    <div className="text-sm font-display font-bold text-[var(--cb-text)] leading-snug">
                      {ann.title}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
