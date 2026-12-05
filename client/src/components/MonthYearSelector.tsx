import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { MONTH_NAMES } from '../utils/format';

interface MonthYearSelectorProps {
  year: number;
  month: number;
  onChange: (year: number, month: number) => void;
}

export const MonthYearSelector: React.FC<MonthYearSelectorProps> = ({ year, month, onChange }) => {
  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 7 }, (_, i) => currentYear - 3 + i);

  const shiftMonth = (delta: number) => {
    let m = month + delta;
    let y = year;
    if (m < 1) {
      m = 12;
      y -= 1;
    } else if (m > 12) {
      m = 1;
      y += 1;
    }
    onChange(y, m);
  };

  return (
    <div className="inline-flex items-center gap-1.5 bg-white border border-slate-200 rounded-xl p-1 shadow-sm">
      <button
        type="button"
        onClick={() => shiftMonth(-1)}
        className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600"
        title="Previous Month"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>
      <select
        value={month}
        onChange={(e) => onChange(year, Number(e.target.value))}
        className="bg-transparent text-sm font-semibold text-slate-800 px-2 py-1 focus:outline-none"
        aria-label="Month"
      >
        {MONTH_NAMES.map((name, idx) => (
          <option key={name} value={idx + 1}>
            {name}
          </option>
        ))}
      </select>
      <select
        value={year}
        onChange={(e) => onChange(Number(e.target.value), month)}
        className="bg-transparent text-sm font-semibold text-slate-800 px-2 py-1 focus:outline-none"
        aria-label="Year"
      >
        {years.map((y) => (
          <option key={y} value={y}>
            {y}
          </option>
        ))}
      </select>
      <button
        type="button"
        onClick={() => shiftMonth(1)}
        className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600"
        title="Next Month"
      >
        <ChevronRight className="w-4 h-4" />
      </button>
    </div>
  );
};
