import { downloadJson, downloadTable } from '@/lib/exportFiles';
import type { TableFormat } from '@/lib/exportFiles';
import { downloadImage, imageContext, imageFont, imageRect, imageText, imageTheme, wrapImageText } from '@/lib/exportImage';
import { normalizeUniversityGrade } from '@/lib/universityGrades';
import type { CurriculumBlock } from '@/types';
import type { CurriculumRecord } from './curriculumImport';
import { uncategorized } from './curriculumCategories';

const name = 'malla-claudelendario';
const headings = ['Semestre', 'Sigla', 'Nombre', 'Créditos', 'Categoría', 'Estado', 'Nota'];
type Blocks = Record<CurriculumBlock, string>;
const statusLabel = (course: CurriculumRecord) => course.status === 'Cursado' ? 'Aprobado' : course.status;

export function downloadCurriculumData(courses: CurriculumRecord[], labels: Blocks, format: TableFormat | 'json') {
  if (format === 'json') {
    downloadJson(name + '.json', courses.map((course) => ({
      semestre: course.semester, sigla: course.sigla, nombre: course.name, creditos: course.credits,
      estado: course.status, nota: course.note, prerrequisitos: course.prerequisites,
      bloque: course.block, categoria: labels[course.block] ?? uncategorized.name, fueraDelPlan: course.outsidePlan ?? false,
    })));
    return;
  }
  return downloadTable(name, 'Malla curricular', [headings, ...courses.map((course) => [
    course.semester, course.sigla, course.name, course.credits, labels[course.block] ?? uncategorized.name, statusLabel(course),
    normalizeUniversityGrade(course.note) ?? course.note,
  ])], format);
}

export function downloadCurriculumImage(source: HTMLElement, courses: CurriculumRecord[], semesters: string[] | null, labels: Blocks, colors: Blocks) {
  if (!courses.length) throw new Error('No hay ramos visibles para exportar como imagen.');
  const ctx = imageContext();
  const theme = imageTheme(source);
  const margin = 22;
  const top = 78;
  const lineHeight = 19;
  const title = () => {
    imageFont(ctx, 26, true);
    imageText(ctx, theme.text, ['Malla curricular'], margin, 18, 28);
    imageFont(ctx, 14);
    imageText(ctx, theme.text, [semesters ? 'Vista por semestres' : 'Vista de tabla'], margin, 50, 18);
  };

  imageFont(ctx, 14);
  if (semesters) {
    const columnWidth = 224;
    const width = margin * 2 + columnWidth * semesters.length;
    const columns = semesters.map((semester) => courses.filter((course) => course.semester === semester).map((course) => {
      imageFont(ctx, 14, true);
      const codeLines = wrapImageText(ctx, course.sigla, columnWidth - 32);
      imageFont(ctx, 14);
      const lines = [
        ...wrapImageText(ctx, course.name, columnWidth - 32),
        ...wrapImageText(ctx, `${course.credits} créditos · ${statusLabel(course)}${course.note ? ' · ' + course.note : ''}`, columnWidth - 32),
      ];
      return { course, codeLines, lines, height: (lines.length + codeLines.length) * lineHeight + 18 };
    }));
    const height = top + 38 + margin + Math.max(...columns.map((column) => column.reduce((sum, card) => sum + card.height + 8, 0)));
    return downloadImage(name + '-semestres', ctx, width, height, () => {
      imageRect(ctx, theme.surface, 0, 0, width, height);
      title();
      imageRect(ctx, theme.accent, margin, top - 8, width - margin * 2 - 8, 2);
      columns.forEach((cards, index) => {
        const x = margin + index * columnWidth;
        imageRect(ctx, theme.panel, x, top, columnWidth - 8, height - top - margin);
        imageFont(ctx, 16, true);
        imageText(ctx, theme.text, [`Sem ${index + 1} · ${semesters[index]}`], x + 10, top + 9, 20);
        let y = top + 35;
        for (const { course, codeLines, lines, height: cardHeight } of cards) {
          imageRect(ctx, theme.surface, x + 4, y, columnWidth - 16, cardHeight);
          imageRect(ctx, colors[course.block] || theme.accent, x + 4, y, 4, cardHeight);
          imageFont(ctx, 14, true);
          imageText(ctx, theme.text, codeLines, x + 13, y + 8, lineHeight);
          imageFont(ctx, 14);
          imageText(ctx, theme.text, lines, x + 13, y + 8 + codeLines.length * lineHeight, lineHeight);
          y += cardHeight + 8;
        }
      });
    });
  }

  const widths = [100, 108, 350, 82, 150, 110, 80];
  const width = margin * 2 + widths.reduce((total, value) => total + value, 0);
  const rows = Object.keys(labels).flatMap((block) => courses.filter((course) =>
    (Object.prototype.hasOwnProperty.call(labels, course.block) ? course.block : uncategorized.id) === block))
    .map((course) => {
      const lines = [course.semester, course.sigla, course.name, String(course.credits), labels[course.block] ?? uncategorized.name, statusLabel(course), course.note]
        .map((value, index) => wrapImageText(ctx, value, widths[index] - 20));
      return { lines, color: colors[course.block], height: 14 + lineHeight * Math.max(...lines.map((cell) => cell.length)) };
    });
  const height = top + 36 + rows.reduce((total, row) => total + row.height, 0) + margin;
  return downloadImage(name + '-tabla', ctx, width, height, () => {
    imageRect(ctx, theme.surface, 0, 0, width, height);
    title();
    const drawRow = (cells: string[][], y: number, rowHeight: number, background: string, color?: string) => {
      imageRect(ctx, theme.line, margin, y, width - margin * 2, rowHeight);
      imageRect(ctx, background, margin, y, width - margin * 2, rowHeight - 1);
      if (color) imageRect(ctx, color, margin, y, 4, rowHeight - 1);
      let x = margin;
      cells.forEach((lines, index) => {
        imageText(ctx, theme.text, lines, x + 10, y + 8, lineHeight);
        x += widths[index];
      });
    };
    imageFont(ctx, 14, true);
    drawRow(headings.map((heading) => [heading]), top, 36, theme.panel, theme.accent);
    imageFont(ctx, 14);
    let y = top + 36;
    rows.forEach(({ lines, height: rowHeight, color }, index) => {
      drawRow(lines, y, rowHeight, index % 2 ? theme.panel : theme.surface, color);
      y += rowHeight;
    });
  });
}
