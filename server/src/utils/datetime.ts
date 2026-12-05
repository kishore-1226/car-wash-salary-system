export function parseDateOnlyUTC(input: string): Date {
  const trimmed = input.trim();

  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    return validateUTCDate(year, month, day);
  }

  const dmyMatch = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(trimmed);
  if (dmyMatch) {
    const day = Number(dmyMatch[1]);
    const month = Number(dmyMatch[2]);
    const year = Number(dmyMatch[3]);
    return validateUTCDate(year, month, day);
  }

  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    return new Date(Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate()));
  }

  throw new Error(`Invalid date format: "${input}". Expected YYYY-MM-DD or DD/MM/YYYY.`);
}

function validateUTCDate(year: number, month: number, day: number): Date {
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    throw new Error(`Invalid calendar date: ${day}/${month}/${year}`);
  }
  const d = new Date(Date.UTC(year, month - 1, day));
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) {
    throw new Error(`Invalid calendar date: ${day}/${month}/${year}`);
  }
  return d;
}

export function formatISODateUTC(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDDMMYYYY(date: Date, useUTC = true): string {
  const y = useUTC ? date.getUTCFullYear() : date.getFullYear();
  const m = String((useUTC ? date.getUTCMonth() : date.getMonth()) + 1).padStart(2, '0');
  const d = String(useUTC ? date.getUTCDate() : date.getDate()).padStart(2, '0');
  return `${d}/${m}/${y}`;
}

export function combineDateAndTime(dateStr: string, timeStr: string): Date {
  const utcDate = parseDateOnlyUTC(dateStr);
  const year = utcDate.getUTCFullYear();
  const month = utcDate.getUTCMonth();
  const day = utcDate.getUTCDate();

  const cleanTime = timeStr.trim().toUpperCase();
  const ampmMatch = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/.exec(cleanTime);
  if (ampmMatch) {
    let hours = Number(ampmMatch[1]);
    const minutes = Number(ampmMatch[2]);
    const period = ampmMatch[3];
    if (hours < 1 || hours > 12 || minutes < 0 || minutes > 59) {
      throw new Error(`Invalid 12-hour time: "${timeStr}"`);
    }
    if (period === 'AM' && hours === 12) hours = 0;
    if (period === 'PM' && hours !== 12) hours += 12;
    return new Date(year, month, day, hours, minutes, 0, 0);
  }

  const h24Match = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(cleanTime);
  if (h24Match) {
    const hours = Number(h24Match[1]);
    const minutes = Number(h24Match[2]);
    const seconds = Number(h24Match[3] || 0);
    if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59 || seconds < 0 || seconds > 59) {
      throw new Error(`Invalid 24-hour time: "${timeStr}"`);
    }
    return new Date(year, month, day, hours, minutes, seconds, 0);
  }

  throw new Error(`Invalid time format: "${timeStr}". Use hh:mm AM/PM or HH:mm.`);
}

export function getMonthBoundaries(year: number, month: number) {
  const startDateUTC = new Date(Date.UTC(year, month - 1, 1));
  const endDateUTC = new Date(Date.UTC(year, month, 0));
  const startTimestamp = new Date(year, month - 1, 1, 0, 0, 0, 0);
  const endTimestamp = new Date(year, month, 0, 23, 59, 59, 999);
  return { startDateUTC, endDateUTC, startTimestamp, endTimestamp };
}

export function enumerateMonths(
  startYear: number,
  startMonth: number,
  endYear: number,
  endMonth: number
): Array<{ year: number; month: number }> {
  const result: Array<{ year: number; month: number }> = [];
  let y = startYear;
  let m = startMonth;
  while (y < endYear || (y === endYear && m <= endMonth)) {
    result.push({ year: y, month: m });
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  }
  return result;
}
