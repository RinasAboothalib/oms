export type CorbelPalette = 'ocean' | 'pastel' | 'mono' | 'sage';
export type CorbelTheme = 'light' | 'dark';

export type NavSection =
  | 'overview'
  | 'employees'
  | 'attendance'
  | 'leave'
  | 'working-hours'
  | 'payroll'
  | 'announcements'
  | 'reports'
  | 'settings';

export type Department =
  | 'Executive & Strategy'
  | 'Engineering'
  | 'Product & Design'
  | 'Operations'
  | 'Finance & Legal'
  | 'Human Resources';

export type EmploymentStatus = 'Active' | 'On Leave' | 'Probation' | 'Inactive';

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
  | 'Sick Leave'
  | 'Personal Leave'
  | 'Parental Leave'
  | 'Bereavement';

export type LeaveStatus = 'Pending' | 'Approved' | 'Declined';

export type PayrollStatus = 'Processed' | 'Pending Review' | 'Draft';

export type AnnouncementPriority = 'Urgent' | 'Important' | 'General';

export type AnnouncementCategory = 'Executive' | 'HR & Benefits' | 'Operations' | 'Policy';

export type UserRole = 'managing_director' | 'hr_admin' | 'department_lead' | 'employee';

export interface Employee {
  id: string; // e.g., EMP-1001
  fullName: string;
  department: Department;
  designation: string;
  email: string;
  phone: string;
  location: string;
  employmentStatus: EmploymentStatus;
  employmentType: 'Full-Time' | 'Contract';
  joinDate: string; // YYYY-MM-DD
  managerName: string;
  avatarUrl?: string;
  initials: string;
  baseMonthlySalary: number;
  annualLeaveBalance: number;
  sickLeaveBalance: number;
  workSchedule: string;
  isDemoRecord: true;
}

export interface AttendanceRecord {
  id: string;
  employeeId: string;
  employeeName: string;
  department: Department;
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
  isDemoRecord: true;
}

export interface LeaveRequest {
  id: string;
  employeeId: string;
  employeeName: string;
  department: Department;
  avatarUrl?: string;
  initials: string;
  leaveType: LeaveType;
  startDate: string;
  endDate: string;
  days: number;
  reason: string;
  status: LeaveStatus;
  submittedAt: string;
  reviewedBy?: string;
  isDemoRecord: true;
}

export interface WorkingHoursLog {
  id: string;
  employeeId: string;
  employeeName: string;
  department: Department;
  weekLabel: string;
  scheduledHours: number;
  regularHours: number;
  overtimeHours: number;
  breakMinutesAvg: number;
  overtimeApproved: boolean;
  notes: string;
  isDemoRecord: true;
}

export interface PayrollRecord {
  id: string;
  employeeId: string;
  employeeName: string;
  department: Department;
  designation: string;
  payPeriod: string;
  baseSalary: number;
  overtimePay: number;
  allowances: number;
  deductions: number;
  netPay: number;
  status: PayrollStatus;
  paymentMethod: string;
  isDemoRecord: true;
}

export interface Announcement {
  id: string;
  title: string;
  category: AnnouncementCategory;
  priority: AnnouncementPriority;
  authorName: string;
  authorRole: string;
  publishedDate: string;
  audience: string;
  summary: string;
  body: string;
  pinned: boolean;
  isDemoRecord: true;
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
  lateGraceMinutes: number;
  overtimeMultiplier: number;
  annualLeaveAllowanceDays: number;
  sickLeaveAllowanceDays: number;
  payrollCycleDay: number;
}

export interface DataModeStatus {
  mode: 'demo';
  authConnected: false;
  firestoreConnected: false;
  label: string;
  description: string;
}
