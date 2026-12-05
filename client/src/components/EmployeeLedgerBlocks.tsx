import React from 'react';
import {
  IndianRupee,
  CalendarX2,
  Wallet,
  Utensils,
  Receipt,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { EmployeeMonthSummary } from '../types';
import {
  formatDateDDMMYYYY,
  formatDateTime12h,
  formatINR,
  formatMonthYear,
  labelAdvanceCategory,
  labelAttendanceStatus,
  labelExpenseCategory,
  labelPaymentMethod,
} from '../utils/format';

interface EmployeeLedgerBlocksProps {
  summary: EmployeeMonthSummary;
  readOnly?: boolean;
}

export const EmployeeLedgerBlocks: React.FC<EmployeeLedgerBlocksProps> = ({ summary }) => {
  return (
    <div className="space-y-6">
      {/* Top Color-Coded Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Salary Card (Emerald) */}
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
              Salary Accumulated
            </span>
            <span className="p-2 rounded-xl bg-emerald-100 text-emerald-700">
              <IndianRupee className="w-4 h-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-emerald-950 tabular-nums">
            {formatINR(summary.grossEarned)}
          </p>
          <p className="mt-1 text-xs text-emerald-800">
            Daily Rate:{' '}
            {summary.rateConfigured ? (
              <span className="font-semibold">{formatINR(summary.dailyRate)}</span>
            ) : (
              <span className="font-semibold text-amber-700">Not Configured</span>
            )}{' '}
            · Present: {summary.presentDays}d{summary.halfDays > 0 ? ` + ${summary.halfDays}h` : ''}
          </p>
        </div>

        {/* Leave Card (Amber) */}
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-amber-700">
              Leave (Not Earned)
            </span>
            <span className="p-2 rounded-xl bg-amber-100 text-amber-700">
              <CalendarX2 className="w-4 h-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-amber-950 tabular-nums">
            {summary.absentDays} {summary.absentDays === 1 ? 'Day' : 'Days'}
          </p>
          <p className="mt-1 text-xs text-amber-800">
            Not earned: <span className="font-semibold">{formatINR(summary.leaveNotEarned)}</span>{' '}
            (not double-deducted)
          </p>
        </div>

        {/* Advance Card (Blue) */}
        <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-blue-700">
              Total Advances
            </span>
            <span className="p-2 rounded-xl bg-blue-100 text-blue-700">
              <Wallet className="w-4 h-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-blue-950 tabular-nums">
            {formatINR(summary.totalAdvances)}
          </p>
          <p className="mt-1 text-xs text-blue-800">
            Daily {formatINR(summary.dailyAdvance)} · Recharge {formatINR(summary.mobileRecharge)} ·
            Emerg {formatINR(summary.emergencyAdvance)}
          </p>
        </div>

        {/* Food Card (Purple) */}
        <div className="rounded-2xl border border-purple-200 bg-purple-50/70 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-purple-700">
              Food, Rice & Gas
            </span>
            <span className="p-2 rounded-xl bg-purple-100 text-purple-700">
              <Utensils className="w-4 h-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold text-purple-950 tabular-nums">
            {formatINR(summary.totalFood)}
          </p>
          <p className="mt-1 text-xs text-purple-800">
            Food {formatINR(summary.dailyFood)} · Rice {formatINR(summary.monthlyRice)} · Gas{' '}
            {formatINR(summary.gas)}
          </p>
        </div>
      </div>

      {/* Net Payable & Settlement Balance Strip */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm grid grid-cols-2 sm:grid-cols-5 gap-4">
        <div>
          <p className="text-xs text-slate-500">Previous Pending Balance</p>
          <p
            className={`mt-1 text-base font-bold tabular-nums ${
              summary.previousPendingBalance < 0 ? 'text-rose-600' : 'text-slate-900'
            }`}
          >
            {formatINR(summary.previousPendingBalance)}
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Total Deductions</p>
          <p className="mt-1 text-base font-bold text-slate-900 tabular-nums">
            {formatINR(summary.totalDeductions)}
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Net Salary Payable</p>
          <p
            className={`mt-1 text-base font-bold tabular-nums ${
              summary.netPayable < 0 ? 'text-rose-600' : 'text-emerald-700'
            }`}
          >
            {formatINR(summary.netPayable)}
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Already Paid</p>
          <p className="mt-1 text-base font-bold text-blue-700 tabular-nums">
            {formatINR(summary.amountPaid)}
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Remaining Balance</p>
          <p
            className={`mt-1 text-lg font-extrabold tabular-nums ${
              summary.remainingBalance < 0
                ? 'text-rose-600'
                : summary.remainingBalance === 0
                  ? 'text-emerald-700'
                  : 'text-slate-900'
            }`}
          >
            {formatINR(summary.remainingBalance)}
          </p>
        </div>
      </div>

      {/* Three Deduction Blocks + Attendance + Payment History */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* BLOCK A: LEAVE */}
        <div className="rounded-2xl border border-amber-200 bg-white overflow-hidden shadow-sm">
          <div className="bg-amber-50 border-b border-amber-200 px-5 py-3.5 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-amber-950">BLOCK A: LEAVE</h3>
              <p className="text-xs text-amber-800">Absent days & unearned salary</p>
            </div>
            <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-amber-200/70 text-amber-900">
              {summary.absentDays} Absent
            </span>
          </div>
          <div className="p-5 space-y-3">
            <div className="flex justify-between text-sm">
              <span className="text-slate-600">Total Absent Days</span>
              <span className="font-semibold text-slate-900">{summary.absentDays}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-slate-600">Salary Not Earned</span>
              <span className="font-semibold text-amber-700 tabular-nums">
                {formatINR(summary.leaveNotEarned)}
              </span>
            </div>
            <p className="text-xs text-slate-500 bg-slate-50 rounded-lg p-2.5 border border-slate-100">
              Absent days earn ₹0 and are never subtracted twice from Gross Earned.
            </p>
            <div>
              <p className="text-xs font-semibold text-slate-600 uppercase mb-2">Leave Dates</p>
              {summary.absentDates.length === 0 ? (
                <p className="text-xs text-slate-400">No absent days recorded in this month.</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {summary.absentDates.map((d) => (
                    <span
                      key={d}
                      className="text-xs font-medium px-2 py-1 rounded-md bg-amber-50 border border-amber-200 text-amber-900"
                    >
                      {formatDateDDMMYYYY(d)}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* BLOCK B: ADVANCE */}
        <div className="rounded-2xl border border-blue-200 bg-white overflow-hidden shadow-sm">
          <div className="bg-blue-50 border-b border-blue-200 px-5 py-3.5 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-blue-950">BLOCK B: ADVANCE</h3>
              <p className="text-xs text-blue-800">Daily, Recharge & Emergency</p>
            </div>
            <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-blue-200/70 text-blue-900 tabular-nums">
              {formatINR(summary.totalAdvances)}
            </span>
          </div>
          <div className="p-5 space-y-3">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg bg-slate-50 p-2 border border-slate-100">
                <p className="text-[11px] text-slate-500">Daily</p>
                <p className="text-xs font-bold text-slate-900 tabular-nums">
                  {formatINR(summary.dailyAdvance)}
                </p>
              </div>
              <div className="rounded-lg bg-slate-50 p-2 border border-slate-100">
                <p className="text-[11px] text-slate-500">Recharge</p>
                <p className="text-xs font-bold text-slate-900 tabular-nums">
                  {formatINR(summary.mobileRecharge)}
                </p>
              </div>
              <div className="rounded-lg bg-slate-50 p-2 border border-slate-100">
                <p className="text-[11px] text-slate-500">Emergency</p>
                <p className="text-xs font-bold text-slate-900 tabular-nums">
                  {formatINR(summary.emergencyAdvance)}
                </p>
              </div>
            </div>
            <div className="max-h-56 overflow-y-auto divide-y divide-slate-100">
              {summary.advanceTransactions.length === 0 ? (
                <p className="text-xs text-slate-400 py-3">No advances recorded this month.</p>
              ) : (
                summary.advanceTransactions.map((tx) => (
                  <div key={tx.id} className="py-2.5 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-800">
                        {labelAdvanceCategory(tx.category)}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {formatDateTime12h(tx.occurredAt)}
                      </p>
                      {tx.notes && <p className="text-[11px] text-slate-600 mt-0.5">{tx.notes}</p>}
                    </div>
                    <span className="text-xs font-bold text-blue-700 shrink-0 tabular-nums">
                      {formatINR(tx.amount)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* BLOCK C: FOOD */}
        <div className="rounded-2xl border border-purple-200 bg-white overflow-hidden shadow-sm">
          <div className="bg-purple-50 border-b border-purple-200 px-5 py-3.5 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-purple-950">BLOCK C: FOOD</h3>
              <p className="text-xs text-purple-800">Daily Food, Monthly Rice & Gas</p>
            </div>
            <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-purple-200/70 text-purple-900 tabular-nums">
              {formatINR(summary.totalFood)}
            </span>
          </div>
          <div className="p-5 space-y-3">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg bg-slate-50 p-2 border border-slate-100">
                <p className="text-[11px] text-slate-500">Daily Food</p>
                <p className="text-xs font-bold text-slate-900 tabular-nums">
                  {formatINR(summary.dailyFood)}
                </p>
              </div>
              <div className="rounded-lg bg-slate-50 p-2 border border-slate-100">
                <p className="text-[11px] text-slate-500">Monthly Rice</p>
                <p className="text-xs font-bold text-slate-900 tabular-nums">
                  {formatINR(summary.monthlyRice)}
                </p>
              </div>
              <div className="rounded-lg bg-slate-50 p-2 border border-slate-100">
                <p className="text-[11px] text-slate-500">Gas</p>
                <p className="text-xs font-bold text-slate-900 tabular-nums">
                  {formatINR(summary.gas)}
                </p>
              </div>
            </div>
            <div className="max-h-56 overflow-y-auto divide-y divide-slate-100">
              {summary.foodAllocations.length === 0 ? (
                <p className="text-xs text-slate-400 py-3">
                  No food, rice, or gas shares charged this month.
                </p>
              ) : (
                summary.foodAllocations.map((al) => (
                  <div key={al.id} className="py-2.5 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-800">
                        {labelExpenseCategory(al.category)}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {formatDateTime12h(al.occurredAt)} · Split {formatINR(al.totalBatchAmount)} /{' '}
                        {al.participantCount}
                      </p>
                      {al.notes && <p className="text-[11px] text-slate-600 mt-0.5">{al.notes}</p>}
                    </div>
                    <span className="text-xs font-bold text-purple-700 shrink-0 tabular-nums">
                      {formatINR(al.shareAmount)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Attendance Log & Payment History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Attendance History */}
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Clock className="w-4 h-4 text-emerald-600" />
              Attendance History ({formatMonthYear(summary.year, summary.month)})
            </h3>
            <span className="text-xs text-slate-500">
              {summary.attendanceRecords.length} entries
            </span>
          </div>
          <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 px-5">
            {summary.attendanceRecords.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">
                No attendance marked for this month yet.
              </p>
            ) : (
              summary.attendanceRecords.map((rec) => {
                const earned =
                  rec.status === 'PRESENT'
                    ? summary.dailyRate
                    : rec.status === 'HALF_DAY'
                      ? summary.halfDayRate
                      : 0;
                return (
                  <div key={rec.id} className="py-2.5 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-semibold text-slate-800">
                        {formatDateDDMMYYYY(rec.date)}
                      </span>
                      {rec.notes && <span className="ml-2 text-slate-500">({rec.notes})</span>}
                    </div>
                    <div className="flex items-center gap-3">
                      <span
                        className={`px-2 py-0.5 rounded-full font-semibold ${
                          rec.status === 'PRESENT'
                            ? 'bg-emerald-100 text-emerald-800'
                            : rec.status === 'HALF_DAY'
                              ? 'bg-blue-100 text-blue-800'
                              : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {labelAttendanceStatus(rec.status)}
                      </span>
                      <span className="font-semibold text-slate-800 w-20 text-right tabular-nums">
                        +{formatINR(earned)}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Payment History */}
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Receipt className="w-4 h-4 text-teal-600" />
              Payment History ({formatMonthYear(summary.year, summary.month)})
            </h3>
            <span className="text-xs font-semibold text-teal-700 tabular-nums">
              Paid: {formatINR(summary.amountPaid)}
            </span>
          </div>
          <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 px-5">
            {summary.payments.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">
                No salary payments recorded for this month yet.
              </p>
            ) : (
              summary.payments.map((p) => (
                <div key={p.id} className="py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                      <CheckCircle2 className="w-3.5 h-3.5 text-teal-600" />
                      <span>{labelPaymentMethod(p.paymentMethod)}</span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {formatDateTime12h(p.paidAt)}
                    </p>
                    {p.notes && <p className="text-[11px] text-slate-600 mt-0.5">{p.notes}</p>}
                  </div>
                  <span className="text-sm font-bold text-teal-700 tabular-nums">
                    {formatINR(p.amount)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
