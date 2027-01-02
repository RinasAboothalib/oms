import React from 'react';
import type {
  AnnouncementPriority,
  AttendanceStatus,
  EmploymentStatus,
  LeaveStatus,
  PayrollStatus,
} from '../../types/oms';

type AnyStatus =
  | AttendanceStatus
  | EmploymentStatus
  | LeaveStatus
  | PayrollStatus
  | AnnouncementPriority;

const STATUS_COLOR_VAR: Record<AnyStatus, string> = {
  Present: 'var(--cb-up)',
  Absent: 'var(--cb-down)',
  Late: 'var(--cb-warn)',
  'Half Day': 'var(--cb-primary-ink)',
  'On Leave': 'var(--cb-sea)',
  Holiday: 'var(--cb-muted)',
  'Weekly Off': 'var(--cb-faint)',
  Active: 'var(--cb-up)',
  Probation: 'var(--cb-warn)',
  Inactive: 'var(--cb-faint)',
  Pending: 'var(--cb-warn)',
  Approved: 'var(--cb-up)',
  Rejected: 'var(--cb-down)',
  Cancelled: 'var(--cb-faint)',
  Processed: 'var(--cb-up)',
  'Pending Review': 'var(--cb-warn)',
  Draft: 'var(--cb-muted)',
  Urgent: 'var(--cb-down)',
  Important: 'var(--cb-primary-ink)',
  Normal: 'var(--cb-muted)',
};

interface StatusTextProps {
  status: AnyStatus;
}

export const StatusText: React.FC<StatusTextProps> = ({ status }) => {
  return (
    <span
      style={{ color: STATUS_COLOR_VAR[status] ?? 'var(--cb-muted)' }}
      className="inline-block text-xs font-semibold whitespace-nowrap"
    >
      {status}
    </span>
  );
};
