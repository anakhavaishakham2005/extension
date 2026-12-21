import { useEffect, useState } from 'react';
import { sendRequest } from '../shared/client';
import type { DailyRecord } from '../shared/stats';

/** Loads daily records for [from, to] and refreshes them periodically. */
export function useRange(from: string, to: string, refreshMs = 5000) {
  const [records, setRecords] = useState<DailyRecord[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async (): Promise<void> => {
      const reply = await sendRequest<'GET_RANGE'>({ type: 'GET_RANGE', from, to });
      if (!active) return;
      if (reply.ok) {
        setRecords(reply.data.records);
        setError(null);
      } else {
        setError(reply.error);
      }
    };
    void load();
    const id = window.setInterval(() => void load(), refreshMs);
    return () => {
      active = false;
      window.clearInterval(id);
    };
  }, [from, to, refreshMs]);

  return { records, error };
}