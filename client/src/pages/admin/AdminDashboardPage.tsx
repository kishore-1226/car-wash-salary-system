import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  UserCheck,
  UserX,
  IndianRupee,
  Wallet,
  Utensils,
  Scissors,
  Clock4,
  Trash2,
  ArrowRight,
  AlertCircle,
} from 'lucide-react';
import { apiRequest } from '../../api/client';
import { EmployeeMonthSummary } from '../../types';
import { MonthYearSelector } from '../../components/MonthYearSelector';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { formatINR, formatMonthYear } from '../../utils/format';
import { useToast } from '../../components/Toast';

interface AdminDashboardResponse {
  year: number;
  month: number;
  metrics: {
    totalActiveEmployees: number;
    presentToday: number;
    halfDayToday: number;
    absentToday: number;
    unmarkedToday: number;
    totalSalaryAccumulated: number;
    totalAdvancesGiven: number;
    totalFoodExpenses: number;
    totalDeductions: number;
    totalPaid: number;
    totalPendingSalary: number;
  };
  employees: EmployeeMonthSummary[];
}

export const AdminDashboardPage: React.FC = () => {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [data, setData] = useState<AdminDashboardResponse | null>(null);
  const [hasSampleData, setHasSampleData] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [loading, setLoading] = useState(true);
  const { showSuccess, showError } = useToast();

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const [dash, sampleStatus] = await Promise.all([
        apiRequest<AdminDashboardResponse>(`/dashboard/admin?year=${year}&month=${month}`),
        apiRequest<{ hasSampleData: boolean }>('/setup/sample-status'),
      ]);
      setData(dash);
      setHasSampleData(sampleStatus.hasSampleData);
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  }, [year, month, showError]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleClearSample = async () => {
    setClearing(true);
    try {
      await apiRequest('/setup/sample-data', { method: 'DELETE' });
      showSuccess('All sample test data removed cleanly.');
      setConfirmClearOpen(false);
      await loadDashboard();
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Failed to remove sample data');
    } finally {
      setClearing(false);
    }
  };

  const metrics = data?.metrics;
  const unconfiguredRates =
    data?.employees.filter((e) => e.employee.status === 'ACTIVE' && !e.rateConfigured).length ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Admin Dashboard</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Overview for {formatMonthYear(year, month)}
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

      {hasSampleData && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-2.5 text-sm text-amber-900">
            <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Sample test records are currently loaded.</p>
              <p className="text-xs text-amber-800">
                When you are ready to enter real business data, you can remove all sample data in
                one click.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setConfirmClearOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Remove Sample Data
          </button>
        </div>
      )}

      {unconfiguredRates > 0 && (
        <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <p className="text-sm text-blue-900">
            <span className="font-semibold">{unconfiguredRates}</span> active{' '}
            {unconfiguredRates === 1 ? 'employee does' : 'employees do'} not have a daily salary
            rate configured for {formatMonthYear(year, month)}.
          </p>
          <Link
            to="/admin/salary-rates"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-900 shrink-0"
          >
            Configure Monthly Rates <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      {/* 8 Summary Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Active Employees"
          value={String(metrics?.totalActiveEmployees ?? 0)}
          subtitle="Dynamic roster"
          icon={<Users className="w-4 h-4" />}
          tone="slate"
        />
        <MetricCard
          title="Present Today"
          value={String(metrics?.presentToday ?? 0)}
          subtitle={
            metrics?.halfDayToday
              ? `${metrics.halfDayToday} half-day · ${metrics.unmarkedToday} unmarked`
              : `${metrics?.unmarkedToday ?? 0} unmarked today`
          }
          icon={<UserCheck className="w-4 h-4" />}
          tone="emerald"
        />
        <MetricCard
          title="Absent Today"
          value={String(metrics?.absentToday ?? 0)}
          subtitle="No daily salary added"
          icon={<UserX className="w-4 h-4" />}
          tone="amber"
        />
        <MetricCard
          title="Salary Accumulated"
          value={formatINR(metrics?.totalSalaryAccumulated)}
          subtitle={formatMonthYear(year, month)}
          icon={<IndianRupee className="w-4 h-4" />}
          tone="emerald"
        />
        <MetricCard
          title="Advances Given"
          value={formatINR(metrics?.totalAdvancesGiven)}
          subtitle="Daily, Recharge & Emergency"
          icon={<Wallet className="w-4 h-4" />}
          tone="blue"
        />
        <MetricCard
          title="Food Expenses"
          value={formatINR(metrics?.totalFoodExpenses)}
          subtitle="Daily Food, Rice & Gas"
          icon={<Utensils className="w-4 h-4" />}
          tone="purple"
        />
        <MetricCard
          title="Total Deductions"
          value={formatINR(metrics?.totalDeductions)}
          subtitle="Advances + Food/Rice/Gas"
          icon={<Scissors className="w-4 h-4" />}
          tone="slate"
        />
        <MetricCard
          title="Pending Salary"
          value={formatINR(metrics?.totalPendingSalary)}
          subtitle={`Paid so far: ${formatINR(metrics?.totalPaid)}`}
          icon={<Clock4 className="w-4 h-4" />}
          tone={(metrics?.totalPendingSalary ?? 0) < 0 ? 'rose' : 'teal'}
        />
      </div>

      {/* Employee Monthly Summary Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Employee Financial Summary ({formatMonthYear(year, month)})
            </h2>
            <p className="text-xs text-slate-500">
              Click any employee name to open their full profile & 3 deduction blocks
            </p>
          </div>
          <div className="flex gap-2">
            <Link
              to="/admin/attendance"
              className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700"
            >
              Mark Attendance
            </Link>
            <Link
              to="/admin/settlement"
              className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-xs font-semibold text-white"
            >
              Monthly Settlement
            </Link>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Employee</th>
                <th className="px-4 py-3 font-semibold text-right">Daily Rate</th>
                <th className="px-4 py-3 font-semibold text-center">P / A / H</th>
                <th className="px-4 py-3 font-semibold text-right">Earned</th>
                <th className="px-4 py-3 font-semibold text-right">Advances</th>
                <th className="px-4 py-3 font-semibold text-right">Food/Gas</th>
                <th className="px-4 py-3 font-semibold text-right">Prev Bal</th>
                <th className="px-4 py-3 font-semibold text-right">Paid</th>
                <th className="px-4 py-3 font-semibold text-right">Remaining</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-slate-400">
                    Loading dashboard...
                  </td>
                </tr>
              ) : !data || data.employees.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-slate-400">
                    No employees yet.{' '}
                    <Link to="/admin/employees" className="text-blue-600 font-semibold underline">
                      Add your first employee
                    </Link>
                    .
                  </td>
                </tr>
              ) : (
                data.employees.map((row) => (
                  <tr key={row.employee.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <Link
                        to={`/admin/employees/${row.employee.id}`}
                        className="font-semibold text-blue-700 hover:underline"
                      >
                        {row.employee.name}
                      </Link>
                      <div className="text-xs text-slate-500">
                        {row.employee.employeeCode}
                        {row.employee.status === 'INACTIVE' && (
                          <span className="ml-1.5 text-rose-600 font-medium">(Inactive)</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {row.rateConfigured ? (
                        formatINR(row.dailyRate)
                      ) : (
                        <span className="text-xs font-medium text-amber-600">Not set</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center text-xs font-medium tabular-nums">
                      <span className="text-emerald-700">{row.presentDays}</span> /{' '}
                      <span className="text-amber-700">{row.absentDays}</span> /{' '}
                      <span className="text-blue-700">{row.halfDays}</span>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-emerald-700 tabular-nums">
                      {formatINR(row.grossEarned)}
                    </td>
                    <td className="px-4 py-3 text-right text-blue-700 tabular-nums">
                      {formatINR(row.totalAdvances)}
                    </td>
                    <td className="px-4 py-3 text-right text-purple-700 tabular-nums">
                      {formatINR(row.totalFood)}
                    </td>
                    <td
                      className={`px-4 py-3 text-right tabular-nums ${
                        row.previousPendingBalance < 0 ? 'text-rose-600' : 'text-slate-600'
                      }`}
                    >
                      {formatINR(row.previousPendingBalance)}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-700 tabular-nums">
                      {formatINR(row.amountPaid)}
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-bold tabular-nums ${
                        row.remainingBalance < 0 ? 'text-rose-600' : 'text-slate-900'
                      }`}
                    >
                      {formatINR(row.remainingBalance)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmDialog
        open={confirmClearOpen}
        title="Remove All Sample Test Data?"
        message="This will permanently delete all sample employees, sample attendance, sample advances, sample food splits, and sample salary payments. Your Admin account and any manually entered real records will remain untouched."
        confirmLabel="Remove Sample Data"
        loading={clearing}
        onConfirm={handleClearSample}
        onCancel={() => setConfirmClearOpen(false)}
      />
    </div>
  );
};

const toneStyles: Record<string, string> = {
  slate: 'bg-white border-slate-200 text-slate-900',
  emerald: 'bg-emerald-50/70 border-emerald-200 text-emerald-950',
  amber: 'bg-amber-50/70 border-amber-200 text-amber-950',
  blue: 'bg-blue-50/70 border-blue-200 text-blue-950',
  purple: 'bg-purple-50/70 border-purple-200 text-purple-950',
  teal: 'bg-teal-50/70 border-teal-200 text-teal-950',
  rose: 'bg-rose-50/70 border-rose-200 text-rose-950',
};

const iconToneStyles: Record<string, string> = {
  slate: 'bg-slate-100 text-slate-700',
  emerald: 'bg-emerald-100 text-emerald-700',
  amber: 'bg-amber-100 text-amber-700',
  blue: 'bg-blue-100 text-blue-700',
  purple: 'bg-purple-100 text-purple-700',
  teal: 'bg-teal-100 text-teal-700',
  rose: 'bg-rose-100 text-rose-700',
};

const MetricCard: React.FC<{
  title: string;
  value: string;
  subtitle: string;
  icon: React.ReactNode;
  tone: string;
}> = ({ title, value, subtitle, icon, tone }) => (
  <div className={`rounded-2xl border p-5 shadow-sm ${toneStyles[tone]}`}>
    <div className="flex items-center justify-between">
      <span className="text-xs font-semibold uppercase tracking-wider opacity-80">{title}</span>
      <span className={`p-2 rounded-xl ${iconToneStyles[tone]}`}>{icon}</span>
    </div>
    <p className="mt-3 text-2xl font-bold tabular-nums">{value}</p>
    <p className="mt-1 text-xs opacity-75">{subtitle}</p>
  </div>
);
