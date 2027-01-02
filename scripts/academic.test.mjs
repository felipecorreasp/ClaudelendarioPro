import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import * as xlsx from 'xlsx';

let vite;
before(async () => {
  vite = await createServer({
    envFile: false,
    appType: 'custom',
    server: { middlewareMode: true, watch: null, ws: false },
    define: { 'import.meta.env.VITE_SUPABASE_URL': 'undefined', 'import.meta.env.VITE_SUPABASE_ANON_KEY': 'undefined' },
  });
});
after(async () => { await vite?.close(); });

const load = (path) => vite.ssrLoadModule('/src/' + path + '.ts');
const first = 'firstSemester';
const second = 'secondSemester';
const subject = (name, firstSemester, secondSemester = [], extra = {}) => ({
  name, firstSemester, secondSemester, teacher: '', color: 'blue', weight: 1, ...extra,
});
const at = (text) => new Date(text).getTime();

test('las notas por asignatura redondean el semestre y conservan los grupos y nombres al editar', async () => {
  const { parseGrade, semesterGrade, periodAverage, editInformativeNotes, getNem, recordedOrCalculatedAverage } = await load('lib/schoolGrades');
  const { informativeAverage } = await load('components/school/informativeGrades');
  assert.equal(parseGrade('5,95'), 5.95);
  assert.equal(parseGrade('7,01'), null);
  assert.equal(semesterGrade([5.9, 6]), 6);
  assert.equal(informativeAverage([5.9, 6]), 6);
  const original = subject('Matemática', [5.9, 6, 6.6], [6.4], {
    weight: 2, informativeGroups: { [first]: [1, 1, 2] }, evaluationNames: { [first]: ['Control', 'Prueba', 'Taller'] },
  });
  const edited = editInformativeNotes(original, first, 1, 0, [null, 6.4, 6.2]);
  assert.deepEqual(edited[first], [6.4, 6.6, 6.2]);
  assert.deepEqual(edited.informativeGroups[first], [1, 2, 1]);
  assert.deepEqual(edited.evaluationNames[first], ['Prueba', 'Taller', '']);
  const science = [subject('Física', [4, 6], [6], { area: 'Ciencias' }), subject('Química', [7], [6], { area: ' ciencias ' })];
  assert.equal(periodAverage(science, first), 5.7);
  assert(Math.abs(periodAverage([edited, ...science], first) - ((6.4 * 2 + 5.7) / 3)) < 1e-10);
  assert.equal(periodAverage([edited, ...science], second), 6.266666666666667);
  assert.equal(periodAverage([subject('Arte', [6])], 'annual'), null);
  assert.equal(recordedOrCalculatedAverage({ subjects: [edited], recordedAverage: 6.7 }), 6.7);
  assert.equal(getNem([null, 6.7, 6.3]), 6.5);
});

test('el horario escolar rechaza topes y horas inválidas y solo proyecta los días del curso activo', async () => {
  const { checkSchoolBlock, schoolEvents, newSchoolBlock, currentSchoolSchedule, courseTimetablesKey } = await load('components/calendar/schoolTimetable');
  const classBlock = { id: 'mat', title: 'Matemática', kind: 'Clase', start: '08:30', end: '09:10', room: 'A1' };
  const recess = { id: 'break', title: 'Recreo', kind: 'Recreo', start: '09:10', end: '09:30' };
  assert.equal(checkSchoolBlock([classBlock], recess), '');
  assert.equal(checkSchoolBlock([classBlock], { ...classBlock, title: 'Matemática II' }), '');
  assert.match(checkSchoolBlock([classBlock], { ...recess, start: '09:00' }), /Se solapa.*Matemática/);
  assert.match(checkSchoolBlock([], { ...recess, end: '25:00' }), /horas válidas/);
  assert.match(checkSchoolBlock([], { ...recess, end: '09:00' }), /posterior/);
  assert.equal(newSchoolBlock([classBlock, recess]).start, '09:30');

  const schedule = { days: [[classBlock, recess], [], [], [], []] };
  const previousStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (key) => key === courseTimetablesKey ? JSON.stringify({ currentCourseId: 'active', byCourse: { active: schedule, other: { days: [] } } }) : null,
  } });
  try {
    const dates = ['2027-03-01', '2027-03-02', '2027-03-06'].map((date) => new Date(date + 'T12:00:00'));
    const events = schoolEvents(currentSchoolSchedule(), dates);
    assert.deepEqual(events.map(({ id, category, location }) => [id, category, location]), [
      ['school:2027-03-01:mat', 'Clases', 'A1'], ['school:2027-03-01:break', 'Personal', undefined],
    ]);
  } finally {
    if (previousStorage) Object.defineProperty(globalThis, 'localStorage', previousStorage);
    else delete globalThis.localStorage;
  }
});

function pdfFixture(text = []) {
  const content = text.map(([x, y, value]) => `BT /F1 12 Tf ${x} ${y} Td (${value}) Tj ET`).join('\n');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}\nendstream`,
  ];
  let bytes = '%PDF-1.4\n';
  const offsets = objects.map((value, index) => {
    const offset = Buffer.byteLength(bytes);
    bytes += `${index + 1} 0 obj\n${value}\nendobj\n`;
    return offset;
  });
  const xref = Buffer.byteLength(bytes);
  bytes += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) bytes += `${String(offset).padStart(10, '0')} 00000 n \n`;
  return `${bytes}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
}

test('PDF real de dos columnas, cruce de año y documento sin malla reconocible', async () => {
  const { readCurriculumPdf } = await load('components/curriculum/readCurriculumPdf');
  const engine = () => import('pdfjs-dist/legacy/build/pdf.mjs');
  const signal = new AbortController().signal;
  const pdf = new File([pdfFixture([
    [40, 740, 'Sem 1 2024-2'], [340, 740, 'Sem 2'],
    [40, 718, 'MAT1610'], [340, 718, 'FIS1514'],
    [40, 702, 'Calculo I'], [340, 702, 'Fisica'],
    [40, 688, '10 cr'], [340, 688, '8 cr'],
  ])], 'malla.pdf');
  assert.deepEqual(await readCurriculumPdf(pdf, signal, engine), { kind: 'grid', rows: [
    { column: 1, semester: '2024-2', sigla: 'MAT1610', name: 'Calculo I', credits: '10' },
    { column: 2, semester: '2025-1', sigla: 'FIS1514', name: 'Fisica', credits: '8' },
  ] });
  assert.deepEqual(await readCurriculumPdf(new File([pdfFixture()], 'vacio.pdf'), signal, engine), { kind: 'grid', rows: [] });
});

test('PDF rechaza firmas falsas, archivos dañados, adjuntos inválidos y lecturas canceladas', async () => {
  const { readCurriculumPdf } = await load('components/curriculum/readCurriculumPdf');
  const signal = new AbortController().signal;
  const engine = () => import('pdfjs-dist/legacy/build/pdf.mjs');
  const file = (data) => new File([data], 'malla.pdf');
  const attached = (payload) => file(pdfFixture() + `% CLAUDELENDARIO-MALLA-V1\n6 0 obj\n<< /Length ${payload.length} >>\nstream\n${payload}\nendstream\nendobj\n`);
  await assert.rejects(readCurriculumPdf(file('no es pdf'), signal, engine), /no es un PDF válido/);
  await assert.rejects(readCurriculumPdf(file('%PDF-1.4\ntruncado'), signal, engine), /No se pudo leer el PDF/);
  await assert.rejects(readCurriculumPdf(attached('[?]'), signal, engine), /datos de malla inválidos/);
  await assert.rejects(readCurriculumPdf(attached('[]'), signal, engine), /no contiene un plan válido/);
  const payload = JSON.stringify([{ semestre: '2024-2', sigla: 'MAT1610', nombre: 'Cálculo', creditos: 10, estado: 'Cursado', nota: '6,4' }]);
  const compatible = await readCurriculumPdf(attached(payload), signal, engine);
  assert.equal(compatible.kind, 'compatible');
  assert.equal(compatible.rows[0].name, 'Cálculo');
  assert.equal(compatible.rows[0].note, '6,4');
  await assert.rejects(readCurriculumPdf(attached(payload), AbortSignal.abort(), engine), { name: 'AbortError' });
});

test('la declaración, la resolución, la integridad y la biblioteca SheetJS coinciden', async () => {
  const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
  const lock = JSON.parse(await readFile(new URL('../package-lock.json', import.meta.url), 'utf8'));
  const url = 'https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz';
  assert.equal(pkg.dependencies.xlsx, url);
  assert.equal(lock.packages[''].dependencies.xlsx, url);
  assert.equal(lock.packages['node_modules/xlsx'].resolved, url);
  assert.equal(lock.packages['node_modules/xlsx'].version, '0.20.3');
  assert.match(lock.packages['node_modules/xlsx'].integrity, /^sha512-[A-Za-z0-9+/]+={0,2}$/);
  assert.equal(xlsx.version, '0.20.3');
});

const workbookFile = (workbook) => new File([xlsx.write(workbook, { type: 'array', bookType: 'xlsx', cellStyles: true })], 'datos.xlsx');
const defaults = { level: 'I° Medio', schoolPeriod: first, universityPeriod: '2027-1', admissionYear: 2024 };

test('la plantilla escolar conserva sus columnas, notas, evaluaciones, eliminadas y promedio anual', async () => {
  const { gradeTemplateExcel, readGradeWorkbook } = await load('lib/gradeWorkbook');
  const { parseSheet, setupSheet, schoolLevel } = await load('lib/gradeImport');
  const { mergeSchoolImport } = await load('lib/mergeGradeImport');
  const workbook = xlsx.read(await gradeTemplateExcel('school'), { type: 'array' });
  xlsx.utils.sheet_add_aoa(workbook.Sheets.Colegio, [
    ['II° Medio', 'Primer Semestre', 'Matemática', 'Control α', 6.25, null],
    ['II° Medio', 'Segundo Semestre', 'Matemática', 'Prueba', '55', 'Sí'],
    ['II° Medio', 'Anual', null, null, 6.45, null],
  ], { origin: 'A2' });
  const [sheet, help] = await readGradeWorkbook(workbookFile(workbook));
  assert.equal(help.name, 'Instrucciones');
  assert.deepEqual(sheet.rows[0], ['Nivel', 'Semestre', 'Asignatura', 'Evaluación', 'Nota', 'Eliminada']);
  const parsed = parseSheet('school', sheet, setupSheet('school', sheet, defaults));
  assert.deepEqual(parsed.errors, []);
  assert.equal(parsed.entries.length, 3);
  const result = mergeSchoolImport({}, parsed.entries, 'replace')['II° Medio'];
  assert.deepEqual(result.subjects[0][first], [6.25]);
  assert.deepEqual(result.subjects[0].evaluationNames[first], ['Control α']);
  assert.deepEqual(result.removedGrades, [{ subject: 'Matemática', semester: second, grade: 5.5, evaluation: 'Prueba' }]);
  assert.equal(result.recordedAverage, 6.45);
  assert.equal(schoolLevel('1° Básico'), undefined);
  assert.equal(schoolLevel('5° Medio'), undefined);
  assert.equal(schoolLevel('5° Básico'), '5° Básico');
});

test('la plantilla universitaria conserva historia, sigla de texto, porcentajes, pendientes y nota registrada', async () => {
  const { gradeTemplateExcel, readGradeWorkbook } = await load('lib/gradeWorkbook');
  const { fieldsFor, parseSheet, setupSheet } = await load('lib/gradeImport');
  const { mergeUniversityImport } = await load('lib/mergeGradeImport');
  const workbook = xlsx.read(await gradeTemplateExcel('university'), { type: 'array', cellNF: true });
  const data = workbook.Sheets.Universidad;
  assert.equal(data.A2.z, '@');
  assert.equal(data.C2.z, '@');
  xlsx.utils.sheet_add_aoa(data, [
    ['2024-2', 'Cálculo', '007', 10, 'Prueba', 0.35, 6.25],
    ['2 Sem', 'Cálculo', '007', 10, 'Examen', '65%', null],
    ['2024-2', 'Cálculo', '007', 10, null, null, 6.3],
  ], { origin: 'A2' });
  data.F2.z = '0%';
  const [sheet] = await readGradeWorkbook(workbookFile(workbook));
  assert.deepEqual(sheet.rows[0], fieldsFor('university').map(({ label }) => label));
  assert.equal(sheet.rows[1][5], '35%');
  const parsed = parseSheet('university', sheet, setupSheet('university', sheet, defaults));
  assert.deepEqual(parsed.errors, []);
  const state = mergeUniversityImport({ tracked: [], curriculum: [], showWorkbook: false }, parsed.entries, 'replace');
  assert.equal(state.tracked.length, 1);
  const [course] = state.tracked;
  assert.deepEqual([course.code, course.name, course.credits, course.semester, course.importedNote], ['007', 'Cálculo', 10, '2024-2', 6.3]);
  assert.deepEqual(course.assessments, [{ name: 'Prueba', weight: 35, grade: 6.25 }, { name: 'Examen', weight: 65, grade: null }]);
  await assert.rejects(readGradeWorkbook(new File(['texto'], 'corrupto.xlsx')), /no coincide/);
});

test('el temporizador conserva fracciones al pausar, vence con reloj absoluto y registra una sola sesión', async () => {
  const { newStudyTimer, secondsLeft, toggleStudyTimer, expireStudyTimer, finishStudyFocus, confirmStudySession } = await load('components/calendar/studyTimer');
  const { initialStudyState } = await load('components/calendar/studyPlan');
  const start = 100_000;
  let timer = toggleStudyTimer(newStudyTimer('focus', 'Prueba', 120), start);
  timer = toggleStudyTimer(timer, start + 1_250);
  assert.equal(timer.remaining, 118.75);
  assert.equal(secondsLeft(timer, start + 9_000), 119);
  timer = toggleStudyTimer(timer, start + 10_000);
  assert.equal(timer.deadline, start + 128_750);
  assert.equal(expireStudyTimer(timer, timer.deadline - 1), timer);
  const ended = expireStudyTimer(timer, timer.deadline);
  assert.equal(ended.phase, 'confirm');
  assert.equal(ended.remaining, 0);
  const state = { ...initialStudyState, timer: ended };
  const saved = confirmStudySession(state, true, timer.deadline);
  assert.deepEqual(saved.sessions, [{ id: timer.id, startedAt: start, minutes: 2 }]);
  assert.equal(confirmStudySession(saved, true, timer.deadline), saved);
  assert.equal(confirmStudySession(state, false, timer.deadline).sessions.length, 0);
  assert.equal(finishStudyFocus(timer, start + 20_000).phase, 'confirm');
  const rest = toggleStudyTimer(saved.timer, timer.deadline);
  assert.equal(expireStudyTimer(rest, rest.deadline).phase, 'focus');
});

test('avisos de bloques cruzan minutos y semanas, y los eventos repetidos respetan cada anticipación', async () => {
  const { dueStudyBlocks, dueCalendarReminders } = await load('components/calendar/calendarReminders');
  const { initialStudyState } = await load('components/calendar/studyPlan');
  const { editEntry, saveEntry } = await load('components/calendar/calendarEntries');
  const base = { id: 'study:manual:1', title: 'Estudiar', date: '2027-02-28', start: '23:59', end: '24:00', category: 'Personal', color: 'mint', kind: 'study' };
  const later = { ...base, id: 'study:manual:2', date: '2027-03-01', start: '00:00', end: '00:20' };
  const state = { ...initialStudyState, settings: { ...initialStudyState.settings, reminders: true }, studyBlockOverrides: { once: base, later } };
  const from = at('2027-02-28T23:58:57');
  const now = at('2027-03-01T00:01:12');
  assert.deepEqual(dueStudyBlocks(state, from, now).map(({ id }) => id), [base.id, later.id]);
  assert.deepEqual(dueStudyBlocks({ ...state, settings: initialStudyState.settings }, from, now), []);
  const entry = { ...base, id: 'class', date: '2027-03-01', start: '00:20', end: '01:00' };
  const recurring = saveEntry(entry.id, { ...editEntry(entry, false), reminder: '30', repeat: 'weekly' });
  recurring.details.reminders.overrides.push({ method: 'popup', minutes: 15 }, { method: 'popup', minutes: 15 });
  const reminders = dueCalendarReminders([recurring], at('2027-03-07T23:49:55'), at('2027-03-08T00:05:12'));
  assert.deepEqual(reminders.map(({ key }) => key), ['class:' + at('2027-03-07T23:50'), 'class:' + at('2027-03-08T00:05')]);
  assert.deepEqual(dueCalendarReminders([recurring], at('2027-03-08T00:05:13'), at('2027-03-08T00:06')), []);
});

test('sin Supabase y sin permisos de Google Calendar se mantiene el modo local sin solicitudes', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', () => assert.fail('El modo local no debe llamar a Google o Supabase.'));
  const { configuredSupabase, supabase } = await load('lib/supabase');
  assert.equal(supabase, null);
  assert.equal(configuredSupabase('https://example.invalid', ' '), null);
  assert.equal(configuredSupabase('url-inválida', 'clave-de-prueba'), null);
  const { AuthProvider } = await vite.ssrLoadModule('/src/context/AuthContext.tsx');
  const { useAuth } = await load('context/useAuth');
  const { GoogleCalendarConnectionControl } = await vite.ssrLoadModule('/src/components/calendar/GoogleCalendarControls.tsx');
  let auth;
  function Probe() {
    auth = useAuth();
    return createElement(GoogleCalendarConnectionControl);
  }
  const html = renderToStaticMarkup(createElement(AuthProvider, {}, createElement(Probe)));
  assert.equal(auth.loading, false);
  assert.equal(auth.session, null);
  assert.equal(auth.googleCalendar.state, 'local');
  assert.equal(auth.googleCalendar.credentials, null);
  assert.match(html, /Inicia sesión con Google/);
  assert.match(html, /disabled=""/);
  assert.doesNotMatch(html, /VITE_/);
  await auth.signInWithGoogle();
  await auth.googleCalendar.connect();
  assert.equal(fetch.mock.callCount(), 0);
});

test('errores de acceso a Google Calendar no exponen la respuesta remota', async (t) => {
  const { checkGoogleCalendarAccess, GoogleCalendarError } = await load('services/googleCalendar');
  const controller = new AbortController();
  const mock = t.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify({
    error: { message: 'VITE_PRIVATE_NAME', details: [{ reason: 'ACCESS_TOKEN_SCOPE_INSUFFICIENT' }] },
  }), { status: 403 }));
  await assert.rejects(checkGoogleCalendarAccess('credencial-de-prueba', controller.signal), (error) => (
    error instanceof GoogleCalendarError && error.reconnect && !error.message.includes('VITE_')
  ));
  assert.equal(mock.mock.callCount(), 1);
  assert.equal(mock.mock.calls[0].arguments[1].signal, controller.signal);
});
