import React, { useMemo } from 'react';
import {
  Users,
  UserCheck,
  UserX,
  CalendarOff,
  ClockAlert,
  Timer,
  ArrowRight,
  Check,
  X,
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
import type {
  Announcement,
  AttendanceRecord,
  Employee,
  LeaveRequest,
  NavSection,
  WorkingHoursLog,
} from '../../types/oms';
import {
  DEMO_TODAY_DATE,
  MONTHLY_TREND_SERIES,
  WEEKLY_ATTENDANCE_SERIES,
} from '../../data/demoData';
import { StatCard } from '../common/StatCard';
import { Avatar } from '../common/Avatar';
import { StatusText } from '../common/StatusText';

interface OverviewModuleProps {
  employees: Employee[];
  attendance: AttendanceRecord[];
  leaveRequests: LeaveRequest[];
  workingHours: WorkingHoursLog[];
  announcements: Announcement[];
  onNavigate: (section: NavSection) => void;
  onReviewLeave: (id: string, status: 'Approved' | 'Declined') => void;
}

const OVERVIEW_STATUS_COLORS: Record<string, string> = {
  'On Time': 'var(--cb-c1)',
  Late: 'var(--cb-c2)',
  'Half Day': 'var(--cb-c5)',
  'On Leave': 'var(--cb-c3)',
  Absent: 'var(--cb-c4)',
};

export const OverviewModule: React.FC<OverviewModuleProps> = ({
  employees,
  attendance,
  leaveRequests,
  workingHours,
  announcements,
  onNavigate,
  onReviewLeave,
}) => {
  const todayRecords = useMemo(
    () => attendance.filter((rec) => rec.date === DEMO_TODAY_DATE),
    [attendance]
  );

  const metrics = useMemo(() => {
    const totalEmployees = employees.length;
    const onTimePresent = todayRecords.filter((r) => r.status === 'Present').length;
    const lateArrivals = todayRecords.filter((r) => r.status === 'Late').length;
    const halfDay = todayRecords.filter((r) => r.status === 'Half Day').length;
    const presentToday = onTimePresent + lateArrivals + halfDay;
    const absentToday = todayRecords.filter((r) => r.status === 'Absent').length;
    const onLeaveToday = todayRecords.filter((r) => r.status === 'On Leave').length;
    const totalOvertimeHours = workingHours.reduce((sum, item) => sum + item.overtimeHours, 0);

    return {
      totalEmployees,
      onTimePresent,
      lateArrivals,
      halfDay,
      presentToday,
      absentToday,
      onLeaveToday,
      totalOvertimeHours: Number(totalOvertimeHours.toFixed(1)),
      attendanceRate:
        totalEmployees > 0 ? Math.round((presentToday / totalEmployees) * 100) : 0,
    };
  }, [employees.length, todayRecords, workingHours]);

  const overviewPieData = useMemo(() => {
    return [
      { name: 'On Time', value: metrics.onTimePresent },
      { name: 'Late', value: metrics.lateArrivals },
      { name: 'Half Day', value: metrics.halfDay },
      { name: 'On Leave', value: metrics.onLeaveToday },
      { name: 'Absent', value: metrics.absentToday },
    ].filter((d) => d.value > 0);
  }, [metrics]);

  const departmentDistribution = useMemo(() => {
    const counts = new Map<string, number>();
    employees.forEach((emp) => {
      counts.set(emp.department, (counts.get(emp.department) ?? 0) + 1);
    });
    return Array.from(counts.entries())
      .map(([department, count]) => ({
        department,
        count,
        share: employees.length > 0 ? Math.round((count / employees.length) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count);
  }, [employees]);

  const maxDeptCount = useMemo(
    () => Math.max(1, ...departmentDistribution.map((d) => d.count)),
    [departmentDistribution]
  );

  const recentActivity = useMemo(() => {
    return [...todayRecords]
      .sort((a, b) => {
        if (a.checkIn === '—' && b.checkIn !== '—') return 1;
        if (a.checkIn !== '—' && b.checkIn === '—') return -1;
        return b.checkIn.localeCompare(a.checkIn);
      })
      .slice(0, 6);
  }, [todayRecords]);

  const pendingLeaves = useMemo(
    () => leaveRequests.filter((req) => req.status === 'Pending'),
    [leaveRequests]
  );

  const latestAnnouncements = useMemo(
    () =>
      [...announcements]
        .sort((a, b) => {
          if (a.pinned !== b.pinned) return Number(b.pinned) - Number(a.pinned);
          return b.publishedDate.localeCompare(a.publishedDate);
        })
        .slice(0, 4),
    [announcements]
  );

  return (
    <div className="space-y-5">
      {/* Executive KPI Tiles Row */}
      <section aria-label="Key workforce metrics" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-6 gap-4">
        <StatCard
          index={0}
          tone="sky"
          label="Total Employees"
          value={metrics.totalEmployees}
          detail={`Across ${departmentDistribution.length} departments`}
          icon={Users}
        />
        <StatCard
          index={1}
          tone="mint"
          label="Present Today"
          value={metrics.presentToday}
          detail={`${metrics.attendanceRate}% rate (${metrics.onTimePresent} on time)`}
          icon={UserCheck}
        />
        <StatCard
          index={2}
          tone="coral"
          label="Absent Today"
          value={metrics.absentToday}
          detail="Unscheduled / awaiting check-in"
          icon={UserX}
        />
        <StatCard
          index={3}
          tone="lemon"
          label="Employees on Leave"
          value={metrics.onLeaveToday}
          detail="Approved annual & sick leave"
          icon={CalendarOff}
        />
        <StatCard
          index={4}
          tone="glass"
          label="Late Arrivals"
          value={metrics.lateArrivals}
          detail="Check-in past 09:15 grace cutoff"
          icon={ClockAlert}
        />
        <StatCard
          index={5}
          tone="ocean"
          label="Total Overtime Hours"
          value={`${metrics.totalOvertimeHours} hrs`}
          detail="Current weekly roster period"
          icon={Timer}
        />
      </section>

      {/* Primary Attendance Analytics Row */}
      <section aria-label="Weekly attendance overview" className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Weekly Attendance Overview */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1], delay: 0.08 }}
          className="lg:col-span-7 cb-pane p-6"
        >
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-display font-bold text-[var(--cb-text)]">
                Weekly Attendance Overview
              </h2>
              <p className="text-xs cb-faint mt-0.5">
                Five-day headcount attendance breakdown (Mon Dec 28 – Fri Jan 01)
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
              <BarChart
                data={WEEKLY_ATTENDANCE_SERIES}
                margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
                barSize={28}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--cb-line)" />
                <XAxis
                  dataKey="day"
                  tick={{ fill: 'var(--cb-faint)', fontSize: 12 }}
                  axisLine={{ stroke: 'var(--cb-line)' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: 'var(--cb-faint)', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  allowDecimals={false}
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
                <Bar dataKey="present" name="On Time" stackId="a" fill="var(--cb-c1)" />
                <Bar dataKey="late" name="Late" stackId="a" fill="var(--cb-c2)" />
                <Bar
                  dataKey="leaveOrAbsent"
                  name="Leave / Absent"
                  stackId="a"
                  fill="var(--cb-line-2)"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        {/* Today's Attendance Status Distribution */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1], delay: 0.14 }}
          className="lg:col-span-5 cb-pane p-6 flex flex-col justify-between"
        >
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <h2 className="text-base font-display font-bold text-[var(--cb-text)]">
                Today&apos;s Status Breakdown
              </h2>
              <p className="text-xs cb-faint mt-0.5">
                Live attendance mix ({DEMO_TODAY_DATE})
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('attendance')}
              className="text-xs font-semibold text-[var(--cb-primary-ink)] hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <span>Full Log</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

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
                      <Cell
                        key={entry.name}
                        fill={OVERVIEW_STATUS_COLORS[entry.name] ?? 'var(--cb-muted)'}
                      />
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
                  metrics.totalEmployees > 0
                    ? Math.round((item.value / metrics.totalEmployees) * 100)
                    : 0;
                return (
                  <div
                    key={item.name}
                    className="flex items-center justify-between text-xs py-1 border-b border-[var(--cb-line)] last:border-b-0"
                  >
                    <div className="flex items-center gap-2 cb-muted font-medium">
                      <span
                        className="h-2.5 w-2.5 rounded-xs shrink-0"
                        style={{
                          backgroundColor: OVERVIEW_STATUS_COLORS[item.name] ?? 'var(--cb-muted)',
                        }}
                      />
                      <span>{item.name}</span>
                    </div>
                    <div className="font-mono tabular-nums text-[var(--cb-text)] font-bold">
                      {item.value}{' '}
                      <span className="cb-faint font-normal">({pct}%)</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </motion.div>
      </section>

      {/* Monthly Attendance Trends & Department Distribution */}
      <section
        aria-label="Monthly attendance trends and department distribution"
        className="grid grid-cols-1 lg:grid-cols-12 gap-5"
      >
        {/* Monthly Attendance Trends */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1], delay: 0.18 }}
          className="lg:col-span-7 cb-pane p-6"
        >
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <h2 className="text-base font-display font-bold text-[var(--cb-text)]">
                Monthly Attendance Trends
              </h2>
              <p className="text-xs cb-faint mt-0.5">
                6-month attendance rate consistency (Aug 2026 – Jan 2027)
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="text-xs font-semibold text-[var(--cb-primary-ink)] hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <span>Reports</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={MONTHLY_TREND_SERIES}
                margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="omsMonthlyTrendFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--cb-primary)" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="var(--cb-primary)" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--cb-line)" />
                <XAxis
                  dataKey="month"
                  tick={{ fill: 'var(--cb-faint)', fontSize: 12 }}
                  axisLine={{ stroke: 'var(--cb-line)' }}
                  tickLine={false}
                />
                <YAxis
                  domain={[85, 100]}
                  tickFormatter={(v: number) => `${v}%`}
                  tick={{ fill: 'var(--cb-faint)', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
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
                  name="Attendance Rate"
                  stroke="var(--cb-primary)"
                  strokeWidth={2.5}
                  fill="url(#omsMonthlyTrendFill)"
                  dot={{ r: 4, fill: 'var(--cb-primary)', strokeWidth: 2, stroke: 'var(--cb-surface)' }}
                  activeDot={{ r: 5, fill: 'var(--cb-primary-ink)' }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        {/* Department-wise Employee Distribution */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1], delay: 0.22 }}
          className="lg:col-span-5 cb-pane p-6 flex flex-col justify-between"
        >
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <h2 className="text-base font-display font-bold text-[var(--cb-text)]">
                Department-wise Employee Distribution
              </h2>
              <p className="text-xs cb-faint mt-0.5">
                Active headcount across corporate units ({employees.length} total)
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('employees')}
              className="text-xs font-semibold text-[var(--cb-primary-ink)] hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <span>Directory</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="space-y-3.5 my-auto">
            {departmentDistribution.map((dept, idx) => {
              const barWidth = Math.max(8, Math.round((dept.count / maxDeptCount) * 100));
              return (
                <div key={dept.department} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <span className="font-semibold text-[var(--cb-text)] truncate">
                      {dept.department}
                    </span>
                    <span className="font-mono tabular-nums cb-muted shrink-0">
                      <strong className="text-[var(--cb-text)]">{dept.count}</strong>{' '}
                      <span className="cb-faint">({dept.share}%)</span>
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full cb-well overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${barWidth}%` }}
                      transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1], delay: 0.1 + idx * 0.05 }}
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
        </motion.div>
      </section>

      {/* Operational Lists Row */}
      <section aria-label="Operational activity and executive approvals" className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Recent Attendance Activity */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1], delay: 0.24 }}
          className="xl:col-span-5 cb-pane overflow-hidden flex flex-col"
        >
          <div className="px-6 py-4 border-b border-[var(--cb-line)] flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-display font-bold text-[var(--cb-text)]">
                Recent Attendance Activity
              </h2>
              <p className="text-xs cb-faint mt-0.5">
                Latest check-ins logged for {DEMO_TODAY_DATE}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('attendance')}
              className="text-xs font-semibold text-[var(--cb-primary-ink)] hover:underline whitespace-nowrap shrink-0"
            >
              Manage
            </button>
          </div>

          <div className="divide-y divide-[var(--cb-line)] flex-1">
            {recentActivity.map((record) => (
              <div
                key={record.id}
                className="px-6 py-3 flex items-center justify-between gap-3 cb-row"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar
                    src={record.avatarUrl}
                    name={record.employeeName}
                    initials={record.initials}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-display font-bold text-[var(--cb-text)] truncate">
                      {record.employeeName}
                    </div>
                    <div className="text-xs cb-faint truncate">
                      {record.department} · {record.remarks}
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-xs font-mono tabular-nums text-[var(--cb-text)] font-bold">
                    {record.checkIn}
                  </div>
                  <StatusText status={record.status} />
                </div>
              </div>
            ))}
          </div>
        </motion.div>

        {/* Pending Leave Requests */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1], delay: 0.28 }}
          className="xl:col-span-4 cb-pane overflow-hidden flex flex-col"
        >
          <div className="px-6 py-4 border-b border-[var(--cb-line)] flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-display font-bold text-[var(--cb-text)]">
                Pending Leave Requests
              </h2>
              <p className="text-xs cb-faint mt-0.5">
                {pendingLeaves.length} awaiting executive or HR sign-off
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('leave')}
              className="text-xs font-semibold text-[var(--cb-primary-ink)] hover:underline whitespace-nowrap shrink-0"
            >
              View All
            </button>
          </div>

          <div className="divide-y divide-[var(--cb-line)] flex-1">
            {pendingLeaves.length === 0 ? (
              <div className="px-6 py-10 text-center text-xs cb-faint">
                All pending leave requests have been reviewed for this session.
              </div>
            ) : (
              pendingLeaves.map((req) => (
                <div key={req.id} className="px-6 py-3.5 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-display font-bold text-[var(--cb-text)] truncate">
                        {req.employeeName}
                      </div>
                      <div className="text-xs cb-faint">
                        {req.leaveType} · <span className="font-mono tabular-nums">{req.startDate}</span> ({req.days}d)
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onReviewLeave(req.id, 'Approved')}
                        aria-label={`Approve leave for ${req.employeeName}`}
                        className="h-7 px-2.5 rounded-full text-xs font-semibold inline-flex items-center gap-1 transition-opacity hover:opacity-85"
                        style={{ backgroundColor: 'var(--cb-up-soft)', color: 'var(--cb-up)' }}
                      >
                        <Check className="h-3.5 w-3.5" />
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => onReviewLeave(req.id, 'Declined')}
                        aria-label={`Decline leave for ${req.employeeName}`}
                        className="h-7 w-7 rounded-full cb-well cb-muted hover:text-[var(--cb-down)] text-xs font-semibold inline-flex items-center justify-center transition-colors"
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
        </motion.div>

        {/* Latest Office Announcements */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1], delay: 0.32 }}
          className="xl:col-span-3 cb-pane overflow-hidden flex flex-col"
        >
          <div className="px-6 py-4 border-b border-[var(--cb-line)] flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-display font-bold text-[var(--cb-text)]">
                Latest Office Announcements
              </h2>
              <p className="text-xs cb-faint mt-0.5">Internal bulletins & policies</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('announcements')}
              className="text-xs font-semibold text-[var(--cb-primary-ink)] hover:underline whitespace-nowrap shrink-0"
            >
              Board
            </button>
          </div>

          <div className="divide-y divide-[var(--cb-line)] flex-1">
            {latestAnnouncements.map((ann) => (
              <div key={ann.id} className="px-6 py-3.5 space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <StatusText status={ann.priority} />
                  <span className="font-mono tabular-nums cb-faint">
                    {ann.publishedDate}
                  </span>
                </div>
                <div className="text-sm font-display font-bold text-[var(--cb-text)] leading-snug">
                  {ann.title}
                </div>
                <p className="text-xs cb-muted line-clamp-2">{ann.summary}</p>
              </div>
            ))}
          </div>
        </motion.div>
      </section>
    </div>
  );
};
