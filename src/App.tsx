import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { Loader2, Building2 } from 'lucide-react';
import { MotionConfig } from 'motion/react';
import {
  isAdminRole,
  isSuperAdminRole,
  type ActivityLog,
  type AdminRecord,
  type AdminRole,
  type AdminStatus,
  type Announcement,
  type AppRole,
  type AttendanceRecord,
  type CompanySettings,
  type CorbelPalette,
  type CorbelTheme,
  type Employee,
  type LeaveRequest,
  type NavSection,
  type PayrollRecord,
  type SecuritySettings,
  type ToastNotice,
  type UserAccount,
  type WorkingHoursLog,
} from './types/oms';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  auth,
  db,
  parseFriendlyError,
  provisionAdminAuthAccount,
  provisionEmployeeAuthAccount,
  testFirestoreConnection,
} from './services/firebase';
import {
  cancelLeaveRequestDoc,
  createAdminRecord,
  createEmployeeRecord,
  createLeaveRequestDoc,
  deleteAdminRecord,
  deleteAnnouncementDoc,
  disableBootstrapEmailAuthorization,
  generateMonthlyPayrollBatch,
  initializeDemoDatasetInFirestore,
  loadAdmins,
  loadSecuritySettings,
  loadWorkspaceData,
  markEmployeesPresentBatch,
  resolveUserSession,
  reviewLeaveRequestDoc,
  saveAnnouncementDoc,
  saveCompanySettingsDoc,
  saveWorkingHoursLog,
  syncEmployeeUidAcrossRecords,
  syncOwnAdminMetadata,
  syncWorkingHoursFromAttendance,
  updateAdminRecord,
  updateEmployeeRecord,
  updateOwnProfileFields,
  updatePayrollStatusDoc,
  upsertAttendanceRecord,
} from './services/omsRepository';
import { dateRangesOverlap } from './utils/dateTime';
import { DEFAULT_COMPANY_SETTINGS } from './services/seedData';
import { LoginScreen } from './components/auth/LoginScreen';
import { Sidebar } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { ToastContainer } from './components/common/ToastContainer';
import { OverviewModule } from './components/modules/OverviewModule';
import { EmployeesModule } from './components/modules/EmployeesModule';
import { AttendanceModule } from './components/modules/AttendanceModule';
import { LeaveManagementModule } from './components/modules/LeaveManagementModule';
import { WorkingHoursModule } from './components/modules/WorkingHoursModule';
import { PayrollModule } from './components/modules/PayrollModule';
import { AnnouncementsModule } from './components/modules/AnnouncementsModule';
import { ReportsModule } from './components/modules/ReportsModule';
import { AdminManagementModule } from './components/modules/AdminManagementModule';
import { ProfileModule } from './components/modules/ProfileModule';
import { SettingsModule } from './components/modules/SettingsModule';

const ADMIN_ONLY_SECTIONS: NavSection[] = ['employees', 'reports'];
const SUPER_ADMIN_ONLY_SECTIONS: NavSection[] = ['admin-management'];

export function App() {
  const [activeSection, setActiveSection] = useState<NavSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarExpanded, setSidebarExpanded] = useState(false);

  // Corbel theme & palette (default Mono + Light)
  const [theme, setTheme] = useState<CorbelTheme>(() => {
    const saved = localStorage.getItem('oms-theme');
    return saved === 'dark' ? 'dark' : 'light';
  });
  const [palette, setPalette] = useState<CorbelPalette>(() => {
    const saved = localStorage.getItem('oms-palette');
    if (saved === 'ocean' || saved === 'pastel' || saved === 'mono' || saved === 'sage') {
      return saved;
    }
    return 'mono';
  });

  // Auth & Role state
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userAccount, setUserAccount] = useState<UserAccount | null>(null);
  const [role, setRole] = useState<AppRole>('employee');
  const [currentEmployee, setCurrentEmployee] = useState<Employee | null>(null);
  const [dataLoading, setDataLoading] = useState(false);
  const [firestoreConnected, setFirestoreConnected] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [toasts, setToasts] = useState<ToastNotice[]>([]);

  // Live Firestore Data
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
  const [workingHours, setWorkingHours] = useState<WorkingHoursLog[]>([]);
  const [payrollRecords, setPayrollRecords] = useState<PayrollRecord[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [activities, setActivities] = useState<ActivityLog[]>([]);
  const [companySettings, setCompanySettings] = useState<CompanySettings>(DEFAULT_COMPANY_SETTINGS);
  const [admins, setAdmins] = useState<AdminRecord[]>([]);
  const [securitySettings, setSecuritySettings] = useState<SecuritySettings>({
    bootstrapEmailDisabled: false,
    bootstrapEmail: BOOTSTRAPPED_ADMIN_EMAIL,
  });

  const pushToast = useCallback((tone: ToastNotice['tone'], message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, tone, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    localStorage.setItem('oms-theme', theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('oms-palette', palette);
  }, [palette]);

  // Boot connection check & Auth listener
  useEffect(() => {
    testFirestoreConnection().then((res) => setFirestoreConnected(!res.offline));

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setUserAccount(null);
        setCurrentEmployee(null);
        setEmployees([]);
        setAttendance([]);
        setLeaveRequests([]);
        setWorkingHours([]);
        setPayrollRecords([]);
        setAnnouncements([]);
        setActivities([]);
        setAdmins([]);
        setSecuritySettings({
          bootstrapEmailDisabled: false,
          bootstrapEmail: BOOTSTRAPPED_ADMIN_EMAIL,
        });
        setRole('employee');
        setActiveSection('overview');
        setAuthReady(true);
        return;
      }

      setDataLoading(true);
      try {
        const session = await resolveUserSession(user);
        setRole(session.role);
        setUserAccount(session.userAccount);
        setCurrentEmployee(session.employee);

        const data = await loadWorkspaceData(session.role, user.uid);
        setEmployees(data.employees);
        setAttendance(data.attendance);
        setLeaveRequests(data.leaveRequests);
        setWorkingHours(data.workingHours);
        setPayrollRecords(data.payrollRecords);
        setAnnouncements(data.announcements);
        setActivities(data.activities);
        setCompanySettings(data.settings);

        if (isSuperAdminRole(session.role)) {
          const [adminList, secSettings] = await Promise.all([
            loadAdmins(),
            loadSecuritySettings(),
          ]);
          setAdmins(adminList);
          setSecuritySettings(secSettings);
        } else {
          setAdmins([]);
        }

        const selectedPortal = sessionStorage.getItem('oms-selected-portal');
        if (selectedPortal) {
          sessionStorage.removeItem('oms-selected-portal');
          if (selectedPortal === 'admin' && !isAdminRole(session.role)) {
            pushToast('info', 'Signed in with Employee permissions based on your account role.');
          }
        }
      } catch (error) {
        pushToast('error', parseFriendlyError(error));
      } finally {
        setDataLoading(false);
        setAuthReady(true);
      }
    });

    return () => unsubscribe();
  }, [pushToast]);

  // Real-time session revocation watcher for active Admins / Super Admins.
  // If another Super Admin deactivates, demotes, or removes this account while the tab is open,
  // privileges and cached admin data are dropped immediately in the UI as well as in Firestore rules.
  useEffect(() => {
    if (!firebaseUser || !isAdminRole(role)) return;
    const isBootstrapEmail =
      firebaseUser.emailVerified &&
      (firebaseUser.email ?? '').trim().toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();

    const adminRef = doc(db, 'admins', firebaseUser.uid);
    const unsubscribe = onSnapshot(
      adminRef,
      (snap) => {
        const dropToEmployee = () => {
          setRole('employee');
          setAdmins([]);
          setEmployees([]);
          setAttendance([]);
          setLeaveRequests([]);
          setWorkingHours([]);
          setPayrollRecords([]);
          setAnnouncements([]);
          setActivities([]);
          setActiveSection('overview');
          loadWorkspaceData('employee', firebaseUser.uid)
            .then((scoped) => {
              setEmployees(scoped.employees);
              setAttendance(scoped.attendance);
              setLeaveRequests(scoped.leaveRequests);
              setWorkingHours(scoped.workingHours);
              setPayrollRecords(scoped.payrollRecords);
              setAnnouncements(scoped.announcements);
              setCompanySettings(scoped.settings);
            })
            .catch(() => {
              // Keep state cleared if reload fails
            });
        };

        if (!snap.exists()) {
          if (isBootstrapEmail && !securitySettings.bootstrapEmailDisabled) return;
          dropToEmployee();
          pushToast('info', 'Your administrator access has been revoked. Switched to employee view.');
          return;
        }
        const data = snap.data();
        const status = data.status === 'Inactive' ? 'Inactive' : 'Active';
        if (status === 'Inactive') {
          if (isBootstrapEmail && !securitySettings.bootstrapEmailDisabled) return;
          dropToEmployee();
          pushToast('info', 'Your administrator account has been deactivated.');
          return;
        }
        const liveRole: AppRole =
          data.role === 'super_admin' || (isBootstrapEmail && !securitySettings.bootstrapEmailDisabled)
            ? 'super_admin'
            : 'admin';
        if (liveRole !== role) {
          setRole(liveRole);
          if (liveRole !== 'super_admin') {
            setAdmins([]);
            setActiveSection((prev) => (SUPER_ADMIN_ONLY_SECTIONS.includes(prev) ? 'overview' : prev));
            pushToast('info', 'Your role was updated to Admin.');
          }
        }
      },
      () => {
        // Ignore transient snapshot errors; Firestore rules remain authoritative
      }
    );

    return () => unsubscribe();
  }, [firebaseUser, role, securitySettings.bootstrapEmailDisabled, pushToast]);

  const refreshWorkspace = useCallback(async () => {
    if (!firebaseUser) return;
    const data = await loadWorkspaceData(role, firebaseUser.uid);
    setEmployees(data.employees);
    setAttendance(data.attendance);
    setLeaveRequests(data.leaveRequests);
    setWorkingHours(data.workingHours);
    setPayrollRecords(data.payrollRecords);
    setAnnouncements(data.announcements);
    setActivities(data.activities);
    setCompanySettings(data.settings);
    if (isSuperAdminRole(role)) {
      const [adminList, secSettings] = await Promise.all([
        loadAdmins(),
        loadSecuritySettings(),
      ]);
      setAdmins(adminList);
      setSecuritySettings(secSettings);
    }
    if (currentEmployee) {
      const refreshedMe = data.employees.find((e) => e.employeeId === currentEmployee.employeeId);
      if (refreshedMe) setCurrentEmployee(refreshedMe);
    }
  }, [firebaseUser, role, currentEmployee]);

  // Enforce route guard whenever section or role changes
  const handleSelectSection = useCallback(
    (section: NavSection) => {
      if (!isSuperAdminRole(role) && SUPER_ADMIN_ONLY_SECTIONS.includes(section)) {
        pushToast('error', 'Restricted: Only authorized Super Admins can access Admin Management.');
        setActiveSection('overview');
        return;
      }
      if (!isAdminRole(role) && ADMIN_ONLY_SECTIONS.includes(section)) {
        pushToast('error', 'Restricted: Only authorized Admins can access this module.');
        setActiveSection('overview');
        return;
      }
      setActiveSection(section);
    },
    [role, pushToast]
  );

  const pendingLeaveCount = useMemo(
    () => leaveRequests.filter((req) => req.status === 'Pending').length,
    [leaveRequests]
  );

  const actorName = currentEmployee?.fullName ?? userAccount?.displayName ?? 'User';
  const actorUid = firebaseUser?.uid ?? '';

  // Handlers
  const handleAddEmployee = async (newEmployee: Employee, createAuth: boolean) => {
    try {
      let uidToSave = '';
      if (createAuth) {
        const prov = await provisionEmployeeAuthAccount(newEmployee.email);
        if (prov.uid) {
          uidToSave = prov.uid;
          pushToast(
            'success',
            prov.resetEmailSent
              ? `Account provisioned & password setup email sent to ${newEmployee.email}.`
              : `Account created for ${newEmployee.email}. Share a password reset link so they can set their password.`
          );
        } else if (prov.error) {
          pushToast(
            'info',
            `Employee saved without Auth login: ${prov.error}`
          );
        }
      }

      await createEmployeeRecord({ ...newEmployee, uid: uidToSave }, actorUid, actorName);
      await refreshWorkspace();
      if (!createAuth || uidToSave) {
        pushToast('success', `Added ${newEmployee.fullName} (${newEmployee.employeeId}) to Cloud Firestore.`);
      }
    } catch (error) {
      pushToast('error', parseFriendlyError(error));
      throw error;
    }
  };

  const handleUpdateEmployee = async (updated: Employee) => {
    try {
      await updateEmployeeRecord(updated, actorUid, actorName);
      await refreshWorkspace();
      pushToast('success', `Updated profile for ${updated.fullName}.`);
    } catch (error) {
      pushToast('error', parseFriendlyError(error));
      throw error;
    }
  };

  const handleSaveAttendance = async (record: AttendanceRecord, isNew: boolean) => {
    try {
      await upsertAttendanceRecord(record, isNew, actorUid, actorName);
      await refreshWorkspace();
      pushToast('success', `Attendance ${isNew ? 'marked' : 'updated'} for ${record.employeeName} (${record.date}).`);
    } catch (error) {
      pushToast('error', parseFriendlyError(error));
      throw error;
    }
  };

  const handleAddLeaveRequest = async (req: LeaveRequest) => {
    try {
      await createLeaveRequestDoc(req, actorUid, actorName);
      await refreshWorkspace();
      pushToast('success', 'Leave request submitted for Admin review.');
    } catch (error) {
      pushToast('error', parseFriendlyError(error));
      throw error;
    }
  };

  const handleReviewLeave = async (
    id: string,
    status: 'Approved' | 'Rejected',
    adminRemarks = ''
  ) => {
    if (status === 'Approved') {
      const target = leaveRequests.find((r) => r.id === id);
      if (target) {
        const overlaps = leaveRequests.some(
          (existing) =>
            existing.id !== target.id &&
            existing.employeeId === target.employeeId &&
            existing.status === 'Approved' &&
            dateRangesOverlap(target.startDate, target.endDate, existing.startDate, existing.endDate)
        );
        if (overlaps) {
          pushToast('error', `Cannot approve: overlapping approved leave exists for ${target.employeeName}.`);
          return;
        }
      }
    }
    try {
      await reviewLeaveRequestDoc(id, status, actorName, adminRemarks, actorUid);
      await refreshWorkspace();
      pushToast('success', `Leave request ${status.toLowerCase()}.`);
    } catch (error) {
      pushToast('error', parseFriendlyError(error));
      throw error;
    }
  };

  const handleCancelLeave = async (id: string) => {
    try {
      await cancelLeaveRequestDoc(id);
      await refreshWorkspace();
      pushToast('info', 'Leave request cancelled.');
    } catch (error) {
      pushToast('error', parseFriendlyError(error));
    }
  };

  const handleToggleOvertimeApproval = async (log: WorkingHoursLog) => {
    try {
      const updated = { ...log, overtimeApproved: !log.overtimeApproved };
      await saveWorkingHoursLog(updated, false, actorUid, actorName);
      await refreshWorkspace();
      pushToast(
        'success',
        `Overtime ${updated.overtimeApproved ? 'approved' : 'marked pending'} for ${log.employeeName}.`
      );
    } catch (error) {
      pushToast('error', parseFriendlyError(error));
    }
  };

  const handleSaveWorkingHours = async (log: WorkingHoursLog, isNew: boolean) => {
    try {
      await saveWorkingHoursLog(log, isNew, actorUid, actorName);
      await refreshWorkspace();
      pushToast('success', `Working hours ${isNew ? 'logged' : 'updated'} for ${log.employeeName}.`);
    } catch (error) {
      pushToast('error', parseFriendlyError(error));
      throw error;
    }
  };

  const handleSyncWorkingHours = async (monthPrefix: string) => {
    try {
      const count = await syncWorkingHoursFromAttendance(
        monthPrefix,
        employees,
        attendance,
        workingHours,
        companySettings,
        actorUid,
        actorName
      );
      if (count === 0) {
        pushToast('info', `No attendance logs found for ${monthPrefix} to sync.`);
      } else {
        await refreshWorkspace();
        pushToast('success', `Synced ${count} working hours summaries for ${monthPrefix}.`);
      }
    } catch (error) {
      pushToast('error', parseFriendlyError(error));
      throw error;
    }
  };

  const handleMarkUnmarkedPresent = async (date: string, unmarkedEmployees: Employee[]) => {
    try {
      const count = await markEmployeesPresentBatch(
        date,
        unmarkedEmployees,
        companySettings.standardStartTime,
        actorUid,
        actorName
      );
      await refreshWorkspace();
      pushToast('success', `Marked ${count} employee${count === 1 ? '' : 's'} present for ${date}.`);
    } catch (error) {
      pushToast('error', parseFriendlyError(error));
    }
  };

  const handleProvisionExistingEmployee = async (emp: Employee): Promise<string | null> => {
    try {
      const prov = await provisionEmployeeAuthAccount(emp.email);
      if (!prov.uid) {
        pushToast('info', prov.error || 'Could not provision login account.');
        return null;
      }
      const updated = { ...emp, uid: prov.uid };
      await updateEmployeeRecord(updated, actorUid, actorName);
      await syncEmployeeUidAcrossRecords(
        emp.employeeId,
        prov.uid,
        attendance,
        leaveRequests,
        workingHours,
        payrollRecords,
        actorUid,
        actorName
      );
      await refreshWorkspace();
      pushToast(
        'success',
        prov.resetEmailSent
          ? `Login account provisioned & password setup email sent to ${emp.email}.`
          : `Login account linked for ${emp.email}. Send a password reset link so they can sign in.`
      );
      return prov.uid;
    } catch (error) {
      pushToast('error', parseFriendlyError(error));
      return null;
    }
  };

  const handleSyncEmployeeRecords = async (emp: Employee) => {
    try {
      const count = await syncEmployeeUidAcrossRecords(
        emp.employeeId,
        emp.uid,
        attendance,
        leaveRequests,
        workingHours,
        payrollRecords,
        actorUid,
        actorName
      );
      if (count === 0) {
        pushToast('info', `All records for ${emp.fullName} are already synced.`);
      } else {
        await refreshWorkspace();
        pushToast('success', `Synced ${count} historical record${count === 1 ? '' : 's'} for ${emp.fullName}.`);
      }
    } catch (error) {
      pushToast('error', parseFriendlyError(error));
    }
  };

  const handleUpdatePayrollStatus = async (id: string, status: PayrollRecord['status']) => {
    try {
      await updatePayrollStatusDoc(id, status, actorUid, actorName);
      await refreshWorkspace();
      pushToast('success', `Payroll record marked as ${status}.`);
    } catch (error) {
      pushToast('error', parseFriendlyError(error));
    }
  };

  const handleGeneratePayroll = async (
    payPeriod: string,
    allowancePct: number,
    deductionPct: number
  ) => {
    try {
      const count = await generateMonthlyPayrollBatch(
        payPeriod,
        employees,
        workingHours,
        payrollRecords,
        allowancePct,
        deductionPct,
        companySettings,
        actorUid,
        actorName
      );
      if (count === 0) {
        pushToast('info', `All active employees already have payroll records for ${payPeriod}.`);
      } else {
        await refreshWorkspace();
        pushToast('success', `Generated ${count} draft payroll record${count === 1 ? '' : 's'} for ${payPeriod}.`);
      }
    } catch (error) {
      pushToast('error', parseFriendlyError(error));
      throw error;
    }
  };

  const handleSaveAnnouncement = async (ann: Announcement, isNew: boolean) => {
    try {
      await saveAnnouncementDoc(ann, isNew, actorUid, actorName);
      await refreshWorkspace();
      pushToast('success', isNew ? 'Announcement saved.' : 'Announcement updated.');
    } catch (error) {
      pushToast('error', parseFriendlyError(error));
      throw error;
    }
  };

  const handleDeleteAnnouncement = async (ann: Announcement) => {
    try {
      await deleteAnnouncementDoc(ann.id, ann.title, actorUid, actorName);
      await refreshWorkspace();
      pushToast('info', 'Announcement deleted.');
    } catch (error) {
      pushToast('error', parseFriendlyError(error));
      throw error;
    }
  };

  const handleUpdateSettings = async (updated: CompanySettings) => {
    try {
      await saveCompanySettingsDoc(updated, actorUid, actorName);
      setCompanySettings(updated);
      pushToast('success', 'Organization settings saved to Cloud Firestore.');
    } catch (error) {
      pushToast('error', parseFriendlyError(error));
      throw error;
    }
  };

  const handleUpdateOwnPersonalInfo = async (fields: {
    phone: string;
    address: string;
    avatarUrl: string;
  }) => {
    if (!currentEmployee) return;
    try {
      await updateOwnProfileFields(currentEmployee.employeeId, fields);
      setCurrentEmployee((prev) => (prev ? { ...prev, ...fields } : prev));
      setEmployees((prev) =>
        prev.map((emp) =>
          emp.employeeId === currentEmployee.employeeId ? { ...emp, ...fields } : emp
        )
      );
      pushToast('success', 'Your personal contact details have been updated.');
    } catch (error) {
      pushToast('error', parseFriendlyError(error));
      throw error;
    }
  };

  const handleInitializeDemoData = async () => {
    if (!firebaseUser || !isSuperAdminRole(role)) return;
    setSeeding(true);
    try {
      const result = await initializeDemoDatasetInFirestore(
        firebaseUser.uid,
        firebaseUser.email ?? '',
        actorName
      );
      if (result.alreadySeeded) {
        pushToast('info', 'Sample dataset was already initialized for this database.');
      } else {
        pushToast('success', `Initialized ${result.count} sample records in Cloud Firestore.`);
      }
      await refreshWorkspace();
    } catch (error) {
      pushToast('error', parseFriendlyError(error));
    } finally {
      setSeeding(false);
    }
  };

  // Admin Management Handlers (Super Admin only)
  const handleAddAdmin = async (input: {
    mode: 'provision' | 'link';
    uid: string;
    displayName: string;
    email: string;
    role: AdminRole;
  }) => {
    let targetUid = input.uid.trim();
    let provisionedNewAuth = false;
    try {
      let resetEmailSent = false;

      if (input.mode === 'provision') {
        const prov = await provisionAdminAuthAccount(input.email);
        if (!prov.uid) {
          throw new Error(prov.error || 'Could not provision Firebase Authentication account.');
        }
        targetUid = prov.uid;
        provisionedNewAuth = true;
        resetEmailSent = prov.resetEmailSent;
      }

      await createAdminRecord(
        {
          uid: targetUid,
          email: input.email,
          displayName: input.displayName,
          role: input.role,
        },
        actorUid,
        actorName
      );
      await refreshWorkspace();
      pushToast(
        'success',
        input.mode === 'provision' && resetEmailSent
          ? `Added ${input.displayName} and sent password setup email to ${input.email}.`
          : `Added ${input.displayName} as ${input.role === 'super_admin' ? 'Super Admin' : 'Admin'}.`
      );
    } catch (error) {
      const baseMsg = parseFriendlyError(error);
      const msg =
        provisionedNewAuth && targetUid
          ? `${baseMsg} (Auth account was already created with UID: ${targetUid}. Use "Link Existing Auth UID" to finish granting access.)`
          : baseMsg;
      pushToast('error', msg);
      throw new Error(msg);
    }
  };

  const handleUpdateAdmin = async (
    target: AdminRecord,
    updates: {
      displayName?: string;
      email?: string;
      role?: AdminRole;
      status?: AdminStatus;
    }
  ) => {
    try {
      await updateAdminRecord(target, updates, admins, actorUid, actorName);
      await refreshWorkspace();
      pushToast('success', `Updated administrator account for ${updates.displayName ?? target.displayName}.`);
    } catch (error) {
      const msg = parseFriendlyError(error);
      pushToast('error', msg);
      throw new Error(msg);
    }
  };

  const handleRemoveAdmin = async (target: AdminRecord) => {
    try {
      await deleteAdminRecord(target, admins, actorUid, actorName);
      await refreshWorkspace();
      pushToast('info', `Removed admin privileges for ${target.displayName}.`);
    } catch (error) {
      const msg = parseFriendlyError(error);
      pushToast('error', msg);
      throw new Error(msg);
    }
  };

  const handleDisableBootstrap = async () => {
    try {
      await disableBootstrapEmailAuthorization(admins, actorUid, actorName);
      await refreshWorkspace();
      pushToast('success', 'Switched to strict UID-based Super Admin authorization.');
    } catch (error) {
      const msg = parseFriendlyError(error);
      pushToast('error', msg);
      throw new Error(msg);
    }
  };

  const handleSyncOwnAdminMetadata = async (email: string, displayName: string) => {
    if (!firebaseUser) return;
    try {
      await syncOwnAdminMetadata(firebaseUser.uid, email, displayName);
      setUserAccount((prev) => (prev ? { ...prev, email, displayName } : prev));
      await refreshWorkspace();
      pushToast('success', 'Account display metadata updated.');
    } catch (error) {
      const msg = parseFriendlyError(error);
      pushToast('error', msg);
      throw new Error(msg);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      pushToast('info', 'Signed out securely.');
    } catch (error) {
      pushToast('error', parseFriendlyError(error));
    }
  };

  // Boot loading gate
  if (!authReady) {
    return (
      <div
        data-theme={theme}
        data-palette={palette}
        className="cb min-h-screen w-full flex flex-col items-center justify-center gap-4 p-6"
      >
        <div className="h-12 w-12 rounded-[14px] bg-[var(--cb-pill)] text-[var(--cb-on-pill)] flex items-center justify-center shadow-md">
          <Building2 className="h-6 w-6" />
        </div>
        <div className="flex items-center gap-2 text-sm cb-muted font-medium">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Verifying session...</span>
        </div>
      </div>
    );
  }

  // Unauthenticated gate
  if (!firebaseUser || !userAccount) {
    return (
      <MotionConfig reducedMotion="user">
        <LoginScreen theme={theme} palette={palette} />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div
        data-theme={theme}
        data-palette={palette}
        className="cb relative isolate min-h-screen w-full overflow-x-clip flex flex-col"
      >
        {/* Ambient Mesh Background */}
        <div className="cb-mesh pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
          <i />
          <i />
          <i />
        </div>

        <Sidebar
          role={role}
          activeSection={activeSection}
          onSelectSection={handleSelectSection}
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
            onQuickNavigate={handleSelectSection}
            onSignOut={handleSignOut}
            companyName={companySettings.companyName}
            userName={actorName}
            userEmail={userAccount.email}
            userRole={role}
            designation={currentEmployee?.designation}
            avatarUrl={currentEmployee?.avatarUrl || userAccount.photoUrl}
          />

          <main className="flex-1 px-4 sm:px-6 lg:pl-0 lg:pr-7 pb-24 lg:pb-10 pt-2 max-w-[1600px] w-full mx-auto space-y-5">
            {dataLoading ? (
              <div className="cb-pane p-14 flex flex-col items-center justify-center gap-3 text-sm cb-muted">
                <Loader2 className="h-5 w-5 animate-spin text-[var(--cb-primary-ink)]" />
                <span>Loading workspace records from Cloud Firestore...</span>
              </div>
            ) : (
              <>
                {activeSection === 'overview' && (
                  <OverviewModule
                    role={role}
                    currentEmployee={currentEmployee}
                    employees={employees}
                    attendance={attendance}
                    leaveRequests={leaveRequests}
                    workingHours={workingHours}
                    announcements={announcements}
                    activities={activities}
                    onNavigate={handleSelectSection}
                    onReviewLeave={(id, status) => handleReviewLeave(id, status, '')}
                    onInitializeDemoData={handleInitializeDemoData}
                    seeding={seeding}
                    demoSeeded={Boolean(companySettings.demoSeeded)}
                  />
                )}

                {activeSection === 'employees' && isAdminRole(role) && (
                  <EmployeesModule
                    employees={employees}
                    attendance={attendance}
                    onAddEmployee={handleAddEmployee}
                    onUpdateEmployee={handleUpdateEmployee}
                    onProvisionExistingEmployee={handleProvisionExistingEmployee}
                    onSyncEmployeeRecords={handleSyncEmployeeRecords}
                  />
                )}

                {activeSection === 'attendance' && (
                  <AttendanceModule
                    role={role}
                    employees={employees}
                    attendance={attendance}
                    settings={companySettings}
                    onSaveAttendance={handleSaveAttendance}
                    onMarkUnmarkedPresent={handleMarkUnmarkedPresent}
                  />
                )}

                {activeSection === 'leave' && (
                  <LeaveManagementModule
                    role={role}
                    currentEmployee={currentEmployee}
                    leaveRequests={leaveRequests}
                    employees={employees}
                    onReviewLeave={handleReviewLeave}
                    onCancelLeave={handleCancelLeave}
                    onAddLeaveRequest={handleAddLeaveRequest}
                  />
                )}

                {activeSection === 'working-hours' && (
                  <WorkingHoursModule
                    role={role}
                    employees={employees}
                    attendance={attendance}
                    workingHours={workingHours}
                    settings={companySettings}
                    onToggleOvertimeApproval={handleToggleOvertimeApproval}
                    onSaveWorkingHours={handleSaveWorkingHours}
                    onSyncFromAttendance={handleSyncWorkingHours}
                  />
                )}

                {activeSection === 'payroll' && (
                  <PayrollModule
                    role={role}
                    settings={companySettings}
                    payrollRecords={payrollRecords}
                    activeEmployeeCount={employees.filter((e) => e.employmentStatus !== 'Inactive').length}
                    onUpdatePayrollStatus={handleUpdatePayrollStatus}
                    onGeneratePayroll={handleGeneratePayroll}
                  />
                )}

                {activeSection === 'announcements' && (
                  <AnnouncementsModule
                    role={role}
                    announcements={announcements}
                    onSaveAnnouncement={handleSaveAnnouncement}
                    onDeleteAnnouncement={handleDeleteAnnouncement}
                  />
                )}

                {activeSection === 'reports' && isAdminRole(role) && (
                  <ReportsModule
                    employees={employees}
                    attendance={attendance}
                    leaveRequests={leaveRequests}
                    payrollRecords={payrollRecords}
                  />
                )}

                {activeSection === 'admin-management' && isSuperAdminRole(role) && (
                  <AdminManagementModule
                    currentUid={actorUid}
                    currentEmail={userAccount.email}
                    currentDisplayName={actorName}
                    admins={admins}
                    securitySettings={securitySettings}
                    activities={activities}
                    onAddAdmin={handleAddAdmin}
                    onUpdateAdmin={handleUpdateAdmin}
                    onRemoveAdmin={handleRemoveAdmin}
                    onDisableBootstrap={handleDisableBootstrap}
                    onSyncOwnMetadata={handleSyncOwnAdminMetadata}
                  />
                )}

                {activeSection === 'profile' && (
                  <ProfileModule
                    role={role}
                    userAccount={userAccount}
                    employee={currentEmployee}
                    onUpdateOwnPersonalInfo={handleUpdateOwnPersonalInfo}
                    onSyncOwnMetadata={isAdminRole(role) ? handleSyncOwnAdminMetadata : undefined}
                  />
                )}

                {activeSection === 'settings' && (
                  <SettingsModule
                    role={role}
                    settings={companySettings}
                    onUpdateSettings={handleUpdateSettings}
                    theme={theme}
                    palette={palette}
                    onChangeTheme={setTheme}
                    onChangePalette={setPalette}
                    onInitializeDemoData={handleInitializeDemoData}
                    seeding={seeding}
                    firestoreConnected={firestoreConnected}
                  />
                )}
              </>
            )}
          </main>
        </div>

        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </div>
    </MotionConfig>
  );
}

export default App;
