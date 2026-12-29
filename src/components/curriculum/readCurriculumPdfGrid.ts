import { getDocument, GlobalWorkerOptions, Util } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { parseCurriculumGrid } from './curriculumPdfGrid';
import type { PdfGridCourse, PositionedText } from './curriculumPdfGrid';

GlobalWorkerOptions.workerSrc = workerUrl;

export async function readCurriculumPdfGrid(file: File, signal: AbortSignal): Promise<PdfGridCourse[]> {
  const data = new Uint8Array(await file.arrayBuffer());
  signal.throwIfAborted();
  const task = getDocument({ data, useWasm: false, useSystemFonts: true });
  let destroying: Promise<void> | undefined;
  const destroy = () => destroying ??= task.destroy().catch(() => {});
  const abort = () => { void destroy(); };
  signal.addEventListener('abort', abort, { once: true });
  try {
    const doc = await task.promise;
    const courses: PdfGridCourse[] = [];
    for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber++) {
      signal.throwIfAborted();
      const page = await doc.getPage(pageNumber);
      const viewport = page.getViewport({ scale: 1 });
      const content = await page.getTextContent();
      const items: PositionedText[] = content.items.flatMap((item) => {
        if (!('str' in item) || !item.str.trim()) return [];
        const [, , c, d, x, y] = Util.transform(viewport.transform, item.transform);
        return [{ text: item.str, x, y, width: item.width, height: Math.hypot(c, d) || item.height }];
      });
      courses.push(...parseCurriculumGrid(items));
      page.cleanup();
    }
    return courses;
  } finally {
    signal.removeEventListener('abort', abort);
    await destroy();
  }
}
