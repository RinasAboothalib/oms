import React, { useMemo, useState } from 'react';
import {
  Search,
  Plus,
  Mail,
  Phone,
  MapPin,
  Calendar,
  UserCheck,
  PencilLine,
  UserX,
  UserPlus,
  Loader2,
  Home,
  KeyRound,
  RefreshCw,
} from 'lucide-react';
import type {
  AttendanceRecord,
  Department,
  Employee,
  EmploymentStatus,
  EmploymentType,
} from '../../types/oms';
import { Avatar } from '../common/Avatar';
import { StatusText } from '../common/StatusText';
import { Modal } from '../common/Modal';
import { Select } from '../common/Select';
import { getSriLankaToday, makeInitials } from '../../utils/dateTime';

interface EmployeesModuleProps {
  employees: Employee[];
  attendance: AttendanceRecord[];
  onAddEmployee: (employee: Employee, createAuthAccount: boolean) => Promise<void>;
  onUpdateEmployee: (employee: Employee) => Promise<void>;
  onProvisionExistingEmployee: (employee: Employee) => Promise<string | null>;
  onSyncEmployeeRecords: (employee: Employee) => Promise<void>;
}

const DEPARTMENTS: Department[] = [
  'Executive & Strategy',
  'Engineering',
  'Product & Design',
  'Operations',
  'Finance & Legal',
  'Human Resources',
];

const STATUS_OPTIONS: Array<'All' | EmploymentStatus> = [
  'All',
  'Active',
  'On Leave',
  'Probation',
  'Inactive',
];

export const EmployeesModule: React.FC<EmployeesModuleProps> = ({
  employees,
  attendance,
  onAddEmployee,
  onUpdateEmployee,
  onProvisionExistingEmployee,
  onSyncEmployeeRecords,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState<'All' | Department>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | EmploymentStatus>('All');
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [confirmDeactivate, setConfirmDeactivate] = useState<Employee | null>(null);
  const [saving, setSaving] = useState(false);
  const [provisioning, setProvisioning] = useState(false);
  const [syncingRecords, setSyncingRecords] = useState(false);

  // Form state
  const [fullName, setFullName] = useState('');
  const [department, setDepartment] = useState<Department>('Engineering');
  const [designation, setDesignation] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('+94 77 ');
  const [address, setAddress] = useState('');
  const [location, setLocation] = useState('Colombo HQ · Floor 7');
  const [employmentStatus, setEmploymentStatus] = useState<EmploymentStatus>('Active');
  const [employmentType, setEmploymentType] = useState<EmploymentType>('Full-Time');
  const [joinDate, setJoinDate] = useState(getSriLankaToday());
  const [managerName, setManagerName] = useState('Managing Director');
  const [baseMonthlySalary, setBaseMonthlySalary] = useState('180000');
  const [createAuthAccount, setCreateAuthAccount] = useState(true);
  const [formError, setFormError] = useState('');

  const filteredEmployees = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return employees.filter((emp) => {
      const matchesDepartment =
        departmentFilter === 'All' || emp.department === departmentFilter;
      const matchesStatus =
        statusFilter === 'All' || emp.employmentStatus === statusFilter;
      const matchesSearch =
        q.length === 0 ||
        emp.fullName.toLowerCase().includes(q) ||
        emp.employeeId.toLowerCase().includes(q) ||
        emp.email.toLowerCase().includes(q) ||
        emp.designation.toLowerCase().includes(q);
      return matchesDepartment && matchesStatus && matchesSearch;
    });
  }, [employees, searchQuery, departmentFilter, statusFilter]);

  const selectedEmployeeAttendance = useMemo(() => {
    if (!selectedEmployee) return [];
    return attendance
      .filter((a) => a.employeeId === selectedEmployee.employeeId)
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 8);
  }, [attendance, selectedEmployee]);

  const openAddModal = () => {
    setEditingEmployee(null);
    setFullName('');
    setDepartment('Engineering');
    setDesignation('');
    setEmail('');
    setPhone('+94 77 ');
    setAddress('');
    setLocation('Colombo HQ · Floor 7');
    setEmploymentStatus('Active');
    setEmploymentType('Full-Time');
    setJoinDate(getSriLankaToday());
    setManagerName('Managing Director');
    setBaseMonthlySalary('180000');
    setCreateAuthAccount(true);
    setFormError('');
    setFormOpen(true);
  };

  const openEditModal = (emp: Employee) => {
    setEditingEmployee(emp);
    setFullName(emp.fullName);
    setDepartment(emp.department);
    setDesignation(emp.designation);
    setEmail(emp.email);
    setPhone(emp.phone);
    setAddress(emp.address);
    setLocation(emp.location);
    setEmploymentStatus(emp.employmentStatus);
    setEmploymentType(emp.employmentType);
    setJoinDate(emp.joinDate);
    setManagerName(emp.managerName);
    setBaseMonthlySalary(String(emp.baseMonthlySalary));
    setCreateAuthAccount(false);
    setFormError('');
    setFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!fullName.trim() || !designation.trim() || !email.trim()) {
      setFormError('Full name, designation, and email are required.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setFormError('Please enter a valid corporate email address.');
      return;
    }

    setSaving(true);
    try {
      if (editingEmployee) {
        const updated: Employee = {
          ...editingEmployee,
          fullName: fullName.trim(),
          department,
          designation: designation.trim(),
          email: email.trim().toLowerCase(),
          phone: phone.trim(),
          address: address.trim(),
          location: location.trim(),
          employmentStatus,
          employmentType,
          joinDate,
          managerName: managerName.trim(),
          initials: makeInitials(fullName.trim()),
          baseMonthlySalary: Math.max(0, Number(baseMonthlySalary) || 0),
        };
        await onUpdateEmployee(updated);
        if (selectedEmployee?.employeeId === updated.employeeId) {
          setSelectedEmployee(updated);
        }
      } else {
        const existingMax = employees.reduce((max, emp) => {
          const match = /(\d+)$/.exec(emp.employeeId);
          return match ? Math.max(max, Number(match[1])) : max;
        }, 1000);
        const newId = `EMP-${existingMax + 1}`;
        const newEmployee: Employee = {
          id: newId,
          employeeId: newId,
          uid: '',
          fullName: fullName.trim(),
          department,
          designation: designation.trim(),
          email: email.trim().toLowerCase(),
          phone: phone.trim(),
          address: address.trim(),
          location: location.trim() || 'Colombo HQ',
          employmentStatus,
          employmentType,
          joinDate,
          managerName: managerName.trim() || 'Managing Director',
          initials: makeInitials(fullName.trim()),
          baseMonthlySalary: Math.max(0, Number(baseMonthlySalary) || 0),
          annualLeaveBalance: 14,
          sickLeaveBalance: 7,
          workSchedule: '09:00 – 17:30 (Mon–Fri)',
          role: 'employee',
          isDemo: false,
        };
        await onAddEmployee(newEmployee, createAuthAccount);
      }
      setFormOpen(false);
    } catch {
      // handled via toast
    } finally {
      setSaving(false);
    }
  };

  const handleToggleDeactivate = async (emp: Employee) => {
    setSaving(true);
    try {
      const nextStatus: EmploymentStatus =
        emp.employmentStatus === 'Inactive' ? 'Active' : 'Inactive';
      const updated = { ...emp, employmentStatus: nextStatus };
      await onUpdateEmployee(updated);
      if (selectedEmployee?.employeeId === emp.employeeId) {
        setSelectedEmployee(updated);
      }
      setConfirmDeactivate(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="cb-pane p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
          <div className="relative flex-1 max-w-md">
            <Search className="h-4 w-4 cb-faint absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by name, ID, email, or designation..."
              aria-label="Search employees"
              className="cb-input rounded-full pl-9"
            />
          </div>

          <Select
            value={departmentFilter}
            onChange={(val) => setDepartmentFilter(val)}
            ariaLabel="Filter by department"
            menuMinWidth={210}
            options={[
              { value: 'All', label: 'All Departments' },
              ...DEPARTMENTS.map((dept) => ({ value: dept, label: dept })),
            ]}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-3">
          <div className="flex items-center gap-1 p-1 cb-well rounded-full overflow-x-auto">
            {STATUS_OPTIONS.map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  statusFilter === status
                    ? 'bg-[var(--cb-glass-3)] text-[var(--cb-text)] shadow-xs'
                    : 'cb-muted hover:text-[var(--cb-text)]'
                }`}
              >
                {status}
              </button>
            ))}
          </div>

          <button type="button" onClick={openAddModal} className="cb-btn cb-btn-ink cursor-pointer">
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add Employee</span>
          </button>
        </div>
      </div>

      {/* Directory Table */}
      <div className="cb-pane overflow-hidden">
        <div className="px-6 py-3.5 border-b border-[var(--cb-line)] flex items-center justify-between text-xs cb-faint">
          <span>
            Showing <strong className="font-bold text-[var(--cb-text)] tabular-nums">{filteredEmployees.length}</strong> of{' '}
            <strong className="font-bold text-[var(--cb-text)] tabular-nums">{employees.length}</strong> employees
          </span>
          <span>Deactivate employees instead of permanently deleting records</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--cb-line)] bg-[var(--cb-surface-2)] text-[12px] font-semibold cb-muted">
                <th className="py-3 px-6 whitespace-nowrap">Employee ID</th>
                <th className="py-3 px-4 whitespace-nowrap">Employee</th>
                <th className="py-3 px-4 whitespace-nowrap">Department</th>
                <th className="py-3 px-4 whitespace-nowrap">Designation</th>
                <th className="py-3 px-4 whitespace-nowrap">Email</th>
                <th className="py-3 px-4 whitespace-nowrap">Phone</th>
                <th className="py-3 px-4 whitespace-nowrap">Status</th>
                <th className="py-3 px-6 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--cb-line)] text-sm">
              {filteredEmployees.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 px-6 text-center text-sm cb-faint">
                    No employees match the current search or filter criteria.
                  </td>
                </tr>
              ) : (
                filteredEmployees.map((emp) => (
                  <tr
                    key={emp.employeeId}
                    onClick={() => setSelectedEmployee(emp)}
                    className="cb-row cursor-pointer"
                  >
                    <td className="py-3 px-6 text-xs tabular-nums cb-muted whitespace-nowrap">
                      {emp.employeeId}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-3">
                        <Avatar src={emp.avatarUrl} name={emp.fullName} initials={emp.initials} size="sm" />
                        <div>
                          <div className="font-display font-bold text-[var(--cb-text)]">{emp.fullName}</div>
                          <div className="text-[11px] cb-faint">
                            {emp.uid ? 'Account linked' : 'Pending login link'}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 cb-muted whitespace-nowrap">{emp.department}</td>
                    <td className="py-3 px-4 text-[var(--cb-text)] whitespace-nowrap">{emp.designation}</td>
                    <td className="py-3 px-4 cb-faint text-xs whitespace-nowrap">{emp.email}</td>
                    <td className="py-3 px-4 cb-faint text-xs tabular-nums whitespace-nowrap">{emp.phone || '—'}</td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <StatusText status={emp.employmentStatus} />
                    </td>
                    <td className="py-3 px-6 text-right whitespace-nowrap space-x-3">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openEditModal(emp);
                        }}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--cb-primary-ink)] hover:underline cursor-pointer"
                      >
                        <PencilLine className="h-3.5 w-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setConfirmDeactivate(emp);
                        }}
                        className="inline-flex items-center gap-1 text-xs font-semibold hover:underline cursor-pointer"
                        style={{ color: emp.employmentStatus === 'Inactive' ? 'var(--cb-up)' : 'var(--cb-down)' }}
                      >
                        {emp.employmentStatus === 'Inactive' ? (
                          <>
                            <UserPlus className="h-3.5 w-3.5" />
                            Reactivate
                          </>
                        ) : (
                          <>
                            <UserX className="h-3.5 w-3.5" />
                            Deactivate
                          </>
                        )}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Employee Profile Modal */}
      <Modal
        open={selectedEmployee !== null}
        onClose={() => setSelectedEmployee(null)}
        title={selectedEmployee ? selectedEmployee.fullName : ''}
        subtitle={
          selectedEmployee
            ? `${selectedEmployee.employeeId} · ${selectedEmployee.designation} · ${selectedEmployee.department}`
            : undefined
        }
        maxWidthClass="max-w-2xl"
      >
        {selectedEmployee && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[var(--cb-line)]">
              <div className="flex items-center gap-4">
                <Avatar src={selectedEmployee.avatarUrl} name={selectedEmployee.fullName} initials={selectedEmployee.initials} size="xl" />
                <div>
                  <div className="flex items-center gap-2.5">
                    <h3 className="text-lg font-display font-bold text-[var(--cb-text)]">
                      {selectedEmployee.fullName}
                    </h3>
                    <StatusText status={selectedEmployee.employmentStatus} />
                  </div>
                  <p className="text-sm cb-muted">{selectedEmployee.designation}</p>
                  <p className="text-xs cb-faint mt-0.5">
                    Reports to {selectedEmployee.managerName} · {selectedEmployee.employmentType}
                  </p>
                </div>
              </div>
              <div className="text-left sm:text-right">
                <div className="text-xs cb-faint">Base Monthly Salary</div>
                <div className="text-lg font-display font-bold text-[var(--cb-text)] tabular-nums">
                  {selectedEmployee.baseMonthlySalary.toLocaleString()}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div className="space-y-2.5">
                <div className="flex items-center gap-2.5 cb-muted">
                  <Mail className="h-4 w-4 cb-faint shrink-0" />
                  <span className="truncate">{selectedEmployee.email}</span>
                </div>
                <div className="flex items-center gap-2.5 cb-muted">
                  <Phone className="h-4 w-4 cb-faint shrink-0" />
                  <span className="text-xs tabular-nums">{selectedEmployee.phone || 'Not provided'}</span>
                </div>
                <div className="flex items-center gap-2.5 cb-muted">
                  <Home className="h-4 w-4 cb-faint shrink-0" />
                  <span className="text-xs">{selectedEmployee.address || 'Not provided'}</span>
                </div>
              </div>
              <div className="space-y-2.5">
                <div className="flex items-center gap-2.5 cb-muted">
                  <MapPin className="h-4 w-4 cb-faint shrink-0" />
                  <span>{selectedEmployee.location}</span>
                </div>
                <div className="flex items-center gap-2.5 cb-muted">
                  <Calendar className="h-4 w-4 cb-faint shrink-0" />
                  <span>Joined <span className="text-xs tabular-nums">{selectedEmployee.joinDate}</span></span>
                </div>
                <div className="flex items-center gap-2.5 cb-muted">
                  <UserCheck className="h-4 w-4 cb-faint shrink-0" />
                  <span>{selectedEmployee.workSchedule}</span>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-[var(--cb-line)]">
              <h4 className="text-xs font-display font-bold text-[var(--cb-text)] mb-3">
                Recent Attendance History
              </h4>
              {selectedEmployeeAttendance.length === 0 ? (
                <p className="text-xs cb-faint">No attendance records logged yet.</p>
              ) : (
                <div className="border border-[var(--cb-line)] rounded-[16px] overflow-hidden">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-[var(--cb-well)] cb-muted border-b border-[var(--cb-line)]">
                      <tr>
                        <th className="py-2 px-3">Date</th>
                        <th className="py-2 px-3">Check-in</th>
                        <th className="py-2 px-3">Check-out</th>
                        <th className="py-2 px-3">Hours</th>
                        <th className="py-2 px-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--cb-line)]">
                      {selectedEmployeeAttendance.map((rec) => (
                        <tr key={rec.id}>
                          <td className="py-2 px-3 tabular-nums text-[var(--cb-text)]">{rec.date}</td>
                          <td className="py-2 px-3 tabular-nums cb-muted">{rec.checkIn}</td>
                          <td className="py-2 px-3 tabular-nums cb-muted">{rec.checkOut}</td>
                          <td className="py-2 px-3 tabular-nums cb-muted">{rec.workingHours.toFixed(1)}h</td>
                          <td className="py-2 px-3"><StatusText status={rec.status} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Add / Edit Employee Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingEmployee ? `Edit ${editingEmployee.fullName}` : 'Add New Employee'}
        subtitle={
          editingEmployee
            ? `Employee ID ${editingEmployee.employeeId} cannot be changed.`
            : 'Creates the Firestore employee record and optionally invites via Firebase Auth.'
        }
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div
              className="p-3 rounded-[14px] text-xs font-semibold"
              style={{ backgroundColor: 'var(--cb-down-soft)', color: 'var(--cb-down)' }}
            >
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold cb-muted mb-1">Full Name *</label>
              <input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} className="cb-input" required />
            </div>

            <div>
              <label className="block text-xs font-semibold cb-muted mb-1">Department *</label>
              <Select
                value={department}
                onChange={(val) => setDepartment(val)}
                ariaLabel="Department"
                variant="field"
                options={DEPARTMENTS.map((dept) => ({ value: dept, label: dept }))}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold cb-muted mb-1">Designation *</label>
              <input type="text" value={designation} onChange={(e) => setDesignation(e.target.value)} className="cb-input" required />
            </div>

            <div>
              <label className="block text-xs font-semibold cb-muted mb-1">Corporate Email *</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="cb-input" required />
            </div>

            <div>
              <label className="block text-xs font-semibold cb-muted mb-1">Phone Number</label>
              <input type="text" value={phone} onChange={(e) => setPhone(e.target.value)} className="cb-input tabular-nums" />
            </div>

            <div>
              <label className="block text-xs font-semibold cb-muted mb-1">Joining Date</label>
              <input type="date" value={joinDate} onChange={(e) => setJoinDate(e.target.value)} className="cb-input tabular-nums" />
            </div>

            <div>
              <label className="block text-xs font-semibold cb-muted mb-1">Employment Status</label>
              <Select
                value={employmentStatus}
                onChange={(val) => setEmploymentStatus(val)}
                ariaLabel="Employment status"
                variant="field"
                options={[
                  { value: 'Active', label: 'Active' },
                  { value: 'Probation', label: 'Probation' },
                  { value: 'On Leave', label: 'On Leave' },
                  { value: 'Inactive', label: 'Inactive' },
                ]}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold cb-muted mb-1">Employment Type</label>
              <Select
                value={employmentType}
                onChange={(val) => setEmploymentType(val)}
                ariaLabel="Employment type"
                variant="field"
                options={[
                  { value: 'Full-Time', label: 'Full-Time' },
                  { value: 'Contract', label: 'Contract' },
                  { value: 'Part-Time', label: 'Part-Time' },
                ]}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold cb-muted mb-1">Base Monthly Salary</label>
              <input
                type="number"
                min={0}
                step={1000}
                value={baseMonthlySalary}
                onChange={(e) => setBaseMonthlySalary(e.target.value)}
                className="cb-input tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold cb-muted mb-1">Reporting Manager</label>
              <input type="text" value={managerName} onChange={(e) => setManagerName(e.target.value)} className="cb-input" />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold cb-muted mb-1">Residential Address</label>
              <input type="text" value={address} onChange={(e) => setAddress(e.target.value)} className="cb-input" />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold cb-muted mb-1">Office Location</label>
              <input type="text" value={location} onChange={(e) => setLocation(e.target.value)} className="cb-input" />
            </div>
          </div>

          {!editingEmployee ? (
            <label className="flex items-start gap-2.5 p-3 rounded-[14px] cb-well cursor-pointer">
              <input
                type="checkbox"
                checked={createAuthAccount}
                onChange={(e) => setCreateAuthAccount(e.target.checked)}
                className="mt-0.5 accent-[var(--cb-primary)]"
              />
              <span className="text-xs cb-muted leading-relaxed">
                <strong className="text-[var(--cb-text)] block">Provision Firebase login account & send password setup email</strong>
                Requires Email/Password enabled in Firebase Console. If disabled, the profile still saves and links automatically on first Google sign-in.
              </span>
            </label>
          ) : !editingEmployee.uid ? (
            <div className="p-3.5 rounded-[14px] cb-well flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs cb-muted leading-relaxed">
                <strong className="text-[var(--cb-text)] block">Login account not linked yet</strong>
                Provision an Auth login (requires Email/Password enabled) or have the employee sign in with Google using this email.
              </div>
              <button
                type="button"
                disabled={provisioning}
                onClick={async () => {
                  setProvisioning(true);
                  try {
                    const newUid = await onProvisionExistingEmployee(editingEmployee);
                    if (newUid) {
                      const updated = { ...editingEmployee, uid: newUid };
                      setEditingEmployee(updated);
                      if (selectedEmployee?.employeeId === updated.employeeId) {
                        setSelectedEmployee(updated);
                      }
                    }
                  } finally {
                    setProvisioning(false);
                  }
                }}
                className="cb-btn h-8 px-3 text-xs shrink-0 cursor-pointer disabled:opacity-60"
              >
                {provisioning ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <KeyRound className="h-3.5 w-3.5" />}
                <span>Provision Login</span>
              </button>
            </div>
          ) : (
            <div className="p-3.5 rounded-[14px] cb-well flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs cb-muted leading-relaxed">
                <strong className="text-[var(--cb-text)] block">Firebase account linked</strong>
                Sync historical attendance, leave, working hours, and payroll records created before first login.
              </div>
              <button
                type="button"
                disabled={syncingRecords}
                onClick={async () => {
                  setSyncingRecords(true);
                  try {
                    await onSyncEmployeeRecords(editingEmployee);
                  } finally {
                    setSyncingRecords(false);
                  }
                }}
                className="cb-btn h-8 px-3 text-xs shrink-0 cursor-pointer disabled:opacity-60"
              >
                {syncingRecords ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
                <span>Sync Records</span>
              </button>
            </div>
          )}

          <div className="pt-4 border-t border-[var(--cb-line)] flex items-center justify-end gap-2.5">
            <button type="button" onClick={() => setFormOpen(false)} className="cb-btn cb-btn-ghost cursor-pointer">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="cb-btn cb-btn-ink cursor-pointer disabled:opacity-60">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{editingEmployee ? 'Save Changes' : 'Add Employee'}</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Deactivate / Reactivate Confirmation Modal */}
      <Modal
        open={confirmDeactivate !== null}
        onClose={() => setConfirmDeactivate(null)}
        title={confirmDeactivate?.employmentStatus === 'Inactive' ? 'Reactivate Employee' : 'Deactivate Employee'}
        maxWidthClass="max-w-md"
      >
        {confirmDeactivate && (
          <div className="space-y-4">
            <p className="text-sm cb-muted leading-relaxed">
              {confirmDeactivate.employmentStatus === 'Inactive'
                ? `Reactivate ${confirmDeactivate.fullName} (${confirmDeactivate.employeeId}) so they appear as Active in the directory and attendance roster?`
                : `Deactivate ${confirmDeactivate.fullName} (${confirmDeactivate.employeeId})? Their historical attendance, leave, and payroll records will remain safely preserved.`}
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button type="button" onClick={() => setConfirmDeactivate(null)} className="cb-btn cb-btn-ghost cursor-pointer">
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleToggleDeactivate(confirmDeactivate)}
                className="cb-btn cb-btn-ink cursor-pointer disabled:opacity-60"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{confirmDeactivate.employmentStatus === 'Inactive' ? 'Confirm Reactivation' : 'Confirm Deactivation'}</span>
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
