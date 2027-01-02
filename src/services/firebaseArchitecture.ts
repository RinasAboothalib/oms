import type { AppRole } from '../types/oms';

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
  securitySettings: 'settings/security',
  activities: 'activities/{activityId}',
} as const;

export const ROLE_PERMISSION_MATRIX: Array<{
  role: string;
  key: AppRole;
  scope: string;
  capabilities: string;
}> = [
  {
    role: 'Super Admin',
    key: 'super_admin',
    scope: 'Full Platform & Admin Governance',
    capabilities:
      'Add, deactivate, reactivate, and remove Admin accounts; promote/demote roles; bootstrap migration control; system settings; plus all Admin operational permissions',
  },
  {
    role: 'Admin',
    key: 'admin',
    scope: 'Company Operations Management',
    capabilities:
      'Employee onboarding & directory updates, attendance register CRUD, leave approvals/rejections, working hours & overtime sign-off, payroll management, announcements CRUD, reports',
  },
  {
    role: 'Employee',
    key: 'employee',
    scope: 'Personal Self-Service Portal',
    capabilities:
      'Personal dashboard, own attendance history (read-only), submit/cancel own pending leave requests, own working hours & overtime (read-only), published announcements, permitted profile edits',
  },
];
