import { useCallback, useEffect, useState } from 'react';
import { onBroadcast, sendRequest } from '../shared/client';
import type { Settings } from '../shared/settings';

export function useSettings() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void sendRequest<'GET_SETTINGS'>({ type: 'GET_SETTINGS' }).then((reply) => {
      if (!active) return;
      if (reply.ok) setSettings(reply.data);
      else setError(reply.error);
    });
    const unsubscribe = onBroadcast((broadcast) => {
      if (broadcast.type === 'SETTINGS_UPDATED') setSettings(broadcast.settings);
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const update = useCallback(async (next: Settings): Promise<void> => {
    const reply = await sendRequest<'SET_SETTINGS'>({ type: 'SET_SETTINGS', settings: next });
    if (reply.ok) {
      setSettings(reply.data);
      setError(null);
    } else {
      setError(reply.error);
    }
  }, []);

  return { settings, error, update };
}