import React, { useMemo, useState } from 'react';
import { MotionConfig } from 'motion/react';
import type {
  Announcement,
  AttendanceRecord,
  CompanySettings,
  CorbelPalette,
  CorbelTheme,
  Employee,
  LeaveRequest,
  NavSection,
  PayrollRecord,
  WorkingHoursLog,
} from './types/oms';
import {
  DEMO_TODAY_DATE,
  INITIAL_ANNOUNCEMENTS,
  INITIAL_ATTENDANCE,
  INITIAL_COMPANY_SETTINGS,
  INITIAL_EMPLOYEES,
  INITIAL_LEAVE_REQUESTS,
  INITIAL_PAYROLL_RECORDS,
  INITIAL_WORKING_HOURS,
} from './data/demoData';
import { Sidebar } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { DataSourceBanner } from './components/common/DataSourceBanner';
import { OverviewModule } from './components/modules/OverviewModule';
import { EmployeesModule } from './components/modules/EmployeesModule';
import { AttendanceModule } from './components/modules/AttendanceModule';
import { LeaveManagementModule } from './components/modules/LeaveManagementModule';
import { WorkingHoursModule } from './components/modules/WorkingHoursModule';
import { PayrollModule } from './components/modules/PayrollModule';
import { AnnouncementsModule } from './components/modules/AnnouncementsModule';
import { ReportsModule } from './components/modules/ReportsModule';
import { SettingsModule } from './components/modules/SettingsModule';

const SECTION_HEADINGS: Record<NavSection, { title: string; subtitle: string }> = {
  overview: {
    title: 'Executive Overview',
    subtitle: `Workforce attendance, leave approvals, and daily operations · ${DEMO_TODAY_DATE}`,
  },
  employees: {
    title: 'Employee Directory',
    subtitle: 'Manage corporate personnel profiles, departments, and status',
  },
  attendance: {
    title: 'Attendance Register',
    subtitle: 'Daily check-in/out logs, status adjustments, and shift remarks',
  },
  leave: {
    title: 'Leave Management',
    subtitle: 'Review time-off applications, approvals, and team coverage',
  },
  'working-hours': {
    title: 'Working Hours & Overtime',
    subtitle: 'Weekly hours distribution and overtime authorization logs',
  },
  payroll: {
    title: 'Salary & Payroll',
    subtitle: 'Monthly compensation register, allowances, deductions, and payslips',
  },
  announcements: {
    title: 'Company Announcements',
    subtitle: 'Internal executive bulletins, policy notices, and pinned updates',
  },
  reports: {
    title: 'Analytics & Reports',
    subtitle: 'Workforce attendance trends and client-side CSV exports',
  },
  settings: {
    title: 'System Settings',
    subtitle: 'Appearance theme, workweek policies, and Firebase architecture readiness',
  },
};

export function App() {
  const [activeSection, setActiveSection] = useState<NavSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarExpanded, setSidebarExpanded] = useState(false);

  // Corbel theme & palette state (default Mono + Light)
  const [theme, setTheme] = useState<CorbelTheme>('light');
  const [palette, setPalette] = useState<CorbelPalette>('mono');

  // Session-scoped demo state (cleanly separated from future Firestore listeners)
  const [employees, setEmployees] = useState<Employee[]>(INITIAL_EMPLOYEES);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>(INITIAL_ATTENDANCE);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>(INITIAL_LEAVE_REQUESTS);
  const [workingHours, setWorkingHours] = useState<WorkingHoursLog[]>(INITIAL_WORKING_HOURS);
  const [payrollRecords, setPayrollRecords] = useState<PayrollRecord[]>(INITIAL_PAYROLL_RECORDS);
  const [announcements, setAnnouncements] = useState<Announcement[]>(INITIAL_ANNOUNCEMENTS);
  const [companySettings, setCompanySettings] = useState<CompanySettings>(INITIAL_COMPANY_SETTINGS);

  const pendingLeaveCount = useMemo(
    () => leaveRequests.filter((req) => req.status === 'Pending').length,
    [leaveRequests]
  );

  const handleAddEmployee = (newEmployee: Employee) => {
    setEmployees((prev) => [newEmployee, ...prev]);

    // Keep today's attendance roster synchronized with newly added demo employee
    const defaultAttendance: AttendanceRecord = {
      id: `ATT-${DEMO_TODAY_DATE}-${newEmployee.id}`,
      employeeId: newEmployee.id,
      employeeName: newEmployee.fullName,
      department: newEmployee.department,
      avatarUrl: newEmployee.avatarUrl,
      initials: newEmployee.initials,
      date: DEMO_TODAY_DATE,
      checkIn: newEmployee.employmentStatus === 'On Leave' ? '—' : '08:55',
      checkOut: newEmployee.employmentStatus === 'On Leave' ? '—' : '18:00',
      status: newEmployee.employmentStatus === 'On Leave' ? 'On Leave' : 'Present',
      workingHours: newEmployee.employmentStatus === 'On Leave' ? 0 : 8.1,
      overtimeHours: 0,
      remarks: 'Added in current demo session',
      isDemoRecord: true,
    };
    setAttendance((prev) => [defaultAttendance, ...prev]);
  };

  const handleUpdateAttendance = (updated: AttendanceRecord) => {
    setAttendance((prev) => prev.map((rec) => (rec.id === updated.id ? updated : rec)));
  };

  const handleReviewLeave = (id: string, status: 'Approved' | 'Declined') => {
    setLeaveRequests((prev) =>
      prev.map((req) =>
        req.id === id
          ? { ...req, status, reviewedBy: 'Vikram Menon (Demo Session)' }
          : req
      )
    );
  };

  const handleAddLeaveRequest = (request: LeaveRequest) => {
    setLeaveRequests((prev) => [request, ...prev]);
  };

  const handleToggleOvertimeApproval = (id: string) => {
    setWorkingHours((prev) =>
      prev.map((log) =>
        log.id === id ? { ...log, overtimeApproved: !log.overtimeApproved } : log
      )
    );
  };

  const handleApprovePayrollRecord = (id: string) => {
    setPayrollRecords((prev) =>
      prev.map((rec) => (rec.id === id ? { ...rec, status: 'Processed' } : rec))
    );
  };

  const handlePublishAnnouncement = (announcement: Announcement) => {
    setAnnouncements((prev) => [announcement, ...prev]);
  };

  const handleTogglePinAnnouncement = (id: string) => {
    setAnnouncements((prev) =>
      prev.map((item) => (item.id === id ? { ...item, pinned: !item.pinned } : item))
    );
  };

  const heading = SECTION_HEADINGS[activeSection];

  return (
    <MotionConfig reducedMotion="user">
      <div
        data-theme={theme}
        data-palette={palette}
        className="cb relative isolate min-h-screen w-full overflow-x-clip flex flex-col"
      >
        {/* Corbel Ambient Mesh Background */}
        <div
          className="cb-mesh pointer-events-none fixed inset-0 -z-10 overflow-hidden"
          aria-hidden="true"
        >
          <i />
          <i />
          <i />
        </div>

        <Sidebar
          activeSection={activeSection}
          onSelectSection={setActiveSection}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
          onOpenMobile={() => setMobileMenuOpen(true)}
          pendingLeaveCount={pendingLeaveCount}
          onExpandedChange={setSidebarExpanded}
        />

        <div
          className={`flex-1 flex flex-col min-w-0 transition-[padding-left] duration-[280ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
            sidebarExpanded ? 'lg:pl-[276px]' : 'lg:pl-[96px]'
          }`}
        >
          <TopBar
            activeSection={activeSection}
            onQuickNavigate={setActiveSection}
            companyName={companySettings.companyName}
            pendingLeaveCount={pendingLeaveCount}
          />

          <main className="flex-1 px-4 sm:px-6 lg:pl-0 lg:pr-7 pb-24 lg:pb-10 pt-2 max-w-[1600px] w-full mx-auto space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pt-1">
            <div>
              <h1 className="text-2xl sm:text-[28px] font-display font-bold tracking-[-0.025em] text-[var(--cb-text)] leading-tight">
                {heading.title}
              </h1>
              <p className="text-xs sm:text-sm cb-muted mt-0.5">{heading.subtitle}</p>
            </div>
          </div>

          <DataSourceBanner onOpenArchitecture={() => setActiveSection('settings')} />

          {activeSection === 'overview' && (
            <OverviewModule
              employees={employees}
              attendance={attendance}
              leaveRequests={leaveRequests}
              workingHours={workingHours}
              announcements={announcements}
              onNavigate={setActiveSection}
              onReviewLeave={handleReviewLeave}
            />
          )}

          {activeSection === 'employees' && (
            <EmployeesModule
              employees={employees}
              attendance={attendance}
              onAddEmployee={handleAddEmployee}
            />
          )}

          {activeSection === 'attendance' && (
            <AttendanceModule
              attendance={attendance}
              onUpdateAttendance={handleUpdateAttendance}
            />
          )}

          {activeSection === 'leave' && (
            <LeaveManagementModule
              leaveRequests={leaveRequests}
              employees={employees}
              onReviewLeave={handleReviewLeave}
              onAddLeaveRequest={handleAddLeaveRequest}
            />
          )}

          {activeSection === 'working-hours' && (
            <WorkingHoursModule
              workingHours={workingHours}
              onToggleOvertimeApproval={handleToggleOvertimeApproval}
            />
          )}

          {activeSection === 'payroll' && (
            <PayrollModule
              payrollRecords={payrollRecords}
              onApprovePayrollRecord={handleApprovePayrollRecord}
            />
          )}

          {activeSection === 'announcements' && (
            <AnnouncementsModule
              announcements={announcements}
              onPublishAnnouncement={handlePublishAnnouncement}
              onTogglePin={handleTogglePinAnnouncement}
            />
          )}

          {activeSection === 'reports' && (
            <ReportsModule
              employees={employees}
              attendance={attendance}
              leaveRequests={leaveRequests}
              payrollRecords={payrollRecords}
            />
          )}

          {activeSection === 'settings' && (
            <SettingsModule
              settings={companySettings}
              onUpdateSettings={setCompanySettings}
              theme={theme}
              palette={palette}
              onChangeTheme={setTheme}
              onChangePalette={setPalette}
            />
          )}
          </main>
        </div>
      </div>
    </MotionConfig>
  );
}

export default App;
