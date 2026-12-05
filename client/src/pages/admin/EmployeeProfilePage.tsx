import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Phone, Calendar, User, IndianRupee, Wallet } from 'lucide-react';
import { apiRequest } from '../../api/client';
import { EmployeeMonthSummary } from '../../types';
import { MonthYearSelector } from '../../components/MonthYearSelector';
import { EmployeeLedgerBlocks } from '../../components/EmployeeLedgerBlocks';
import { formatMonthYear, formatUTCDateDDMMYYYY } from '../../utils/format';
import { useToast } from '../../components/Toast';

export const EmployeeProfilePage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [summary, setSummary] = useState<EmployeeMonthSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const { showError } = useToast();

  const loadProfile = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const res = await apiRequest<{ summary: EmployeeMonthSummary }>(
        `/dashboard/employee/${id}?year=${year}&month=${month}`
      );
      setSummary(res.summary);
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Failed to load employee profile');
    } finally {
      setLoading(false);
    }
  }, [id, year, month, showError]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <Link
            to="/admin/employees"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Employees
          </Link>
          <h1 className="text-2xl font-bold text-slate-900">
            {summary ? summary.employee.name : 'Employee Profile'}
          </h1>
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

      {summary && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-slate-700">
            <span className="font-mono font-bold text-slate-900 bg-slate-100 px-2.5 py-1 rounded-lg">
              {summary.employee.employeeCode}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Phone className="w-4 h-4 text-slate-400" />
              {summary.employee.phone}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-slate-400" />
              Joined {formatUTCDateDDMMYYYY(summary.employee.joiningDate)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <User className="w-4 h-4 text-slate-400" />@{summary.employee.username}
            </span>
            <span
              className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                summary.employee.status === 'ACTIVE'
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-slate-200 text-slate-700'
              }`}
            >
              {summary.employee.status === 'ACTIVE' ? 'Active' : 'Inactive'}
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              to="/admin/salary-rates"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700"
            >
              <IndianRupee className="w-3.5 h-3.5" /> Set Rate
            </Link>
            <Link
              to="/admin/advances"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-xs font-semibold text-white"
            >
              <Wallet className="w-3.5 h-3.5" /> Record Advance
            </Link>
          </div>
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          Loading {formatMonthYear(year, month)} ledger...
        </div>
      ) : summary ? (
        <EmployeeLedgerBlocks summary={summary} />
      ) : null}
    </div>
  );
};
