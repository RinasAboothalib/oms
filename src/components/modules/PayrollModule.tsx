import React, { useMemo, useState } from 'react';
import { Wallet, DollarSign, FileCheck2, Clock, Search, ReceiptText } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import type { PayrollRecord, PayrollStatus } from '../../types/oms';
import { StatCard } from '../common/StatCard';
import { StatusText } from '../common/StatusText';
import { Modal } from '../common/Modal';

interface PayrollModuleProps {
  payrollRecords: PayrollRecord[];
  onApprovePayrollRecord: (id: string) => void;
}

export const PayrollModule: React.FC<PayrollModuleProps> = ({
  payrollRecords,
  onApprovePayrollRecord,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | PayrollStatus>('All');
  const [selectedPayslip, setSelectedPayslip] = useState<PayrollRecord | null>(null);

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
        rec.department.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [payrollRecords, searchQuery, statusFilter]);

  return (
    <div className="space-y-5">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          index={0}
          label="Net Monthly Disbursement"
          value={`$${totals.netDisbursement.toLocaleString()}`}
          detail="December 2026 sample payroll cohort"
          icon={Wallet}
          tone="ocean"
        />
        <StatCard
          index={1}
          label="Base & Allowances"
          value={`$${totals.grossBase.toLocaleString()}`}
          detail="Fixed monthly compensation"
          icon={DollarSign}
          tone="sky"
        />
        <StatCard
          index={2}
          label="Overtime Compensation"
          value={`$${totals.overtime.toLocaleString()}`}
          detail="Calculated at 1.5x standard hourly rate"
          icon={Clock}
          tone="glass"
        />
        <StatCard
          index={3}
          label="Pending Review / Draft"
          value={totals.pendingReview}
          detail="Records awaiting final finance sign-off"
          icon={FileCheck2}
          tone="lemon"
        />
      </div>

      {/* Department Cost Chart */}
      <div className="cb-pane p-6">
        <div className="mb-4">
          <h2 className="text-base font-display font-bold text-[var(--cb-text)]">
            Net Payroll Distribution by Department
          </h2>
          <p className="text-xs cb-faint mt-0.5">
            December 2026 payroll cycle breakdown (USD · Demo Figures)
          </p>
        </div>
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={departmentCosts}
              margin={{ top: 8, right: 12, left: 4, bottom: 0 }}
              barSize={30}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--cb-line)" />
              <XAxis
                dataKey="department"
                tick={{ fill: 'var(--cb-faint)', fontSize: 12 }}
                axisLine={{ stroke: 'var(--cb-line)' }}
                tickLine={false}
              />
              <YAxis
                tickFormatter={(v: number) => `$${Math.round(v / 1000)}k`}
                tick={{ fill: 'var(--cb-faint)', fontSize: 12 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                formatter={(value) => [`$${Number(value ?? 0).toLocaleString()}`, 'Net Pay']}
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

      {/* Payroll Table */}
      <div className="cb-pane overflow-hidden">
        <div className="p-4 border-b border-[var(--cb-line)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="h-4 w-4 cb-faint absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search payroll register..."
              aria-label="Search payroll records"
              className="cb-input pl-10"
            />
          </div>

          <div className="flex items-center gap-1 p-1 cb-well rounded-full overflow-x-auto">
            {(['All', 'Processed', 'Pending Review', 'Draft'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-full transition-colors whitespace-nowrap ${
                  statusFilter === status
                    ? 'bg-[var(--cb-pill)] text-[var(--cb-on-pill)] shadow-xs'
                    : 'cb-muted hover:text-[var(--cb-text)]'
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--cb-line)] text-[12px] font-semibold cb-faint">
                <th className="py-3 px-6 whitespace-nowrap">Employee</th>
                <th className="py-3 px-4 whitespace-nowrap">Department</th>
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
              {filteredRecords.map((rec) => (
                <tr key={rec.id} className="cb-row">
                  <td className="py-3.5 px-6 whitespace-nowrap">
                    <div className="font-display font-bold text-[var(--cb-text)]">{rec.employeeName}</div>
                    <div className="text-xs font-mono cb-faint">{rec.employeeId}</div>
                  </td>
                  <td className="py-3.5 px-4 cb-muted whitespace-nowrap">{rec.department}</td>
                  <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums cb-muted whitespace-nowrap">
                    ${rec.baseSalary.toLocaleString()}
                  </td>
                  <td
                    className="py-3.5 px-4 text-right font-mono text-xs tabular-nums font-semibold whitespace-nowrap"
                    style={{ color: 'var(--cb-primary-ink)' }}
                  >
                    ${rec.overtimePay.toLocaleString()}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums cb-muted whitespace-nowrap">
                    ${rec.allowances.toLocaleString()}
                  </td>
                  <td
                    className="py-3.5 px-4 text-right font-mono text-xs tabular-nums whitespace-nowrap"
                    style={{ color: 'var(--cb-down)' }}
                  >
                    -${rec.deductions.toLocaleString()}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums font-bold text-[var(--cb-text)] whitespace-nowrap">
                    ${rec.netPay.toLocaleString()}
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <StatusText status={rec.status} />
                  </td>
                  <td className="py-3.5 px-6 text-right whitespace-nowrap space-x-3">
                    {rec.status !== 'Processed' && (
                      <button
                        type="button"
                        onClick={() => onApprovePayrollRecord(rec.id)}
                        className="text-xs font-semibold hover:underline"
                        style={{ color: 'var(--cb-up)' }}
                      >
                        Mark Processed
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setSelectedPayslip(rec)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--cb-primary-ink)] hover:underline"
                    >
                      <ReceiptText className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Payslip</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Payslip Detail Modal */}
      <Modal
        open={selectedPayslip !== null}
        onClose={() => setSelectedPayslip(null)}
        title="Executive Payslip Preview (Demo)"
        subtitle={
          selectedPayslip
            ? `${selectedPayslip.employeeName} · ${selectedPayslip.payPeriod}`
            : undefined
        }
      >
        {selectedPayslip && (
          <div className="space-y-5 text-sm">
            <div className="flex items-start justify-between pb-4 border-b border-[var(--cb-line)]">
              <div>
                <div className="font-display font-bold text-[var(--cb-text)]">{selectedPayslip.employeeName}</div>
                <div className="text-xs cb-faint">
                  {selectedPayslip.employeeId} · {selectedPayslip.designation}
                </div>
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
                <span className="font-mono tabular-nums font-bold text-[var(--cb-text)]">
                  ${selectedPayslip.baseSalary.toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-[var(--cb-line)]">
                <span className="cb-muted">Overtime Earnings (1.5x)</span>
                <span className="font-mono tabular-nums font-bold text-[var(--cb-text)]">
                  ${selectedPayslip.overtimePay.toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-[var(--cb-line)]">
                <span className="cb-muted">Corporate & Transport Allowances</span>
                <span className="font-mono tabular-nums font-bold text-[var(--cb-text)]">
                  ${selectedPayslip.allowances.toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-[var(--cb-line)]">
                <span className="cb-muted">Statutory & Tax Deductions (14%)</span>
                <span className="font-mono tabular-nums font-bold" style={{ color: 'var(--cb-down)' }}>
                  -${selectedPayslip.deductions.toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between pt-2 text-sm font-display font-bold text-[var(--cb-text)]">
                <span>Net Disbursement</span>
                <span className="font-mono tabular-nums">
                  ${selectedPayslip.netPay.toLocaleString()} USD
                </span>
              </div>
            </div>

            <p className="text-[11px] cb-faint">
              Demo calculation preview only. Live payroll disbursements and statutory tax filings require backend integration.
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
};
