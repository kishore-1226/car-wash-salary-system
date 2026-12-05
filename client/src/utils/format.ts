import { AdvanceCategory, AttendanceStatus, ExpenseCategory, PaymentMethod } from '../types';

export function formatINR(amount: number | null | undefined): string {
  const num = Number(amount ?? 0);
  const abs = Math.abs(num);
  const formatted = abs.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return num < 0 ? `-₹${formatted}` : `₹${formatted}`;
}

export function formatINRForPdf(amount: number | null | undefined): string {
  const num = Number(amount ?? 0);
  const abs = Math.abs(num);
  const formatted = abs.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return num < 0 ? `-Rs. ${formatted}` : `Rs. ${formatted}`;
}

export function formatDateDDMMYYYY(input: string | Date): string {
  if (!input) return '-';
  if (typeof input === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input)) {
    const [y, m, d] = input.split('-');
    return `${d}/${m}/${y}`;
  }
  const date = typeof input === 'string' ? new Date(input) : input;
  if (Number.isNaN(date.getTime())) return '-';
  // For ISO date-only strings like 2026-12-04T00:00:00.000Z, check UTC vs local carefully
  const d = String(date.getDate()).padStart(2, '0');
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const y = date.getFullYear();
  return `${d}/${m}/${y}`;
}

export function formatUTCDateDDMMYYYY(input: string | Date): string {
  if (!input) return '-';
  if (typeof input === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input)) {
    const [y, m, d] = input.split('-');
    return `${d}/${m}/${y}`;
  }
  const date = typeof input === 'string' ? new Date(input) : input;
  if (Number.isNaN(date.getTime())) return '-';
  const d = String(date.getUTCDate()).padStart(2, '0');
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const y = date.getUTCFullYear();
  return `${d}/${m}/${y}`;
}

export function formatTime12h(input: string | Date): string {
  const date = typeof input === 'string' ? new Date(input) : input;
  if (Number.isNaN(date.getTime())) return '-';
  let hours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const period = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  if (hours === 0) hours = 12;
  return `${String(hours).padStart(2, '0')}:${minutes} ${period}`;
}

export function formatDateTime12h(input: string | Date): string {
  return `${formatDateDDMMYYYY(input)} ${formatTime12h(input)}`;
}

export function toInputDateYYYYMMDD(input: string | Date): string {
  if (typeof input === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input)) return input;
  const date = typeof input === 'string' ? new Date(input) : input;
  if (Number.isNaN(date.getTime())) return '';
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function toUTCInputDateYYYYMMDD(input: string | Date): string {
  if (typeof input === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input)) return input;
  const date = typeof input === 'string' ? new Date(input) : input;
  if (Number.isNaN(date.getTime())) return '';
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayYYYYMMDD(): string {
  return toInputDateYYYYMMDD(new Date());
}

export function getCurrentTime12h(): string {
  return formatTime12h(new Date());
}

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export function formatMonthYear(year: number, month: number): string {
  return `${MONTH_NAMES[month - 1] ?? month} ${year}`;
}

export function labelAdvanceCategory(cat: AdvanceCategory): string {
  switch (cat) {
    case 'DAILY_ADVANCE':
      return 'Daily Advance';
    case 'MOBILE_RECHARGE':
      return 'Mobile Recharge';
    case 'EMERGENCY_ADVANCE':
      return 'Emergency Advance';
  }
}

export function labelExpenseCategory(cat: ExpenseCategory): string {
  switch (cat) {
    case 'DAILY_FOOD':
      return 'Daily Food';
    case 'MONTHLY_RICE':
      return 'Monthly Rice';
    case 'GAS':
      return 'Gas';
  }
}

export function labelAttendanceStatus(status: AttendanceStatus): string {
  switch (status) {
    case 'PRESENT':
      return 'Present';
    case 'ABSENT':
      return 'Absent / Leave';
    case 'HALF_DAY':
      return 'Half Day';
  }
}

export function labelPaymentMethod(method: PaymentMethod): string {
  switch (method) {
    case 'CASH':
      return 'Cash';
    case 'UPI':
      return 'UPI';
    case 'BANK_TRANSFER':
      return 'Bank Transfer';
    case 'OTHER':
      return 'Other';
  }
}
