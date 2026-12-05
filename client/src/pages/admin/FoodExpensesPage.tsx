import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, Users } from 'lucide-react';
import { apiRequest, ApiError } from '../../api/client';
import { EmployeeItem, ExpenseBatchRecord, ExpenseCategory } from '../../types';
import { MonthYearSelector } from '../../components/MonthYearSelector';
import { Time12Input } from '../../components/Time12Input';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import {
  formatDateDDMMYYYY,
  formatINR,
  formatTime12h,
  getCurrentTime12h,
  getTodayYYYYMMDD,
  labelExpenseCategory,
  toInputDateYYYYMMDD,
} from '../../utils/format';
import { useToast } from '../../components/Toast';

export const FoodExpensesPage: React.FC = () => {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [categoryFilter, setCategoryFilter] = useState<'' | ExpenseCategory>('');

  const [employees, setEmployees] = useState<EmployeeItem[]>([]);
  const [expenses, setExpenses] = useState<ExpenseBatchRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ExpenseBatchRecord | null>(null);
  const [form, setForm] = useState({
    category: 'DAILY_FOOD' as ExpenseCategory,
    totalAmount: '',
    date: getTodayYYYYMMDD(),
    time: getCurrentTime12h(),
    participantIds: [] as string[],
    notes: '',
  });
  const [saving, setSaving] = useState(false);
  const [duplicateConfirmOpen, setDuplicateConfirmOpen] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<ExpenseBatchRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const { showSuccess, showError } = useToast();

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        year: String(year),
        month: String(month),
      });
      if (categoryFilter) params.set('category', categoryFilter);

      const [empRes, expRes] = await Promise.all([
        apiRequest<{ employees: EmployeeItem[] }>('/employees?status=ALL'),
        apiRequest<{ expenses: ExpenseBatchRecord[] }>(`/expenses?${params.toString()}`),
      ]);
      setEmployees(empRes.employees);
      setExpenses(expRes.expenses);
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Failed to load food & gas expenses');
    } finally {
      setLoading(false);
    }
  }, [year, month, categoryFilter, showError]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreateModal = () => {
    setEditing(null);
    setForm({
      category: categoryFilter || 'DAILY_FOOD',
      totalAmount: '',
      date: getTodayYYYYMMDD(),
      time: getCurrentTime12h(),
      participantIds: [],
      notes: '',
    });
    setModalOpen(true);
  };

  const openEditModal = (batch: ExpenseBatchRecord) => {
    setEditing(batch);
    setForm({
      category: batch.category,
      totalAmount: String(batch.totalAmount),
      date: toInputDateYYYYMMDD(batch.occurredAt),
      time: formatTime12h(batch.occurredAt),
      participantIds: batch.allocations.map((a) => a.employeeId),
      notes: batch.notes ?? '',
    });
    setModalOpen(true);
  };

  const toggleParticipant = (id: string) => {
    setForm((prev) => ({
      ...prev,
      participantIds: prev.participantIds.includes(id)
        ? prev.participantIds.filter((x) => x !== id)
        : [...prev.participantIds, id],
    }));
  };

  const selectAllActive = () => {
    setForm((prev) => ({
      ...prev,
      participantIds: employees.filter((e) => e.status === 'ACTIVE').map((e) => e.id),
    }));
  };

  const clearParticipants = () => {
    setForm((prev) => ({ ...prev, participantIds: [] }));
  };

  const submitSave = async (allowDuplicate = false) => {
    const totalAmount = Number(form.totalAmount);
    if (!Number.isFinite(totalAmount) || totalAmount <= 0) {
      showError('Please enter a valid positive total expense amount.');
      return;
    }
    if (form.participantIds.length === 0) {
      showError('Select at least one participating employee to split this expense.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        category: form.category,
        totalAmount,
        date: form.date,
        time: form.time,
        participantEmployeeIds: form.participantIds,
        notes: form.notes || undefined,
        allowDuplicate,
      };

      if (editing) {
        await apiRequest(`/expenses/${editing.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        showSuccess('Expense updated and participant shares recalculated.');
      } else {
        await apiRequest('/expenses', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        showSuccess('Expense recorded and divided among selected employees.');
      }
      setDuplicateConfirmOpen(false);
      setModalOpen(false);
      await loadData();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setDuplicateConfirmOpen(true);
      } else {
        showError(err instanceof Error ? err.message : 'Failed to save expense');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/expenses/${deleteTarget.id}`, { method: 'DELETE' });
      showSuccess('Expense deleted and employee deductions recalculated.');
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Failed to delete expense');
    } finally {
      setDeleting(false);
    }
  };

  const totalShown = expenses.reduce((sum, b) => sum + b.totalAmount, 0);
  const previewTotal = Number(form.totalAmount);
  const previewCount = form.participantIds.length;
  const previewPerPerson =
    Number.isFinite(previewTotal) && previewTotal > 0 && previewCount > 0
      ? previewTotal / previewCount
      : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Food, Rice &amp; Gas (Block C)</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Enter total expenses and select only the participating employees. Non-selected employees
            are never charged.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-sm font-semibold shadow-sm"
        >
          <Plus className="w-4 h-4" />
          Add Food / Rice / Gas
        </button>
      </div>

      {/* Filter Bar */}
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
          <div className="inline-flex rounded-xl bg-slate-100 p-1">
            {(
              [
                { value: '', label: 'All' },
                { value: 'DAILY_FOOD', label: 'Daily Food' },
                { value: 'MONTHLY_RICE', label: 'Monthly Rice' },
                { value: 'GAS', label: 'Gas' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.value || 'ALL'}
                type="button"
                onClick={() => setCategoryFilter(tab.value)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  categoryFilter === tab.value
                    ? 'bg-white text-purple-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
        <div className="text-sm font-semibold text-purple-700 tabular-nums">
          Total: {formatINR(totalShown)}
        </div>
      </div>

      {/* Expense Batches List */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Date &amp; Time</th>
                <th className="px-4 py-3 font-semibold">Category</th>
                <th className="px-4 py-3 font-semibold text-right">Total</th>
                <th className="px-4 py-3 font-semibold text-center">Participants</th>
                <th className="px-4 py-3 font-semibold text-right">Per Person</th>
                <th className="px-4 py-3 font-semibold">Charged Employees</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                    Loading expenses...
                  </td>
                </tr>
              ) : expenses.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                    No food, rice, or gas expenses recorded for this month.
                  </td>
                </tr>
              ) : (
                expenses.map((batch) => (
                  <tr key={batch.id} className="hover:bg-slate-50/70 align-top">
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="font-medium text-slate-900">
                        {formatDateDDMMYYYY(batch.occurredAt)}
                      </div>
                      <div className="text-xs text-slate-500">{formatTime12h(batch.occurredAt)}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-100 text-purple-800">
                        {labelExpenseCategory(batch.category)}
                      </span>
                      {batch.notes && (
                        <div className="text-xs text-slate-500 mt-1">{batch.notes}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-purple-700 tabular-nums">
                      {formatINR(batch.totalAmount)}
                    </td>
                    <td className="px-4 py-3 text-center font-semibold text-slate-700">
                      {batch.participantCount}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-800 tabular-nums">
                      {formatINR(batch.perPersonApprox)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {batch.allocations.map((al) => (
                          <span
                            key={al.id}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-xs"
                          >
                            {al.employee.name} ({formatINR(al.shareAmount)})
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(batch)}
                          className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
                          title="Edit Expense & Participants"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(batch)}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                          title="Delete Expense"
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

      {/* Add / Edit Shared Expense Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-2xl w-full p-6 border border-slate-200 max-h-[92vh] overflow-y-auto">
            <h2 className="text-lg font-bold text-slate-900">
              {editing ? 'Edit Expense & Participants' : 'Record Food / Rice / Gas Expense'}
            </h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitSave(false);
              }}
              className="mt-4 space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Expense Category *
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm({ ...form, category: e.target.value as ExpenseCategory })
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-purple-500 focus:outline-none"
                  >
                    <option value="DAILY_FOOD">Daily Food</option>
                    <option value="MONTHLY_RICE">Monthly Rice</option>
                    <option value="GAS">Gas</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Total Expense Amount (₹) *
                  </label>
                  <input
                    type="number"
                    required
                    min="0.01"
                    step="0.01"
                    value={form.totalAmount}
                    onChange={(e) => setForm({ ...form, totalAmount: e.target.value })}
                    placeholder="Enter total ₹"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-purple-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Expense Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={form.date}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-purple-500 focus:outline-none"
                  />
                </div>
                <Time12Input
                  label="Time (12h) *"
                  value={form.time}
                  onChange={(t) => setForm({ ...form, time: t })}
                />
              </div>

              {/* Participant Checkboxes */}
              <div className="rounded-xl border border-slate-200 p-4 bg-slate-50/70">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-purple-600" />
                    <span className="text-sm font-semibold text-slate-800">
                      Select Participating Employees ({previewCount} selected)
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={selectAllActive}
                      className="text-xs font-semibold text-purple-700 hover:underline"
                    >
                      Select All Active
                    </button>
                    <span className="text-slate-300">|</span>
                    <button
                      type="button"
                      onClick={clearParticipants}
                      className="text-xs font-semibold text-slate-500 hover:underline"
                    >
                      Clear
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-52 overflow-y-auto">
                  {employees.map((emp) => {
                    const checked = form.participantIds.includes(emp.id);
                    return (
                      <label
                        key={emp.id}
                        className={`flex items-center gap-2.5 p-2.5 rounded-lg border cursor-pointer text-sm ${
                          checked
                            ? 'bg-purple-50 border-purple-300 text-purple-950'
                            : 'bg-white border-slate-200 text-slate-700'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleParticipant(emp.id)}
                          className="rounded text-purple-600 focus:ring-purple-500"
                        />
                        <span className="font-medium truncate">{emp.name}</span>
                        <span className="text-xs text-slate-400 ml-auto">{emp.employeeCode}</span>
                      </label>
                    );
                  })}
                </div>

                <div className="mt-3 pt-3 border-t border-slate-200 flex items-center justify-between text-xs">
                  <span className="text-slate-600">
                    Calculated Share ({previewCount} employees):
                  </span>
                  <span className="font-bold text-purple-800 text-sm tabular-nums">
                    {formatINR(previewPerPerson)} / person
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Description / Notes
                </label>
                <input
                  type="text"
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Optional note (e.g., Lunch, Cylinder refill, Rice bag)"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-purple-500 focus:outline-none"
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
                  className="px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-sm font-semibold disabled:opacity-60"
                >
                  {saving ? 'Saving...' : editing ? 'Save Changes' : 'Save Expense'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={duplicateConfirmOpen}
        variant="warning"
        title="Possible Duplicate Expense"
        message="An expense with the exact same category, amount, participant count, and time already exists. Record it again anyway?"
        confirmLabel="Yes, Record Anyway"
        loading={saving}
        onConfirm={() => submitSave(true)}
        onCancel={() => setDuplicateConfirmOpen(false)}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Expense Entry?"
        message={`Delete this ${
          deleteTarget ? labelExpenseCategory(deleteTarget.category) : ''
        } entry of ${
          deleteTarget ? formatINR(deleteTarget.totalAmount) : ''
        }? All participating employees' shares will be removed and recalculated.`}
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
