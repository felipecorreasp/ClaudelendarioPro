export interface PositionedText {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PdfGridCourse {
  column: number;
  semester: string;
  sigla: string;
  name: string;
  credits: string;
}

const codePattern = /^[A-Z]{2,4}\d{3,4}[A-Z]?$/i;
const creditsPattern = /\b(\d{1,2})\s*(?:cr[eé]ditos?|cr?)\b\.?/i;
const badgePattern = /\b(?:CONSULTAR|SEMESTRAL|TAV|PAR)\b/gi;
const semesterPattern = /^\d{4}\s*[-–]\s*[12]$/;
const normalize = (text: string) => text.trim().replace(/\s+/g, ' ');
const semesterValue = (value: string) => value.replace(/\s+/g, '').replace('–', '-');

interface Line { items: PositionedText[]; y: number }
interface Header { number: number; semester: string; center: number }

function linesFrom(items: PositionedText[]): Line[] {
  const lines: Line[] = [];
  for (const item of [...items].sort((a, b) => a.y - b.y || a.x - b.x)) {
    const latest = lines[lines.length - 1];
    if (latest && item.y - latest.y <= Math.max(1.25, Math.min(3, item.height * .28))) latest.items.push(item);
    else lines.push({ items: [item], y: item.y });
  }
  for (const line of lines) line.items.sort((a, b) => a.x - b.x);
  return lines;
}

function findHeaders(line: Line): Header[] {
  let text = '';
  const positions = line.items.map((item) => {
    const start = text.length;
    text += item.text + ' ';
    return { start, item };
  });
  const xAt = (index: number) => {
    const item = positions.find(({ start, item }) => index < start + item.text.length + 1);
    if (!item) return 0;
    return item.item.x + item.item.width * (index - item.start) / item.item.text.length;
  };
  return [...text.matchAll(/\bSem(?:estre)?\.?\s*(\d{1,2})\b(?:\s*[·•:–—-]?\s*(\d{4}\s*[-–]\s*[12])\b)?/gi)].map((match) => ({
    number: Number(match[1]),
    semester: match[2] ? semesterValue(match[2]) : '',
    center: (xAt(match.index) + xAt(match.index + match[0].length - 1)) / 2,
  })).filter(({ number }) => number > 0).sort((a, b) => a.center - b.center);
}

function inferSemester(column: number, anchor: Header) {
  const [year, half] = anchor.semester.split('-').map(Number);
  const index = year * 2 + half - 1 + column - anchor.number;
  return `${Math.floor(index / 2)}-${index % 2 + 1}`;
}

function codeFrom(line: Line) {
  for (const item of line.items) {
    const candidate = normalize(item.text.replace(badgePattern, '').replace(creditsPattern, '')).replace(/[·•:/-]+$/, '').trim();
    if (codePattern.test(candidate)) return candidate.toUpperCase();
  }
  // Some PDFs emit the letters and digits as independent text items.
  const compact = line.items.map(({ text }) => text.replace(badgePattern, '').replace(creditsPattern, '')).join('').replace(/\s/g, '');
  return codePattern.test(compact) ? compact.toUpperCase() : '';
}

function readColumn(items: PositionedText[], header: Header, top: number): PdfGridCourse[] {
  const lines = linesFrom(items);
  const codes = lines.map(codeFrom);
  const rows: PdfGridCourse[] = [];
  for (const [index, line] of lines.entries()) {
    const sigla = codes[index];
    if (!sigla) continue;
    const height = Math.max(...line.items.map((item) => item.height), 5);
    const title: string[] = [];
    let credits = '';
    for (let offset = 0; offset <= 5 && index + offset < lines.length; offset++) {
      const next = lines[index + offset];
      if (next.y - line.y > height * 5 || (offset > 0 && codes[index + offset])) break;
      const joined = next.items.map(({ text }) => text).join(' ');
      const found = creditsPattern.exec(joined);
      credits ||= found?.[1] ?? '';
      if (!offset) continue;
      const text = normalize(joined.replace(creditsPattern, '').replace(badgePattern, '').replace(/^[·•*✓✔]+\s*/, ''));
      if (text && !semesterPattern.test(text) && !/^(?:total|créditos|requisitos?|prerrequisitos?)\b/i.test(text)) {
        if (title.length && next.y - lines[index + offset - 1].y > height * 1.5) break;
        if (title.length < 3) title.push(text);
      }
      if (found && title.length && !text) break;
    }
    if (line.y > top) rows.push({ column: header.number, semester: header.semester, sigla, name: title.join(' '), credits });
  }
  return rows;
}

export function parseCurriculumGrid(items: PositionedText[]): PdfGridCourse[] {
  const layout = linesFrom(items.filter(({ text }) => text.trim())).map((line) => ({ line, headers: findHeaders(line) }));
  const multiColumn = layout.some(({ headers }) => headers.length > 1);
  const headerRows = layout.filter(({ headers }) => headers.length >= (multiColumn ? 2 : 1));
  return headerRows.flatMap(({ line, headers }, index) => {
    const bottom = headerRows[index + 1]?.line.y ?? Infinity;
    const body = items.filter(({ text, y }) => text.trim() && y > line.y + 1 && y < bottom);
    const columns = headers.map((header, col) => {
      const left = col === 0 ? -Infinity : (headers[col - 1].center + header.center) / 2;
      const right = col === headers.length - 1 ? Infinity : (header.center + headers[col + 1].center) / 2;
      const column = body.filter(({ x, width }) => x + width / 2 >= left && x + width / 2 < right);
      const standalone = column.find(({ text, y }) => y - line.y < 30 && semesterPattern.test(text.trim()));
      return { header: { ...header, semester: header.semester || (standalone ? semesterValue(standalone.text.trim()) : '') }, column };
    });
    const anchor = columns.find(({ header }) => header.semester)?.header;
    return columns.flatMap(({ header, column }) =>
      readColumn(column, { ...header, semester: header.semester || (anchor ? inferSemester(header.number, anchor) : '') }, line.y));
  });
}

export function parseSemesterCodes(input: string): PdfGridCourse[] {
  const courses: PdfGridCourse[] = [];
  for (const [index, line] of input.split(/\r?\n/).entries()) {
    if (!line.trim()) continue;
    const match = /^\s*(\d{4}-[12])\s*[:/]\s*(.+?)\s*$/.exec(line);
    const codes = match?.[2].split(/[,;\s]+/).filter(Boolean) ?? [];
    if (!match || !codes.length || codes.some((code) => !codePattern.test(code))) {
      throw new Error(`Línea ${index + 1} · Escribe el semestre seguido de sus siglas, como 2025-1: MAT1610, FIS1514.`);
    }
    for (const code of codes) courses.push({ column: 0, semester: match[1], sigla: code.toUpperCase(), name: '', credits: '' });
  }
  if (!courses.length) throw new Error('Pega al menos un semestre con sus siglas.');
  return courses;
}
