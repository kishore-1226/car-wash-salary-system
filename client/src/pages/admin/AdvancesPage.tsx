import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { apiRequest, ApiError } from '../../api/client';
import { AdvanceCategory, AdvanceRecord, EmployeeItem } from '../../types';
import { MonthYearSelector } from '../../components/MonthYearSelector';
import { Time12Input } from '../../components/Time12Input';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import {
  formatDateDDMMYYYY,
  formatINR,
  formatTime12h,
  getCurrentTime12h,
  getTodayYYYYMMDD,
  labelAdvanceCategory,
  toInputDateYYYYMMDD,
} from '../../utils/format';
import { useToast } from '../../components/Toast';

export const AdvancesPage: React.FC = () => {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [employeeFilter, setEmployeeFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');

  const [employees, setEmployees] = useState<EmployeeItem[]>([]);
  const [advances, setAdvances] = useState<AdvanceRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AdvanceRecord | null>(null);
  const [form, setForm] = useState({
    employeeId: '',
    category: 'DAILY_ADVANCE' as AdvanceCategory,
    amount: '',
    date: getTodayYYYYMMDD(),
    time: getCurrentTime12h(),
    notes: '',
  });
  const [saving, setSaving] = useState(false);
  const [duplicateConfirmOpen, setDuplicateConfirmOpen] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<AdvanceRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const { showSuccess, showError } = useToast();

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        year: String(year),
        month: String(month),
      });
      if (employeeFilter) params.set('employeeId', employeeFilter);
      if (categoryFilter) params.set('category', categoryFilter);

      const [empRes, advRes] = await Promise.all([
        apiRequest<{ employees: EmployeeItem[] }>('/employees?status=ALL'),
        apiRequest<{ advances: AdvanceRecord[] }>(`/advances?${params.toString()}`),
      ]);
      setEmployees(empRes.employees);
      setAdvances(advRes.advances);
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Failed to load advances');
    } finally {
      setLoading(false);
    }
  }, [year, month, employeeFilter, categoryFilter, showError]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreateModal = () => {
    const activeFirst = employees.find((e) => e.status === 'ACTIVE') ?? employees[0];
    setEditing(null);
    setForm({
      employeeId: activeFirst?.id ?? '',
      category: 'DAILY_ADVANCE',
      amount: '',
      date: getTodayYYYYMMDD(),
      time: getCurrentTime12h(),
      notes: '',
    });
    setModalOpen(true);
  };

  const openEditModal = (item: AdvanceRecord) => {
    setEditing(item);
    setForm({
      employeeId: item.employeeId,
      category: item.category,
      amount: String(item.amount),
      date: toInputDateYYYYMMDD(item.occurredAt),
      time: formatTime12h(item.occurredAt),
      notes: item.notes ?? '',
    });
    setModalOpen(true);
  };

  const submitSave = async (allowDuplicate = false) => {
    const amount = Number(form.amount);
    if (!form.employeeId || !Number.isFinite(amount) || amount <= 0) {
      showError('Please select an employee and enter a valid positive amount.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        employeeId: form.employeeId,
        category: form.category,
        amount,
        date: form.date,
        time: form.time,
        notes: form.notes || undefined,
        allowDuplicate,
      };

      if (editing) {
        await apiRequest(`/advances/${editing.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        showSuccess('Advance transaction updated and salary recalculated.');
      } else {
        await apiRequest('/advances', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        showSuccess('Advance transaction recorded.');
      }
      setDuplicateConfirmOpen(false);
      setModalOpen(false);
      await loadData();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setDuplicateConfirmOpen(true);
      } else {
        showError(err instanceof Error ? err.message : 'Failed to save advance');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/advances/${deleteTarget.id}`, { method: 'DELETE' });
      showSuccess('Advance transaction deleted.');
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Failed to delete advance');
    } finally {
      setDeleting(false);
    }
  };

  const totalShown = advances.reduce((sum, a) => sum + a.amount, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Advances (Block B)</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Record Daily Advance, Mobile Recharge, and Emergency Advance with past date &amp; 12h time support
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow-sm"
        >
          <Plus className="w-4 h-4" />
          Add Advance
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <MonthYearSelector
            year={year}
            month={month}
            onChange={(y, m) => {
              setYear(y);
              setMonth(m);
            }}
          />
          <select
            value={employeeFilter}
            onChange={(e) => setEmployeeFilter(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white focus:border-blue-500 focus:outline-none"
          >
            <option value="">All Employees</option>
            {employees.map((e) => (
              <option key={e.id} value={e.id}>
                {e.employeeCode} — {e.name}
              </option>
            ))}
          </select>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white focus:border-blue-500 focus:outline-none"
          >
            <option value="">All Categories</option>
            <option value="DAILY_ADVANCE">Daily Advance</option>
            <option value="MOBILE_RECHARGE">Mobile Recharge</option>
            <option value="EMERGENCY_ADVANCE">Emergency Advance</option>
          </select>
        </div>
        <div className="text-sm font-semibold text-blue-700 tabular-nums">
          Total: {formatINR(totalShown)}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Date &amp; Time</th>
                <th className="px-4 py-3 font-semibold">Employee</th>
                <th className="px-4 py-3 font-semibold">Category</th>
                <th className="px-4 py-3 font-semibold text-right">Amount</th>
                <th className="px-4 py-3 font-semibold">Notes</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                    Loading advances...
                  </td>
                </tr>
              ) : advances.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                    No advances recorded for these filters.
                  </td>
                </tr>
              ) : (
                advances.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="font-medium text-slate-900">
                        {formatDateDDMMYYYY(item.occurredAt)}
                      </div>
                      <div className="text-xs text-slate-500">{formatTime12h(item.occurredAt)}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{item.employee.name}</div>
                      <div className="text-xs text-slate-500">{item.employee.employeeCode}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800">
                        {labelAdvanceCategory(item.category)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-blue-700 tabular-nums">
                      {formatINR(item.amount)}
                    </td>
                    <td className="px-4 py-3 text-slate-600 text-xs">{item.notes || '-'}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
                          title="Edit"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(item)}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-lg w-full p-6 border border-slate-200">
            <h2 className="text-lg font-bold text-slate-900">
              {editing ? 'Edit Advance Transaction' : 'Record Advance Transaction'}
            </h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitSave(false);
              }}
              className="mt-4 space-y-4"
            >
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Employee *
                </label>
                <select
                  required
                  value={form.employeeId}
                  onChange={(e) => setForm({ ...form, employeeId: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-blue-500 focus:outline-none"
                >
                  <option value="">Select Employee</option>
                  {employees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.employeeCode} — {e.name} {e.status === 'INACTIVE' ? '(Inactive)' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Category *
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm({ ...form, category: e.target.value as AdvanceCategory })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-blue-500 focus:outline-none"
                  >
                    <option value="DAILY_ADVANCE">Daily Advance</option>
                    <option value="MOBILE_RECHARGE">Mobile Recharge</option>
                    <option value="EMERGENCY_ADVANCE">Emergency Advance</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Amount (₹) *
                  </label>
                  <input
                    type="number"
                    required
                    min="0.01"
                    step="0.01"
                    value={form.amount}
                    onChange={(e) => setForm({ ...form, amount: e.target.value })}
                    placeholder="Enter amount"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Transaction Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={form.date}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <Time12Input
                  label="Transaction Time (12h) *"
                  value={form.time}
                  onChange={(t) => setForm({ ...form, time: t })}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Description / Notes
                </label>
                <input
                  type="text"
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Optional reason or note"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold disabled:opacity-60"
                >
                  {saving ? 'Saving...' : editing ? 'Save Changes' : 'Record Advance'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={duplicateConfirmOpen}
        variant="warning"
        title="Possible Duplicate Advance"
        message="An advance with the exact same employee, category, amount, and time already exists. Do you still want to record this as a separate transaction?"
        confirmLabel="Yes, Record Anyway"
        loading={saving}
        onConfirm={() => submitSave(true)}
        onCancel={() => setDuplicateConfirmOpen(false)}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Advance Transaction?"
        message={`Delete ${deleteTarget ? formatINR(deleteTarget.amount) : ''} (${
          deleteTarget ? labelAdvanceCategory(deleteTarget.category) : ''
        }) for ${deleteTarget?.employee.name}? Salary totals will recalculate immediately.`}
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
