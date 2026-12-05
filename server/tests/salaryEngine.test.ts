import test from 'node:test';
import assert from 'node:assert/strict';
import { AdvanceCategory, AttendanceStatus, ExpenseCategory } from '@prisma/client';
import { computePureMonthLedger } from '../src/services/salaryEngine.js';
import { splitAmountEqually, toPaise } from '../src/utils/money.js';

test('Salary accumulates only on PRESENT and HALF_DAY; ABSENT never double-deducted', () => {
  const result = computePureMonthLedger({
    rateConfigured: true,
    dailyRatePaise: toPaise(650),
    halfDayRatePaise: toPaise(325),
    previousPendingBalancePaise: 0,
    attendance: [
      { date: '2026-01-01', status: AttendanceStatus.PRESENT },
      { date: '2026-01-02', status: AttendanceStatus.PRESENT },
      { date: '2026-01-03', status: AttendanceStatus.ABSENT },
      { date: '2026-01-04', status: AttendanceStatus.HALF_DAY },
    ],
    advances: [],
    allocations: [],
    payments: [],
  });

  assert.equal(result.presentDays, 2);
  assert.equal(result.absentDays, 1);
  assert.equal(result.halfDays, 1);
  // Gross = 2 * 650 + 1 * 325 = 1625 (absent day adds 0 and is NOT subtracted again)
  assert.equal(result.grossEarnedPaise, toPaise(1625));
  assert.equal(result.leaveNotEarnedPaise, toPaise(650));
  assert.equal(result.totalDeductionsPaise, 0);
  assert.equal(result.netPayablePaise, toPaise(1625));
});

test('All 3 advance categories + 3 food categories deduct accurately once', () => {
  const shares = splitAmountEqually(350, 7);
  assert.equal(shares.length, 7);
  assert.equal(
    shares.reduce((acc, v) => acc + toPaise(v), 0),
    toPaise(350)
  );

  const result = computePureMonthLedger({
    rateConfigured: true,
    dailyRatePaise: toPaise(600),
    halfDayRatePaise: toPaise(300),
    previousPendingBalancePaise: 0,
    attendance: [
      { date: '2026-02-01', status: AttendanceStatus.PRESENT },
      { date: '2026-02-02', status: AttendanceStatus.PRESENT },
      { date: '2026-02-03', status: AttendanceStatus.PRESENT },
      { date: '2026-02-04', status: AttendanceStatus.PRESENT },
    ],
    advances: [
      { category: AdvanceCategory.DAILY_ADVANCE, amountPaise: toPaise(200) },
      { category: AdvanceCategory.MOBILE_RECHARGE, amountPaise: toPaise(199) },
      { category: AdvanceCategory.EMERGENCY_ADVANCE, amountPaise: toPaise(500) },
    ],
    allocations: [
      { category: ExpenseCategory.DAILY_FOOD, shareAmountPaise: toPaise(shares[0]) },
      { category: ExpenseCategory.MONTHLY_RICE, shareAmountPaise: toPaise(250) },
      { category: ExpenseCategory.GAS, shareAmountPaise: toPaise(120) },
    ],
    payments: [{ amountPaise: toPaise(500) }],
  });

  assert.equal(result.grossEarnedPaise, toPaise(2400));
  assert.equal(result.totalAdvancesPaise, toPaise(899));
  assert.equal(result.totalFoodPaise, toPaise(420));
  assert.equal(result.totalDeductionsPaise, toPaise(1319));
  assert.equal(result.netPayablePaise, toPaise(1081));
  assert.equal(result.amountPaidPaise, toPaise(500));
  assert.equal(result.remainingBalancePaise, toPaise(581));
});

test('Negative carry-forward balance propagates accurately into next month', () => {
  const jan = computePureMonthLedger({
    rateConfigured: true,
    dailyRatePaise: toPaise(500),
    halfDayRatePaise: toPaise(250),
    previousPendingBalancePaise: 0,
    attendance: [{ date: '2026-01-01', status: AttendanceStatus.PRESENT }],
    advances: [{ category: AdvanceCategory.EMERGENCY_ADVANCE, amountPaise: toPaise(1200) }],
    allocations: [],
    payments: [],
  });

  assert.equal(jan.remainingBalancePaise, toPaise(-700));

  const feb = computePureMonthLedger({
    rateConfigured: true,
    dailyRatePaise: toPaise(550),
    halfDayRatePaise: toPaise(275),
    previousPendingBalancePaise: jan.remainingBalancePaise,
    attendance: [
      { date: '2026-02-01', status: AttendanceStatus.PRESENT },
      { date: '2026-02-02', status: AttendanceStatus.PRESENT },
    ],
    advances: [],
    allocations: [],
    payments: [],
  });

  assert.equal(feb.grossEarnedPaise, toPaise(1100));
  assert.equal(feb.netPayablePaise, toPaise(400));
  assert.equal(feb.remainingBalancePaise, toPaise(400));
});

test('Uneven food split distributes paise without losing or creating money', () => {
  const shares = splitAmountEqually(100, 3);
  assert.deepEqual(shares, [33.34, 33.33, 33.33]);
  const totalPaise = shares.reduce((sum, x) => sum + toPaise(x), 0);
  assert.equal(totalPaise, toPaise(100));
});
