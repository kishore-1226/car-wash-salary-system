import React, { useCallback, useEffect, useState } from 'react';
import { Save, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { apiRequest } from '../../api/client';
import { MonthlyRateRow } from '../../types';
import { MonthYearSelector } from '../../components/MonthYearSelector';
import { formatMonthYear } from '../../utils/format';
import { useToast } from '../../components/Toast';

interface EditableRate {
  dailyRate: string;
  halfDayRate: string;
  halfDayTouched: boolean;
  notes: string;
}

export const SalaryRatesPage: React.FC = () => {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [rows, setRows] = useState<MonthlyRateRow[]>([]);
  const [drafts, setDrafts] = useState<Record<string, EditableRate>>({});
  const [loading, setLoading] = useState(true);
  const [savingAll, setSavingAll] = useState(false);
  const { showSuccess, showError } = useToast();

  const loadRates = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ rates: MonthlyRateRow[] }>(
        `/rates?year=${year}&month=${month}`
      );
      setRows(res.rates);
      const nextDrafts: Record<string, EditableRate> = {};
      for (const r of res.rates) {
        nextDrafts[r.employeeId] = {
          dailyRate: r.dailyRate !== null ? String(r.dailyRate) : '',
          halfDayRate: r.halfDayRate !== null ? String(r.halfDayRate) : '',
          halfDayTouched: r.rateConfigured,
          notes: r.notes || '',
        };
      }
      setDrafts(nextDrafts);
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Failed to load monthly salary rates');
    } finally {
      setLoading(false);
    }
  }, [year, month, showError]);

  useEffect(() => {
    loadRates();
  }, [loadRates]);

  const updateDaily = (employeeId: string, val: string) => {
    setDrafts((prev) => {
      const current = prev[employeeId] ?? {
        dailyRate: '',
        halfDayRate: '',
        halfDayTouched: false,
        notes: '',
      };
      const num = Number(val);
      const autoHalf =
        !current.halfDayTouched && val !== '' && Number.isFinite(num) && num >= 0
          ? String(Math.round((num / 2) * 100) / 100)
          : current.halfDayRate;
      return {
        ...prev,
        [employeeId]: {
          ...current,
          dailyRate: val,
          halfDayRate: autoHalf,
        },
      };
    });
  };

  const updateHalfDay = (employeeId: string, val: string) => {
    setDrafts((prev) => ({
      ...prev,
      [employeeId]: {
        ...(prev[employeeId] ?? { dailyRate: '', halfDayRate: '', halfDayTouched: true, notes: '' }),
        halfDayRate: val,
        halfDayTouched: true,
      },
    }));
  };

  const saveSingle = async (employeeId: string) => {
    const draft = drafts[employeeId];
    if (!draft || draft.dailyRate === '') {
      showError('Please enter a daily salary amount before saving.');
      return;
    }
    const dailyRate = Number(draft.dailyRate);
    const halfDayRate =
      draft.halfDayRate !== '' ? Number(draft.halfDayRate) : Math.round((dailyRate / 2) * 100) / 100;

    if (!Number.isFinite(dailyRate) || dailyRate < 0) {
      showError('Daily rate must be a valid non-negative number.');
      return;
    }
    if (!Number.isFinite(halfDayRate) || halfDayRate < 0) {
      showError('Half-day rate must be a valid non-negative number.');
      return;
    }

    try {
      await apiRequest('/rates', {
        method: 'PUT',
        body: JSON.stringify({
          employeeId,
          year,
          month,
          dailyRate,
          halfDayRate,
          notes: draft.notes || undefined,
        }),
      });
      showSuccess(`Saved ${formatMonthYear(year, month)} rate.`);
      await loadRates();
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Failed to save rate');
    }
  };

  const saveAll = async () => {
    const itemsToSave = rows
      .map((r) => {
        const d = drafts[r.employeeId];
        if (!d || d.dailyRate === '') return null;
        const dailyRate = Number(d.dailyRate);
        const halfDayRate =
          d.halfDayRate !== '' ? Number(d.halfDayRate) : Math.round((dailyRate / 2) * 100) / 100;
        if (!Number.isFinite(dailyRate) || dailyRate < 0 || !Number.isFinite(halfDayRate) || halfDayRate < 0) {
          return null;
        }
        return {
          employeeId: r.employeeId,
          dailyRate,
          halfDayRate,
          notes: d.notes || undefined,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    if (itemsToSave.length === 0) {
      showError('Enter at least one daily salary rate to save.');
      return;
    }

    setSavingAll(true);
    try {
      await apiRequest('/rates/bulk', {
        method: 'PUT',
        body: JSON.stringify({ year, month, rates: itemsToSave }),
      });
      showSuccess(`Saved ${itemsToSave.length} employee rates for ${formatMonthYear(year, month)}.`);
      await loadRates();
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Failed to save all rates');
    } finally {
      setSavingAll(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Monthly Daily Salary Rates</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Set each employee&apos;s daily and half-day salary independently for{' '}
            {formatMonthYear(year, month)}. Previous months remain preserved.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <MonthYearSelector
            year={year}
            month={month}
            onChange={(y, m) => {
              setYear(y);
              setMonth(m);
            }}
          />
          <button
            type="button"
            disabled={savingAll}
            onClick={saveAll}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow-sm disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            {savingAll ? 'Saving...' : 'Save All Rates'}
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Employee</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Daily Salary (₹)</th>
                <th className="px-4 py-3 font-semibold">Half-Day Salary (₹)</th>
                <th className="px-4 py-3 font-semibold">Notes</th>
                <th className="px-4 py-3 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                    Loading rates...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                    No employees found. Add employees first.
                  </td>
                </tr>
              ) : (
                rows.map((row) => {
                  const d = drafts[row.employeeId] ?? {
                    dailyRate: '',
                    halfDayRate: '',
                    halfDayTouched: false,
                    notes: '',
                  };
                  return (
                    <tr key={row.employeeId} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{row.name}</div>
                        <div className="text-xs text-slate-500">
                          {row.employeeCode}
                          {row.status === 'INACTIVE' && ' · Inactive'}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {row.rateConfigured ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Configured
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-full">
                            <AlertTriangle className="w-3.5 h-3.5" /> Not Set
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={d.dailyRate}
                          onChange={(e) => updateDaily(row.employeeId, e.target.value)}
                          placeholder="Enter daily ₹"
                          className="w-36 rounded-lg border border-slate-300 px-3 py-1.5 text-sm tabular-nums focus:border-blue-500 focus:outline-none"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={d.halfDayRate}
                          onChange={(e) => updateHalfDay(row.employeeId, e.target.value)}
                          placeholder="Auto 50% or custom"
                          className="w-36 rounded-lg border border-slate-300 px-3 py-1.5 text-sm tabular-nums focus:border-blue-500 focus:outline-none"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="text"
                          value={d.notes}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [row.employeeId]: { ...d, notes: e.target.value },
                            }))
                          }
                          placeholder="Optional note"
                          className="w-full min-w-[140px] rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
                        />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => saveSingle(row.employeeId)}
                          className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
                        >
                          Save
                        </button>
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
  );
};
