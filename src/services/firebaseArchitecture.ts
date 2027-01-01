import type {
  Announcement,
  AttendanceRecord,
  CompanySettings,
  DataModeStatus,
  Employee,
  LeaveRequest,
  PayrollRecord,
  UserRole,
  WorkingHoursLog,
} from '../types/oms';

/**
 * Planned Cloud Firestore collection paths for future database integration.
 * Kept centralized so all UI modules can migrate from local demo state to
 * Firestore listeners without altering component interfaces.
 */
export const FIRESTORE_COLLECTIONS = {
  companyProfile: 'companies/{companyId}',
  employees: 'companies/{companyId}/employees',
  attendance: 'companies/{companyId}/attendance',
  leaveRequests: 'companies/{companyId}/leaveRequests',
  workingHours: 'companies/{companyId}/workingHours',
  payroll: 'companies/{companyId}/payroll',
  announcements: 'companies/{companyId}/announcements',
  settings: 'companies/{companyId}/settings/general',
  auditLogs: 'companies/{companyId}/auditLogs',
} as const;

export interface AuthSessionContract {
  isAuthenticated: boolean;
  provider: 'firebase_auth_pending';
  currentUser: {
    uid: string;
    displayName: string;
    email: string;
    role: UserRole;
  } | null;
}

export interface OMSRepositoryContract {
  getEmployees(): Promise<Employee[]>;
  saveEmployee(employee: Employee): Promise<void>;
  getAttendanceByDate(date: string): Promise<AttendanceRecord[]>;
  updateAttendanceRecord(record: AttendanceRecord): Promise<void>;
  getLeaveRequests(): Promise<LeaveRequest[]>;
  updateLeaveStatus(id: string, status: LeaveRequest['status'], reviewer: string): Promise<void>;
  getWorkingHours(): Promise<WorkingHoursLog[]>;
  getPayrollRecords(payPeriod: string): Promise<PayrollRecord[]>;
  getAnnouncements(): Promise<Announcement[]>;
  getCompanySettings(): Promise<CompanySettings>;
}

export const CURRENT_DATA_MODE: DataModeStatus = {
  mode: 'demo',
  authConnected: false,
  firestoreConnected: false,
  label: 'Demo Preview Dataset',
  description:
    'Displaying realistic fictional records for Northstar Operations Ltd. Edits persist only for this browser session; Firebase Authentication and Cloud Firestore are not connected yet.',
};

export const ROLE_PERMISSION_MATRIX: Array<{
  role: string;
  key: UserRole;
  scope: string;
  capabilities: string;
}> = [
  {
    role: 'Managing Director',
    key: 'managing_director',
    scope: 'Company-wide Executive Read & Approvals',
    capabilities: 'Executive KPIs, headcount oversight, payroll sign-off, policy announcements, all reports',
  },
  {
    role: 'HR Administrator',
    key: 'hr_admin',
    scope: 'Full People & Operations Administration',
    capabilities: 'Employee onboarding, attendance corrections, leave approvals, payroll preparation, settings',
  },
  {
    role: 'Department Lead',
    key: 'department_lead',
    scope: 'Department-Scoped Team Oversight',
    capabilities: 'Team attendance review, leave recommendations, overtime sign-off for direct reports',
  },
  {
    role: 'Employee',
    key: 'employee',
    scope: 'Self-Service Portal',
    capabilities: 'Personal attendance log, leave requests, payslip downloads, company announcements',
  },
];
