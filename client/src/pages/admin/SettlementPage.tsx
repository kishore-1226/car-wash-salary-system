import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BadgeCheck, IndianRupee, Trash2, History } from 'lucide-react';
import { apiRequest } from '../../api/client';
import { EmployeeMonthSummary, PaymentMethod } from '../../types';
import { MonthYearSelector } from '../../components/MonthYearSelector';
import { Time12Input } from '../../components/Time12Input';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import {
  formatDateTime12h,
  formatINR,
  formatMonthYear,
  getCurrentTime12h,
  getTodayYYYYMMDD,
  labelPaymentMethod,
} from '../../utils/format';
import { useToast } from '../../components/Toast';

export const SettlementPage: React.FC = () => {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [rows, setRows] = useState<EmployeeMonthSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const [payTarget, setPayTarget] = useState<EmployeeMonthSummary | null>(null);
  const [payForm, setPayForm] = useState({
    amount: '',
    date: getTodayYYYYMMDD(),
    time: getCurrentTime12h(),
    paymentMethod: 'CASH' as PaymentMethod,
    notes: '',
  });
  const [savingPay, setSavingPay] = useState(false);

  const [historyTarget, setHistoryTarget] = useState<EmployeeMonthSummary | null>(null);
  const [deletePaymentId, setDeletePaymentId] = useState<string | null>(null);
  const [deletingPayment, setDeletingPayment] = useState(false);

  const { showSuccess, showError } = useToast();

  const loadSettlements = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ settlements: EmployeeMonthSummary[] }>(
        `/settlements?year=${year}&month=${month}`
      );
      setRows(res.settlements);
      if (historyTarget) {
        const refreshed = res.settlements.find(
          (s) => s.employee.id === historyTarget.employee.id
        );
        setHistoryTarget(refreshed ?? null);
      }
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Failed to load settlements');
    } finally {
      setLoading(false);
    }
  }, [year, month, showError]);

  useEffect(() => {
    loadSettlements();
  }, [loadSettlements]);

  const openPaymentModal = (row: EmployeeMonthSummary) => {
    setPayTarget(row);
    setPayForm({
      amount: row.remainingBalance > 0 ? String(row.remainingBalance) : '',
      date: getTodayYYYYMMDD(),
      time: getCurrentTime12h(),
      paymentMethod: 'CASH',
      notes: '',
    });
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    const amount = Number(payForm.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      showError('Enter a valid positive payment amount.');
      return;
    }

    setSavingPay(true);
    try {
      await apiRequest('/settlements/payments', {
        method: 'POST',
        body: JSON.stringify({
          employeeId: payTarget.employee.id,
          year,
          month,
          amount,
          date: payForm.date,
          time: payForm.time,
          paymentMethod: payForm.paymentMethod,
          notes: payForm.notes || undefined,
        }),
      });
      showSuccess(`Recorded ${formatINR(amount)} payment for ${payTarget.employee.name}.`);
      setPayTarget(null);
      await loadSettlements();
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Failed to record payment');
    } finally {
      setSavingPay(false);
    }
  };

  const handleDeletePayment = async () => {
    if (!deletePaymentId) return;
    setDeletingPayment(true);
    try {
      await apiRequest(`/settlements/payments/${deletePaymentId}`, { method: 'DELETE' });
      showSuccess('Payment removed and remaining balance updated.');
      setDeletePaymentId(null);
      await loadSettlements();
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Failed to delete payment');
    } finally {
      setDeletingPayment(false);
    }
  };

  const totals = rows.reduce(
    (acc, r) => ({
      grossEarned: acc.grossEarned + r.grossEarned,
      totalDeductions: acc.totalDeductions + r.totalDeductions,
      previousPendingBalance: acc.previousPendingBalance + r.previousPendingBalance,
      netPayable: acc.netPayable + r.netPayable,
      amountPaid: acc.amountPaid + r.amountPaid,
      remainingBalance: acc.remainingBalance + r.remainingBalance,
    }),
    {
      grossEarned: 0,
      totalDeductions: 0,
      previousPendingBalance: 0,
      netPayable: 0,
      amountPaid: 0,
      remainingBalance: 0,
    }
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Monthly Salary Settlement</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Review complete monthly earnings, deductions, carry-forward balances, and record final
            payments manually
          </p>
        </div>
        <MonthYearSelector
          year={year}
          month={month}
          onChange={(y, m) => {
            setYear(y);
            setMonth(m);
          }}
        />
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        <SummaryTile label="Gross Earned" value={formatINR(totals.grossEarned)} tone="emerald" />
        <SummaryTile
          label="Total Deductions"
          value={formatINR(totals.totalDeductions)}
          tone="blue"
        />
        <SummaryTile
          label="Prev Pending"
          value={formatINR(totals.previousPendingBalance)}
          tone="slate"
        />
        <SummaryTile label="Net Payable" value={formatINR(totals.netPayable)} tone="slate" />
        <SummaryTile label="Already Paid" value={formatINR(totals.amountPaid)} tone="teal" />
        <SummaryTile
          label="Remaining Balance"
          value={formatINR(totals.remainingBalance)}
          tone={totals.remainingBalance < 0 ? 'rose' : 'amber'}
        />
      </div>

      {/* Settlement Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs whitespace-nowrap">
            <thead className="bg-slate-50 border-b border-slate-200 uppercase text-slate-500">
              <tr>
                <th className="px-3 py-3 font-semibold sticky left-0 bg-slate-50 z-10">Employee</th>
                <th className="px-3 py-3 font-semibold text-right">Daily Rate</th>
                <th className="px-3 py-3 font-semibold text-center">Present</th>
                <th className="px-3 py-3 font-semibold text-center">Absent</th>
                <th className="px-3 py-3 font-semibold text-right">Gross Earned</th>
                <th className="px-3 py-3 font-semibold text-right">Daily Adv</th>
                <th className="px-3 py-3 font-semibold text-right">Recharge</th>
                <th className="px-3 py-3 font-semibold text-right">Emerg Adv</th>
                <th className="px-3 py-3 font-semibold text-right">Daily Food</th>
                <th className="px-3 py-3 font-semibold text-right">Rice</th>
                <th className="px-3 py-3 font-semibold text-right">Gas</th>
                <th className="px-3 py-3 font-semibold text-right">Total Ded</th>
                <th className="px-3 py-3 font-semibold text-right">Prev Bal</th>
                <th className="px-3 py-3 font-semibold text-right">Net Payable</th>
                <th className="px-3 py-3 font-semibold text-right">Paid</th>
                <th className="px-3 py-3 font-semibold text-right">Remaining</th>
                <th className="px-3 py-3 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={17} className="px-4 py-10 text-center text-slate-400">
                    Calculating monthly settlements...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={17} className="px-4 py-10 text-center text-slate-400">
                    No employee records for {formatMonthYear(year, month)}.
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.employee.id} className="hover:bg-slate-50/70">
                    <td className="px-3 py-3 sticky left-0 bg-white z-10 border-r border-slate-100">
                      <Link
                        to={`/admin/employees/${r.employee.id}`}
                        className="font-bold text-blue-700 hover:underline"
                      >
                        {r.employee.name}
                      </Link>
                      <div className="text-[11px] text-slate-500">{r.employee.employeeCode}</div>
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">
                      {r.rateConfigured ? formatINR(r.dailyRate) : 'Not set'}
                    </td>
                    <td className="px-3 py-3 text-center font-semibold text-emerald-700 tabular-nums">
                      {r.presentDays}
                      {r.halfDays > 0 ? `+${r.halfDays}H` : ''}
                    </td>
                    <td className="px-3 py-3 text-center font-semibold text-amber-700 tabular-nums">
                      {r.absentDays}
                    </td>
                    <td className="px-3 py-3 text-right font-bold text-emerald-700 tabular-nums">
                      {formatINR(r.grossEarned)}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">{formatINR(r.dailyAdvance)}</td>
                    <td className="px-3 py-3 text-right tabular-nums">
                      {formatINR(r.mobileRecharge)}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">
                      {formatINR(r.emergencyAdvance)}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">{formatINR(r.dailyFood)}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{formatINR(r.monthlyRice)}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{formatINR(r.gas)}</td>
                    <td className="px-3 py-3 text-right font-semibold text-slate-900 tabular-nums">
                      {formatINR(r.totalDeductions)}
                    </td>
                    <td
                      className={`px-3 py-3 text-right tabular-nums ${
                        r.previousPendingBalance < 0 ? 'text-rose-600' : 'text-slate-600'
                      }`}
                    >
                      {formatINR(r.previousPendingBalance)}
                    </td>
                    <td
                      className={`px-3 py-3 text-right font-bold tabular-nums ${
                        r.netPayable < 0 ? 'text-rose-600' : 'text-slate-900'
                      }`}
                    >
                      {formatINR(r.netPayable)}
                    </td>
                    <td className="px-3 py-3 text-right font-semibold text-teal-700 tabular-nums">
                      {formatINR(r.amountPaid)}
                    </td>
                    <td
                      className={`px-3 py-3 text-right font-extrabold tabular-nums ${
                        r.remainingBalance < 0
                          ? 'text-rose-600'
                          : r.remainingBalance === 0
                            ? 'text-emerald-700'
                            : 'text-slate-900'
                      }`}
                    >
                      {formatINR(r.remainingBalance)}
                    </td>
                    <td className="px-3 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openPaymentModal(r)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold"
                        >
                          <IndianRupee className="w-3 h-3" /> Pay
                        </button>
                        {r.payments.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setHistoryTarget(r)}
                            className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                            title="View Payment History"
                          >
                            <History className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Record Payment Modal */}
      {payTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-lg w-full p-6 border border-slate-200">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-teal-100 text-teal-700">
                <BadgeCheck className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-900">Record Salary Payment</h2>
                <p className="text-xs text-slate-500">
                  {payTarget.employee.name} ({payTarget.employee.employeeCode}) ·{' '}
                  {formatMonthYear(year, month)}
                </p>
              </div>
            </div>

            <div className="mt-4 rounded-xl bg-slate-50 border border-slate-200 p-3 flex justify-between text-xs">
              <span>Current Remaining Balance:</span>
              <span
                className={`font-bold tabular-nums ${
                  payTarget.remainingBalance < 0 ? 'text-rose-600' : 'text-slate-900'
                }`}
              >
                {formatINR(payTarget.remainingBalance)}
              </span>
            </div>

            <form onSubmit={handleRecordPayment} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Payment Amount (₹) *
                  </label>
                  <input
                    type="number"
                    required
                    min="0.01"
                    step="0.01"
                    value={payForm.amount}
                    onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
                    placeholder="Enter payment ₹"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Payment Method *
                  </label>
                  <select
                    value={payForm.paymentMethod}
                    onChange={(e) =>
                      setPayForm({ ...payForm, paymentMethod: e.target.value as PaymentMethod })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-blue-500 focus:outline-none"
                  >
                    <option value="CASH">Cash</option>
                    <option value="UPI">UPI</option>
                    <option value="BANK_TRANSFER">Bank Transfer</option>
                    <option value="OTHER">Other</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Payment Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={payForm.date}
                    onChange={(e) => setPayForm({ ...payForm, date: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <Time12Input
                  label="Payment Time (12h) *"
                  value={payForm.time}
                  onChange={(t) => setPayForm({ ...payForm, time: t })}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Notes</label>
                <input
                  type="text"
                  value={payForm.notes}
                  onChange={(e) => setPayForm({ ...payForm, notes: e.target.value })}
                  placeholder="Optional reference or note"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setPayTarget(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPay}
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold disabled:opacity-60"
                >
                  {savingPay ? 'Recording...' : 'Record Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Payment History Drawer Modal */}
      {historyTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-lg w-full p-6 border border-slate-200">
            <h3 className="text-lg font-bold text-slate-900">
              Payments for {historyTarget.employee.name}
            </h3>
            <p className="text-xs text-slate-500 mb-4">{formatMonthYear(year, month)}</p>
            <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
              {historyTarget.payments.map((p) => (
                <div key={p.id} className="py-3 flex items-center justify-between gap-3 text-sm">
                  <div>
                    <p className="font-semibold text-slate-900">
                      {formatINR(p.amount)} · {labelPaymentMethod(p.paymentMethod)}
                    </p>
                    <p className="text-xs text-slate-500">{formatDateTime12h(p.paidAt)}</p>
                    {p.notes && <p className="text-xs text-slate-600 mt-0.5">{p.notes}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={() => setDeletePaymentId(p.id)}
                    className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                    title="Delete Payment"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setHistoryTarget(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deletePaymentId)}
        title="Delete Salary Payment?"
        message="This will remove the recorded salary payment and update the employee's remaining balance."
        confirmLabel="Delete Payment"
        loading={deletingPayment}
        onConfirm={handleDeletePayment}
        onCancel={() => setDeletePaymentId(null)}
      />
    </div>
  );
};

const SummaryTile: React.FC<{ label: string; value: string; tone: string }> = ({
  label,
  value,
  tone,
}) => {
  const cls: Record<string, string> = {
    emerald: 'bg-emerald-50 border-emerald-200 text-emerald-950',
    blue: 'bg-blue-50 border-blue-200 text-blue-950',
    teal: 'bg-teal-50 border-teal-200 text-teal-950',
    amber: 'bg-amber-50 border-amber-200 text-amber-950',
    rose: 'bg-rose-50 border-rose-200 text-rose-950',
    slate: 'bg-white border-slate-200 text-slate-900',
  };
  return (
    <div className={`rounded-xl border p-3.5 shadow-sm ${cls[tone]}`}>
      <p className="text-[11px] font-semibold uppercase opacity-75">{label}</p>
      <p className="mt-1 text-base font-bold tabular-nums">{value}</p>
    </div>
  );
};
