import 'dotenv/config';
import bcrypt from 'bcryptjs';
import {
  AdvanceCategory,
  AttendanceStatus,
  EmploymentStatus,
  ExpenseCategory,
  PaymentMethod,
  PrismaClient,
  Role,
} from '@prisma/client';

const prisma = new PrismaClient();

function splitAmountPaise(totalRupees: number, count: number): number[] {
  const totalPaise = Math.round(totalRupees * 100);
  const base = Math.floor(totalPaise / count);
  const remainder = totalPaise % count;
  return Array.from({ length: count }, (_, idx) => (base + (idx < remainder ? 1 : 0)) / 100);
}

async function main() {
  const adminUsername = process.env.SEED_ADMIN_USERNAME || 'admin';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'Admin@123';

  const existingAdmin = await prisma.user.findUnique({ where: { username: adminUsername } });
  if (!existingAdmin) {
    const passwordHash = await bcrypt.hash(adminPassword, 12);
    await prisma.user.create({
      data: {
        username: adminUsername,
        passwordHash,
        role: Role.ADMIN,
        isActive: true,
      },
    });
    console.log(`Created admin user "${adminUsername}"`);
  } else {
    console.log(`Admin user "${adminUsername}" already exists`);
  }

  const shouldSeedSample = process.argv.includes('--sample') || process.env.SEED_SAMPLE === 'true';
  if (!shouldSeedSample) {
    console.log('Skipping sample business data (pass --sample to insert removable test records).');
    return;
  }

  const existingSampleCount = await prisma.employee.count({ where: { isSample: true } });
  if (existingSampleCount > 0) {
    console.log('Sample data already exists. Skipping duplicate sample seed.');
    return;
  }

  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const prevMonthDate = new Date(year, month - 2, 1);
  const prevYear = prevMonthDate.getFullYear();
  const prevMonth = prevMonthDate.getMonth() + 1;

  const sampleEmployees = [
    { code: 'CW-101', name: 'Rajesh Kumar', phone: '9876543210', username: 'rajesh', rate: 650 },
    { code: 'CW-102', name: 'Suresh Babu', phone: '9876543211', username: 'suresh', rate: 600 },
    { code: 'CW-103', name: 'Manoj Verma', phone: '9876543212', username: 'manoj', rate: 550 },
    { code: 'CW-104', name: 'Arun Prakash', phone: '9876543213', username: 'arun', rate: 720 },
  ];

  const defaultEmpPassHash = await bcrypt.hash('Employee@123', 12);
  const createdEmployees: { id: string; rate: number }[] = [];

  for (const emp of sampleEmployees) {
    const existingUser = await prisma.user.findUnique({ where: { username: emp.username } });
    if (existingUser) continue;

    const user = await prisma.user.create({
      data: {
        username: emp.username,
        passwordHash: defaultEmpPassHash,
        role: Role.EMPLOYEE,
        isActive: true,
        employee: {
          create: {
            employeeCode: emp.code,
            name: emp.name,
            phone: emp.phone,
            joiningDate: new Date(Date.UTC(prevYear, prevMonth - 1, 1)),
            status: EmploymentStatus.ACTIVE,
            isSample: true,
          },
        },
      },
      include: { employee: true },
    });

    if (user.employee) {
      createdEmployees.push({ id: user.employee.id, rate: emp.rate });

      await prisma.monthlySalaryRate.createMany({
        data: [
          {
            employeeId: user.employee.id,
            year: prevYear,
            month: prevMonth,
            dailyRate: emp.rate - 50,
            halfDayRate: (emp.rate - 50) / 2,
            notes: 'Sample previous month rate',
            isSample: true,
          },
          {
            employeeId: user.employee.id,
            year,
            month,
            dailyRate: emp.rate,
            halfDayRate: emp.rate / 2,
            notes: 'Sample current month rate',
            isSample: true,
          },
        ],
      });
    }
  }

  if (createdEmployees.length >= 3) {
    for (let day = 1; day <= 5; day++) {
      const date = new Date(Date.UTC(prevYear, prevMonth - 1, day));
      for (let i = 0; i < createdEmployees.length; i++) {
        await prisma.attendanceRecord.create({
          data: {
            employeeId: createdEmployees[i].id,
            date,
            status: i === 2 && day === 4 ? AttendanceStatus.ABSENT : AttendanceStatus.PRESENT,
            isSample: true,
          },
        });
      }
    }

    const maxDay = Math.min(3, now.getDate());
    for (let day = 1; day <= maxDay; day++) {
      const date = new Date(Date.UTC(year, month - 1, day));
      for (let i = 0; i < createdEmployees.length; i++) {
        const status =
          i === 1 && day === 2
            ? AttendanceStatus.ABSENT
            : i === 3 && day === 2
              ? AttendanceStatus.HALF_DAY
              : AttendanceStatus.PRESENT;
        await prisma.attendanceRecord.create({
          data: {
            employeeId: createdEmployees[i].id,
            date,
            status,
            isSample: true,
          },
        });
      }
    }

    await prisma.advanceTransaction.create({
      data: {
        employeeId: createdEmployees[0].id,
        category: AdvanceCategory.DAILY_ADVANCE,
        amount: 250,
        occurredAt: new Date(year, month - 1, 1, 14, 30),
        notes: 'Sample daily advance',
        isSample: true,
      },
    });

    await prisma.advanceTransaction.create({
      data: {
        employeeId: createdEmployees[1].id,
        category: AdvanceCategory.MOBILE_RECHARGE,
        amount: 199,
        occurredAt: new Date(year, month - 1, 2, 11, 15),
        notes: 'Sample recharge',
        isSample: true,
      },
    });

    const foodParticipants = createdEmployees.slice(0, 3);
    const shares = splitAmountPaise(360, foodParticipants.length);
    await prisma.expenseBatch.create({
      data: {
        category: ExpenseCategory.DAILY_FOOD,
        totalAmount: 360,
        occurredAt: new Date(year, month - 1, 1, 13, 15),
        participantCount: foodParticipants.length,
        notes: 'Sample lunch split',
        isSample: true,
        allocations: {
          create: foodParticipants.map((emp, idx) => ({
            employeeId: emp.id,
            shareAmount: shares[idx],
            occurredAt: new Date(year, month - 1, 1, 13, 15),
          })),
        },
      },
    });

    await prisma.salaryPayment.create({
      data: {
        employeeId: createdEmployees[0].id,
        year: prevYear,
        month: prevMonth,
        amount: 2500,
        paidAt: new Date(prevYear, prevMonth - 1, 28, 18, 0),
        paymentMethod: PaymentMethod.CASH,
        notes: 'Sample partial settlement for previous month',
        isSample: true,
      },
    });
  }

  console.log(`Seeded ${createdEmployees.length} sample employees and sample test records.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
