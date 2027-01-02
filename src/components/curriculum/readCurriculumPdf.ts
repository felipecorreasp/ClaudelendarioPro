import { parseCurriculumPdfRows } from './curriculumImport';
import { readCurriculumPdfGrid } from './readCurriculumPdfGrid';
import type { PdfGridEngine } from './readCurriculumPdfGrid';

async function loadBrowserPdfEngine(): Promise<PdfGridEngine> {
  const [engine, worker] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')]);
  engine.GlobalWorkerOptions.workerSrc = worker.default;
  return engine;
}

export async function readCurriculumPdf(file: File, signal: AbortSignal, loadEngine = loadBrowserPdfEngine) {
  signal.throwIfAborted();
  const header = await file.slice(0, 5).text();
  signal.throwIfAborted();
  if (header !== '%PDF-') throw new Error('El archivo no es un PDF válido.');
  const tail = await file.slice(-192_000).text();
  signal.throwIfAborted();
  const attachment = tail.match(/% CLAUDELENDARIO-MALLA-V1\r?\n\d+ 0 obj\r?\n[^\r\n]+\r?\nstream\r?\n([\s\S]*?)\r?\nendstream/);
  if (attachment) {
    let data: unknown;
    try {
      data = JSON.parse(attachment[1]);
    } catch {
      throw new Error('El PDF contiene datos de malla inválidos. Vuelve a exportar el archivo.');
    }
    return { kind: 'compatible' as const, rows: parseCurriculumPdfRows(data) };
  }
  try {
    const rows = await readCurriculumPdfGrid(file, signal, await loadEngine());
    signal.throwIfAborted();
    return { kind: 'grid' as const, rows };
  } catch (error) {
    signal.throwIfAborted();
    if (error instanceof Error && error.name === 'PasswordException') throw new Error('Este PDF requiere contraseña. Elige un archivo que permita importar el texto de la malla.');
    throw new Error('No se pudo leer el PDF de la malla. Comprueba que el archivo se abre correctamente.');
  }
}
