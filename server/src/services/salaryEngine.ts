import {
  AdvanceCategory,
  AttendanceStatus,
  EmploymentStatus,
  ExpenseCategory,
  PaymentMethod,
} from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { enumerateMonths, formatISODateUTC, getMonthBoundaries } from '../utils/datetime.js';
import { fromPaise, toPaise } from '../utils/money.js';

export interface PureMonthInput {
  dailyRatePaise: number;
  halfDayRatePaise: number;
  rateConfigured: boolean;
  previousPendingBalancePaise: number;
  attendance: Array<{ date: string; status: AttendanceStatus }>;
  advances: Array<{ category: AdvanceCategory; amountPaise: number }>;
  allocations: Array<{ category: ExpenseCategory; shareAmountPaise: number }>;
  payments: Array<{ amountPaise: number }>;
}

export interface PureMonthResult {
  rateConfigured: boolean;
  dailyRatePaise: number;
  halfDayRatePaise: number;
  presentDays: number;
  absentDays: number;
  halfDays: number;
  absentDates: string[];
  leaveNotEarnedPaise: number;
  grossEarnedPaise: number;
  dailyAdvancePaise: number;
  mobileRechargePaise: number;
  emergencyAdvancePaise: number;
  totalAdvancesPaise: number;
  dailyFoodPaise: number;
  monthlyRicePaise: number;
  gasPaise: number;
  totalFoodPaise: number;
  totalDeductionsPaise: number;
  previousPendingBalancePaise: number;
  netPayablePaise: number;
  amountPaidPaise: number;
  remainingBalancePaise: number;
}

export function computePureMonthLedger(input: PureMonthInput): PureMonthResult {
  let presentDays = 0;
  let absentDays = 0;
  let halfDays = 0;
  const absentDates: string[] = [];

  for (const rec of input.attendance) {
    if (rec.status === AttendanceStatus.PRESENT) {
      presentDays += 1;
    } else if (rec.status === AttendanceStatus.ABSENT) {
      absentDays += 1;
      absentDates.push(rec.date);
    } else if (rec.status === AttendanceStatus.HALF_DAY) {
      halfDays += 1;
    }
  }

  absentDates.sort();

  const grossEarnedPaise =
    presentDays * input.dailyRatePaise + halfDays * input.halfDayRatePaise;
  const leaveNotEarnedPaise = absentDays * input.dailyRatePaise;

  let dailyAdvancePaise = 0;
  let mobileRechargePaise = 0;
  let emergencyAdvancePaise = 0;

  for (const adv of input.advances) {
    if (adv.category === AdvanceCategory.DAILY_ADVANCE) {
      dailyAdvancePaise += adv.amountPaise;
    } else if (adv.category === AdvanceCategory.MOBILE_RECHARGE) {
      mobileRechargePaise += adv.amountPaise;
    } else if (adv.category === AdvanceCategory.EMERGENCY_ADVANCE) {
      emergencyAdvancePaise += adv.amountPaise;
    }
  }

  const totalAdvancesPaise =
    dailyAdvancePaise + mobileRechargePaise + emergencyAdvancePaise;

  let dailyFoodPaise = 0;
  let monthlyRicePaise = 0;
  let gasPaise = 0;

  for (const alloc of input.allocations) {
    if (alloc.category === ExpenseCategory.DAILY_FOOD) {
      dailyFoodPaise += alloc.shareAmountPaise;
    } else if (alloc.category === ExpenseCategory.MONTHLY_RICE) {
      monthlyRicePaise += alloc.shareAmountPaise;
    } else if (alloc.category === ExpenseCategory.GAS) {
      gasPaise += alloc.shareAmountPaise;
    }
  }

  const totalFoodPaise = dailyFoodPaise + monthlyRicePaise + gasPaise;
  const totalDeductionsPaise = totalAdvancesPaise + totalFoodPaise;
  const netPayablePaise =
    input.previousPendingBalancePaise + grossEarnedPaise - totalDeductionsPaise;

  let amountPaidPaise = 0;
  for (const pay of input.payments) {
    amountPaidPaise += pay.amountPaise;
  }

  const remainingBalancePaise = netPayablePaise - amountPaidPaise;

  return {
    rateConfigured: input.rateConfigured,
    dailyRatePaise: input.dailyRatePaise,
    halfDayRatePaise: input.halfDayRatePaise,
    presentDays,
    absentDays,
    halfDays,
    absentDates,
    leaveNotEarnedPaise,
    grossEarnedPaise,
    dailyAdvancePaise,
    mobileRechargePaise,
    emergencyAdvancePaise,
    totalAdvancesPaise,
    dailyFoodPaise,
    monthlyRicePaise,
    gasPaise,
    totalFoodPaise,
    totalDeductionsPaise,
    previousPendingBalancePaise: input.previousPendingBalancePaise,
    netPayablePaise,
    amountPaidPaise,
    remainingBalancePaise,
  };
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

function monthKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, '0')}`;
}

function compareYearMonth(a: { year: number; month: number }, b: { year: number; month: number }): number {
  if (a.year !== b.year) return a.year - b.year;
  return a.month - b.month;
}

function pickEarliest(
  current: { year: number; month: number },
  candidate: { year: number; month: number }
): { year: number; month: number } {
  return compareYearMonth(candidate, current) < 0 ? candidate : current;
}

export async function getMonthlySummaries(
  year: number,
  month: number,
  options?: { employeeId?: string; includeInactive?: boolean }
): Promise<EmployeeMonthSummary[]> {
  const { endDateUTC, endTimestamp } = getMonthBoundaries(year, month);

  const employees = await prisma.employee.findMany({
    where: {
      ...(options?.employeeId ? { id: options.employeeId } : {}),
      ...(options?.includeInactive ? {} : { status: EmploymentStatus.ACTIVE }),
    },
    include: {
      user: { select: { username: true } },
    },
    orderBy: [{ status: 'asc' }, { employeeCode: 'asc' }],
  });

  if (employees.length === 0) {
    return [];
  }

  const employeeIds = employees.map((e) => e.id);

  const [rates, attendance, advances, allocations, payments] = await Promise.all([
    prisma.monthlySalaryRate.findMany({
      where: {
        employeeId: { in: employeeIds },
        OR: [{ year: { lt: year } }, { year, month: { lte: month } }],
      },
    }),
    prisma.attendanceRecord.findMany({
      where: {
        employeeId: { in: employeeIds },
        date: { lte: endDateUTC },
      },
      orderBy: { date: 'asc' },
    }),
    prisma.advanceTransaction.findMany({
      where: {
        employeeId: { in: employeeIds },
        occurredAt: { lte: endTimestamp },
      },
      orderBy: { occurredAt: 'desc' },
    }),
    prisma.expenseAllocation.findMany({
      where: {
        employeeId: { in: employeeIds },
        occurredAt: { lte: endTimestamp },
      },
      include: { batch: true },
      orderBy: { occurredAt: 'desc' },
    }),
    prisma.salaryPayment.findMany({
      where: {
        employeeId: { in: employeeIds },
        OR: [{ year: { lt: year } }, { year, month: { lte: month } }],
      },
      orderBy: { paidAt: 'desc' },
    }),
  ]);

  const targetKey = monthKey(year, month);

  return employees.map((emp) => {
    const empRates = rates.filter((r) => r.employeeId === emp.id);
    const empAttendance = attendance.filter((a) => a.employeeId === emp.id);
    const empAdvances = advances.filter((a) => a.employeeId === emp.id);
    const empAllocations = allocations.filter((a) => a.employeeId === emp.id);
    const empPayments = payments.filter((p) => p.employeeId === emp.id);

    let earliest = { year, month };
    const joinYM = {
      year: emp.joiningDate.getUTCFullYear(),
      month: emp.joiningDate.getUTCMonth() + 1,
    };
    if (compareYearMonth(joinYM, { year, month }) <= 0) {
      earliest = pickEarliest(earliest, joinYM);
    }

    for (const r of empRates) earliest = pickEarliest(earliest, { year: r.year, month: r.month });
    for (const a of empAttendance) {
      earliest = pickEarliest(earliest, {
        year: a.date.getUTCFullYear(),
        month: a.date.getUTCMonth() + 1,
      });
    }
    for (const adv of empAdvances) {
      earliest = pickEarliest(earliest, {
        year: adv.occurredAt.getFullYear(),
        month: adv.occurredAt.getMonth() + 1,
      });
    }
    for (const al of empAllocations) {
      earliest = pickEarliest(earliest, {
        year: al.occurredAt.getFullYear(),
        month: al.occurredAt.getMonth() + 1,
      });
    }
    for (const p of empPayments) earliest = pickEarliest(earliest, { year: p.year, month: p.month });

    const rateByKey = new Map(empRates.map((r) => [monthKey(r.year, r.month), r]));

    const attendanceByKey = new Map<string, typeof empAttendance>();
    for (const a of empAttendance) {
      const k = monthKey(a.date.getUTCFullYear(), a.date.getUTCMonth() + 1);
      const list = attendanceByKey.get(k) ?? [];
      list.push(a);
      attendanceByKey.set(k, list);
    }

    const advancesByKey = new Map<string, typeof empAdvances>();
    for (const adv of empAdvances) {
      const k = monthKey(adv.occurredAt.getFullYear(), adv.occurredAt.getMonth() + 1);
      const list = advancesByKey.get(k) ?? [];
      list.push(adv);
      advancesByKey.set(k, list);
    }

    const allocationsByKey = new Map<string, typeof empAllocations>();
    for (const al of empAllocations) {
      const k = monthKey(al.occurredAt.getFullYear(), al.occurredAt.getMonth() + 1);
      const list = allocationsByKey.get(k) ?? [];
      list.push(al);
      allocationsByKey.set(k, list);
    }

    const paymentsByKey = new Map<string, typeof empPayments>();
    for (const p of empPayments) {
      const k = monthKey(p.year, p.month);
      const list = paymentsByKey.get(k) ?? [];
      list.push(p);
      paymentsByKey.set(k, list);
    }

    const timeline = enumerateMonths(earliest.year, earliest.month, year, month);
    let carryPaise = 0;
    let targetResult: PureMonthResult | null = null;

    for (const ym of timeline) {
      const k = monthKey(ym.year, ym.month);
      const rate = rateByKey.get(k);
      const monthAtt = attendanceByKey.get(k) ?? [];
      const monthAdv = advancesByKey.get(k) ?? [];
      const monthAlloc = allocationsByKey.get(k) ?? [];
      const monthPay = paymentsByKey.get(k) ?? [];

      const res = computePureMonthLedger({
        rateConfigured: Boolean(rate),
        dailyRatePaise: rate ? toPaise(rate.dailyRate) : 0,
        halfDayRatePaise: rate ? toPaise(rate.halfDayRate) : 0,
        previousPendingBalancePaise: carryPaise,
        attendance: monthAtt.map((a) => ({
          date: formatISODateUTC(a.date),
          status: a.status,
        })),
        advances: monthAdv.map((a) => ({
          category: a.category,
          amountPaise: toPaise(a.amount),
        })),
        allocations: monthAlloc.map((al) => ({
          category: al.batch.category,
          shareAmountPaise: toPaise(al.shareAmount),
        })),
        payments: monthPay.map((p) => ({
          amountPaise: toPaise(p.amount),
        })),
      });

      carryPaise = res.remainingBalancePaise;
      if (k === targetKey) {
        targetResult = res;
      }
    }

    const finalRes =
      targetResult ??
      computePureMonthLedger({
        rateConfigured: false,
        dailyRatePaise: 0,
        halfDayRatePaise: 0,
        previousPendingBalancePaise: 0,
        attendance: [],
        advances: [],
        allocations: [],
        payments: [],
      });

    const targetAtt = attendanceByKey.get(targetKey) ?? [];
    const targetAdv = advancesByKey.get(targetKey) ?? [];
    const targetAlloc = allocationsByKey.get(targetKey) ?? [];
    const targetPay = paymentsByKey.get(targetKey) ?? [];

    return {
      employee: {
        id: emp.id,
        employeeCode: emp.employeeCode,
        name: emp.name,
        phone: emp.phone,
        joiningDate: formatISODateUTC(emp.joiningDate),
        status: emp.status,
        username: emp.user.username,
      },
      year,
      month,
      rateConfigured: finalRes.rateConfigured,
      dailyRate: fromPaise(finalRes.dailyRatePaise),
      halfDayRate: fromPaise(finalRes.halfDayRatePaise),
      presentDays: finalRes.presentDays,
      absentDays: finalRes.absentDays,
      halfDays: finalRes.halfDays,
      absentDates: finalRes.absentDates,
      leaveNotEarned: fromPaise(finalRes.leaveNotEarnedPaise),
      grossEarned: fromPaise(finalRes.grossEarnedPaise),
      dailyAdvance: fromPaise(finalRes.dailyAdvancePaise),
      mobileRecharge: fromPaise(finalRes.mobileRechargePaise),
      emergencyAdvance: fromPaise(finalRes.emergencyAdvancePaise),
      totalAdvances: fromPaise(finalRes.totalAdvancesPaise),
      dailyFood: fromPaise(finalRes.dailyFoodPaise),
      monthlyRice: fromPaise(finalRes.monthlyRicePaise),
      gas: fromPaise(finalRes.gasPaise),
      totalFood: fromPaise(finalRes.totalFoodPaise),
      totalDeductions: fromPaise(finalRes.totalDeductionsPaise),
      previousPendingBalance: fromPaise(finalRes.previousPendingBalancePaise),
      netPayable: fromPaise(finalRes.netPayablePaise),
      amountPaid: fromPaise(finalRes.amountPaidPaise),
      remainingBalance: fromPaise(finalRes.remainingBalancePaise),
      attendanceRecords: targetAtt.map((a) => ({
        id: a.id,
        date: formatISODateUTC(a.date),
        status: a.status,
        notes: a.notes,
      })),
      advanceTransactions: targetAdv.map((a) => ({
        id: a.id,
        category: a.category,
        amount: fromPaise(toPaise(a.amount)),
        occurredAt: a.occurredAt.toISOString(),
        notes: a.notes,
      })),
      foodAllocations: targetAlloc.map((al) => ({
        id: al.id,
        batchId: al.batchId,
        category: al.batch.category,
        totalBatchAmount: fromPaise(toPaise(al.batch.totalAmount)),
        participantCount: al.batch.participantCount,
        shareAmount: fromPaise(toPaise(al.shareAmount)),
        occurredAt: al.occurredAt.toISOString(),
        notes: al.batch.notes,
      })),
      payments: targetPay.map((p) => ({
        id: p.id,
        year: p.year,
        month: p.month,
        amount: fromPaise(toPaise(p.amount)),
        paidAt: p.paidAt.toISOString(),
        paymentMethod: p.paymentMethod,
        notes: p.notes,
      })),
    };
  });
}
