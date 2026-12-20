import { useEffect, useState } from 'react';
import { sendRequest } from '../shared/client';
import { PLATFORMS, PLATFORM_LABELS } from '../shared/platform';
import { formatDuration, type TodaySnapshot } from '../shared/stats';

const REFRESH_MS = 3000;

export function Popup() {
  const [today, setToday] = useState<TodaySnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async (): Promise<void> => {
      const reply = await sendRequest<'GET_TODAY'>({ type: 'GET_TODAY' });
      if (!active) return;
      if (reply.ok) {
        setToday(reply.data);
        setError(null);
      } else {
        setError(reply.error);
      }
    };
    void load();
    const id = window.setInterval(() => void load(), REFRESH_MS);
    return () => {
      active = false;
      window.clearInterval(id);
    };
  }, []);

  const openDashboard = (): void => {
    void sendRequest<'OPEN_DASHBOARD'>({ type: 'OPEN_DASHBOARD' }).then(() => window.close());
  };

  const totals = today
    ? PLATFORMS.reduce(
        (sum, p) => ({
          activeMs: sum.activeMs + today.platforms[p].activeMs,
          prompts: sum.prompts + today.platforms[p].prompts,
          sessions: sum.sessions + today.platforms[p].sessions,
        }),
        { activeMs: 0, prompts: 0, sessions: 0 },
      )
    : null;

  return (
    <main className="w-[360px] p-4">
      <h1 className="text-lg font-semibold">AI Privacy Guard</h1>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      {today && totals && (
        <>
          <p className="mt-1 text-sm text-gray-600">
            Tracking: {today.activePlatform ? PLATFORM_LABELS[today.activePlatform] : 'paused'}
          </p>
          <p className="mt-3 text-sm">
            Today: {formatDuration(totals.activeMs)} · {totals.prompts} prompts · {totals.sessions} sessions
          </p>
          <ul className="mt-2 space-y-1 text-sm">
            {PLATFORMS.map((p) => (
              <li key={p} className="flex justify-between">
                <span>{PLATFORM_LABELS[p]}</span>
                <span className="text-gray-600">
                  {formatDuration(today.platforms[p].activeMs)} · {today.platforms[p].prompts} prompts ·{' '}
                  {today.platforms[p].sessions} sessions
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      <button
        type="button"
        onClick={openDashboard}
        className="mt-4 w-full rounded bg-gray-900 px-3 py-2 text-sm font-medium text-white hover:bg-gray-700"
      >
        View Full Dashboard
      </button>
    </main>
  );
}