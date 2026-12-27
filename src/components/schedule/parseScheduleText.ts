import { normalizeCourseCode, parseUcModules } from '@/lib/schedule';
import type { ScheduleBlock, ScheduleCourse, ScheduleDay, ScheduleModule, ScheduleSection } from '@/lib/schedule';
import { mergeScheduleCourses } from '@/lib/scheduleImport';

export const scheduleTextHeader = 'SIGLA / SECCION / NRC / NOMBRE / PROFESOR / MODULOS / SALA / CAMPUS';

interface ImportedSection {
  metadata: Pick<ScheduleSection, 'nrc' | 'number' | 'professor' | 'campus'>;
  blocks: Map<string, ScheduleBlock & { room: string }>;
}

interface ImportedCourse {
  name: string;
  sections: Map<string, ImportedSection>;
}

function consistentField(previous: string, next: string, label: string) {
  if (previous && next && previous !== next) throw new Error(`Hay valores distintos para ${label}.`);
  return previous || next;
}

export function parseScheduleText(text: string): ScheduleCourse[] {
  const courses = new Map<string, ImportedCourse>();
  const lines = text.split(/\r\n?|\n/);
  let firstRow = true;

  for (const [index, line] of lines.entries()) {
    if (!line.trim()) continue;
    const fields = line.split('/').map((part) => part.trim());
    const normalized = fields.map((field) => field.normalize('NFD').replace(/\p{Diacritic}/gu, '').toUpperCase()).join(' / ');
    const isHeader = firstRow && normalized === scheduleTextHeader;
    firstRow = false;
    if (isHeader) continue;

    try {
      if (fields.length !== 8) throw new Error('Se esperan 8 campos separados por /. Conserva los separadores de los campos vacíos.');
      const [sigla, number, nrc, name, professor, modules, room, campus] = fields;
      const code = normalizeCourseCode(sigla);
      if (!/^[A-Z][A-Z0-9-]*$/.test(code)) throw new Error('Ingresa una sigla válida, como MAT1610.');
      if (!/^\d+$/.test(nrc)) throw new Error('Ingresa un NRC numérico.');
      const blocks = parseUcModules(modules);
      if (!blocks) throw new Error('Revisa los módulos. Usa un formato como L-W-V:1 o M:3; J:4.');

      const course = courses.get(code) ?? { name: '', sections: new Map<string, ImportedSection>() };
      course.name = consistentField(course.name, name, `el nombre de ${code}`);
      const section = course.sections.get(nrc) ?? {
        metadata: { nrc, number: '', professor: '', campus: '' },
        blocks: new Map<string, ScheduleBlock & { room: string }>(),
      };
      section.metadata.number = consistentField(section.metadata.number, number, 'la sección');
      section.metadata.professor = consistentField(section.metadata.professor, professor, 'el profesor');
      section.metadata.campus = consistentField(section.metadata.campus, campus, 'el campus');
      for (const block of blocks) {
        const key = `${block.day}:${block.module}`;
        const knownRoom = section.blocks.get(key)?.room ?? '';
        section.blocks.set(key, { ...block, room: consistentField(knownRoom, room, `la sala del bloque ${key}`) });
      }
      course.sections.set(nrc, section);
      courses.set(code, course);
    } catch (error) {
      if (error instanceof Error) throw new Error(`Línea ${index + 1} · ${error.message}`);
      throw error;
    }
  }

  if (!courses.size) throw new Error('Ingresa al menos una línea con datos de una sección.');

  return [...courses].map(([code, course]) => ({
    code,
    name: course.name,
    sections: [...course.sections.values()].map(({ metadata, blocks }) => {
      const byRoom = new Map<string, Map<ScheduleModule, ScheduleDay[]>>();
      for (const { day, module, room } of blocks.values()) {
        const byModule = byRoom.get(room) ?? new Map<ScheduleModule, ScheduleDay[]>();
        const days = byModule.get(module) ?? [];
        byModule.set(module, [...days, day]);
        byRoom.set(room, byModule);
      }
      return {
        ...metadata,
        credits: 0,
        meetings: [...byRoom].map(([room, byModule]) => ({
          type: 'Cátedra',
          modules: [...byModule].map(([module, days]) => `${days.join('-')}:${module}`).join('; '),
          room,
        })),
      };
    }),
  }));
}

export function mergeTextSchedule(current: ScheduleCourse[], incoming: ScheduleCourse[], catalog: ReadonlyMap<string, { name: string; credits: number }>) {
  const existingCourses = new Map(current.map((course) => [course.code, course]));
  const courses = incoming.map((course) => {
    const existing = existingCourses.get(course.code);
    const catalogEntry = catalog.get(course.code);
    const existingSections = new Map(existing?.sections.map((section) => [section.nrc, section]));
    return {
      ...course,
      name: course.name || existing?.name || catalogEntry?.name || '',
      sections: course.sections.map((section) => {
        const previous = existingSections.get(section.nrc);
        return {
          ...section,
          number: section.number || previous?.number || '',
          professor: section.professor || previous?.professor || '',
          campus: section.campus || previous?.campus || '',
          credits: previous?.credits ?? catalogEntry?.credits ?? 0,
        };
      }),
    };
  });
  return mergeScheduleCourses(current, courses);
}
