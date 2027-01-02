import React, { useMemo, useState } from 'react';
import {
  Wallet,
  DollarSign,
  FileCheck2,
  Clock,
  Search,
  ReceiptText,
  Plus,
  Loader2,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { isAdminRole, type AppRole, type CompanySettings, type PayrollRecord, type PayrollStatus } from '../../types/oms';
import { StatCard } from '../common/StatCard';
import { StatusText } from '../common/StatusText';
import { Modal } from '../common/Modal';
import { getMonthPrefix, getSriLankaToday } from '../../utils/dateTime';

interface PayrollModuleProps {
  role: AppRole;
  settings: CompanySettings;
  payrollRecords: PayrollRecord[];
  activeEmployeeCount: number;
  onUpdatePayrollStatus: (id: string, status: PayrollStatus) => Promise<void>;
  onGeneratePayroll: (payPeriod: string, allowancePct: number, deductionPct: number) => Promise<void>;
}

export const PayrollModule: React.FC<PayrollModuleProps> = ({
  role,
  settings,
  payrollRecords,
  activeEmployeeCount,
  onUpdatePayrollStatus,
  onGeneratePayroll,
}) => {
  const isAdmin = isAdminRole(role);
  const currency = settings.currency || 'LKR';
  const today = getSriLankaToday();

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | PayrollStatus>('All');
  const [selectedPayslip, setSelectedPayslip] = useState<PayrollRecord | null>(null);

  const [generateOpen, setGenerateOpen] = useState(false);
  const [payPeriod, setPayPeriod] = useState(getMonthPrefix(today));
  const [allowancePct, setAllowancePct] = useState('10');
  const [deductionPct, setDeductionPct] = useState('8');
  const [generating, setGenerating] = useState(false);

  const totals = useMemo(() => {
    const grossBase = payrollRecords.reduce((s, r) => s + r.baseSalary + r.allowances, 0);
    const overtime = payrollRecords.reduce((s, r) => s + r.overtimePay, 0);
    const netDisbursement = payrollRecords.reduce((s, r) => s + r.netPay, 0);
    const pendingReview = payrollRecords.filter((r) => r.status !== 'Processed').length;
    return { grossBase, overtime, netDisbursement, pendingReview };
  }, [payrollRecords]);

  const departmentCosts = useMemo(() => {
    const map = new Map<string, number>();
    payrollRecords.forEach((rec) => {
      map.set(rec.department, (map.get(rec.department) ?? 0) + rec.netPay);
    });
    return Array.from(map.entries()).map(([department, netPay]) => ({
      department: department.replace(' & ', ' / '),
      netPay,
    }));
  }, [payrollRecords]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return payrollRecords.filter((rec) => {
      const matchesStatus = statusFilter === 'All' || rec.status === statusFilter;
      const matchesSearch =
        q.length === 0 ||
        rec.employeeName.toLowerCase().includes(q) ||
        rec.employeeId.toLowerCase().includes(q) ||
        rec.department.toLowerCase().includes(q) ||
        rec.payPeriod.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [payrollRecords, searchQuery, statusFilter]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payPeriod) return;
    setGenerating(true);
    try {
      await onGeneratePayroll(
        payPeriod,
        Math.max(0, Math.min(100, Number(allowancePct) || 0)),
        Math.max(0, Math.min(100, Number(deductionPct) || 0))
      );
      setGenerateOpen(false);
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          index={0}
          label={isAdmin ? 'Net Monthly Disbursement' : 'My Latest Net Pay'}
          value={`${currency} ${totals.netDisbursement.toLocaleString()}`}
          detail="Calculated from Firestore payroll"
          icon={Wallet}
          tone="ocean"
        />
        <StatCard
          index={1}
          label="Base & Allowances"
          value={`${currency} ${totals.grossBase.toLocaleString()}`}
          detail="Fixed monthly compensation"
          icon={DollarSign}
          tone="sky"
        />
        <StatCard
          index={2}
          label="Overtime Compensation"
          value={`${currency} ${totals.overtime.toLocaleString()}`}
          detail={`Approved OT at ${settings.overtimeMultiplier}x`}
          icon={Clock}
          tone="glass"
        />
        <StatCard
          index={3}
          label="Pending Review / Draft"
          value={totals.pendingReview}
          detail="Awaiting final Admin sign-off"
          icon={FileCheck2}
          tone="lemon"
        />
      </div>

      {/* Department Cost Chart (Admin only) */}
      {isAdmin && departmentCosts.length > 0 && (
        <div className="cb-pane p-6">
          <div className="mb-4">
            <h2 className="text-base font-display font-bold text-[var(--cb-text)]">
              Net Payroll Distribution by Department
            </h2>
            <p className="text-xs cb-faint mt-0.5">Payroll cycle breakdown ({currency})</p>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={departmentCosts} margin={{ top: 8, right: 12, left: 8, bottom: 0 }} barSize={30}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--cb-line)" />
                <XAxis dataKey="department" tick={{ fill: 'var(--cb-faint)', fontSize: 12 }} axisLine={{ stroke: 'var(--cb-line)' }} tickLine={false} />
                <YAxis tickFormatter={(v: number) => `${Math.round(v / 1000)}k`} tick={{ fill: 'var(--cb-faint)', fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(value) => [`${currency} ${Number(value ?? 0).toLocaleString()}`, 'Net Pay']}
                  contentStyle={{
                    backgroundColor: 'var(--cb-float)',
                    borderRadius: '14px',
                    borderColor: 'var(--cb-line-2)',
                    color: 'var(--cb-text)',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="netPay" name="Net Pay" fill="var(--cb-c1)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Payroll Table */}
      <div className="cb-pane overflow-hidden">
        {isAdmin && (
          <div className="p-4 border-b border-[var(--cb-line)] flex flex-col xl:flex-row xl:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="h-4 w-4 cb-faint absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search payroll register..."
                aria-label="Search payroll records"
                className="cb-input rounded-full pl-10 h-[38px]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between sm:justify-end gap-3">
              <div className="flex items-center gap-1 p-1 cb-well rounded-full overflow-x-auto">
                {(['All', 'Processed', 'Pending Review', 'Draft'] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setStatusFilter(status)}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-full transition-colors whitespace-nowrap cursor-pointer ${
                      statusFilter === status
                        ? 'bg-[var(--cb-pill)] text-[var(--cb-on-pill)] shadow-xs'
                        : 'cb-muted hover:text-[var(--cb-text)]'
                    }`}
                  >
                    {status}
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={activeEmployeeCount === 0}
                onClick={() => {
                  setPayPeriod(getMonthPrefix(today));
                  setGenerateOpen(true);
                }}
                className="cb-btn cb-btn-ink h-9 px-3.5 text-xs cursor-pointer shrink-0 disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Generate Payroll</span>
              </button>
            </div>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--cb-line)] text-[12px] font-semibold cb-faint">
                <th className="py-3 px-6 whitespace-nowrap">Employee</th>
                <th className="py-3 px-4 whitespace-nowrap">Period</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Base Salary</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Overtime</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Allowances</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Deductions</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Net Pay</th>
                <th className="py-3 px-4 whitespace-nowrap">Status</th>
                <th className="py-3 px-6 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--cb-line)] text-sm">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 px-6 text-center text-sm cb-faint">
                    {isAdmin
                      ? 'No payroll records yet. Click "Generate Payroll" to create a draft monthly cycle from active employees and approved overtime.'
                      : 'No payroll records available for your account yet.'}
                  </td>
                </tr>
              ) : (
                filteredRecords.map((rec) => (
                  <tr key={rec.id} className="cb-row">
                    <td className="py-3.5 px-6 whitespace-nowrap">
                      <div className="font-display font-bold text-[var(--cb-text)]">{rec.employeeName}</div>
                      <div className="text-xs cb-faint">{rec.employeeId}</div>
                    </td>
                    <td className="py-3.5 px-4 text-xs tabular-nums cb-muted whitespace-nowrap">{rec.payPeriod}</td>
                    <td className="py-3.5 px-4 text-right text-xs tabular-nums cb-muted whitespace-nowrap">
                      {rec.baseSalary.toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4 text-right text-xs tabular-nums font-semibold whitespace-nowrap" style={{ color: 'var(--cb-primary-ink)' }}>
                      {rec.overtimePay.toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4 text-right text-xs tabular-nums cb-muted whitespace-nowrap">
                      {rec.allowances.toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4 text-right text-xs tabular-nums whitespace-nowrap" style={{ color: 'var(--cb-down)' }}>
                      -{rec.deductions.toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4 text-right text-xs tabular-nums font-bold text-[var(--cb-text)] whitespace-nowrap">
                      {rec.netPay.toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap"><StatusText status={rec.status} /></td>
                    <td className="py-3.5 px-6 text-right whitespace-nowrap space-x-3">
                      {isAdmin && rec.status === 'Draft' && (
                        <button
                          type="button"
                          onClick={() => onUpdatePayrollStatus(rec.id, 'Pending Review')}
                          className="text-xs font-semibold hover:underline cursor-pointer"
                          style={{ color: 'var(--cb-warn)' }}
                        >
                          Submit Review
                        </button>
                      )}
                      {isAdmin && rec.status !== 'Processed' && (
                        <button
                          type="button"
                          onClick={() => onUpdatePayrollStatus(rec.id, 'Processed')}
                          className="text-xs font-semibold hover:underline cursor-pointer"
                          style={{ color: 'var(--cb-up)' }}
                        >
                          Mark Processed
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setSelectedPayslip(rec)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--cb-primary-ink)] hover:underline cursor-pointer"
                      >
                        <ReceiptText className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Payslip</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Generate Monthly Payroll Modal (Admin Only) */}
      {isAdmin && (
        <Modal
          open={generateOpen}
          onClose={() => setGenerateOpen(false)}
          title="Generate Monthly Payroll"
          subtitle="Creates Draft payroll entries for active employees not yet generated for the selected month, pulling approved overtime from Working Hours."
          maxWidthClass="max-w-md"
        >
          <form onSubmit={handleGenerate} className="space-y-4">
            <div>
              <label htmlFor="pay-period-input" className="block text-xs font-semibold cb-muted mb-1">
                Pay Period (YYYY-MM)
              </label>
              <input
                id="pay-period-input"
                type="month"
                value={payPeriod}
                onChange={(e) => setPayPeriod(e.target.value)}
                required
                className="cb-input tabular-nums"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="allowance-pct" className="block text-xs font-semibold cb-muted mb-1">
                  Allowances (%)
                </label>
                <input
                  id="allowance-pct"
                  type="number"
                  min={0}
                  max={100}
                  step={0.5}
                  value={allowancePct}
                  onChange={(e) => setAllowancePct(e.target.value)}
                  className="cb-input tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="deduction-pct" className="block text-xs font-semibold cb-muted mb-1">
                  Deductions (%)
                </label>
                <input
                  id="deduction-pct"
                  type="number"
                  min={0}
                  max={100}
                  step={0.5}
                  value={deductionPct}
                  onChange={(e) => setDeductionPct(e.target.value)}
                  className="cb-input tabular-nums"
                />
              </div>
            </div>

            <p className="text-xs cb-faint leading-relaxed">
              Overtime pay uses approved hours for {payPeriod} at {settings.overtimeMultiplier}x hourly rate ({settings.standardDailyHours} hrs/day × 22 days). Existing payroll records for {payPeriod} are never overwritten.
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button type="button" onClick={() => setGenerateOpen(false)} className="cb-btn cb-btn-ghost cursor-pointer">
                Cancel
              </button>
              <button type="submit" disabled={generating} className="cb-btn cb-btn-ink cursor-pointer disabled:opacity-60">
                {generating && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Generate Drafts</span>
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Payslip Detail Modal */}
      <Modal
        open={selectedPayslip !== null}
        onClose={() => setSelectedPayslip(null)}
        title="Payslip Breakdown"
        subtitle={selectedPayslip ? `${selectedPayslip.employeeName} · ${selectedPayslip.payPeriod}` : undefined}
      >
        {selectedPayslip && (
          <div className="space-y-5 text-sm">
            <div className="flex items-start justify-between pb-4 border-b border-[var(--cb-line)]">
              <div>
                <div className="font-display font-bold text-[var(--cb-text)]">{selectedPayslip.employeeName}</div>
                <div className="text-xs cb-faint">{selectedPayslip.employeeId} · {selectedPayslip.designation}</div>
                <div className="text-xs cb-faint">{selectedPayslip.department}</div>
              </div>
              <div className="text-right">
                <StatusText status={selectedPayslip.status} />
                <div className="text-xs cb-faint mt-1">{selectedPayslip.paymentMethod}</div>
              </div>
            </div>
            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between py-1.5 border-b border-[var(--cb-line)]">
                <span className="cb-muted">Base Monthly Salary</span>
                <span className="tabular-nums font-bold text-[var(--cb-text)]">{currency} {selectedPayslip.baseSalary.toLocaleString()}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-[var(--cb-line)]">
                <span className="cb-muted">Overtime Earnings</span>
                <span className="tabular-nums font-bold text-[var(--cb-text)]">{currency} {selectedPayslip.overtimePay.toLocaleString()}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-[var(--cb-line)]">
                <span className="cb-muted">Allowances</span>
                <span className="tabular-nums font-bold text-[var(--cb-text)]">{currency} {selectedPayslip.allowances.toLocaleString()}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-[var(--cb-line)]">
                <span className="cb-muted">Statutory & Tax Deductions</span>
                <span className="tabular-nums font-bold" style={{ color: 'var(--cb-down)' }}>-{currency} {selectedPayslip.deductions.toLocaleString()}</span>
              </div>
              <div className="flex justify-between pt-2 text-sm font-display font-bold text-[var(--cb-text)]">
                <span>Net Disbursement</span>
                <span className="tabular-nums">{currency} {selectedPayslip.netPay.toLocaleString()}</span>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
