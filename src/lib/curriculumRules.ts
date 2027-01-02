import type { CurriculumCourse } from '@/types';
import { normalizeUniversityGrade } from './universityGrades';

export type RuleNode =
  | { type: 'and' | 'or'; items: RuleNode[] }
  | { type: 'course'; code: string; coreq: boolean }
  | { type: 'credits'; op: '>=' | '>' | '<=' | '<' | '='; value: number }
  | { type: 'attr'; op: '=' | '!='; key: string; value: string };

export interface CourseRule {
  prereq: RuleNode | null;
  restr: RuleNode | null;
  equiv: RuleNode | null;
  rel: 'y' | 'o' | null;
}

export type AcademicProfile = Readonly<Record<string, string>>;
export type RequirementRole = 'focus' | 'prerequisite' | 'corequisite' | 'opens';
type Reference = Extract<RuleNode, { type: 'course' }>;
type Leaf = Exclude<RuleNode, { items: RuleNode[] }>;
type Evaluation = { state: 'met' | 'unknown' } | { state: 'unmet'; reason: string };
const met: Evaluation = { state: 'met' };
const unknown: Evaluation = { state: 'unknown' };
const unmet = (reason: string): Evaluation => ({ state: 'unmet', reason });
export const normalizeRuleCode = (value: string) => value.trim().toUpperCase();
const comparable = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').trim().toLowerCase().replace(/\s+/g, ' ');

function courseReferences(node: RuleNode | null): Reference[] {
  if (!node) return [];
  if ('items' in node) return node.items.flatMap(courseReferences);
  return node.type === 'course' ? [node] : [];
}

// Only a standalone alternate can imply the reverse equivalence on its own.
function standaloneAlternates(node: RuleNode | null): Reference[] {
  if (node?.type === 'or' || (node?.type === 'and' && node.items.length === 1)) return node.items.flatMap(standaloneAlternates);
  return node?.type === 'course' ? [node] : [];
}

export function indexCurriculumRules(data: Record<string, CourseRule>) {
  const rules = new Map<string, CourseRule>();
  const prerequisiteReferences = new Map<string, Reference[]>();
  const opens = new Map<string, Set<string>>();
  const equivalentTo = new Map<string, Set<string>>();
  const append = (index: Map<string, Set<string>>, key: string, value: string) => {
    if (key === value) return;
    const values = index.get(key) ?? new Set<string>();
    values.add(value);
    index.set(key, values);
  };
  for (const [sigla, rule] of Object.entries(data)) {
    const code = normalizeRuleCode(sigla);
    rules.set(code, rule);
    const references = courseReferences(rule.prereq);
    prerequisiteReferences.set(code, references);
    for (const reference of references) append(opens, normalizeRuleCode(reference.code), code);
    for (const reference of standaloneAlternates(rule.equiv)) {
      const alternate = normalizeRuleCode(reference.code);
      append(equivalentTo, code, alternate);
      append(equivalentTo, alternate, code);
    }
  }
  const opensByCourse = new Map([...opens].map(([code, values]) => [code, [...values].sort()]));
  return { rules, prerequisiteReferences, opensByCourse, equivalentTo };
}

export type CurriculumRuleIndex = ReturnType<typeof indexCurriculumRules>;
let rulesRequest: Promise<CurriculumRuleIndex> | undefined;

export function loadCurriculumRules(): Promise<CurriculumRuleIndex> {
  rulesRequest ??= fetch('/data/reglas_minerva.json').then(async (response) => {
    if (!response.ok) throw new Error('No se pudo cargar el catálogo de requisitos.');
    const data: unknown = await response.json();
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('El catálogo de requisitos no tiene el formato esperado.');
    return indexCurriculumRules(data as Record<string, CourseRule>);
  }).catch((error: unknown) => {
    rulesRequest = undefined;
    throw error;
  });
  return rulesRequest;
}

export function courseRequirementRoles(index: CurriculumRuleIndex, focus: string): ReadonlyMap<string, RequirementRole> {
  const code = normalizeRuleCode(focus);
  const roles = new Map<string, RequirementRole>();
  for (const opened of index.opensByCourse.get(code) ?? []) roles.set(opened, 'opens');
  for (const { code: reference, coreq } of index.prerequisiteReferences.get(code) ?? []) {
    const key = normalizeRuleCode(reference);
    if (roles.get(key) !== 'prerequisite') roles.set(key, coreq ? 'corequisite' : 'prerequisite');
  }
  roles.set(code, 'focus');
  return roles;
}

function combine(kind: 'and' | 'or', results: Evaluation[]): Evaluation {
  if (!results.length || (kind === 'or' && results.some(({ state }) => state === 'met'))) return met;
  const failures = results.flatMap((result) => result.state === 'unmet' ? [result.reason] : []);
  const unverified = results.some(({ state }) => state === 'unknown');
  if (unverified && (kind === 'or' || !failures.length)) return unknown;
  const reasons = [...new Set(failures)];
  if (!reasons.length) return met;
  return unmet(reasons.length === 1 ? reasons[0] : `(${reasons.join(kind === 'or' ? ' o ' : ' y ')})`);
}

function evaluateNode(node: RuleNode, check: (leaf: Leaf) => Evaluation): Evaluation {
  return 'items' in node ? combine(node.type, node.items.map((item) => evaluateNode(item, check))) : check(node);
}

function termOrder(semester: string) {
  const match = /^(\d{4})-([123])$/.exec(semester);
  return match ? Number(match[1]) * 3 + Number(match[2]) : null;
}

function comparesCredits(total: number, op: Extract<RuleNode, { type: 'credits' }>['op'], value: number) {
  switch (op) {
    case '>=': return total >= value;
    case '>': return total > value;
    case '<=': return total <= value;
    case '<': return total < value;
    case '=': return total === value;
  }
}

type PlanCourse = Pick<CurriculumCourse, 'id' | 'sigla' | 'credits' | 'semester' | 'status' | 'note' | 'outsidePlan'>;

export function reviewCurriculumRequirements(index: CurriculumRuleIndex, courses: readonly PlanCourse[],
  profile: AcademicProfile = {}, describeSemester = (semester: string) => `semestre ${semester}`) {
  const attributes = new Map(Object.entries(profile).map(([key, value]) => [comparable(key), comparable(value)]));
  const plan = courses.map((course) => {
    const order = termOrder(course.semester);
    const grade = normalizeUniversityGrade(course.note);
    const failed = course.status === 'Cursado' && grade !== null && grade < 4;
    return { course, order, failed, code: normalizeRuleCode(course.sigla) };
  });
  const byCode = new Map<string, typeof plan>();
  for (const entry of plan) {
    if (entry.course.outsidePlan && entry.course.status !== 'Cursado') continue;
    const matches = byCode.get(entry.code) ?? [];
    matches.push(entry);
    byCode.set(entry.code, matches);
  }

  return plan.flatMap(({ course, order, code }) => {
    const rule = index.rules.get(code);
    if (!rule || order === null || course.outsidePlan) return [];
    const targetOrder = order;
    const creditByCode = new Map<string, number>();
    for (const [key, attempts] of byCode) {
      const before = attempts.find((entry) => !entry.failed && entry.order !== null && entry.order < order);
      if (before) creditByCode.set(key, Math.max(0, before.course.credits || 0));
    }
    const credits = [...creditByCode.values()].reduce((sum, value) => sum + value, 0);

    function qualifies(entry: typeof plan[number], coreq: boolean) {
      if (entry.course.id === course.id || entry.failed) return false;
      if (entry.order === null) return entry.course.status === 'Cursado';
      return entry.order < targetOrder || (coreq && entry.order === targetOrder);
    }

    function courseState(expected: string, coreq: boolean, visiting: Set<string>): Evaluation {
      const key = normalizeRuleCode(expected);
      if (visiting.has(key)) return unmet(key);
      const direct = new Set([key]);
      for (const code of direct) {
        if (byCode.get(code)?.some((entry) => qualifies(entry, coreq))) return met;
        for (const alternate of index.equivalentTo.get(code) ?? []) if (!visiting.has(alternate)) direct.add(alternate);
      }
      for (const code of direct) visiting.add(code);
      const alternatives = [...direct].flatMap((code) => {
        const equivalence = index.rules.get(code)?.equiv;
        if (!equivalence || equivalence.type === 'course') return [];
        return [evaluateNode(equivalence, (node) => node.type === 'course' ? courseState(node.code, coreq, visiting) : check(node))];
      });
      for (const code of direct) visiting.delete(code);
      return alternatives.length ? combine('or', alternatives) : unmet(key);
    }

    function check(node: Leaf): Evaluation {
      if (node.type === 'attr') {
        const value = attributes.get(comparable(node.key));
        if (!value) return unknown;
        const equal = value === comparable(node.value);
        return (node.op === '=' ? equal : !equal) ? met : unmet(`${node.key} ${node.op === '!=' ? 'distinto de' : 'igual a'} ${node.value}`);
      }
      if (node.type === 'credits') return comparesCredits(credits, node.op, node.value) ? met
        : unmet(`tener ${node.op} ${node.value} créditos antes (tienes ${credits})`);

      const expected = normalizeRuleCode(node.code);
      const state = courseState(expected, node.coreq, new Set());
      if (state.state !== 'unmet') return state;
      const attempts = byCode.get(expected) ?? [];
      const misplaced = attempts.filter((entry) => !entry.failed && entry.order !== null && entry.order >= targetOrder)
        .sort((a, b) => a.order! - b.order!)[0];
      const where = misplaced ? ` (está en el ${describeSemester(misplaced.course.semester)})`
        : attempts.some((entry) => entry.failed) ? ' (figura reprobado)' : '';
      return unmet(`tener ${node.coreq ? 'a más tardar en el mismo semestre' : 'antes'} ${expected}${where}`);
    }

    const evaluated = combine(rule.rel === 'o' ? 'or' : 'and', [rule.prereq, rule.restr].flatMap((node) => node ? [evaluateNode(node, check)] : []));
    return evaluated.state === 'unmet' ? [{ id: course.id, sigla: course.sigla, semester: course.semester,
      detail: `${course.sigla} está en el ${describeSemester(course.semester)} y falta ${evaluated.reason.replace(/^\((.*)\)$/, '$1')}.` }] : [];
  });
}
