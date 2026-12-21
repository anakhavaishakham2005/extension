import { useEffect, useState } from 'react';
import { useSettings } from '../../ui/useSettings';

function parseLimit(value: string, max: number): number | null {
  if (!/^\d+$/.test(value.trim())) return null;
  const n = Number.parseInt(value, 10);
  return n <= max ? n : null;
}

export function UsageLimitsPage() {
  const { settings, error, update } = useSettings();
  const [minutes, setMinutes] = useState('0');
  const [prompts, setPrompts] = useState('0');
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!settings) return;
    setMinutes(String(settings.limits.dailyMinutes));
    setPrompts(String(settings.limits.dailyPrompts));
  }, [settings]);

  if (error) return <p className="text-sm text-red-600">{error}</p>;
  if (!settings) return <p className="text-sm text-gray-600">Loading…</p>;

  const save = async (): Promise<void> => {
    const dailyMinutes = parseLimit(minutes, 1440);
    const dailyPrompts = parseLimit(prompts, 10_000);
    if (dailyMinutes === null || dailyPrompts === null) {
      setMessage('Enter whole numbers: minutes 0-1440, prompts 0-10000.');
      return;
    }
    await update({ ...settings, limits: { dailyMinutes, dailyPrompts } });
    setMessage('Saved.');
  };

  return (
    <section className="max-w-md space-y-4">
      <h2 className="text-xl font-semibold">Usage Limits</h2>
      <p className="text-sm text-gray-600">Use 0 to turn a limit off. Warnings arrive in a later phase.</p>
      <label className="block text-sm">
        Daily time limit (minutes)
        <input
          className="mt-1 w-full rounded border border-gray-300 px-2 py-1"
          inputMode="numeric"
          value={minutes}
          onChange={(e) => setMinutes(e.target.value)}
        />
      </label>
      <label className="block text-sm">
        Daily prompt limit
        <input
          className="mt-1 w-full rounded border border-gray-300 px-2 py-1"
          inputMode="numeric"
          value={prompts}
          onChange={(e) => setPrompts(e.target.value)}
        />
      </label>
      <button
        type="button"
        onClick={() => void save()}
        className="rounded bg-gray-900 px-3 py-2 text-sm font-medium text-white hover:bg-gray-700"
      >
        Save limits
      </button>
      {message && <p className="text-sm text-gray-600">{message}</p>}
    </section>
  );
}