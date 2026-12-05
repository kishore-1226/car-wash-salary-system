export type Role = 'ADMIN' | 'EMPLOYEE';
export type EmploymentStatus = 'ACTIVE' | 'INACTIVE';
export type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'HALF_DAY';
export type AdvanceCategory = 'DAILY_ADVANCE' | 'MOBILE_RECHARGE' | 'EMERGENCY_ADVANCE';
export type ExpenseCategory = 'DAILY_FOOD' | 'MONTHLY_RICE' | 'GAS';
export type PaymentMethod = 'CASH' | 'UPI' | 'BANK_TRANSFER' | 'OTHER';

export interface AuthUser {
  id: string;
  username: string;
  role: Role;
  employeeId: string | null;
  employee: {
    id: string;
    employeeCode: string;
    name: string;
    phone: string;
    joiningDate: string;
    status: EmploymentStatus;
  } | null;
}

export interface EmployeeItem {
  id: string;
  employeeCode: string;
  name: string;
  phone: string;
  joiningDate: string;
  status: EmploymentStatus;
  isSample?: boolean;
  username: string;
  createdAt?: string;
}

export interface MonthlyRateRow {
  employeeId: string;
  employeeCode: string;
  name: string;
  status: EmploymentStatus;
  rateConfigured: boolean;
  dailyRate: number | null;
  halfDayRate: number | null;
  notes: string;
  updatedAt: string | null;
}

export interface EmployeeMonthSummary {
  employee: {
    id: string;
    employeeCode: string;
    name: string;
    phone: string;
    joiningDate: string;
    status: EmploymentStatus;
    username: string;
  };
  year: number;
  month: number;
  rateConfigured: boolean;
  dailyRate: number;
  halfDayRate: number;
  presentDays: number;
  absentDays: number;
  halfDays: number;
  absentDates: string[];
  leaveNotEarned: number;
  grossEarned: number;
  dailyAdvance: number;
  mobileRecharge: number;
  emergencyAdvance: number;
  totalAdvances: number;
  dailyFood: number;
  monthlyRice: number;
  gas: number;
  totalFood: number;
  totalDeductions: number;
  previousPendingBalance: number;
  netPayable: number;
  amountPaid: number;
  remainingBalance: number;
  attendanceRecords: Array<{
    id: string;
    date: string;
    status: AttendanceStatus;
    notes: string | null;
  }>;
  advanceTransactions: Array<{
    id: string;
    category: AdvanceCategory;
    amount: number;
    occurredAt: string;
    notes: string | null;
  }>;
  foodAllocations: Array<{
    id: string;
    batchId: string;
    category: ExpenseCategory;
    totalBatchAmount: number;
    participantCount: number;
    shareAmount: number;
    occurredAt: string;
    notes: string | null;
  }>;
  payments: Array<{
    id: string;
    year: number;
    month: number;
    amount: number;
    paidAt: string;
    paymentMethod: PaymentMethod;
    notes: string | null;
  }>;
}

export interface AdvanceRecord {
  id: string;
  employeeId: string;
  employee: { id: string; employeeCode: string; name: string; status?: EmploymentStatus };
  category: AdvanceCategory;
  amount: number;
  occurredAt: string;
  notes: string | null;
}

export interface ExpenseBatchRecord {
  id: string;
  category: ExpenseCategory;
  totalAmount: number;
  participantCount: number;
  perPersonApprox: number;
  occurredAt: string;
  notes: string | null;
  allocations: Array<{
    id: string;
    employeeId: string;
    employee: { id: string; employeeCode: string; name: string; status?: EmploymentStatus };
    shareAmount: number;
  }>;
}
