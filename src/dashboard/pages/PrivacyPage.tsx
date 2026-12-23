import { useCallback, useEffect, useState } from 'react';
import { sendRequest } from '../../shared/client';
import type { MappingSummary } from '../../shared/mapping';
import { PLATFORM_LABELS } from '../../shared/platform';

export function PrivacyPage() {
  const [sessions, setSessions] = useState<MappingSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const refresh = useCallback(async (): Promise<void> => {
    const reply = await sendRequest<'MAP_SUMMARY'>({ type: 'MAP_SUMMARY' });
    if (reply.ok) {
      setSessions(reply.data.sessions);
      setError(null);
    } else {
      setError(reply.error);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const clearAll = async (): Promise<void> => {
    const reply = await sendRequest<'MAP_CLEAR'>({ type: 'MAP_CLEAR' });
    setConfirming(false);
    if (reply.ok) {
      setMessage(`Cleared ${reply.data.cleared} temporary mapping${reply.data.cleared === 1 ? '' : 's'}.`);
      await refresh();
    } else {
      setError(reply.error);
    }
  };

  return (
    <section className="max-w-3xl space-y-6">
      <h2 className="text-xl font-semibold">Privacy Protection</h2>

      <ul className="list-disc space-y-1 pl-5 text-sm text-gray-700">
        <li>Detection, masking and restoring of your information all happen on this computer.</li>
        <li>
          When a value is replaced by a placeholder such as <code>[name_1]</code>, the original is kept only in
          temporary memory, separately for each browser tab.
        </li>
        <li>
          It is deleted when the tab is closed or leaves the AI site, and always when the browser closes. It is never
          saved in the usage history.
        </li>
      </ul>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="space-y-3">
        <h3 className="font-medium">Active temporary mappings</h3>
        {sessions && sessions.length === 0 && <p className="text-sm text-gray-600">None right now.</p>}
        {sessions && sessions.length > 0 && (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-left text-gray-500">
                <th className="py-2">Platform</th>
                <th>Tab</th>
                <th>Items</th>
                <th>Started</th>
              </tr>
            </thead>
            <tbody>
              {sessions.map((s) => (
                <tr key={`${s.tabId}-${s.sessionId}`} className="border-b border-gray-100">
                  <td className="py-2">{PLATFORM_LABELS[s.platform]}</td>
                  <td>#{s.tabId}</td>
                  <td>{s.entries}</td>
                  <td>{new Date(s.createdAt).toLocaleTimeString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="text-xs text-gray-500">Only counts are shown here, never the stored values.</p>

        <div className="flex items-center gap-2 text-sm">
          <button type="button" onClick={() => void refresh()} className="rounded bg-gray-100 px-3 py-1 hover:bg-gray-200">
            Refresh
          </button>
          {!confirming ? (
            <button
              type="button"
              onClick={() => {
                setMessage(null);
                setConfirming(true);
              }}
              className="rounded bg-gray-900 px-3 py-1 text-white hover:bg-gray-700"
            >
              Clear all temporary mappings
            </button>
          ) : (
            <>
              <span>Placeholders in open chats can no longer be restored. Continue?</span>
              <button type="button" onClick={() => void clearAll()} className="rounded bg-red-600 px-3 py-1 text-white hover:bg-red-700">
                Yes, clear
              </button>
              <button type="button" onClick={() => setConfirming(false)} className="rounded bg-gray-100 px-3 py-1 hover:bg-gray-200">
                Cancel
              </button>
            </>
          )}
        </div>
        {message && <p className="text-sm text-gray-600">{message}</p>}
      </div>
    </section>
  );
}