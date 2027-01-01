import { buildCalendarFile } from '@/components/calendar/calendarExport';
import { downloadBlob, downloadTable } from '@/lib/exportFiles';
import { downloadImage, imageContext, imageFont, imageRect, imageText, wrapImageText } from '@/lib/exportImage';
import { activityPalette, scheduleEvents, ucDays, ucModules } from '@/lib/schedule';
import type { SelectedSection } from '@/lib/schedule';

export function downloadScheduleCsv(semester: string, selection: SelectedSection[]) {
  return downloadTable('horario-' + semester, 'Horario', [
    ['Semestre', 'Sigla', 'Nombre', 'NRC', 'Sección', 'Profesor', 'Campus', 'Bloques'],
    ...selection.map(({ course, section, blocks }) => [
      semester, course.code, course.name, section.nrc, section.number, section.professor, section.campus,
      blocks.map(({ day, module, type, room }) => {
        const hours = ucModules.find(({ code }) => code === module);
        const weekday = ucDays.find(({ code }) => code === day)?.name ?? day;
        return [weekday + ' ' + (hours ? hours.start + '–' + hours.end : module), type, room].filter(Boolean).join(' · ');
      }).join(' | '),
    ]),
  ], 'csv');
}

export function downloadScheduleIcs(semester: string, selection: SelectedSection[], from: string, to: string) {
  if (!from || !to) throw new Error('Para .ics, indica las fechas de inicio y fin de clases.');
  if (Date.parse(to) - Date.parse(from) > 366 * 86_400_000) {
    throw new Error('Elige un intervalo de hasta un año para el horario.');
  }
  const events = scheduleEvents(selection, from, to);
  if (!events.length) throw new Error('El horario no tiene clases en esas fechas.');
  const file = buildCalendarFile(events, from);
  downloadBlob('horario-' + semester + '.ics', new Blob([file.text], { type: 'text/calendar;charset=utf-8' }));
}

export function downloadScheduleImage(semester: string, selection: SelectedSection[]) {
  const ctx = imageContext();
  const margin = 20;
  const hourWidth = 108;
  const dayWidth = 166;
  const width = margin * 2 + hourWidth + dayWidth * ucDays.length;
  const top = 76;
  const headingHeight = 35;
  const lineHeight = 18;
  const text = '#242321';
  const line = '#d9dce1';
  const panel = '#f5f6f9';

  const meetings = selection.flatMap(({ course, section, blocks }) =>
    blocks.map((block) => ({ ...block, code: course.code, campus: section.campus })));
  const grid = ucModules.map((module) => {
    const days = ucDays.map((day) => meetings.filter((block) => block.day === day.code && block.module === module.code)
      .map((block) => {
        imageFont(ctx, 15, true);
        const title = wrapImageText(ctx, block.code, dayWidth - 24);
        imageFont(ctx, 13);
        const details = wrapImageText(ctx, [block.type, block.room, block.campus].filter(Boolean).join(' · '), dayWidth - 24);
        return { ...block, title, details, height: (details.length + title.length) * lineHeight + 12 };
      }));
    return { module, days, height: Math.max(48, ...days.map((blocks) => 5 + blocks.reduce((sum, block) => sum + block.height + 4, 0))) };
  });
  const height = top + headingHeight + grid.reduce((sum, row) => sum + row.height, 0) + margin;
  return downloadImage('horario-' + semester, ctx, width, height, () => {
    imageRect(ctx, '#ffffff', 0, 0, width, height);
    imageFont(ctx, 26, true);
    imageText(ctx, text, ['Horario semanal'], margin, 16, 28);
    imageFont(ctx, 15);
    imageText(ctx, text, [`${semester} · ${selection.length} ${selection.length === 1 ? 'ramo' : 'ramos'}`], margin, 47, 18);
    imageRect(ctx, line, margin, top, width - margin * 2, height - top - margin);
    imageFont(ctx, 14, true);
    const heading = (value: string, x: number, cellWidth: number) => {
      imageRect(ctx, panel, x + 1, top + 1, cellWidth - 1, headingHeight - 1);
      imageText(ctx, text, [value], x + 10, top + 9, lineHeight);
    };
    heading('Hora', margin, hourWidth);
    ucDays.forEach(({ name }, index) => heading(name, margin + hourWidth + index * dayWidth, dayWidth));

    let y = top + headingHeight;
    for (const { module, days, height: rowHeight } of grid) {
      imageRect(ctx, panel, margin + 1, y + 1, hourWidth - 1, rowHeight - 1);
      imageFont(ctx, 13, true);
      imageText(ctx, text, [module.start + '–' + module.end, module.code === 'ALM' ? 'Almuerzo' : 'Módulo ' + module.code], margin + 8, y + 7, lineHeight);
      days.forEach((blocks, index) => {
        const x = margin + hourWidth + index * dayWidth;
        imageRect(ctx, '#ffffff', x + 1, y + 1, dayWidth - 1, rowHeight - 1);
        let cardY = y + 5;
        for (const block of blocks) {
          imageRect(ctx, activityPalette[block.type].hex, x + 5, cardY, dayWidth - 9, block.height);
          imageFont(ctx, 15, true);
          imageText(ctx, text, block.title, x + 11, cardY + 6, lineHeight);
          imageFont(ctx, 13);
          imageText(ctx, text, block.details, x + 11, cardY + 6 + block.title.length * lineHeight, lineHeight);
          cardY += block.height + 4;
        }
      });
      y += rowHeight;
    }
  });
}
