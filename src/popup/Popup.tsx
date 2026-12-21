import { useEffect, useState } from 'react';
import { sendRequest } from '../shared/client';
import { PLATFORM_COLORS } from '../shared/colors';
import { PLATFORMS, PLATFORM_LABELS, type Platform } from '../shared/platform';
import { POPUP_PORT_NAME } from '../shared/ports';
import { formatDuration, type TodaySnapshot } from '../shared/stats';
import { useSettings } from '../ui/useSettings';

const REFRESH_MS = 3000;

interface Fetched {
  snapshot: TodaySnapshot;
  at: number;
}

function ProgressRow({
  label,
  used,
  limit,
  format,
}: {
  label: string;
  used: number;
  limit: number;
  format: (value: number) => string;
}) {
  if (limit <= 0) return <p className="text-xs text-gray-500">{label}: no limit set</p>;
  const percent = Math.min(100, Math.round((used / limit) * 100));
  const over = used >= limit;
  return (
    <div>
      <div className="flex justify-between text-xs">
        <span>{label}</span>
        <span className={over ? 'font-medium text-red-600' : 'text-gray-600'}>
          {format(used)} / {format(limit)}
        </span>
      </div>
      <div className="mt-1 h-1.5 rounded bg-gray-200">
        <div
          className={`h-1.5 rounded ${over ? 'bg-red-500' : 'bg-indigo-500'}`}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

export function Popup() {
  const [fetched, setFetched] = useState<Fetched | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const { settings } = useSettings();

  // While the popup is open, tell the service worker so the popup's focus does not pause tracking.
  useEffect(() => {
    let alive = true;
    let timer: number | undefined;
    const state: { port: chrome.runtime.Port | null } = { port: null };
    const connect = (): void => {
      const port = chrome.runtime.connect({ name: POPUP_PORT_NAME });
      state.port = port;
      port.onDisconnect.addListener(() => {
        state.port = null;
        if (alive) timer = window.setTimeout(connect, 500);
      });
    };
    connect();
    return () => {
      alive = false;
      window.clearTimeout(timer);
      state.port?.disconnect();
    };
  }, []);

  useEffect(() => {
    let active = true;
    const load = async (): Promise<void> => {
      const reply = await sendRequest<'GET_TODAY'>({ type: 'GET_TODAY' });
      if (!active) return;
      if (reply.ok) {
        setFetched({ snapshot: reply.data, at: Date.now() });
        setError(null);
      } else {
        setError(reply.error);
      }
    };
    void load();
    const poll = window.setInterval(() => void load(), REFRESH_MS);
    const tick = window.setInterval(() => setNow(Date.now()), 1000);
    return () => {
      active = false;
      window.clearInterval(poll);
      window.clearInterval(tick);
    };
  }, []);

  const openDashboard = (): void => {
    void sendRequest<'OPEN_DASHBOARD'>({ type: 'OPEN_DASHBOARD' }).then(() => window.close());
  };

  const snapshot = fetched?.snapshot ?? null;
  // Between refreshes, the active platform's time keeps ticking locally.
  const elapsed = fetched ? Math.min(Math.max(0, now - fetched.at), 2 * REFRESH_MS) : 0;
  const activeMsFor = (platform: Platform): number => {
    if (!snapshot) return 0;
    const base = snapshot.platforms[platform].activeMs;
    return snapshot.activePlatform === platform ? base + elapsed : base;
  };

  const totalMs = PLATFORMS.reduce((sum, p) => sum + activeMsFor(p), 0);
  const totalPrompts = snapshot ? PLATFORMS.reduce((sum, p) => sum + snapshot.platforms[p].prompts, 0) : 0;
  const totalSessions = snapshot ? PLATFORMS.reduce((sum, p) => sum + snapshot.platforms[p].sessions, 0) : 0;
  const maxMs = Math.max(1, ...PLATFORMS.map(activeMsFor));
  const limits = settings?.limits ?? { dailyMinutes: 0, dailyPrompts: 0 };

  return (
    <main className="w-[360px] space-y-4 p-4">
      <header className="flex items-center justify-between">
        <h1 className="text-base font-semibold">AI Privacy Guard</h1>
        <span
          className={`rounded-full px-2 py-0.5 text-xs ${
            snapshot?.activePlatform ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'
          }`}
        >
          {snapshot?.activePlatform ? `Tracking ${PLATFORM_LABELS[snapshot.activePlatform]}` : 'Paused'}
        </span>
      </header>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <section className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-lg bg-gray-50 p-2">
          <p className="text-lg font-semibold">{formatDuration(totalMs)}</p>
          <p className="text-xs text-gray-500">Time today</p>
        </div>
        <div className="rounded-lg bg-gray-50 p-2">
          <p className="text-lg font-semibold">{totalPrompts}</p>
          <p className="text-xs text-gray-500">Prompts</p>
        </div>
        <div className="rounded-lg bg-gray-50 p-2">
          <p className="text-lg font-semibold">{totalSessions}</p>
          <p className="text-xs text-gray-500">Sessions</p>
        </div>
      </section>

      <section className="space-y-2">
        {PLATFORMS.map((p) => (
          <div key={p}>
            <div className="flex justify-between text-xs">
              <span>{PLATFORM_LABELS[p]}</span>
              <span className="text-gray-600">
                {formatDuration(activeMsFor(p))} · {snapshot?.platforms[p].prompts ?? 0} prompts ·{' '}
                {snapshot?.platforms[p].sessions ?? 0} sessions
              </span>
            </div>
            <div className="mt-1 h-1.5 rounded bg-gray-100">
              <div
                className="h-1.5 rounded"
                style={{
                  width: `${Math.round((activeMsFor(p) / maxMs) * 100)}%`,
                  backgroundColor: PLATFORM_COLORS[p],
                }}
              />
            </div>
          </div>
        ))}
      </section>

      <section className="space-y-2">
        <ProgressRow
          label="Daily time limit"
          used={totalMs}
          limit={limits.dailyMinutes * 60_000}
          format={formatDuration}
        />
        <ProgressRow
          label="Daily prompt limit"
          used={totalPrompts}
          limit={limits.dailyPrompts}
          format={(n) => String(n)}
        />
      </section>

      <button
        type="button"
        onClick={openDashboard}
        className="w-full rounded bg-gray-900 px-3 py-2 text-sm font-medium text-white hover:bg-gray-700"
      >
        View Full Dashboard
      </button>
    </main>
  );
}