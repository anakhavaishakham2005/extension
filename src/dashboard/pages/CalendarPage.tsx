import { useMemo, useState } from 'react';
import { buildMonthGrid, heatLevel, monthBounds, summarize, summarizeByDate } from '../../shared/aggregate';
import { HEAT_COLORS } from '../../shared/colors';
import { PLATFORMS, PLATFORM_LABELS } from '../../shared/platform';
import { formatDuration } from '../../shared/stats';
import { useRange } from '../../ui/useRange';
import { StatRow } from '../components/widgets';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function CalendarPage() {
  const today = new Date();
  const [cursor, setCursor] = useState({ year: today.getFullYear(), month: today.getMonth() });
  const [selected, setSelected] = useState<string | null>(null);

  const { from, to } = monthBounds(cursor.year, cursor.month);
  const { records, error } = useRange(from, to);

  const byDate = useMemo(() => summarizeByDate(records ?? []), [records]);
  const monthSummary = useMemo(() => summarize(records ?? []), [records]);
  const maxMs = Math.max(0, ...[...byDate.values()].map((s) => s.total.activeMs));
  const weeks = buildMonthGrid(cursor.year, cursor.month);

  const isCurrentMonth = cursor.year === today.getFullYear() && cursor.month === today.getMonth();
  const shift = (delta: number): void => {
    const d = new Date(cursor.year, cursor.month + delta, 1);
    setCursor({ year: d.getFullYear(), month: d.getMonth() });
    setSelected(null);
  };

  const selectedSummary = selected ? byDate.get(selected) : undefined;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold">
          {new Date(cursor.year, cursor.month, 1).toLocaleString('en-US', { month: 'long', year: 'numeric' })}
        </h2>
        <div className="flex gap-2 text-sm">
          <button type="button" aria-label="Previous month" onClick={() => shift(-1)} className="rounded bg-gray-100 px-3 py-1 hover:bg-gray-200">
            ‹ Prev
          </button>
          <button
            type="button"
            aria-label="Next month"
            disabled={isCurrentMonth}
            onClick={() => shift(1)}
            className="rounded bg-gray-100 px-3 py-1 hover:bg-gray-200 disabled:opacity-40"
          >
            Next ›
          </button>
        </div>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="grid grid-cols-7 gap-1 text-center text-xs text-gray-500">
        {WEEKDAYS.map((day) => (
          <div key={day}>{day}</div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {weeks.flat().map((date, index) => {
          if (date === null) return <div key={`pad-${index}`} />;
          const summary = byDate.get(date);
          const ms = summary?.total.activeMs ?? 0;
          const level = heatLevel(ms, maxMs);
          const title = summary
            ? `${date} · ${formatDuration(ms)}, ${summary.total.prompts} prompts`
            : `${date} · no usage`;
          return (
            <button
              key={date}
              type="button"
              title={title}
              aria-label={title}
              onClick={() => setSelected(date)}
              className={`h-14 rounded text-sm ${selected === date ? 'ring-2 ring-gray-900' : ''}`}
              style={{ backgroundColor: HEAT_COLORS[level], color: level >= 3 ? '#ffffff' : '#111827' }}
            >
              {Number(date.slice(8))}
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-2 text-xs text-gray-500">
        Less
        {HEAT_COLORS.map((color) => (
          <span key={color} className="inline-block h-3 w-5 rounded" style={{ backgroundColor: color }} />
        ))}
        More
      </div>

      {selected && (
        <section className="rounded-lg border border-gray-200 p-4">
          <h3 className="mb-2 font-medium">Selected: {selected}</h3>
          <ul className="space-y-1 text-sm">
            {PLATFORMS.map((p) => {
              const stats = selectedSummary?.byPlatform[p];
              return (
                <li key={p} className="flex justify-between">
                  <span>{PLATFORM_LABELS[p]}</span>
                  <span className="text-gray-600">
                    {formatDuration(stats?.activeMs ?? 0)} · {stats?.prompts ?? 0} prompts · {stats?.sessions ?? 0} sessions
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section>
        <h3 className="mb-3 font-medium">Month total</h3>
        <StatRow summary={monthSummary} />
      </section>
    </div>
  );
}