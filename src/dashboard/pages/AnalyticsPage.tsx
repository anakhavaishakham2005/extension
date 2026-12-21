import { useState } from 'react';
import { addDays, dailySeries, monthBounds, summarize, toMinutes } from '../../shared/aggregate';
import { PLATFORMS, PLATFORM_LABELS, type Platform } from '../../shared/platform';
import { formatDuration } from '../../shared/stats';
import { localDateKey } from '../../tracking/time';
import { useRange } from '../../ui/useRange';
import { DailyUsageChart, PlatformComparisonChart } from '../components/charts';
import { StatRow } from '../components/widgets';

type Period = 'today' | '7d' | '30d' | 'month';

const PERIOD_LABELS: Record<Period, string> = {
  today: 'Today',
  '7d': 'Last 7 days',
  '30d': 'Last 30 days',
  month: 'This month',
};

function boundsFor(period: Period, now: Date): { from: string; to: string } {
  const today = localDateKey(now.getTime());
  switch (period) {
    case 'today':
      return { from: today, to: today };
    case '7d':
      return { from: addDays(today, -6), to: today };
    case '30d':
      return { from: addDays(today, -29), to: today };
    case 'month':
      return { from: monthBounds(now.getFullYear(), now.getMonth()).from, to: today };
  }
}

export function AnalyticsPage() {
  const [period, setPeriod] = useState<Period>('7d');
  const { from, to } = boundsFor(period, new Date());
  const { records, error } = useRange(from, to);

  const summary = summarize(records ?? []);
  const minutes = Object.fromEntries(
    PLATFORMS.map((p) => [p, toMinutes(summary.byPlatform[p].activeMs)]),
  ) as Record<Platform, number>;
  const prompts = Object.fromEntries(PLATFORMS.map((p) => [p, summary.byPlatform[p].prompts])) as Record<
    Platform,
    number
  >;

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold">Usage Analytics</h2>
        <div className="flex gap-1 text-sm">
          {(Object.keys(PERIOD_LABELS) as Period[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setPeriod(key)}
              className={`rounded px-3 py-1 ${period === key ? 'bg-gray-900 text-white' : 'bg-gray-100 hover:bg-gray-200'}`}
            >
              {PERIOD_LABELS[key]}
            </button>
          ))}
        </div>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}
      {!records && !error && <p className="text-sm text-gray-600">Loading…</p>}

      {records && (
        <>
          <StatRow summary={summary} />

          <section>
            <h3 className="mb-3 font-medium">Daily usage by platform</h3>
            <DailyUsageChart data={dailySeries(records, from, to)} />
          </section>

          <div className="grid grid-cols-2 gap-6">
            <section>
              <h3 className="mb-3 font-medium">Time per platform</h3>
              <PlatformComparisonChart values={minutes} unit="m" />
            </section>
            <section>
              <h3 className="mb-3 font-medium">Prompts per platform</h3>
              <PlatformComparisonChart values={prompts} unit="" />
            </section>
          </div>

          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-left text-gray-500">
                <th className="py-2">Platform</th>
                <th>Time</th>
                <th>Prompts</th>
                <th>Sessions</th>
              </tr>
            </thead>
            <tbody>
              {PLATFORMS.map((p) => (
                <tr key={p} className="border-b border-gray-100">
                  <td className="py-2">{PLATFORM_LABELS[p]}</td>
                  <td>{formatDuration(summary.byPlatform[p].activeMs)}</td>
                  <td>{summary.byPlatform[p].prompts}</td>
                  <td>{summary.byPlatform[p].sessions}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </div>
  );
}