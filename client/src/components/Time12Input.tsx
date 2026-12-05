import React from 'react';

interface Time12InputProps {
  value: string; // e.g. "02:30 PM"
  onChange: (value: string) => void;
  label?: string;
}

function parseTime12(val: string): { hour: string; minute: string; period: 'AM' | 'PM' } {
  const match = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(val.trim());
  if (match) {
    return {
      hour: String(Number(match[1])).padStart(2, '0'),
      minute: match[2],
      period: match[3].toUpperCase() as 'AM' | 'PM',
    };
  }
  return { hour: '09', minute: '00', period: 'AM' };
}

export const Time12Input: React.FC<Time12InputProps> = ({ value, onChange, label }) => {
  const parsed = parseTime12(value);

  const update = (next: Partial<{ hour: string; minute: string; period: 'AM' | 'PM' }>) => {
    const merged = { ...parsed, ...next };
    onChange(`${merged.hour}:${merged.minute} ${merged.period}`);
  };

  return (
    <div>
      {label && <label className="block text-sm font-medium text-slate-700 mb-1">{label}</label>}
      <div className="flex items-center gap-1.5">
        <select
          value={parsed.hour}
          onChange={(e) => update({ hour: e.target.value })}
          className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
          aria-label="Hour"
        >
          {Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0')).map((h) => (
            <option key={h} value={h}>
              {h}
            </option>
          ))}
        </select>
        <span className="text-slate-500 font-semibold">:</span>
        <select
          value={parsed.minute}
          onChange={(e) => update({ minute: e.target.value })}
          className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
          aria-label="Minute"
        >
          {Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0')).map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
        <select
          value={parsed.period}
          onChange={(e) => update({ period: e.target.value as 'AM' | 'PM' })}
          className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm font-medium text-slate-900 focus:border-blue-500 focus:outline-none"
          aria-label="AM or PM"
        >
          <option value="AM">AM</option>
          <option value="PM">PM</option>
        </select>
      </div>
    </div>
  );
};
