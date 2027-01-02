import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  OperationType,
  db,
  handleFirestoreError,
} from './firebase';
import { DEFAULT_COMPANY_SETTINGS, buildDemoSeedPayload } from './seedData';
import type {
  ActivityLog,
  Announcement,
  AppRole,
  AttendanceRecord,
  CompanySettings,
  DepartmentRecord,
  Employee,
  LeaveRequest,
  PayrollRecord,
  UserAccount,
  WorkingHoursLog,
} from '../types/oms';
import { makeInitials } from '../utils/dateTime';

function tsToIso(val: unknown): string | undefined {
  if (!val) return undefined;
  if (typeof val === 'string') return val;
  if (typeof (val as Timestamp).toDate === 'function') {
    return (val as Timestamp).toDate().toISOString();
  }
  return undefined;
}

function clampStr(val: string | undefined, maxLen: number): string {
  return (val ?? '').trim().slice(0, maxLen);
}

function cleanId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 96);
}

function sanitizeHttpUrl(val: string | undefined, maxLen = 500): string {
  const trimmed = (val ?? '').trim();
  if (!trimmed || trimmed.length > maxLen) return '';
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? trimmed : '';
  } catch {
    return '';
  }
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Partial<T> {
  const out: Partial<T> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      (out as Record<string, unknown>)[k] = v;
    }
  }
  return out;
}

export interface ResolvedSession {
  role: AppRole;
  userAccount: UserAccount;
  employee: Employee | null;
}

/**
 * Resolves the signed-in Firebase Auth user's real role from Firestore.
 * - Bootstrapped admin email (verified!) claims `/admins/{uid}` once automatically.
 * - Non-admins NEVER obtain Admin privileges from frontend state.
 * - Pre-created employee profiles are safely bound to the user's UID on verified email match.
 */
export async function resolveUserSession(user: User): Promise<ResolvedSession> {
  const uid = user.uid;
  const email = (user.email ?? '').trim().toLowerCase();
  const emailVerified = user.emailVerified;
  const displayName = clampStr(user.displayName || email.split('@')[0] || 'User', 120);

  let isAdmin = false;

  // 1. Check existing admin marker
  try {
    const adminSnap = await getDoc(doc(db, 'admins', uid));
    if (adminSnap.exists()) {
      isAdmin = true;
    } else if (emailVerified && email === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()) {
      // Claim bootstrapped admin marker
      await setDoc(doc(db, 'admins', uid), {
        uid,
        email,
        grantedBy: 'bootstrap-system',
        createdAt: serverTimestamp(),
      });
      isAdmin = true;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `admins/${uid}`);
  }

  // 2. Find matching employee record (by uid first, then by verified email)
  let employee: Employee | null = null;
  try {
    const byUidQ = query(
      collection(db, 'employees'),
      where('uid', '==', uid),
      limit(1)
    );
    const byUidSnap = await getDocs(byUidQ);
    if (!byUidSnap.empty) {
      const d = byUidSnap.docs[0];
      employee = { ...(d.data() as Employee), id: d.id, createdAt: tsToIso(d.data().createdAt), updatedAt: tsToIso(d.data().updatedAt) };
    } else if (emailVerified && email) {
      const byEmailQ = query(
        collection(db, 'employees'),
        where('email', '==', email),
        limit(1)
      );
      const byEmailSnap = await getDocs(byEmailQ);
      if (!byEmailSnap.empty) {
        const d = byEmailSnap.docs[0];
        const data = d.data() as Employee;
        if (!data.uid) {
          // Bind UID securely (allowed by Tier 2b rule)
          await updateDoc(doc(db, 'employees', d.id), {
            uid,
            updatedAt: serverTimestamp(),
          });
          employee = { ...data, id: d.id, uid, createdAt: tsToIso(data.createdAt), updatedAt: new Date().toISOString() };
        } else if (data.uid === uid) {
          employee = { ...data, id: d.id, createdAt: tsToIso(data.createdAt), updatedAt: tsToIso(data.updatedAt) };
        }
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'employees');
  }

  const role: AppRole = isAdmin ? 'admin' : 'employee';

  // 3. Upsert /users/{uid} record
  const userRef = doc(db, 'users', uid);
  let userAccount: UserAccount;
  try {
    const existingSnap = await getDoc(userRef);
    if (!existingSnap.exists()) {
      const newAccount: Record<string, unknown> = stripUndefined({
        uid,
        email,
        displayName: employee?.fullName || displayName,
        role,
        employeeId: employee?.employeeId ?? '',
        department: employee?.department ?? '',
        status: 'Active',
        photoUrl: sanitizeHttpUrl(user.photoURL ?? undefined, 500),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await setDoc(userRef, newAccount);
      userAccount = {
        uid,
        email,
        displayName: (employee?.fullName || displayName),
        role,
        employeeId: employee?.employeeId ?? '',
        department: employee?.department,
        status: 'Active',
        photoUrl: sanitizeHttpUrl(user.photoURL ?? undefined, 500) || undefined,
      };
    } else {
      const existing = existingSnap.data() as UserAccount;
      // Preserve admin role if user has marker; never let non-admin escalate
      const updates: Record<string, unknown> = {
        displayName: employee?.fullName || existing.displayName || displayName,
        employeeId: employee?.employeeId ?? existing.employeeId ?? '',
        department: employee?.department ?? existing.department ?? '',
        photoUrl: sanitizeHttpUrl(user.photoURL || existing.photoUrl || undefined, 500),
        updatedAt: serverTimestamp(),
      };
      if (isAdmin && existing.role !== 'admin') {
        updates.role = 'admin';
      }
      await updateDoc(userRef, updates);
      userAccount = {
        ...existing,
        ...updates,
        role: isAdmin ? 'admin' : existing.role,
        createdAt: tsToIso(existing.createdAt),
        updatedAt: new Date().toISOString(),
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }

  return { role, userAccount, employee };
}

export interface WorkspaceSnapshot {
  employees: Employee[];
  departments: DepartmentRecord[];
  attendance: AttendanceRecord[];
  leaveRequests: LeaveRequest[];
  workingHours: WorkingHoursLog[];
  payrollRecords: PayrollRecord[];
  announcements: Announcement[];
  activities: ActivityLog[];
  settings: CompanySettings;
}

/**
 * Loads all OMS data scoped strictly by authenticated role.
 * Matches Firestore Security Rules so unauthorized reads never fire.
 */
export async function loadWorkspaceData(
  role: AppRole,
  uid: string
): Promise<WorkspaceSnapshot> {
  const isAdmin = role === 'admin';

  // Settings (readable by all signed-in users)
  let settings: CompanySettings = DEFAULT_COMPANY_SETTINGS;
  try {
    const sSnap = await getDoc(doc(db, 'settings', 'company'));
    if (sSnap.exists()) {
      const raw = sSnap.data();
      settings = {
        ...DEFAULT_COMPANY_SETTINGS,
        ...(raw as Partial<CompanySettings>),
        updatedAt: tsToIso(raw.updatedAt),
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'settings/company');
  }

  // Departments
  let departments: DepartmentRecord[] = [];
  try {
    const dSnap = await getDocs(query(collection(db, 'departments'), limit(50)));
    departments = dSnap.docs.map((d) => ({
      ...(d.data() as DepartmentRecord),
      id: d.id,
      createdAt: tsToIso(d.data().createdAt),
      updatedAt: tsToIso(d.data().updatedAt),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'departments');
  }

  // Employees
  let employees: Employee[] = [];
  try {
    const eq = isAdmin
      ? query(collection(db, 'employees'), limit(150))
      : query(collection(db, 'employees'), where('uid', '==', uid), limit(1));
    const eSnap = await getDocs(eq);
    employees = eSnap.docs
      .map((d) => ({
        ...(d.data() as Employee),
        id: d.id,
        createdAt: tsToIso(d.data().createdAt),
        updatedAt: tsToIso(d.data().updatedAt),
      }))
      .sort((a, b) => a.employeeId.localeCompare(b.employeeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'employees');
  }

  // Attendance
  let attendance: AttendanceRecord[] = [];
  try {
    const aq = isAdmin
      ? query(collection(db, 'attendance'), limit(500))
      : query(collection(db, 'attendance'), where('employeeUid', '==', uid), limit(150));
    const aSnap = await getDocs(aq);
    attendance = aSnap.docs
      .map((d) => ({
        ...(d.data() as AttendanceRecord),
        id: d.id,
        createdAt: tsToIso(d.data().createdAt),
        updatedAt: tsToIso(d.data().updatedAt),
      }))
      .sort((a, b) => b.date.localeCompare(a.date) || a.employeeId.localeCompare(b.employeeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'attendance');
  }

  // Leave requests
  let leaveRequests: LeaveRequest[] = [];
  try {
    const lq = isAdmin
      ? query(collection(db, 'leaveRequests'), limit(200))
      : query(collection(db, 'leaveRequests'), where('employeeUid', '==', uid), limit(100));
    const lSnap = await getDocs(lq);
    leaveRequests = lSnap.docs
      .map((d) => ({
        ...(d.data() as LeaveRequest),
        id: d.id,
        createdAt: tsToIso(d.data().createdAt),
        updatedAt: tsToIso(d.data().updatedAt),
      }))
      .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt) || b.id.localeCompare(a.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'leaveRequests');
  }

  // Working hours
  let workingHours: WorkingHoursLog[] = [];
  try {
    const wq = isAdmin
      ? query(collection(db, 'workingHours'), limit(200))
      : query(collection(db, 'workingHours'), where('employeeUid', '==', uid), limit(100));
    const wSnap = await getDocs(wq);
    workingHours = wSnap.docs
      .map((d) => ({
        ...(d.data() as WorkingHoursLog),
        id: d.id,
        createdAt: tsToIso(d.data().createdAt),
        updatedAt: tsToIso(d.data().updatedAt),
      }))
      .sort((a, b) => (b.periodStart ?? '').localeCompare(a.periodStart ?? ''));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'workingHours');
  }

  // Payroll
  let payrollRecords: PayrollRecord[] = [];
  try {
    const pq = isAdmin
      ? query(collection(db, 'payroll'), limit(200))
      : query(collection(db, 'payroll'), where('employeeUid', '==', uid), limit(50));
    const pSnap = await getDocs(pq);
    payrollRecords = pSnap.docs
      .map((d) => ({
        ...(d.data() as PayrollRecord),
        id: d.id,
        createdAt: tsToIso(d.data().createdAt),
        updatedAt: tsToIso(d.data().updatedAt),
      }))
      .sort((a, b) => b.payPeriod.localeCompare(a.payPeriod));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'payroll');
  }

  // Announcements
  let announcements: Announcement[] = [];
  try {
    const anq = isAdmin
      ? query(collection(db, 'announcements'), limit(100))
      : query(collection(db, 'announcements'), where('published', '==', true), limit(50));
    const anSnap = await getDocs(anq);
    announcements = anSnap.docs
      .map((d) => ({
        ...(d.data() as Announcement),
        id: d.id,
        createdAt: tsToIso(d.data().createdAt),
        updatedAt: tsToIso(d.data().updatedAt),
      }))
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return Number(b.pinned) - Number(a.pinned);
        return b.publishedDate.localeCompare(a.publishedDate);
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'announcements');
  }

  // Recent Activity Log (Admin only)
  let activities: ActivityLog[] = [];
  if (isAdmin) {
    try {
      const actSnap = await getDocs(query(collection(db, 'activities'), limit(40)));
      activities = actSnap.docs
        .map((d) => ({
          ...(d.data() as ActivityLog),
          id: d.id,
          createdAt: tsToIso(d.data().createdAt),
        }))
        .sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'activities');
    }
  }

  return {
    employees,
    departments,
    attendance,
    leaveRequests,
    workingHours,
    payrollRecords,
    announcements,
    activities,
    settings,
  };
}

export async function logActivity(
  actorUid: string,
  actorName: string,
  action: string,
  module: string,
  targetId: string,
  summary: string
): Promise<void> {
  const id = cleanId(`ACT-${Date.now()}-${Math.floor(Math.random() * 1000)}`);
  try {
    await setDoc(doc(db, 'activities', id), {
      id,
      actorUid: clampStr(actorUid, 128),
      actorName: clampStr(actorName, 120),
      action: clampStr(action, 80),
      module: clampStr(module, 40),
      targetId: clampStr(targetId, 96),
      summary: clampStr(summary, 300),
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal audit logging failure shouldn't block primary mutation
  }
}

// ---------------------------------------------------------------------------
// Employee Mutations
// ---------------------------------------------------------------------------
export async function createEmployeeRecord(
  emp: Employee,
  actorUid: string,
  actorName: string
): Promise<void> {
  const id = cleanId(emp.employeeId);
  const payload = stripUndefined({
    id,
    employeeId: id,
    uid: clampStr(emp.uid, 128),
    fullName: clampStr(emp.fullName, 120),
    email: clampStr(emp.email.toLowerCase(), 160),
    phone: clampStr(emp.phone, 40),
    address: clampStr(emp.address, 280),
    department: emp.department,
    designation: clampStr(emp.designation, 120),
    location: clampStr(emp.location, 120),
    employmentStatus: emp.employmentStatus,
    employmentType: emp.employmentType,
    joinDate: emp.joinDate,
    managerName: clampStr(emp.managerName, 120),
    avatarUrl: sanitizeHttpUrl(emp.avatarUrl, 500),
    initials: clampStr(emp.initials || makeInitials(emp.fullName), 4),
    baseMonthlySalary: Math.max(0, Number(emp.baseMonthlySalary) || 0),
    annualLeaveBalance: Math.max(0, Number(emp.annualLeaveBalance) || 14),
    sickLeaveBalance: Math.max(0, Number(emp.sickLeaveBalance) || 7),
    workSchedule: clampStr(emp.workSchedule, 80),
    role: emp.role,
    isDemo: emp.isDemo ?? false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  try {
    await setDoc(doc(db, 'employees', id), payload);
    await logActivity(actorUid, actorName, 'CREATE_EMPLOYEE', 'Employees', id, `Added employee ${emp.fullName} (${id})`);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `employees/${id}`);
  }
}

export async function updateEmployeeRecord(
  emp: Employee,
  actorUid: string,
  actorName: string
): Promise<void> {
  const id = cleanId(emp.employeeId);
  const updates = stripUndefined({
    uid: clampStr(emp.uid, 128),
    fullName: clampStr(emp.fullName, 120),
    email: clampStr(emp.email.toLowerCase(), 160),
    phone: clampStr(emp.phone, 40),
    address: clampStr(emp.address, 280),
    department: emp.department,
    designation: clampStr(emp.designation, 120),
    location: clampStr(emp.location, 120),
    employmentStatus: emp.employmentStatus,
    employmentType: emp.employmentType,
    joinDate: emp.joinDate,
    managerName: clampStr(emp.managerName, 120),
    avatarUrl: sanitizeHttpUrl(emp.avatarUrl, 500),
    initials: clampStr(emp.initials || makeInitials(emp.fullName), 4),
    baseMonthlySalary: Math.max(0, Number(emp.baseMonthlySalary) || 0),
    annualLeaveBalance: Math.max(0, Number(emp.annualLeaveBalance) || 0),
    sickLeaveBalance: Math.max(0, Number(emp.sickLeaveBalance) || 0),
    workSchedule: clampStr(emp.workSchedule, 80),
    role: emp.role,
    updatedAt: serverTimestamp(),
  });
  try {
    await updateDoc(doc(db, 'employees', id), updates);
    await logActivity(actorUid, actorName, 'UPDATE_EMPLOYEE', 'Employees', id, `Updated profile for ${emp.fullName} (${emp.employmentStatus})`);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `employees/${id}`);
  }
}

export async function updateOwnProfileFields(
  employeeId: string,
  fields: { phone: string; address: string; avatarUrl?: string }
): Promise<void> {
  const id = cleanId(employeeId);
  const updates: Record<string, unknown> = {
    phone: clampStr(fields.phone, 40),
    address: clampStr(fields.address, 280),
    updatedAt: serverTimestamp(),
  };
  if (fields.avatarUrl !== undefined) {
    updates.avatarUrl = sanitizeHttpUrl(fields.avatarUrl, 500);
  }
  try {
    await updateDoc(doc(db, 'employees', id), updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `employees/${id}`);
  }
}

// ---------------------------------------------------------------------------
// Attendance Mutations (Admin only; deterministic ID prevents duplicates)
// ---------------------------------------------------------------------------
export async function upsertAttendanceRecord(
  record: AttendanceRecord,
  isNew: boolean,
  actorUid: string,
  actorName: string
): Promise<void> {
  const recordId = cleanId(`${record.employeeId}_${record.date}`);
  try {
    if (isNew) {
      await setDoc(doc(db, 'attendance', recordId), stripUndefined({
        id: recordId,
        employeeId: cleanId(record.employeeId),
        employeeUid: clampStr(record.employeeUid, 128),
        employeeName: clampStr(record.employeeName, 120),
        department: clampStr(record.department, 80),
        avatarUrl: record.avatarUrl ? clampStr(record.avatarUrl, 500) : '',
        initials: clampStr(record.initials, 4),
        date: record.date,
        checkIn: clampStr(record.checkIn, 16),
        checkOut: clampStr(record.checkOut, 16),
        status: record.status,
        workingHours: Math.max(0, Math.min(24, Number(record.workingHours) || 0)),
        overtimeHours: Math.max(0, Math.min(24, Number(record.overtimeHours) || 0)),
        remarks: clampStr(record.remarks, 400),
        lastModifiedBy: clampStr(actorName, 120),
        timezone: clampStr(record.timezone || 'Asia/Colombo', 40),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }));
    } else {
      await updateDoc(doc(db, 'attendance', recordId), stripUndefined({
        employeeUid: clampStr(record.employeeUid, 128),
        employeeName: clampStr(record.employeeName, 120),
        department: clampStr(record.department, 80),
        checkIn: clampStr(record.checkIn, 16),
        checkOut: clampStr(record.checkOut, 16),
        status: record.status,
        workingHours: Math.max(0, Math.min(24, Number(record.workingHours) || 0)),
        overtimeHours: Math.max(0, Math.min(24, Number(record.overtimeHours) || 0)),
        remarks: clampStr(record.remarks, 400),
        lastModifiedBy: clampStr(actorName, 120),
        updatedAt: serverTimestamp(),
      }));
    }
    await logActivity(
      actorUid,
      actorName,
      isNew ? 'MARK_ATTENDANCE' : 'EDIT_ATTENDANCE',
      'Attendance',
      recordId,
      `${record.employeeName} marked ${record.status} for ${record.date}`
    );
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, `attendance/${recordId}`);
  }
}

// ---------------------------------------------------------------------------
// Leave Request Mutations
// ---------------------------------------------------------------------------
export async function createLeaveRequestDoc(
  req: LeaveRequest,
  actorUid: string,
  actorName: string
): Promise<void> {
  const id = cleanId(req.id);
  const payload = stripUndefined({
    id,
    employeeId: cleanId(req.employeeId),
    employeeUid: clampStr(req.employeeUid, 128),
    employeeName: clampStr(req.employeeName, 120),
    department: clampStr(req.department, 80),
    avatarUrl: req.avatarUrl ? clampStr(req.avatarUrl, 500) : '',
    initials: clampStr(req.initials, 4),
    leaveType: req.leaveType,
    startDate: req.startDate,
    endDate: req.endDate,
    days: Math.max(1, Number(req.days) || 1),
    reason: clampStr(req.reason, 600),
    status: 'Pending',
    submittedAt: req.submittedAt,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  try {
    await setDoc(doc(db, 'leaveRequests', id), payload);
    await logActivity(actorUid, actorName, 'SUBMIT_LEAVE', 'Leave', id, `${req.employeeName} requested ${req.days}d ${req.leaveType}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `leaveRequests/${id}`);
  }
}

export async function reviewLeaveRequestDoc(
  id: string,
  status: 'Approved' | 'Rejected',
  reviewerName: string,
  adminRemarks: string,
  actorUid: string
): Promise<void> {
  const clean = cleanId(id);
  try {
    await updateDoc(doc(db, 'leaveRequests', clean), {
      status,
      reviewedBy: clampStr(reviewerName, 120),
      adminRemarks: clampStr(adminRemarks, 400),
      updatedAt: serverTimestamp(),
    });
    await logActivity(actorUid, reviewerName, `${status.toUpperCase()}_LEAVE`, 'Leave', clean, `${status} leave request ${clean}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `leaveRequests/${clean}`);
  }
}

export async function cancelLeaveRequestDoc(id: string): Promise<void> {
  const clean = cleanId(id);
  try {
    await updateDoc(doc(db, 'leaveRequests', clean), {
      status: 'Cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `leaveRequests/${clean}`);
  }
}

// ---------------------------------------------------------------------------
// Working Hours Mutations (Admin only)
// ---------------------------------------------------------------------------
export async function saveWorkingHoursLog(
  log: WorkingHoursLog,
  isNew: boolean,
  actorUid: string,
  actorName: string
): Promise<void> {
  const id = cleanId(log.id);
  try {
    if (isNew) {
      await setDoc(doc(db, 'workingHours', id), stripUndefined({
        id,
        employeeId: cleanId(log.employeeId),
        employeeUid: clampStr(log.employeeUid, 128),
        employeeName: clampStr(log.employeeName, 120),
        department: clampStr(log.department, 80),
        weekLabel: clampStr(log.weekLabel, 80),
        periodStart: log.periodStart ? clampStr(log.periodStart, 10) : '',
        periodEnd: log.periodEnd ? clampStr(log.periodEnd, 10) : '',
        scheduledHours: Math.max(0, Math.min(200, Number(log.scheduledHours) || 0)),
        regularHours: Math.max(0, Math.min(200, Number(log.regularHours) || 0)),
        overtimeHours: Math.max(0, Math.min(200, Number(log.overtimeHours) || 0)),
        breakMinutesAvg: Math.max(0, Math.min(240, Number(log.breakMinutesAvg) || 0)),
        overtimeApproved: Boolean(log.overtimeApproved),
        approvedBy: log.approvedBy ? clampStr(log.approvedBy, 120) : '',
        notes: clampStr(log.notes, 400),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }));
    } else {
      await updateDoc(doc(db, 'workingHours', id), stripUndefined({
        regularHours: Math.max(0, Number(log.regularHours) || 0),
        overtimeHours: Math.max(0, Number(log.overtimeHours) || 0),
        overtimeApproved: Boolean(log.overtimeApproved),
        approvedBy: log.overtimeApproved ? clampStr(actorName, 120) : '',
        notes: clampStr(log.notes, 400),
        updatedAt: serverTimestamp(),
      }));
    }
    await logActivity(
      actorUid,
      actorName,
      log.overtimeApproved ? 'APPROVE_OT' : 'UPDATE_HOURS',
      'Working Hours',
      id,
      `Updated working hours for ${log.employeeName}`
    );
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, `workingHours/${id}`);
  }
}

// ---------------------------------------------------------------------------
// Payroll Mutations (Admin only)
// ---------------------------------------------------------------------------
export async function updatePayrollStatusDoc(
  id: string,
  status: PayrollRecord['status'],
  actorUid: string,
  actorName: string
): Promise<void> {
  const clean = cleanId(id);
  try {
    await updateDoc(doc(db, 'payroll', clean), {
      status,
      updatedAt: serverTimestamp(),
    });
    await logActivity(actorUid, actorName, 'UPDATE_PAYROLL', 'Payroll', clean, `Marked payroll ${clean} as ${status}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `payroll/${clean}`);
  }
}

export async function markEmployeesPresentBatch(
  date: string,
  unmarkedEmployees: Employee[],
  standardStartTime: string,
  actorUid: string,
  actorName: string
): Promise<number> {
  if (unmarkedEmployees.length === 0) return 0;
  const batch = writeBatch(db);
  for (const emp of unmarkedEmployees) {
    const recordId = cleanId(`${emp.employeeId}_${date}`);
    batch.set(doc(db, 'attendance', recordId), stripUndefined({
      id: recordId,
      employeeId: cleanId(emp.employeeId),
      employeeUid: clampStr(emp.uid, 128),
      employeeName: clampStr(emp.fullName, 120),
      department: clampStr(emp.department, 80),
      avatarUrl: sanitizeHttpUrl(emp.avatarUrl, 500),
      initials: clampStr(emp.initials || makeInitials(emp.fullName), 4),
      date,
      checkIn: clampStr(standardStartTime || '09:00', 16),
      checkOut: '—',
      status: 'Present',
      workingHours: 0,
      overtimeHours: 0,
      remarks: 'Bulk marked present (awaiting check-out)',
      lastModifiedBy: clampStr(actorName, 120),
      timezone: 'Asia/Colombo',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }));
  }
  try {
    await batch.commit();
    await logActivity(actorUid, actorName, 'BULK_ATTENDANCE', 'Attendance', date, `Marked ${unmarkedEmployees.length} employees present for ${date}`);
    return unmarkedEmployees.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `batch:attendance:${date}`);
  }
}

export async function syncWorkingHoursFromAttendance(
  monthPrefix: string,
  employees: Employee[],
  attendance: AttendanceRecord[],
  existingLogs: WorkingHoursLog[],
  settings: CompanySettings,
  actorUid: string,
  actorName: string
): Promise<number> {
  const monthAtt = attendance.filter((a) => a.date.startsWith(monthPrefix));
  if (monthAtt.length === 0) return 0;

  const empMap = new Map(employees.map((e) => [e.employeeId, e]));
  const existingMap = new Map(existingLogs.map((l) => [l.id, l]));
  const grouped = new Map<string, AttendanceRecord[]>();

  for (const rec of monthAtt) {
    if (!['Present', 'Late', 'Half Day'].includes(rec.status)) continue;
    const list = grouped.get(rec.employeeId) ?? [];
    list.push(rec);
    grouped.set(rec.employeeId, list);
  }

  if (grouped.size === 0) return 0;

  const batch = writeBatch(db);
  let count = 0;

  for (const [employeeId, recs] of grouped.entries()) {
    const emp = empMap.get(employeeId);
    const id = cleanId(`WH-${employeeId}-${monthPrefix}`);
    const existing = existingMap.get(id);
    const dailyStd = settings.standardDailyHours || 8;
    const regularHours = Number(
      recs.reduce((s, r) => s + Math.min(r.workingHours, dailyStd), 0).toFixed(2)
    );
    const overtimeHours = Number(
      recs.reduce((s, r) => s + r.overtimeHours, 0).toFixed(2)
    );
    const scheduledHours = Number((recs.length * dailyStd).toFixed(2));
    const dates = recs.map((r) => r.date).sort();
    const periodStart = dates[0];
    const periodEnd = dates[dates.length - 1];

    if (existing) {
      batch.update(doc(db, 'workingHours', id), stripUndefined({
        employeeUid: clampStr(emp?.uid ?? recs[0].employeeUid, 128),
        employeeName: clampStr(emp?.fullName ?? recs[0].employeeName, 120),
        department: clampStr(emp?.department ?? recs[0].department, 80),
        weekLabel: `${monthPrefix} (${recs.length} ${recs.length === 1 ? 'day' : 'days'})`,
        periodStart,
        periodEnd,
        scheduledHours: Math.max(0, Math.min(200, scheduledHours)),
        regularHours: Math.max(0, Math.min(200, regularHours)),
        overtimeHours: Math.max(0, Math.min(200, overtimeHours)),
        notes: `Synced from ${recs.length} attendance log${recs.length === 1 ? '' : 's'} for ${monthPrefix}`,
        updatedAt: serverTimestamp(),
      }));
    } else {
      batch.set(doc(db, 'workingHours', id), stripUndefined({
        id,
        employeeId: cleanId(employeeId),
        employeeUid: clampStr(emp?.uid ?? recs[0].employeeUid, 128),
        employeeName: clampStr(emp?.fullName ?? recs[0].employeeName, 120),
        department: clampStr(emp?.department ?? recs[0].department, 80),
        weekLabel: `${monthPrefix} (${recs.length} ${recs.length === 1 ? 'day' : 'days'})`,
        periodStart,
        periodEnd,
        scheduledHours: Math.max(0, Math.min(200, scheduledHours)),
        regularHours: Math.max(0, Math.min(200, regularHours)),
        overtimeHours: Math.max(0, Math.min(200, overtimeHours)),
        breakMinutesAvg: 60,
        overtimeApproved: false,
        approvedBy: '',
        notes: `Synced from ${recs.length} attendance log${recs.length === 1 ? '' : 's'} for ${monthPrefix}`,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }));
    }
    count++;
  }

  try {
    await batch.commit();
    await logActivity(actorUid, actorName, 'SYNC_WORKING_HOURS', 'Working Hours', monthPrefix, `Synced ${count} working hours summaries for ${monthPrefix}`);
    return count;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `batch:workingHours:${monthPrefix}`);
  }
}

export async function generateMonthlyPayrollBatch(
  payPeriod: string,
  employees: Employee[],
  workingHours: WorkingHoursLog[],
  existingPayroll: PayrollRecord[],
  allowancePct: number,
  deductionPct: number,
  settings: CompanySettings,
  actorUid: string,
  actorName: string
): Promise<number> {
  const existingIds = new Set(existingPayroll.map((p) => p.id));
  const activeEmployees = employees.filter((e) => e.employmentStatus !== 'Inactive');
  const toCreate = activeEmployees.filter(
    (emp) => !existingIds.has(cleanId(`PAY-${emp.employeeId}-${payPeriod}`))
  );
  if (toCreate.length === 0) return 0;

  const batch = writeBatch(db);
  const multiplier = settings.overtimeMultiplier || 1.5;
  const dailyStd = settings.standardDailyHours || 8;
  const monthlyStdHours = Math.max(1, dailyStd * 22);
  const currency = settings.currency || 'LKR';

  for (const emp of toCreate) {
    const id = cleanId(`PAY-${emp.employeeId}-${payPeriod}`);
    const approvedOtHours = workingHours
      .filter(
        (w) =>
          w.employeeId === emp.employeeId &&
          w.overtimeApproved &&
          ((w.periodStart && w.periodStart.startsWith(payPeriod)) || w.weekLabel.includes(payPeriod))
      )
      .reduce((s, w) => s + w.overtimeHours, 0);

    const baseSalary = Math.max(0, Math.round(emp.baseMonthlySalary));
    const hourlyRate = baseSalary / monthlyStdHours;
    const overtimePay = Math.max(0, Math.round(approvedOtHours * hourlyRate * multiplier));
    const allowances = Math.max(0, Math.round(baseSalary * (allowancePct / 100)));
    const deductions = Math.max(0, Math.round(baseSalary * (deductionPct / 100)));
    const netPay = Math.max(0, baseSalary + overtimePay + allowances - deductions);

    batch.set(doc(db, 'payroll', id), {
      id,
      employeeId: cleanId(emp.employeeId),
      employeeUid: clampStr(emp.uid, 128),
      employeeName: clampStr(emp.fullName, 120),
      department: clampStr(emp.department, 80),
      designation: clampStr(emp.designation, 120),
      payPeriod: clampStr(payPeriod, 60),
      baseSalary,
      overtimePay,
      allowances,
      deductions,
      netPay,
      status: 'Draft',
      paymentMethod: clampStr(`Bank Transfer (${currency})`, 80),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    await logActivity(actorUid, actorName, 'GENERATE_PAYROLL', 'Payroll', payPeriod, `Generated ${toCreate.length} draft payroll records for ${payPeriod}`);
    return toCreate.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `batch:payroll:${payPeriod}`);
  }
}

export async function syncEmployeeUidAcrossRecords(
  employeeId: string,
  employeeUid: string,
  attendance: AttendanceRecord[],
  leaveRequests: LeaveRequest[],
  workingHours: WorkingHoursLog[],
  payrollRecords: PayrollRecord[],
  actorUid: string,
  actorName: string
): Promise<number> {
  if (!employeeUid) return 0;
  const batch = writeBatch(db);
  let count = 0;

  for (const r of attendance) {
    if (r.employeeId === employeeId && r.employeeUid !== employeeUid) {
      batch.update(doc(db, 'attendance', r.id), { employeeUid, updatedAt: serverTimestamp() });
      count++;
    }
  }
  for (const r of leaveRequests) {
    if (r.employeeId === employeeId && r.employeeUid !== employeeUid) {
      batch.update(doc(db, 'leaveRequests', r.id), { employeeUid, updatedAt: serverTimestamp() });
      count++;
    }
  }
  for (const r of workingHours) {
    if (r.employeeId === employeeId && r.employeeUid !== employeeUid) {
      batch.update(doc(db, 'workingHours', r.id), { employeeUid, updatedAt: serverTimestamp() });
      count++;
    }
  }
  for (const r of payrollRecords) {
    if (r.employeeId === employeeId && r.employeeUid !== employeeUid) {
      batch.update(doc(db, 'payroll', r.id), { employeeUid, updatedAt: serverTimestamp() });
      count++;
    }
  }

  if (count === 0) return 0;
  try {
    await batch.commit();
    await logActivity(actorUid, actorName, 'SYNC_EMPLOYEE_UID', 'Employees', employeeId, `Linked ${count} historical records for ${employeeId}`);
    return count;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `batch:syncUid:${employeeId}`);
  }
}

// ---------------------------------------------------------------------------
// Announcement Mutations (Admin only)
// ---------------------------------------------------------------------------
export async function saveAnnouncementDoc(
  ann: Announcement,
  isNew: boolean,
  actorUid: string,
  actorName: string
): Promise<void> {
  const id = cleanId(ann.id);
  try {
    if (isNew) {
      await setDoc(doc(db, 'announcements', id), stripUndefined({
        id,
        title: clampStr(ann.title, 160),
        category: ann.category,
        priority: ann.priority,
        authorUid: clampStr(actorUid, 128),
        authorName: clampStr(actorName, 120),
        authorRole: clampStr(ann.authorRole || 'Admin', 80),
        publishedDate: ann.publishedDate,
        expiryDate: ann.expiryDate ? clampStr(ann.expiryDate, 16) : '',
        audience: clampStr(ann.audience, 120),
        summary: clampStr(ann.summary, 240),
        body: clampStr(ann.body, 3000),
        pinned: Boolean(ann.pinned),
        published: Boolean(ann.published),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }));
    } else {
      await updateDoc(doc(db, 'announcements', id), stripUndefined({
        title: clampStr(ann.title, 160),
        category: ann.category,
        priority: ann.priority,
        publishedDate: ann.publishedDate,
        expiryDate: ann.expiryDate ? clampStr(ann.expiryDate, 16) : '',
        audience: clampStr(ann.audience, 120),
        summary: clampStr(ann.summary, 240),
        body: clampStr(ann.body, 3000),
        pinned: Boolean(ann.pinned),
        published: Boolean(ann.published),
        updatedAt: serverTimestamp(),
      }));
    }
    await logActivity(actorUid, actorName, isNew ? 'PUBLISH_NOTICE' : 'UPDATE_NOTICE', 'Announcements', id, `${isNew ? 'Created' : 'Updated'} notice: ${ann.title}`);
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, `announcements/${id}`);
  }
}

export async function deleteAnnouncementDoc(
  id: string,
  title: string,
  actorUid: string,
  actorName: string
): Promise<void> {
  const clean = cleanId(id);
  try {
    await deleteDoc(doc(db, 'announcements', clean));
    await logActivity(actorUid, actorName, 'DELETE_NOTICE', 'Announcements', clean, `Deleted announcement: ${title}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `announcements/${clean}`);
  }
}

// ---------------------------------------------------------------------------
// Company Settings Mutations (Admin only)
// ---------------------------------------------------------------------------
export async function saveCompanySettingsDoc(
  settings: CompanySettings,
  actorUid: string,
  actorName: string
): Promise<void> {
  try {
    await setDoc(doc(db, 'settings', 'company'), stripUndefined({
      companyName: clampStr(settings.companyName, 120),
      legalEntity: clampStr(settings.legalEntity, 160),
      headquarters: clampStr(settings.headquarters, 240),
      timezone: clampStr(settings.timezone, 80),
      currency: clampStr(settings.currency, 16),
      workweekDays: clampStr(settings.workweekDays, 80),
      standardStartTime: settings.standardStartTime,
      standardEndTime: settings.standardEndTime,
      standardDailyHours: Math.max(1, Math.min(16, Number(settings.standardDailyHours) || 8)),
      lateGraceMinutes: Math.max(0, Math.min(120, Number(settings.lateGraceMinutes) || 15)),
      overtimeMultiplier: Math.max(1, Math.min(4, Number(settings.overtimeMultiplier) || 1.5)),
      annualLeaveAllowanceDays: Math.max(0, Math.min(90, Number(settings.annualLeaveAllowanceDays) || 14)),
      sickLeaveAllowanceDays: Math.max(0, Math.min(90, Number(settings.sickLeaveAllowanceDays) || 7)),
      payrollCycleDay: Math.max(1, Math.min(31, Number(settings.payrollCycleDay) || 25)),
      demoSeeded: Boolean(settings.demoSeeded),
      updatedBy: clampStr(actorName, 120),
      updatedAt: serverTimestamp(),
    }));
    await logActivity(actorUid, actorName, 'UPDATE_SETTINGS', 'Settings', 'company', 'Updated company policy settings');
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/company');
  }
}

// ---------------------------------------------------------------------------
// Explicit Admin Demo Dataset Seeding (One-Time, Guarded by Sentinel Flag)
// ---------------------------------------------------------------------------
export async function initializeDemoDatasetInFirestore(
  adminUid: string,
  adminEmail: string,
  adminName: string
): Promise<{ alreadySeeded: boolean; count: number }> {
  const settingsRef = doc(db, 'settings', 'company');
  const existingSettings = await getDoc(settingsRef);
  if (existingSettings.exists() && existingSettings.data().demoSeeded === true) {
    return { alreadySeeded: true, count: 0 };
  }

  const seed = buildDemoSeedPayload(adminUid, adminEmail, adminName);
  const batch = writeBatch(db);
  let count = 0;

  for (const dept of seed.departments) {
    batch.set(doc(db, 'departments', dept.id), {
      ...dept,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    count++;
  }

  for (const emp of seed.employees) {
    batch.set(doc(db, 'employees', emp.id), stripUndefined({
      ...emp,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }));
    count++;
  }

  for (const att of seed.attendance) {
    batch.set(doc(db, 'attendance', att.id), stripUndefined({
      ...att,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }));
    count++;
  }

  for (const lr of seed.leaveRequests) {
    batch.set(doc(db, 'leaveRequests', lr.id), stripUndefined({
      ...lr,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }));
    count++;
  }

  for (const wh of seed.workingHours) {
    batch.set(doc(db, 'workingHours', wh.id), stripUndefined({
      ...wh,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }));
    count++;
  }

  for (const pay of seed.payrollRecords) {
    batch.set(doc(db, 'payroll', pay.id), stripUndefined({
      ...pay,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }));
    count++;
  }

  for (const ann of seed.announcements) {
    batch.set(doc(db, 'announcements', ann.id), stripUndefined({
      ...ann,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }));
    count++;
  }

  batch.set(settingsRef, {
    ...seed.settings,
    demoSeeded: true,
    updatedAt: serverTimestamp(),
  });
  count++;

  try {
    await batch.commit();
    await logActivity(adminUid, adminName, 'SEED_DEMO_DATA', 'Settings', 'company', `Initialized ${count} sample records in Cloud Firestore`);
    return { alreadySeeded: false, count };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch:seedDemoDataset');
  }
}
