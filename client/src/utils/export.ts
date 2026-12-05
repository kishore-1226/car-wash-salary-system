import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export interface ExportColumn {
  header: string;
  key: string;
  format?: (value: unknown, row: Record<string, unknown>) => string;
  pdfFormat?: (value: unknown, row: Record<string, unknown>) => string;
}

function escapeCsvCell(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function exportToCsv(
  filename: string,
  columns: ExportColumn[],
  rows: Array<Record<string, unknown>>
) {
  const headerLine = columns.map((c) => escapeCsvCell(c.header)).join(',');
  const dataLines = rows.map((row) =>
    columns
      .map((col) => {
        const raw = row[col.key];
        const formatted = col.format ? col.format(raw, row) : String(raw ?? '');
        return escapeCsvCell(formatted);
      })
      .join(',')
  );

  // UTF-8 BOM ensures Excel renders Indian Rupee symbol (₹) cleanly
  const csvContent = '\uFEFF' + [headerLine, ...dataLines].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportToPdf(
  filename: string,
  title: string,
  subtitle: string,
  columns: ExportColumn[],
  rows: Array<Record<string, unknown>>
) {
  const orientation = columns.length > 7 ? 'landscape' : 'portrait';
  const doc = new jsPDF({ orientation, unit: 'pt', format: 'a4' });

  doc.setFontSize(15);
  doc.setTextColor(15, 23, 42);
  doc.text(title, 40, 42);

  doc.setFontSize(9.5);
  doc.setTextColor(100, 116, 139);
  doc.text(subtitle, 40, 60);

  const head = [columns.map((c) => c.header)];
  const body = rows.map((row) =>
    columns.map((col) => {
      const raw = row[col.key];
      if (col.pdfFormat) return col.pdfFormat(raw, row);
      if (col.format) return col.format(raw, row).replace(/₹/g, 'Rs. ');
      return String(raw ?? '');
    })
  );

  autoTable(doc, {
    startY: 74,
    head,
    body,
    styles: { fontSize: 8, cellPadding: 5 },
    headStyles: { fillColor: [30, 41, 59], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    margin: { left: 40, right: 40 },
  });

  doc.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
}
