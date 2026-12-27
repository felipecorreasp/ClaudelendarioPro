import { convertPaesScore, legacyWrongScore, paesTests } from '@/data/paesConversion';
import type { PaesTest, ScoreMode } from '@/data/paesConversion';

export const attemptsStorageKey = 'claudelendario-paes-attempts';
export const venues = ['Colegio', 'Preuniversitario', 'Universidad', 'Otro'] as const;
export type Venue = typeof venues[number];

export type TestResult = { mode: ScoreMode; value: number; omitted?: number };
export type TestScores = Partial<Record<PaesTest, number>>;
export type ScoreDraft = { mode: ScoreMode; value: string; omitted: string };

export interface PaesAttempt {
  id: string;
  name: string;
  date: string;
  venue: Venue | '';
  included: boolean;
  results: Partial<Record<PaesTest, TestResult>>;
}

export const scenarios = [
  { key: 'best', label: 'Mejores puntajes históricos' },
  { key: 'average', label: 'Promedio de ensayos' },
  { key: 'worst', label: 'Peores puntajes' },
] as const;

export type Scenario = typeof scenarios[number]['key'];

export function getAttemptScore(attempt: PaesAttempt, test: PaesTest) {
  const result = attempt.results[test];
  if (!result) return null;
  if (result.mode === 'wrong' && result.omitted === undefined) return legacyWrongScore(test, result.value);
  return convertPaesScore(test, result.mode, result.value, result.omitted);
}

export function summarizeAttempts(attempts: PaesAttempt[]) {
  const stats: Partial<Record<PaesTest, Record<Scenario, number>>> = {};
  const scores: Record<Scenario, TestScores> = { best: {}, average: {}, worst: {} };

  for (const { key } of paesTests) {
    const values = attempts.map((attempt) => getAttemptScore(attempt, key)).filter((value): value is number => value !== null);
    if (!values.length) continue;

    const summary = {
      best: Math.max(...values),
      average: values.reduce((total, value) => total + value, 0) / values.length,
      worst: Math.min(...values),
    };
    stats[key] = summary;
    for (const { key: scenario } of scenarios) scores[scenario][key] = summary[scenario];
  }

  return { stats, scores };
}

const scoreFormat = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 2 });
export const formatPaesScore = (value?: number | null) => value == null ? '—' : scoreFormat.format(value);

const dateFormat = new Intl.DateTimeFormat('es-CL', { dateStyle: 'medium', timeZone: 'UTC' });
export const formatAttemptDate = (date: string) => dateFormat.format(new Date(`${date}T00:00:00Z`));
