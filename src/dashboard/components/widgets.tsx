import type { Summary } from '../../shared/aggregate';
import { PLATFORM_COLORS } from '../../shared/colors';
import { PLATFORMS, PLATFORM_LABELS } from '../../shared/platform';
import { formatDuration } from '../../shared/stats';

export function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-gray-200 p-4">
      <p className="text-xs uppercase tracking-wide text-gray-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
    </div>
  );
}

export function StatRow({ summary }: { summary: Summary }) {
  return (
    <div className="grid grid-cols-3 gap-3">
      <StatCard label="Time" value={formatDuration(summary.total.activeMs)} />
      <StatCard label="Prompts" value={String(summary.total.prompts)} />
      <StatCard label="Sessions" value={String(summary.total.sessions)} />
    </div>
  );
}

export function PlatformBreakdown({ summary }: { summary: Summary }) {
  return (
    <ul className="mt-3 divide-y divide-gray-100 text-sm">
      {PLATFORMS.map((platform) => {
        const stats = summary.byPlatform[platform];
        return (
          <li key={platform} className="flex items-center justify-between py-2">
            <span className="flex items-center gap-2">
              <span
                className="inline-block h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: PLATFORM_COLORS[platform] }}
              />
              {PLATFORM_LABELS[platform]}
            </span>
            <span className="text-gray-600">
              {formatDuration(stats.activeMs)} · {stats.prompts} prompts · {stats.sessions} sessions
            </span>
          </li>
        );
      })}
    </ul>
  );
}