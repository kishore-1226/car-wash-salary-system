import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, FileSpreadsheet } from 'lucide-react';
import { apiRequest } from '../../api/client';
import {
  AdvanceCategory,
  AttendanceStatus,
  EmployeeItem,
  ExpenseCategory,
  PaymentMethod,
} from '../../types';
import { MonthYearSelector } from '../../components/MonthYearSelector';
import {
  formatDateDDMMYYYY,
  formatDateTime12h,
  formatINR,
  formatINRForPdf,
  formatMonthYear,
  labelAdvanceCategory,
  labelAttendanceStatus,
  labelExpenseCategory,
  labelPaymentMethod,
} from '../../utils/format';
import { ExportColumn, exportToCsv, exportToPdf } from '../../utils/export';
import { useToast } from '../../components/Toast';

type ReportType =
  | 'daily-salary'
  | 'daily-attendance'
  | 'monthly-salary'
  | 'employee-deduction'
  | 'advance'
  | 'food-expense'
  | 'payment-history';

const REPORT_OPTIONS: Array<{ value: ReportType; label: string; supportsDateRange: boolean }> = [
  { value: 'daily-salary', label: 'Daily Salary Report', supportsDateRange: true },
  { value: 'daily-attendance', label: 'Daily Attendance Report', supportsDateRange: true },
  { value: 'monthly-salary', label: 'Monthly Salary Report', supportsDateRange: false },
  { value: 'employee-deduction', label: 'Employee-Wise Deduction Report', supportsDateRange: false },
  { value: 'advance', label: 'Advance Report', supportsDateRange: true },
  { value: 'food-expense', label: 'Food Expense Report', supportsDateRange: true },
  { value: 'payment-history', label: 'Monthly Payment History', supportsDateRange: true },
];

export const ReportsPage: React.FC = () => {
  const now = new Date();
  const [reportType, setReportType] = useState<ReportType>('monthly-salary');
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [employeeId, setEmployeeId] = useState('');
  const [useDateRange, setUseDateRange] = useState(false);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const [employees, setEmployees] = useState<EmployeeItem[]>([]);
  const [rows, setRows] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);
  const { showError } = useToast();

  const currentMeta = REPORT_OPTIONS.find((r) => r.value === reportType)!;

  useEffect(() => {
    apiRequest<{ employees: EmployeeItem[] }>('/employees?status=ALL')
      .then((res) => setEmployees(res.employees))
      .catch(() => {});
  }, []);

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        year: String(year),
        month: String(month),
      });
      if (employeeId) params.set('employeeId', employeeId);
      if (currentMeta.supportsDateRange && useDateRange) {
        if (fromDate) params.set('fromDate', fromDate);
        if (toDate) params.set('toDate', toDate);
      }

      const res = await apiRequest<{ type: string; rows: Array<Record<string, unknown>> }>(
        `/reports/${reportType}?${params.toString()}`
      );
      setRows(res.rows);
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Failed to load report');
    } finally {
      setLoading(false);
    }
  }, [reportType, year, month, employeeId, useDateRange, fromDate, toDate, currentMeta.supportsDateRange, showError]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const columns: ExportColumn[] = useMemo(() => {
    switch (reportType) {
      case 'daily-salary':
        return [
          { header: 'Date', key: 'date', format: (v) => formatDateDDMMYYYY(String(v)) },
          { header: 'Emp ID', key: 'employeeCode' },
          { header: 'Employee Name', key: 'employeeName' },
          {
            header: 'Status',
            key: 'status',
            format: (v) => labelAttendanceStatus(v as AttendanceStatus),
          },
          {
            header: 'Daily Rate',
            key: 'dailyRate',
            format: (v) => formatINR(Number(v)),
            pdfFormat: (v) => formatINRForPdf(Number(v)),
          },
          {
            header: 'Salary Earned',
            key: 'salaryEarned',
            format: (v) => formatINR(Number(v)),
            pdfFormat: (v) => formatINRForPdf(Number(v)),
          },
        ];
      case 'daily-attendance':
        return [
          { header: 'Date', key: 'date', format: (v) => formatDateDDMMYYYY(String(v)) },
          { header: 'Emp ID', key: 'employeeCode' },
          { header: 'Employee Name', key: 'employeeName' },
          {
            header: 'Attendance',
            key: 'status',
            format: (v) => labelAttendanceStatus(v as AttendanceStatus),
          },
          { header: 'Notes', key: 'notes' },
        ];
      case 'monthly-salary':
        return [
          { header: 'Emp ID', key: 'employeeCode' },
          { header: 'Employee Name', key: 'employeeName' },
          {
            header: 'Daily Rate',
            key: 'dailyRate',
            format: (v) => formatINR(Number(v)),
            pdfFormat: (v) => formatINRForPdf(Number(v)),
          },
          { header: 'Present', key: 'presentDays' },
          { header: 'Absent', key: 'absentDays' },
          {
            header: 'Gross Earned',
            key: 'grossEarned',
            format: (v) => formatINR(Number(v)),
            pdfFormat: (v) => formatINRForPdf(Number(v)),
          },
          {
            header: 'Total Ded',
            key: 'totalDeductions',
            format: (v) => formatINR(Number(v)),
            pdfFormat: (v) => formatINRForPdf(Number(v)),
          },
          {
            header: 'Prev Bal',
            key: 'previousPendingBalance',
            format: (v) => formatINR(Number(v)),
            pdfFormat: (v) => formatINRForPdf(Number(v)),
          },
          {
            header: 'Net Payable',
            key: 'netPayable',
            format: (v) => formatINR(Number(v)),
            pdfFormat: (v) => formatINRForPdf(Number(v)),
          },
          {
            header: 'Paid',
            key: 'amountPaid',
            format: (v) => formatINR(Number(v)),
            pdfFormat: (v) => formatINRForPdf(Number(v)),
          },
          {
            header: 'Remaining',
            key: 'remainingBalance',
            format: (v) => formatINR(Number(v)),
            pdfFormat: (v) => formatINRForPdf(Number(v)),
          },
        ];
      case 'employee-deduction':
        return [
          { header: 'Emp ID', key: 'employeeCode' },
          { header: 'Employee Name', key: 'employeeName' },
          { header: 'Absent Days', key: 'absentDays' },
          {
            header: 'Leave Not Earned',
            key: 'leaveNotEarned',
            format: (v) => formatINR(Number(v)),
            pdfFormat: (v) => formatINRForPdf(Number(v)),
          },
          {
            header: 'Daily Adv',
            key: 'dailyAdvance',
            format: (v) => formatINR(Number(v)),
            pdfFormat: (v) => formatINRForPdf(Number(v)),
          },
          {
            header: 'Recharge',
            key: 'mobileRecharge',
            format: (v) => formatINR(Number(v)),
            pdfFormat: (v) => formatINRForPdf(Number(v)),
          },
          {
            header: 'Emerg Adv',
            key: 'emergencyAdvance',
            format: (v) => formatINR(Number(v)),
            pdfFormat: (v) => formatINRForPdf(Number(v)),
          },
          {
            header: 'Daily Food',
            key: 'dailyFood',
            format: (v) => formatINR(Number(v)),
            pdfFormat: (v) => formatINRForPdf(Number(v)),
          },
          {
            header: 'Rice',
            key: 'monthlyRice',
            format: (v) => formatINR(Number(v)),
            pdfFormat: (v) => formatINRForPdf(Number(v)),
          },
          {
            header: 'Gas',
            key: 'gas',
            format: (v) => formatINR(Number(v)),
            pdfFormat: (v) => formatINRForPdf(Number(v)),
          },
          {
            header: 'Total Ded',
            key: 'totalDeductions',
            format: (v) => formatINR(Number(v)),
            pdfFormat: (v) => formatINRForPdf(Number(v)),
          },
        ];
      case 'advance':
        return [
          { header: 'Date & Time', key: 'occurredAt', format: (v) => formatDateTime12h(String(v)) },
          { header: 'Emp ID', key: 'employeeCode' },
          { header: 'Employee Name', key: 'employeeName' },
          {
            header: 'Category',
            key: 'category',
            format: (v) => labelAdvanceCategory(v as AdvanceCategory),
          },
          {
            header: 'Amount',
            key: 'amount',
            format: (v) => formatINR(Number(v)),
            pdfFormat: (v) => formatINRForPdf(Number(v)),
          },
          { header: 'Notes', key: 'notes' },
        ];
      case 'food-expense':
        return [
          { header: 'Date & Time', key: 'occurredAt', format: (v) => formatDateTime12h(String(v)) },
          { header: 'Emp ID', key: 'employeeCode' },
          { header: 'Employee Name', key: 'employeeName' },
          {
            header: 'Category',
            key: 'category',
            format: (v) => labelExpenseCategory(v as ExpenseCategory),
          },
          {
            header: 'Batch Total',
            key: 'totalBatchAmount',
            format: (v) => formatINR(Number(v)),
            pdfFormat: (v) => formatINRForPdf(Number(v)),
          },
          { header: 'Participants', key: 'participantCount' },
          {
            header: 'Employee Share',
            key: 'shareAmount',
            format: (v) => formatINR(Number(v)),
            pdfFormat: (v) => formatINRForPdf(Number(v)),
          },
          { header: 'Notes', key: 'notes' },
        ];
      case 'payment-history':
        return [
          { header: 'Payment Date & Time', key: 'paidAt', format: (v) => formatDateTime12h(String(v)) },
          { header: 'Salary Month', key: 'salaryMonth' },
          { header: 'Emp ID', key: 'employeeCode' },
          { header: 'Employee Name', key: 'employeeName' },
          {
            header: 'Method',
            key: 'paymentMethod',
            format: (v) => labelPaymentMethod(v as PaymentMethod),
          },
          {
            header: 'Amount Paid',
            key: 'amount',
            format: (v) => formatINR(Number(v)),
            pdfFormat: (v) => formatINRForPdf(Number(v)),
          },
          { header: 'Notes', key: 'notes' },
        ];
    }
  }, [reportType]);

  const handleExportCsv = () => {
    exportToCsv(`${reportType}-${year}-${month}`, columns, rows);
  };

  const handleExportPdf = () => {
    const subtitle =
      currentMeta.supportsDateRange && useDateRange && (fromDate || toDate)
        ? `Range: ${fromDate ? formatDateDDMMYYYY(fromDate) : 'Start'} to ${
            toDate ? formatDateDDMMYYYY(toDate) : 'End'
          }`
        : `Period: ${formatMonthYear(year, month)}`;

    exportToPdf(
      `${reportType}-${year}-${month}`,
      currentMeta.label,
      subtitle,
      columns,
      rows
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Reports &amp; History</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Filter by employee, month, year, or custom date range and export to CSV or PDF
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={rows.length === 0}
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 disabled:opacity-50"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            Export CSV
          </button>
          <button
            type="button"
            disabled={rows.length === 0}
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            Export PDF
          </button>
        </div>
      </div>

      {/* Report Tabs & Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4">
        <div className="flex flex-wrap gap-1.5">
          {REPORT_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setReportType(opt.value)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                reportType === opt.value
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100">
          {(!currentMeta.supportsDateRange || !useDateRange) && (
            <MonthYearSelector
              year={year}
              month={month}
              onChange={(y, m) => {
                setYear(y);
                setMonth(m);
              }}
            />
          )}

          <select
            value={employeeId}
            onChange={(e) => setEmployeeId(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white focus:border-blue-500 focus:outline-none"
          >
            <option value="">All Employees</option>
            {employees.map((e) => (
              <option key={e.id} value={e.id}>
                {e.employeeCode} — {e.name}
              </option>
            ))}
          </select>

          {currentMeta.supportsDateRange && (
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={useDateRange}
                onChange={(e) => setUseDateRange(e.target.checked)}
                className="rounded text-blue-600"
              />
              Custom Date Range
            </label>
          )}

          {currentMeta.supportsDateRange && useDateRange && (
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm"
              />
              <span className="text-xs text-slate-500">to</span>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
          )}
        </div>
      </div>

      {/* Report Data Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs whitespace-nowrap">
            <thead className="bg-slate-50 border-b border-slate-200 uppercase text-slate-500">
              <tr>
                {columns.map((col) => (
                  <th key={col.key} className="px-4 py-3 font-semibold">
                    {col.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={columns.length} className="px-4 py-10 text-center text-slate-400">
                    Generating report...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={columns.length} className="px-4 py-10 text-center text-slate-400">
                    No matching records found for this report.
                  </td>
                </tr>
              ) : (
                rows.map((row, idx) => (
                  <tr key={String(row.id ?? row.employeeId ?? idx)} className="hover:bg-slate-50/70">
                    {columns.map((col) => {
                      const val = row[col.key];
                      const rendered = col.format ? col.format(val, row) : String(val ?? '');
                      return (
                        <td key={col.key} className="px-4 py-3 text-slate-800 tabular-nums">
                          {rendered}
                        </td>
                      );
                    })}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
