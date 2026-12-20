export function localDateKey(timestamp: number): string {
  const d = new Date(timestamp);
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${month}-${day}`;
}

/** Splits [startMs, endMs) at local midnights. */
export function splitByLocalDay(startMs: number, endMs: number): Array<{ date: string; ms: number }> {
  const parts: Array<{ date: string; ms: number }> = [];
  let cursor = startMs;
  while (cursor < endMs) {
    const d = new Date(cursor);
    const nextMidnight = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
    const partEnd = Math.min(endMs, nextMidnight);
    parts.push({ date: localDateKey(cursor), ms: partEnd - cursor });
    cursor = partEnd;
  }
  return parts;
}

/** Time to credit since the last save. A gap above `maxGapMs` is treated as suspension and credited as 0. */
export function creditableMs(lastSavedAt: number, now: number, maxGapMs: number): number {
  const delta = now - lastSavedAt;
  if (delta <= 0 || delta > maxGapMs) return 0;
  return delta;
}