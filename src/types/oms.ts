export type CorbelPalette = 'ocean' | 'pastel' | 'mono' | 'sage';
export type CorbelTheme = 'light' | 'dark';

export type AppRole = 'super_admin' | 'admin' | 'employee';
export type AdminRole = 'super_admin' | 'admin';
export type AdminStatus = 'Active' | 'Inactive';

export function isAdminRole(role: AppRole): boolean {
  return role === 'super_admin' || role === 'admin';
}

export function isSuperAdminRole(role: AppRole): boolean {
  return role === 'super_admin';
}

export type NavSection =
  | 'overview'
  | 'employees'
  | 'attendance'
  | 'leave'
  | 'working-hours'
  | 'payroll'
  | 'announcements'
  | 'reports'
  | 'admin-management'
  | 'profile'
  | 'settings';

export type Department =
  | 'Executive & Strategy'
  | 'Engineering'
  | 'Product & Design'
  | 'Operations'
  | 'Finance & Legal'
  | 'Human Resources';

export type EmploymentStatus = 'Active' | 'On Leave' | 'Probation' | 'Inactive';

export type EmploymentType = 'Full-Time' | 'Contract' | 'Part-Time';

export type AttendanceStatus =
  | 'Present'
  | 'Absent'
  | 'Late'
  | 'Half Day'
  | 'On Leave'
  | 'Holiday'
  | 'Weekly Off';

export type LeaveType =
  | 'Annual Leave'
  | 'Casual Leave'
  | 'Medical Leave'
  | 'Unpaid Leave'
  | 'Other';

export type LeaveStatus = 'Pending' | 'Approved' | 'Rejected' | 'Cancelled';

export type PayrollStatus = 'Processed' | 'Pending Review' | 'Draft';

export type AnnouncementPriority = 'Normal' | 'Important' | 'Urgent';

export type AnnouncementCategory = 'Executive' | 'HR & Benefits' | 'Operations' | 'Policy';

export type UserRole = 'managing_director' | 'hr_admin' | 'department_lead' | 'employee';

export interface UserAccount {
  uid: string;
  email: string;
  displayName: string;
  role: AppRole;
  employeeId: string;
  department?: string;
  status: 'Active' | 'Inactive';
  photoUrl?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Employee {
  id: string; // e.g., EMP-1001
  employeeId: string;
  uid: string; // Firebase Auth UID ('' until linked)
  fullName: string;
  department: Department;
  designation: string;
  email: string;
  phone: string;
  address: string;
  location: string;
  employmentStatus: EmploymentStatus;
  employmentType: EmploymentType;
  joinDate: string; // YYYY-MM-DD
  managerName: string;
  avatarUrl?: string;
  initials: string;
  baseMonthlySalary: number;
  annualLeaveBalance: number;
  sickLeaveBalance: number;
  workSchedule: string;
  role: AppRole;
  isDemo?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface DepartmentRecord {
  id: string;
  name: Department;
  code: string;
  leadName: string;
  description?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface AttendanceRecord {
  id: string; // `${employeeId}_${date}`
  employeeId: string;
  employeeUid: string;
  employeeName: string;
  department: string;
  avatarUrl?: string;
  initials: string;
  date: string; // YYYY-MM-DD
  checkIn: string; // HH:mm or '—'
  checkOut: string; // HH:mm or '—'
  status: AttendanceStatus;
  workingHours: number;
  overtimeHours: number;
  remarks: string;
  lastModifiedBy?: string;
  timezone: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface LeaveRequest {
  id: string;
  employeeId: string;
  employeeUid: string;
  employeeName: string;
  department: string;
  avatarUrl?: string;
  initials: string;
  leaveType: LeaveType;
  startDate: string;
  endDate: string;
  days: number;
  reason: string;
  status: LeaveStatus;
  adminRemarks?: string;
  submittedAt: string;
  reviewedBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface WorkingHoursLog {
  id: string;
  employeeId: string;
  employeeUid: string;
  employeeName: string;
  department: string;
  weekLabel: string;
  periodStart?: string;
  periodEnd?: string;
  scheduledHours: number;
  regularHours: number;
  overtimeHours: number;
  breakMinutesAvg: number;
  overtimeApproved: boolean;
  approvedBy?: string;
  notes: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface PayrollRecord {
  id: string;
  employeeId: string;
  employeeUid: string;
  employeeName: string;
  department: string;
  designation: string;
  payPeriod: string;
  baseSalary: number;
  overtimePay: number;
  allowances: number;
  deductions: number;
  netPay: number;
  status: PayrollStatus;
  paymentMethod: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Announcement {
  id: string;
  title: string;
  category: AnnouncementCategory;
  priority: AnnouncementPriority;
  authorUid: string;
  authorName: string;
  authorRole: string;
  publishedDate: string;
  expiryDate?: string;
  audience: string;
  summary: string;
  body: string;
  pinned: boolean;
  published: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface CompanySettings {
  companyName: string;
  legalEntity: string;
  headquarters: string;
  timezone: string;
  currency: string;
  workweekDays: string;
  standardStartTime: string;
  standardEndTime: string;
  standardDailyHours: number;
  lateGraceMinutes: number;
  overtimeMultiplier: number;
  annualLeaveAllowanceDays: number;
  sickLeaveAllowanceDays: number;
  payrollCycleDay: number;
  demoSeeded?: boolean;
  updatedAt?: string;
  updatedBy?: string;
}

export interface ActivityLog {
  id: string;
  actorUid: string;
  actorName: string;
  action: string;
  module: string;
  targetId: string;
  summary: string;
  createdAt?: string;
}

export interface AdminRecord {
  uid: string;
  email: string;
  displayName: string;
  role: AdminRole;
  status: AdminStatus;
  grantedBy: string;
  lastLoginAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface SecuritySettings {
  bootstrapEmailDisabled: boolean;
  bootstrapEmail?: string;
  migratedAt?: string;
  migratedByUid?: string;
  updatedBy?: string;
  updatedAt?: string;
}

export interface ToastNotice {
  id: string;
  tone: 'success' | 'error' | 'info';
  message: string;
}
