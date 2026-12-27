import { formatAttemptDate, formatPaesScore } from './attempts';
import type { PaesAttempt } from './attempts';

interface ChartSeries {
  label: string;
  color: string;
  values: (number | null)[];
}

export function PaesChart({ label, attempts, series, emptyMessage }: {
  label: string;
  attempts: PaesAttempt[];
  series: ChartSeries[];
  emptyMessage: string;
}) {
  const values = series.flatMap((line) => line.values).filter((value): value is number => value !== null);
  if (!values.length) return <p className="paes-muted">{emptyMessage}</p>;

  const width = Math.max(520, 80 + attempts.length * 52);
  const height = 188;
  const left = 48;
  const right = width - 24;
  const top = 12;
  const bottom = 156;
  const min = Math.max(100, Math.floor((Math.min(...values) - 30) / 100) * 100);
  const max = Math.min(1000, Math.ceil((Math.max(...values) + 30) / 100) * 100);
  const step = Math.ceil((max - min) / 400) * 100;
  const ticks = Array.from({ length: Math.floor((max - min) / step) + 1 }, (_, index) => min + index * step);
  if (ticks[ticks.length - 1] !== max) ticks.push(max);

  const x = (index: number) => attempts.length === 1
    ? (left + right) / 2
    : left + (right - left) * index / (attempts.length - 1);
  const y = (value: number) => bottom - (bottom - top) * (value - min) / (max - min);

  return (
    <div className="paes-evolution-chart">
      <ul className="paes-chart-legend">
        {series.map(({ label, color }) => <li key={label}><span style={{ backgroundColor: color }} />{label}</li>)}
      </ul>
      <div className="paes-scroll-region" tabIndex={0} role="region" aria-label={label}>
        <svg viewBox={`0 0 ${width} ${height}`} style={{ minWidth: width }} role="img" aria-label={`${label}, en orden por fecha`}>
          {ticks.map((tick) => <g key={tick}>
            <line x1={left} x2={right} y1={y(tick)} y2={y(tick)} stroke="var(--line)" />
            <text x={left - 8} y={y(tick)} textAnchor="end" dominantBaseline="middle">{formatPaesScore(tick)}</text>
          </g>)}
          {attempts.map((attempt, index) => <text key={attempt.id} x={x(index)} y={bottom + 23} textAnchor="middle">{index + 1}</text>)}
          {series.map((line) => {
            const path = line.values.map((value, index) => value === null ? '' :
              `${index === 0 || line.values[index - 1] === null ? 'M' : 'L'} ${x(index)} ${y(value)}`
            ).join(' ');

            return <g key={line.label}>
              <path d={path} fill="none" stroke={line.color} strokeWidth="2.5" />
              {line.values.map((value, index) => value !== null && (
                <circle key={attempts[index].id} cx={x(index)} cy={y(value)} r="4" fill={line.color}>
                  <title>{attempts[index].name} · {line.label} · {formatPaesScore(value)} puntos</title>
                </circle>
              ))}
            </g>;
          })}
        </svg>
      </div>
      <details>
        <summary>Ver valores por ensayo</summary>
        <div className="paes-scroll-region" tabIndex={0} role="region" aria-label={`Valores de ${label}`}>
          <table className="paes-data-table">
            <thead><tr><th scope="col">Ensayo</th>{series.map((line) => <th scope="col" key={line.label}>{line.label}</th>)}</tr></thead>
            <tbody>{attempts.map((attempt, index) => <tr key={attempt.id}>
              <th scope="row">{index + 1}. {attempt.name} · {formatAttemptDate(attempt.date)}</th>
              {series.map((line) => <td key={line.label}>{formatPaesScore(line.values[index])}</td>)}
            </tr>)}</tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
