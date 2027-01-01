import React, { useMemo, useState } from 'react';
import { Search, Plus, Mail, Phone, MapPin, Calendar, UserCheck } from 'lucide-react';
import type {
  AttendanceRecord,
  Department,
  Employee,
  EmploymentStatus,
} from '../../types/oms';
import { Avatar } from '../common/Avatar';
import { StatusText } from '../common/StatusText';
import { Modal } from '../common/Modal';

interface EmployeesModuleProps {
  employees: Employee[];
  attendance: AttendanceRecord[];
  onAddEmployee: (employee: Employee) => void;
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
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState<'All' | Department>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | EmploymentStatus>('All');
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [addModalOpen, setAddModalOpen] = useState(false);

  // Add employee form state
  const [fullName, setFullName] = useState('');
  const [department, setDepartment] = useState<Department>('Engineering');
  const [designation, setDesignation] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('+65 6812 ');
  const [location, setLocation] = useState('HQ · Floor 12');
  const [employmentStatus, setEmploymentStatus] = useState<EmploymentStatus>('Active');
  const [baseMonthlySalary, setBaseMonthlySalary] = useState('6000');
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
        emp.id.toLowerCase().includes(q) ||
        emp.email.toLowerCase().includes(q) ||
        emp.designation.toLowerCase().includes(q);
      return matchesDepartment && matchesStatus && matchesSearch;
    });
  }, [employees, searchQuery, departmentFilter, statusFilter]);

  const selectedEmployeeAttendance = useMemo(() => {
    if (!selectedEmployee) return [];
    return attendance
      .filter((a) => a.employeeId === selectedEmployee.id)
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 5);
  }, [attendance, selectedEmployee]);

  const handleCreateEmployee = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !designation.trim() || !email.trim()) {
      setFormError('Full name, designation, and corporate email are required.');
      return;
    }

    const nextNumber = 1001 + employees.length;
    const parts = fullName.trim().split(/\s+/);
    const initials =
      parts.length === 1
        ? parts[0].slice(0, 2).toUpperCase()
        : `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();

    const newEmployee: Employee = {
      id: `EMP-${nextNumber}`,
      fullName: fullName.trim(),
      department,
      designation: designation.trim(),
      email: email.trim().toLowerCase(),
      phone: phone.trim() || '+65 6812 4099',
      location: location.trim() || 'HQ · Floor 12',
      employmentStatus,
      employmentType: 'Full-Time',
      joinDate: '2027-01-01',
      managerName: 'Vikram Menon',
      initials,
      baseMonthlySalary: Math.max(2500, Number(baseMonthlySalary) || 5500),
      annualLeaveBalance: 20,
      sickLeaveBalance: 12,
      workSchedule: '09:00 – 18:00 (Mon–Fri)',
      isDemoRecord: true,
    };

    onAddEmployee(newEmployee);
    setFullName('');
    setDesignation('');
    setEmail('');
    setFormError('');
    setAddModalOpen(false);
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

          <select
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value as 'All' | Department)}
            aria-label="Filter by department"
            className="cb-input sm:w-auto rounded-full px-4"
          >
            <option value="All">All Departments</option>
            {DEPARTMENTS.map((dept) => (
              <option key={dept} value={dept}>
                {dept}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-3">
          <div className="flex items-center gap-1 p-1 cb-well rounded-full overflow-x-auto">
            {STATUS_OPTIONS.map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-full transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === status
                    ? 'bg-[var(--cb-glass-3)] text-[var(--cb-text)] shadow-xs'
                    : 'cb-muted hover:text-[var(--cb-text)]'
                }`}
              >
                {status}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="cb-btn cb-btn-ink"
          >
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
          <span>Click any row to inspect profile details</span>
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
                <th className="py-3 px-4 whitespace-nowrap">Status</th>
                <th className="py-3 px-6 text-right whitespace-nowrap">Profile</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--cb-line)] text-sm">
              {filteredEmployees.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 px-6 text-center text-sm cb-faint">
                    No employees match the current search or filter criteria.
                  </td>
                </tr>
              ) : (
                filteredEmployees.map((emp) => (
                  <tr
                    key={emp.id}
                    onClick={() => setSelectedEmployee(emp)}
                    className="cb-row cursor-pointer"
                  >
                    <td className="py-3 px-6 font-mono text-xs tabular-nums cb-muted whitespace-nowrap">
                      {emp.id}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="flex items-center gap-3">
                        <Avatar
                          src={emp.avatarUrl}
                          name={emp.fullName}
                          initials={emp.initials}
                          size="sm"
                        />
                        <span className="font-display font-bold text-[var(--cb-text)]">{emp.fullName}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 cb-muted whitespace-nowrap">{emp.department}</td>
                    <td className="py-3 px-4 text-[var(--cb-text)] whitespace-nowrap">{emp.designation}</td>
                    <td className="py-3 px-4 cb-faint text-xs whitespace-nowrap">{emp.email}</td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <StatusText status={emp.employmentStatus} />
                    </td>
                    <td className="py-3 px-6 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedEmployee(emp);
                        }}
                        className="text-xs font-semibold text-[var(--cb-primary-ink)] hover:underline"
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Employee Detail Modal */}
      <Modal
        open={selectedEmployee !== null}
        onClose={() => setSelectedEmployee(null)}
        title={selectedEmployee ? selectedEmployee.fullName : ''}
        subtitle={
          selectedEmployee
            ? `${selectedEmployee.id} · ${selectedEmployee.designation} · ${selectedEmployee.department}`
            : undefined
        }
        maxWidthClass="max-w-2xl"
      >
        {selectedEmployee && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[var(--cb-line)]">
              <div className="flex items-center gap-4">
                <Avatar
                  src={selectedEmployee.avatarUrl}
                  name={selectedEmployee.fullName}
                  initials={selectedEmployee.initials}
                  size="xl"
                />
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
                <div className="text-lg font-display font-bold text-[var(--cb-text)] font-mono tabular-nums">
                  ${selectedEmployee.baseMonthlySalary.toLocaleString()}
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
                  <span className="font-mono text-xs tabular-nums">{selectedEmployee.phone}</span>
                </div>
                <div className="flex items-center gap-2.5 cb-muted">
                  <MapPin className="h-4 w-4 cb-faint shrink-0" />
                  <span>{selectedEmployee.location}</span>
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center gap-2.5 cb-muted">
                  <Calendar className="h-4 w-4 cb-faint shrink-0" />
                  <span>
                    Joined <span className="font-mono text-xs tabular-nums">{selectedEmployee.joinDate}</span>
                  </span>
                </div>
                <div className="flex items-center gap-2.5 cb-muted">
                  <UserCheck className="h-4 w-4 cb-faint shrink-0" />
                  <span>Schedule: {selectedEmployee.workSchedule}</span>
                </div>
                <div className="text-xs cb-muted pt-1">
                  Leave Balances:{' '}
                  <strong className="font-mono tabular-nums text-[var(--cb-text)]">
                    {selectedEmployee.annualLeaveBalance}d Annual
                  </strong>{' '}
                  ·{' '}
                  <strong className="font-mono tabular-nums text-[var(--cb-text)]">
                    {selectedEmployee.sickLeaveBalance}d Sick
                  </strong>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-[var(--cb-line)]">
              <h4 className="text-xs font-display font-bold text-[var(--cb-text)] mb-3">
                Recent Attendance History
              </h4>
              {selectedEmployeeAttendance.length === 0 ? (
                <p className="text-xs cb-faint">No recent attendance records logged.</p>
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
                          <td className="py-2 px-3 font-mono tabular-nums text-[var(--cb-text)]">{rec.date}</td>
                          <td className="py-2 px-3 font-mono tabular-nums cb-muted">{rec.checkIn}</td>
                          <td className="py-2 px-3 font-mono tabular-nums cb-muted">{rec.checkOut}</td>
                          <td className="py-2 px-3 font-mono tabular-nums cb-muted">
                            {rec.workingHours.toFixed(1)}h
                          </td>
                          <td className="py-2 px-3">
                            <StatusText status={rec.status} />
                          </td>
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

      {/* Add Employee Modal */}
      <Modal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title="Add New Employee"
        subtitle="Adds a record to the current browser demo session (not persisted to Firestore yet)."
      >
        <form onSubmit={handleCreateEmployee} className="space-y-4">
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
              <label className="block text-xs font-semibold cb-muted mb-1">
                Full Name *
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Jordan Patel"
                className="cb-input"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold cb-muted mb-1">
                Department *
              </label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value as Department)}
                className="cb-input"
              >
                {DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold cb-muted mb-1">
                Designation *
              </label>
              <input
                type="text"
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                placeholder="e.g. Operations Coordinator"
                className="cb-input"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold cb-muted mb-1">
                Corporate Email *
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="jordan.patel@northstar-ops.demo"
                className="cb-input"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold cb-muted mb-1">
                Employment Status
              </label>
              <select
                value={employmentStatus}
                onChange={(e) => setEmploymentStatus(e.target.value as EmploymentStatus)}
                className="cb-input"
              >
                <option value="Active">Active</option>
                <option value="Probation">Probation</option>
                <option value="On Leave">On Leave</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold cb-muted mb-1">
                Base Monthly Salary (USD)
              </label>
              <input
                type="number"
                min={1000}
                step={100}
                value={baseMonthlySalary}
                onChange={(e) => setBaseMonthlySalary(e.target.value)}
                className="cb-input font-mono tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold cb-muted mb-1">
                Office Location
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="cb-input"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold cb-muted mb-1">
                Phone Extension
              </label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="cb-input font-mono"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-[var(--cb-line)] flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setAddModalOpen(false)}
              className="cb-btn cb-btn-ghost"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="cb-btn cb-btn-ink"
            >
              Add to Demo Directory
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
