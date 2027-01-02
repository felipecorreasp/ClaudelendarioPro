import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createServer } from 'vite';

let vite;
let engine;
before(async () => {
  vite = await createServer({ envFile: false, appType: 'custom', server: { middlewareMode: true, watch: null, ws: false } });
  engine = await vite.ssrLoadModule('/src/lib/curriculumRules.ts');
});
after(async () => { await vite?.close(); });

const course = (code, coreq = false) => ({ type: 'course', code, coreq });
const and = (...items) => ({ type: 'and', items });
const or = (...items) => ({ type: 'or', items });
const attr = (key, op, value) => ({ type: 'attr', key, op, value });
const rule = (prereq, restr = null, rel = null, equiv = null) => ({ prereq, restr, rel, equiv });
const row = (sigla, semester = '2025-1', extras = {}) => ({
  id: sigla, sigla, semester, credits: 10, status: 'Pendiente', note: '', ...extras,
});

// Relevant branches sampled individually from the supplied catalog.
const sample = {
  MAT1610: rule(or(course('MAT1000'), course('MAT1107')), or(attr('Carrera', '=', 'Ingenieria'), attr('Programa', '=', 'Lic en Fisica')), 'o'),
  ICS1113: rule(and(or(and(course('MAT1203'), course('MAT1620')), and(course('MAT1202'), course('MAT1523')),
    and(course('MAT1135'), course('MAT1215'))), course('IIC1103'))),
  AGC313: rule(and(course('AGL203'), course('AGL280', true))),
  CCO3321: rule(null, attr('Programa', '!=', 'Construccion Civil')),
};

test('MAT1610 combina la disyunción con el perfil e ICS1113 respeta las ramas anidadas', () => {
  const index = engine.indexCurriculumRules(sample);
  const review = (courses, profile) => engine.reviewCurriculumRequirements(index, courses, profile);
  assert.equal(review([row('MAT1610')]).length, 0);
  assert.equal(review([row('MAT1610')], { Carrera: 'Ingeniería' }).length, 0);
  assert.equal(review([row('MAT1610')], { Carrera: 'Derecho', Programa: 'Derecho' }).length, 1);
  assert.equal(review([row('MAT1000'), row('MAT1610', '2025-2')], { Carrera: 'Derecho', Programa: 'Derecho' }).length, 0);
  const source = [row('MAT1203'), row('MAT1620'), row('IIC1103'), row('ICS1113', '2025-2')];
  assert.equal(review(source).length, 0);
  const alerts = review(source.map((item) => item.sigla === 'MAT1620' ? { ...item, semester: '2025-2' } : item));
  assert.match(alerts[0].detail, /MAT1620 \(está en el semestre 2025-2\)/);
  assert.match(alerts[0].detail, / o /);
});

test('AGC313 acepta un correquisito simultáneo y CCO3321 aplica != solo con perfil', () => {
  const index = engine.indexCurriculumRules(sample);
  const review = (courses, profile) => engine.reviewCurriculumRequirements(index, courses, profile);
  const courses = [row('AGL203'), row('AGL280', '2025-2'), row('AGC313', '2025-2')];
  assert.deepEqual(review(courses), []);
  assert.match(review(courses.map((item) => item.sigla === 'AGL280' ? { ...item, semester: '2026-1' } : item))[0].detail, /AGL280.*2026-1/);
  assert.deepEqual(review([row('CCO3321')]), []);
  assert.deepEqual(review([row('CCO3321')], { Programa: 'Ingeniería' }), []);
  assert.match(review([row('CCO3321')], { Programa: 'Construcción Civil' })[0].detail, /Programa distinto de Construccion Civil/);
});

test('equivalencias, créditos previos, reprobaciones y deduplicación de ramos', () => {
  const index = engine.indexCurriculumRules({
    IEE2123: rule(null, null, null, course('IEE1122')),
    IEE2183: rule(course('IEE1122')),
    GEN200: rule({ type: 'credits', op: '>=', value: 20 }),
    ALT200: rule(course('ALT100')),
    ALT100: rule(null, null, null, and(course('X'), course('Y'))),
  });
  const review = (courses) => engine.reviewCurriculumRequirements(index, courses);
  const a = row('IEE2123');
  const b = row('IEE2183', '2025-2');
  assert.deepEqual(review([a, b]), []);
  assert.equal(review([{ ...a, semester: '2025-2' }, b]).length, 1);
  assert.equal(review([{ ...a, status: 'Cursado', note: '3,9' }, b]).length, 1);
  const goal = row('GEN200', '2026-1');
  assert.match(review([a, { ...a, id: 'repeat', semester: '2025-2' }, goal])[0].detail, /tienes 10/);
  assert.deepEqual(review([a, row('X', '2025-2'), goal]), []);
  assert.equal(review([row('X'), row('ALT200', '2025-2')]).length, 1);
  assert.deepEqual(review([row('X'), row('Y'), row('ALT200', '2025-2')]), []);
});

test('la carga comparte una solicitud y el foco usa el índice inverso en cada cambio', async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async (url) => {
    assert.equal(url, '/data/reglas_minerva.json');
    calls++;
    return Response.json(sample);
  };
  try {
    const [first, second] = await Promise.all([engine.loadCurriculumRules(), engine.loadCurriculumRules()]);
    assert.equal(first, second);
    assert.deepEqual(first.opensByCourse.get('AGL280'), ['AGC313']);
    for (let attempt = 0; attempt < 200; attempt++) {
      const roles = engine.courseRequirementRoles(first, attempt % 2 ? 'AGL280' : 'agc313');
      if (attempt % 2) assert.equal(roles.get('AGC313'), 'opens');
      else assert.deepEqual([...roles], [['AGL203', 'prerequisite'], ['AGL280', 'corequisite'], ['AGC313', 'focus']]);
    }
    assert.equal(calls, 1);
  } finally { globalThis.fetch = originalFetch; }
});
