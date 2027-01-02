import type { UserRole } from '../types/oms';

/**
 * Active Cloud Firestore collection paths deployed and enforced by firestore.rules.
 */
export const FIRESTORE_COLLECTIONS = {
  admins: 'admins/{uid}',
  users: 'users/{uid}',
  employees: 'employees/{employeeId}',
  departments: 'departments/{deptId}',
  attendance: 'attendance/{employeeId_date}',
  leaveRequests: 'leaveRequests/{requestId}',
  workingHours: 'workingHours/{logId}',
  payroll: 'payroll/{recordId}',
  announcements: 'announcements/{announcementId}',
  settings: 'settings/company',
  activities: 'activities/{activityId}',
} as const;

export const ROLE_PERMISSION_MATRIX: Array<{
  role: string;
  key: UserRole;
  scope: string;
  capabilities: string;
}> = [
  {
    role: 'Admin (Managing Director / HR)',
    key: 'managing_director',
    scope: 'Company-wide Full Administration',
    capabilities:
      'Employee onboarding & deactivation, attendance register CRUD, leave approvals/rejections, overtime sign-off, payroll management, announcements CRUD, settings, demo initialization',
  },
  {
    role: 'Employee',
    key: 'employee',
    scope: 'Personal Self-Service Portal',
    capabilities:
      'Personal dashboard, own attendance history (read-only), submit/cancel own pending leave requests, own working hours & overtime (read-only), published announcements, permitted profile edits',
  },
];
