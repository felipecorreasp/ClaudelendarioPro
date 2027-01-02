import { fieldsFor } from '@/lib/gradeImport';
import type { Cell, ImportKind, SheetData } from '@/lib/gradeImport';
import { downloadBlob } from '@/lib/exportFiles';

const maxRows = 20_000;
const maxColumns = 120;

export async function readGradeWorkbook(file: File): Promise<SheetData[]> {
  if (!/\.(xlsx|xls|csv)$/i.test(file.name)) throw new Error('Elige un archivo .xlsx, .xls o .csv.');
  if (!file.size || file.size > 12 * 1024 * 1024) throw new Error('El archivo debe tener contenido y pesar hasta 12 MB.');
  const xlsx = await import('xlsx');
  const data = await file.arrayBuffer();
  const isCsv = /\.csv$/i.test(file.name);
  const isLegacy = /\.xls$/i.test(file.name);
  if (isLegacy) xlsx.set_cptable(await import('xlsx/dist/cpexcel.full.mjs'));
  const bytes = new Uint8Array(data);
  let text = '';
  if (isCsv) {
    const encoding = bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le'
      : bytes[0] === 0xfe && bytes[1] === 0xff ? 'utf-16be' : 'utf-8';
    try {
      text = new TextDecoder(encoding, { fatal: true }).decode(data);
    } catch {
      text = new TextDecoder('windows-1252').decode(data);
    }
  } else {
    const zip = bytes[0] === 0x50 && bytes[1] === 0x4b;
    const binary = bytes[0] === 0xd0 && bytes[1] === 0xcf || bytes[0] === 0x09;
    if (isLegacy ? !binary : !zip) throw new Error('El contenido no coincide con la extensión del archivo.');
  }
  const workbook = xlsx.read(isCsv ? text : data, {
    type: isCsv ? 'string' : 'array',
    raw: true,
    cellNF: true,
    cellHTML: false,
    cellFormula: false,
    sheetRows: maxRows + 1,
  });
  return workbook.SheetNames.map((name) => {
    const sheet = workbook.Sheets[name];
    const reference = sheet['!ref'];
    if (!reference) return { name, rows: [] };
    const range = xlsx.utils.decode_range(String(sheet['!fullref'] ?? reference));
    if (range.e.r >= maxRows || range.e.c >= maxColumns) {
      throw new Error('La hoja «' + name + '» supera el límite de 20.000 filas o 120 columnas.');
    }
    // Keep worksheet coordinates so row numbers and the structured layouts stay aligned.
    const rows = xlsx.utils.sheet_to_json<Cell[]>(sheet, { header: 1, raw: true, defval: null, range: { s: { r: 0, c: 0 }, e: range.e } });
    for (const address of Object.keys(sheet)) {
      if (address.startsWith('!')) continue;
      const cell = sheet[address];
      if (cell.t !== 'n' || typeof cell.v !== 'number' || typeof cell.z !== 'string' || !cell.z.includes('%')) continue;
      const { r, c } = xlsx.utils.decode_cell(address);
      rows[r][c] = String(Number((cell.v * 100).toPrecision(15))) + '%';
    }
    return { name, rows };
  });
}

export async function gradeTemplateExcel(kind: ImportKind): Promise<ArrayBuffer> {
  const xlsx = await import('xlsx');
  const workbook = xlsx.utils.book_new();
  const headers = fieldsFor(kind).map(({ label }) => label);
  const worksheet = xlsx.utils.aoa_to_sheet([headers]);
  worksheet['!cols'] = headers.map((label) => ({ wch: label === 'Ramo' || label === 'Asignatura' || label === 'Evaluación' ? 30 : 21 }));
  const range = xlsx.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: 100, c: headers.length - 1 } });
  worksheet['!ref'] = range;
  worksheet['!autofilter'] = { ref: range };
  // Text formatting preserves academic periods such as 2027-1 and codes with leading zeroes.
  for (const [column, label] of headers.entries()) {
    if (label !== 'Semestre' && label !== 'Sigla') continue;
    for (let row = 1; row <= 100; row++) {
      worksheet[xlsx.utils.encode_cell({ r: row, c: column })] = { t: 's', v: '', z: '@' };
    }
  }
  xlsx.utils.book_append_sheet(workbook, worksheet, kind === 'school' ? 'Colegio' : 'Universidad');
  const help = xlsx.utils.aoa_to_sheet([
    ['Campo', 'Cómo completarlo'],
    ['Una fila por evaluación', 'Conserva la primera fila de encabezados. Agrega tus datos desde la fila 2.'],
    ['Semestre', kind === 'school' ? 'Primer Semestre, Segundo Semestre o Anual.' : 'Escribe el período AAAA-1 o AAAA-2, por ejemplo 2027-1. También se acepta 1 Sem.'],
    ['Nota', 'Usa una nota de 1 a 7. Se aceptan 6,5, 6.5 y 65.'],
    ...(kind === 'school' ? [
      ['Nivel', 'I° Medio, II° Medio, III° Medio o IV° Medio.'],
      ['Eliminada', 'Escribe Sí para guardar una nota eliminada.'],
      ['Promedio anual del nivel', 'Usa Anual y deja la asignatura vacía.'],
    ] : [
      ['Créditos y sigla', 'Usa los mismos créditos y la misma sigla en todas las evaluaciones del ramo.'],
      ['Ponderación (%)', 'Escribe 25 o 25% para una evaluación que vale 25%.'],
      ['Nota final registrada', 'Deja Evaluación y Ponderación vacías para importar la nota final de un ramo.'],
    ]),
  ]);
  help['!cols'] = [{ wch: 30 }, { wch: 85 }];
  xlsx.utils.book_append_sheet(workbook, help, 'Instrucciones');
  return xlsx.write(workbook, { type: 'array', bookType: 'xlsx', cellStyles: true, compression: true });
}

export async function downloadGradeTemplate(kind: ImportKind) {
  const data = await gradeTemplateExcel(kind);
  downloadBlob(kind === 'school' ? 'Plantilla-notas-colegio.xlsx' : 'Plantilla-notas-universidad.xlsx',
    new Blob([data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
}
