import { useEffect, useState } from 'react';
import { sendRequest } from '../shared/client';

type Status = 'checking' | 'connected' | 'error';

export function Popup() {
  const [status, setStatus] = useState<Status>('checking');

  useEffect(() => {
    let active = true;
    void sendRequest<'PING'>({ type: 'PING' }).then((reply) => {
      if (active) setStatus(reply.ok ? 'connected' : 'error');
    });
    return () => {
      active = false;
    };
  }, []);

  const openDashboard = (): void => {
    void sendRequest<'OPEN_DASHBOARD'>({ type: 'OPEN_DASHBOARD' }).then(() => window.close());
  };

  return (
    <main className="w-[360px] p-4">
      <h1 className="text-lg font-semibold">AI Privacy Guard</h1>
      <p className="mt-1 text-sm text-gray-600">
        Background: {status === 'checking' ? 'checking…' : status}
      </p>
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