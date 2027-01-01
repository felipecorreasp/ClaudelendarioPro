export type ExportCell = string | number | null | undefined;
export type ExportRows = ExportCell[][];
export type TableFormat = 'csv' | 'xlsx';

export function downloadBlob(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  try {
    link.click();
  } finally {
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
  }
}

export function downloadJson(filename: string, data: unknown) {
  downloadBlob(filename, new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' }));
}

export function csvText(rows: ExportRows) {
  return '\uFEFF' + rows.map((row) => row.map((value) => {
    // Spreadsheet apps may interpret even a quoted CSV cell as a formula.
    const safe = typeof value === 'string' && /^(?:\s*[=+\-@]|[\t\r\n])/.test(value) ? "'" + value : String(value ?? '');
    return '"' + safe.replace(/"/g, '""') + '"';
  }).join(',')).join('\r\n') + '\r\n';
}

export async function downloadTable(name: string, sheetName: string, rows: ExportRows, format: TableFormat) {
  if (format === 'csv') {
    downloadBlob(name + '.csv', new Blob([csvText(rows)], { type: 'text/csv;charset=utf-8' }));
    return;
  }
  const xlsx = await import('xlsx');
  const workbook = xlsx.utils.book_new();
  const worksheet = xlsx.utils.aoa_to_sheet(rows);
  worksheet['!cols'] = rows[0].map((heading, column) => ({
    wch: rows.reduce((width, row) => Math.max(width, Math.min(48, String(row[column] ?? '').length + 2)), String(heading).length + 2),
  }));
  if (worksheet['!ref']) worksheet['!autofilter'] = { ref: worksheet['!ref'] };
  xlsx.utils.book_append_sheet(workbook, worksheet, sheetName);
  const data: ArrayBuffer = xlsx.write(workbook, { type: 'array', bookType: 'xlsx', compression: true });
  downloadBlob(name + '.xlsx', new Blob([data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
}
