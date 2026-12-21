import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DailyRecord } from '../../shared/stats';
import { useRange } from '../../ui/useRange';
import { CalendarPage } from './CalendarPage';

vi.mock('../../ui/useRange', () => ({ useRange: vi.fn() }));

const records: DailyRecord[] = [
  { key: '2026-01-05|claude', date: '2026-01-05', platform: 'claude', activeMs: 60_000, prompts: 2, sessions: 1 },
];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 0, 15, 12));
  vi.mocked(useRange).mockReturnValue({ records, error: null });
});

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe('CalendarPage', () => {
  it('shows the month with usage details in each cell', () => {
    render(<CalendarPage />);
    expect(screen.getByRole('heading', { name: 'January 2026' })).toBeInTheDocument();
    expect(useRange).toHaveBeenCalledWith('2026-01-01', '2026-01-31');
    expect(screen.getByTitle(/2026-01-05/)).toHaveAttribute('title', expect.stringContaining('1m 0s'));
    expect(screen.getByTitle(/2026-01-06/)).toHaveAttribute('title', expect.stringContaining('no usage'));
  });

  it('navigates to the previous month and blocks future months', () => {
    render(<CalendarPage />);
    expect(screen.getByRole('button', { name: 'Next month' })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'Previous month' }));
    expect(screen.getByRole('heading', { name: 'December 2025' })).toBeInTheDocument();
    expect(useRange).toHaveBeenLastCalledWith('2025-12-01', '2025-12-31');
    expect(screen.getByRole('button', { name: 'Next month' })).toBeEnabled();
  });

  it('shows details for a selected day', () => {
    render(<CalendarPage />);
    fireEvent.click(screen.getByTitle(/2026-01-05/));
    expect(screen.getByText('Selected: 2026-01-05')).toBeInTheDocument();
  });
});