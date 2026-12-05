import { Prisma } from '@prisma/client';

export function toPaise(value: number | string | Prisma.Decimal | null | undefined): number {
  if (value === null || value === undefined) return 0;
  const num = typeof value === 'number' ? value : Number(value.toString());
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100);
}

export function fromPaise(paise: number): number {
  return Math.round(paise) / 100;
}

export function roundMoney(value: number | string | Prisma.Decimal | null | undefined): number {
  return fromPaise(toPaise(value));
}

export function splitAmountEqually(totalRupees: number, count: number): number[] {
  if (count <= 0) {
    throw new Error('Participant count must be at least 1');
  }
  const totalPaise = toPaise(totalRupees);
  const basePaise = Math.floor(totalPaise / count);
  const remainder = totalPaise % count;

  return Array.from({ length: count }, (_, idx) => {
    const sharePaise = basePaise + (idx < remainder ? 1 : 0);
    return fromPaise(sharePaise);
  });
}
