import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, CalendarDays, Table2, Save } from 'lucide-react';
import { apiRequest } from '../../api/client';
import { AttendanceStatus, EmploymentStatus } from '../../types';
import { MonthYearSelector } from '../../components/MonthYearSelector';
import {
  formatDateDDMMYYYY,
  formatMonthYear,
  getTodayYYYYMMDD,
  labelAttendanceStatus,
} from '../../utils/format';
import { useToast } from '../../components/Toast';

interface AttendanceApiResponse {
  year: number;
  month: number;
  employees: Array<{
    id: string;
    employeeCode: string;
    name: string;
    status: EmploymentStatus;
  }>;
  records: Array<{
    id: string;
    employeeId: string;
    date: string;
    status: AttendanceStatus;
    notes: string | null;
  }>;
}

export const AttendancePage: React.FC = () => {
  const now = new Date();
  const [selectedDate, setSelectedDate] = useState(getTodayYYYYMMDD());
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [viewMode, setViewMode] = useState<'daily' | 'calendar'>('daily');
  const [calendarEmployeeId, setCalendarEmployeeId] = useState<string>('');

  const [data, setData] = useState<AttendanceApiResponse | null>(null);
  const [dailyDraft, setDailyDraft] = useState<
    Record<string, { status: AttendanceStatus; notes: string }>
  >({});
  const [loading, setLoading] = useState(true);
  const [savingBulk, setSavingBulk] = useState(false);

  const { showSuccess, showError } = useToast();

  // Keep year/month synced when date picker changes in daily mode
  const handleDateChange = (newDate: string) => {
    setSelectedDate(newDate);
    if (/^\d{4}-\d{2}-\d{2}$/.test(newDate)) {
      const [y, m] = newDate.split('-').map(Number);
      setYear(y);
      setMonth(m);
    }
  };

  const loadAttendance = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<AttendanceApiResponse>(
        `/attendance?year=${year}&month=${month}`
      );
      setData(res);
      if (!calendarEmployeeId && res.employees.length > 0) {
        setCalendarEmployeeId(res.employees[0].id);
      }
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Failed to load attendance');
    } finally {
      setLoading(false);
    }
  }, [year, month, calendarEmployeeId, showError]);

  useEffect(() => {
    loadAttendance();
  }, [loadAttendance]);

  // Populate daily draft whenever data or selectedDate changes
  useEffect(() => {
    if (!data) return;
    const next: Record<string, { status: AttendanceStatus; notes: string }> = {};
    for (const emp of data.employees) {
      const existing = data.records.find(
        (r) => r.employeeId === emp.id && r.date === selectedDate
      );
      if (existing) {
        next[emp.id] = { status: existing.status, notes: existing.notes ?? '' };
      }
    }
    setDailyDraft(next);
  }, [data, selectedDate]);

  const setEmployeeStatus = (employeeId: string, status: AttendanceStatus) => {
    setDailyDraft((prev) => ({
      ...prev,
      [employeeId]: {
        status,
        notes: prev[employeeId]?.notes ?? '',
      },
    }));
  };

  const markAll = (status: AttendanceStatus) => {
    if (!data) return;
    const next: Record<string, { status: AttendanceStatus; notes: string }> = {};
    for (const emp of data.employees) {
      next[emp.id] = { status, notes: dailyDraft[emp.id]?.notes ?? '' };
    }
    setDailyDraft(next);
  };

  const saveDailyAttendance = async () => {
    if (!data) return;
    const records = Object.entries(dailyDraft).map(([employeeId, val]) => ({
      employeeId,
      status: val.status,
      notes: val.notes || undefined,
    }));
    if (records.length === 0) {
      showError('Select attendance for at least one employee before saving.');
      return;
    }
    setSavingBulk(true);
    try {
      await apiRequest('/attendance/bulk', {
        method: 'PUT',
        body: JSON.stringify({ date: selectedDate, records }),
      });
      showSuccess(`Attendance saved for ${formatDateDDMMYYYY(selectedDate)}.`);
      await loadAttendance();
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Failed to save attendance');
    } finally {
      setSavingBulk(false);
    }
  };

  const quickMarkSingle = async (
    employeeId: string,
    date: string,
    status: AttendanceStatus
  ) => {
    try {
      await apiRequest('/attendance/mark', {
        method: 'PUT',
        body: JSON.stringify({ employeeId, date, status }),
      });
      showSuccess(`Updated ${formatDateDDMMYYYY(date)} to ${labelAttendanceStatus(status)}.`);
      await loadAttendance();
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Failed to update attendance');
    }
  };

  const monthlyStats = useMemo(() => {
    const map = new Map<string, { present: number; absent: number; half: number }>();
    if (!data) return map;
    for (const emp of data.employees) {
      map.set(emp.id, { present: 0, absent: 0, half: 0 });
    }
    for (const rec of data.records) {
      const s = map.get(rec.employeeId);
      if (!s) continue;
      if (rec.status === 'PRESENT') s.present += 1;
      else if (rec.status === 'ABSENT') s.absent += 1;
      else if (rec.status === 'HALF_DAY') s.half += 1;
    }
    return map;
  }, [data]);

  const calendarDays = useMemo(() => {
    const daysInMonth = new Date(year, month, 0).getDate();
    const firstDayWeekday = new Date(year, month - 1, 1).getDay(); // 0=Sun
    const cells: Array<{ day: number | null; isoDate: string | null }> = [];
    for (let i = 0; i < firstDayWeekday; i++) {
      cells.push({ day: null, isoDate: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ day: d, isoDate: iso });
    }
    return cells;
  }, [year, month]);

  const calendarRecordsMap = useMemo(() => {
    const map = new Map<string, AttendanceStatus>();
    if (!data || !calendarEmployeeId) return map;
    for (const rec of data.records) {
      if (rec.employeeId === calendarEmployeeId) {
        map.set(rec.date, rec.status);
      }
    }
    return map;
  }, [data, calendarEmployeeId]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Attendance Management</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Mark daily attendance, edit past dates, and automatically accumulate daily salary
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-slate-200/70 p-1 self-start">
          <button
            type="button"
            onClick={() => setViewMode('daily')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold ${
              viewMode === 'daily' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            <Table2 className="w-4 h-4" /> Daily Table
          </button>
          <button
            type="button"
            onClick={() => setViewMode('calendar')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold ${
              viewMode === 'calendar' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            <CalendarDays className="w-4 h-4" /> Monthly Calendar
          </button>
        </div>
      </div>

      {viewMode === 'daily' ? (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1">
                  Select Date
                </label>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => handleDateChange(e.target.value)}
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm font-medium focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div className="pt-5 text-sm font-semibold text-slate-700">
                {formatDateDDMMYYYY(selectedDate)}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => markAll('PRESENT')}
                className="px-3 py-2 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold"
              >
                Mark All Present
              </button>
              <button
                type="button"
                onClick={() => markAll('ABSENT')}
                className="px-3 py-2 rounded-xl border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-semibold"
              >
                Mark All Absent
              </button>
              <button
                type="button"
                disabled={savingBulk}
                onClick={saveDailyAttendance}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm disabled:opacity-60"
              >
                <Save className="w-4 h-4" />
                {savingBulk ? 'Saving...' : 'Save Attendance'}
              </button>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Employee</th>
                    <th className="px-4 py-3 font-semibold">Status for {formatDateDDMMYYYY(selectedDate)}</th>
                    <th className="px-4 py-3 font-semibold">Notes</th>
                    <th className="px-4 py-3 font-semibold text-right">
                      {formatMonthYear(year, month)} Totals (P / A / H)
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-10 text-center text-slate-400">
                        Loading attendance...
                      </td>
                    </tr>
                  ) : !data || data.employees.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-10 text-center text-slate-400">
                        No active employees found.
                      </td>
                    </tr>
                  ) : (
                    data.employees.map((emp) => {
                      const current = dailyDraft[emp.id];
                      const stats = monthlyStats.get(emp.id) ?? { present: 0, absent: 0, half: 0 };
                      return (
                        <tr key={emp.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3">
                            <div className="font-semibold text-slate-900">{emp.name}</div>
                            <div className="text-xs text-slate-500">{emp.employeeCode}</div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="inline-flex flex-wrap gap-1.5">
                              {(
                                [
                                  {
                                    val: 'PRESENT',
                                    label: 'Present',
                                    activeCls: 'bg-emerald-600 text-white border-emerald-600',
                                    idleCls: 'bg-white text-slate-700 border-slate-300 hover:bg-emerald-50',
                                  },
                                  {
                                    val: 'ABSENT',
                                    label: 'Absent / Leave',
                                    activeCls: 'bg-amber-600 text-white border-amber-600',
                                    idleCls: 'bg-white text-slate-700 border-slate-300 hover:bg-amber-50',
                                  },
                                  {
                                    val: 'HALF_DAY',
                                    label: 'Half Day',
                                    activeCls: 'bg-blue-600 text-white border-blue-600',
                                    idleCls: 'bg-white text-slate-700 border-slate-300 hover:bg-blue-50',
                                  },
                                ] as const
                              ).map((opt) => {
                                const isActive = current?.status === opt.val;
                                return (
                                  <button
                                    key={opt.val}
                                    type="button"
                                    onClick={() => setEmployeeStatus(emp.id, opt.val)}
                                    className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                                      isActive ? opt.activeCls : opt.idleCls
                                    }`}
                                  >
                                    {isActive && <Check className="w-3.5 h-3.5" />}
                                    {opt.label}
                                  </button>
                                );
                              })}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <input
                              type="text"
                              value={current?.notes ?? ''}
                              onChange={(e) =>
                                setDailyDraft((prev) => ({
                                  ...prev,
                                  [emp.id]: {
                                    status: prev[emp.id]?.status ?? 'PRESENT',
                                    notes: e.target.value,
                                  },
                                }))
                              }
                              placeholder="Optional note"
                              className="w-full min-w-[140px] rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
                            />
                          </td>
                          <td className="px-4 py-3 text-right text-xs font-semibold tabular-nums">
                            <span className="text-emerald-700">{stats.present}P</span> ·{' '}
                            <span className="text-amber-700">{stats.absent}A</span> ·{' '}
                            <span className="text-blue-700">{stats.half}H</span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={calendarEmployeeId}
                onChange={(e) => setCalendarEmployeeId(e.target.value)}
                className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm font-semibold text-slate-800 bg-white focus:border-blue-500 focus:outline-none"
              >
                {data?.employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.employeeCode} — {emp.name}
                  </option>
                ))}
              </select>
              {calendarEmployeeId && (
                <div className="text-xs font-semibold text-slate-600">
                  Present: {monthlyStats.get(calendarEmployeeId)?.present ?? 0} · Absent:{' '}
                  {monthlyStats.get(calendarEmployeeId)?.absent ?? 0} · Half Day:{' '}
                  {monthlyStats.get(calendarEmployeeId)?.half ?? 0}
                </div>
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

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <p className="text-xs text-slate-500 mb-4">
              Click any date cell to cycle status: Present → Absent → Half Day
            </p>
            <div className="grid grid-cols-7 gap-2 text-center text-xs font-bold text-slate-500 mb-2">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <div key={d} className="py-1">
                  {d}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-2">
              {calendarDays.map((cell, idx) => {
                if (!cell.day || !cell.isoDate) {
                  return <div key={`empty-${idx}`} className="h-20 rounded-xl bg-slate-50/50" />;
                }
                const status = calendarRecordsMap.get(cell.isoDate);
                const nextStatus: AttendanceStatus =
                  status === 'PRESENT'
                    ? 'ABSENT'
                    : status === 'ABSENT'
                      ? 'HALF_DAY'
                      : 'PRESENT';

                const cardCls =
                  status === 'PRESENT'
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                    : status === 'ABSENT'
                      ? 'bg-amber-50 border-amber-300 text-amber-900'
                      : status === 'HALF_DAY'
                        ? 'bg-blue-50 border-blue-300 text-blue-900'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50';

                return (
                  <button
                    key={cell.isoDate}
                    type="button"
                    disabled={!calendarEmployeeId}
                    onClick={() => quickMarkSingle(calendarEmployeeId, cell.isoDate!, nextStatus)}
                    className={`h-20 rounded-xl border p-2 flex flex-col justify-between text-left transition-colors ${cardCls}`}
                  >
                    <span className="text-xs font-bold">{cell.day}</span>
                    <span className="text-[11px] font-semibold truncate">
                      {status ? labelAttendanceStatus(status) : 'Unmarked'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
