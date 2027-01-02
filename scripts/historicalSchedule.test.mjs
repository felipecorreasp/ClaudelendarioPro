import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createServer } from 'vite';

let vite;
let engine;
before(async () => {
  vite = await createServer({ envFile: false, appType: 'custom', server: { middlewareMode: true, watch: null, ws: false } });
  engine = await vite.ssrLoadModule('/src/lib/historicalSchedule.ts');
});
after(async () => { await vite?.close(); });

const section = (nrc, meetings, extras = {}) => ({
  nrc, seccion: nrc, campus: 'San Joaquín', horarioIncompleto: false,
  modulos: meetings.map(([tipo, modulos]) => ({ tipo, modulos })), ...extras,
});
const catalog = (semestre, left, right) => ({ semestre, cursos: [{ sigla: 'A', secciones: left }, { sigla: 'B', secciones: right }] });
const classAt = (nrc, module) => section(nrc, [['CLAS', module]]);
const result = (left, right) => [...engine.analyzeHistoricalPairs('2027-1', ['B', 'A'], [catalog('2026-1', left, right)])][0];
const classOf = (left, right) => result(left, right).resultados[0].clasificacion;

test('clasifica libre, parcial, solo ayudantía e inevitable por el producto de secciones', () => {
  const a = [classAt('1', 'L:1')];
  assert.equal(classOf(a, [classAt('2', 'L:2'), classAt('3', 'M:1')]), 'libre');
  const partial = engine.summarizeHistoricalPair(result(a, [classAt('2', 'L:1'), classAt('3', 'M:1')]));
  assert.equal(partial.severidad, 'parcial');
  assert.deepEqual([partial.combinacionesLibres, partial.combinacionesTotales], [1, 2]);
  assert.equal(classOf(a, [section('2', [['AYU', 'L:1'], ['CLAS', 'W:2']])]), 'solo_ayudantia');
  assert.equal(classOf(a, [classAt('2', 'L:1')]), 'inevitable');
});

test('normaliza cualquier par de actividades y registra cada tipo una vez por combinación', () => {
  const left = [section('1', [['Cátedra', 'L-M:1'], ['Ayudantía', 'W-J:3'], ['SUP', 'V:4']])];
  const right = [section('2', [['AYU', 'L-M:1'], ['TAL', 'L:1;W:3'], ['LAB', 'J:3'], ['Laboratorio', 'V:4']])];
  const pair = result(left, right);
  assert.deepEqual(pair.resultados[0].frecuenciaTipos, {
    'CLAS-AYU': 1, 'CLAS-TAL': 1, 'AYU-TAL': 1, 'AYU-LAB': 1, 'LAB-SUP': 1,
  });
  assert.equal(engine.conflictType('Ayudantía', 'Cátedra'), 'CLAS-AYU');
  assert.equal(engine.conflictType('TAL', 'CLAS'), 'CLAS-TAL');
  assert.equal(engine.conflictType('TAL', 'AYU'), 'AYU-TAL');
  assert.equal(engine.conflictType('LAB', 'AYU'), 'AYU-LAB');
  assert.equal(engine.conflictType('Terreno', 'práctica'), 'PRA-TER');
  assert.equal(engine.conflictType('LIB', 'SUP'), 'LIB-SUP');
  const filtered = engine.summarizeHistoricalPair(pair, true);
  assert.deepEqual(filtered.frecuenciaTipos.map(({ tipo }) => tipo), ['CLAS-TAL', 'LAB-SUP']);
  assert.deepEqual(filtered.ejemplos[0].bloques.map(({ day, module }) => [day, module]), [['L', '1'], ['V', '4']]);
  const onlyAyudantia = result([classAt('1', 'L:1')], [section('2', [['AYU', 'L:1']])]);
  assert.equal(engine.summarizeHistoricalPair(onlyAyudantia, true).severidad, 'libre');
  assert.equal(engine.summarizeHistoricalPair(onlyAyudantia, true).ejemplos.length, 0);
});

test('separa primeras y segundas mitades, excluye TAV, y adapta el texto a nuevas muestras', () => {
  const conflict = (term) => catalog(term, [classAt('1', 'L:1')], [classAt('2', 'L:1')]);
  const free = (term) => catalog(term, [classAt('1', 'L:1')], [classAt('2', 'M:1')]);
  const summarize = (target, catalogs) => engine.summarizeHistoricalPair([...engine.analyzeHistoricalPairs(target, ['A', 'B'], catalogs)][0]);
  const initial = summarize('2027-1', [conflict('2026-1'), free('2026-2'), free('2026-3')]);
  assert.equal(initial.n, 1);
  assert.match(engine.historicalWarningMessage(initial), /^En el único primer semestre evaluado \(2026-1\)/);
  const more = summarize('2028-1', [free('2027-1'), conflict('2026-1'), conflict('2025-1'), free('2026-3')]);
  assert.equal(more.n, 3);
  assert.deepEqual(more.semestresEvaluados.map(({ semestre }) => semestre), ['2025-1', '2026-1', '2027-1']);
  assert.deepEqual(more.conteos, { libre: 1, parcial: 0, solo_ayudantia: 0, inevitable: 2 });
  assert.match(engine.historicalWarningMessage(more), /^En 2 de los 3 primeros semestres evaluados/);
  assert.equal(more.ultimoSemestre, '2027-1');
  assert.deepEqual(more.ejemplos, []);
  const second = summarize('2027-2', [conflict('2026-2'), free('2026-1'), free('2026-3')]);
  assert.equal(second.paridad, '2');
  assert.match(engine.historicalWarningMessage(second), /único segundo semestre evaluado \(2026-2\)/);
  assert.deepEqual([...engine.analyzeHistoricalPairs('2026-3', ['A', 'B'], [conflict('2026-3')])], []);
});

test('mantiene actividades del NRC juntas y no interpreta horarios incompletos como libres', () => {
  const left = [section('1', [['CLAS', 'L:1'], ['LAB', 'W:2']]), section('2', [['TAL', 'M:4']], { horarioIncompleto: true })];
  const right = [classAt('3', 'W:2'), section('4', [['LAB', 'por confirmar']])];
  const analyzed = engine.summarizeHistoricalPair(result(left, right));
  assert.equal(analyzed.severidad, 'inevitable');
  assert.equal(analyzed.combinacionesTotales, 1);
  assert.equal(analyzed.combinacionesNoEvaluables, 3);
  assert.deepEqual(analyzed.ejemplos[0].bloques, [{ day: 'W', module: '2', tipos: ['CLAS-LAB'] }]);
  const missing = engine.summarizeHistoricalPair(result([left[1]], right));
  assert.equal(missing.n, 0);
  assert.deepEqual(missing.semestresSinDatos, ['2026-1']);
  assert.match(engine.historicalWarningMessage(missing), /No hay datos suficientes/);
});
