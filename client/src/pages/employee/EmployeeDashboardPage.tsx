import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../../api/client';
import { EmployeeMonthSummary } from '../../types';
import { MonthYearSelector } from '../../components/MonthYearSelector';
import { EmployeeLedgerBlocks } from '../../components/EmployeeLedgerBlocks';
import { formatMonthYear, formatUTCDateDDMMYYYY } from '../../utils/format';
import { useToast } from '../../components/Toast';

export const EmployeeDashboardPage: React.FC = () => {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [summary, setSummary] = useState<EmployeeMonthSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const { showError } = useToast();

  const loadMyDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ summary: EmployeeMonthSummary }>(
        `/dashboard/my?year=${year}&month=${month}`
      );
      setSummary(res.summary);
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Failed to load your salary dashboard');
    } finally {
      setLoading(false);
    }
  }, [year, month, showError]);

  useEffect(() => {
    loadMyDashboard();
  }, [loadMyDashboard]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            My Salary Dashboard
          </h1>
          {summary && (
            <p className="text-sm text-slate-500 mt-0.5">
              {summary.employee.name} ({summary.employee.employeeCode}) · Joined{' '}
              {formatUTCDateDDMMYYYY(summary.employee.joiningDate)} · Read-Only View
            </p>
          )}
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

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          Loading your {formatMonthYear(year, month)} summary...
        </div>
      ) : summary ? (
        <EmployeeLedgerBlocks summary={summary} readOnly />
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          No salary record found.
        </div>
      )}
    </div>
  );
};
