import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sendRequest } from '../../shared/client';
import type { MappingSummary } from '../../shared/mapping';
import { PrivacyPage } from './PrivacyPage';

vi.mock('../../shared/client', () => ({ sendRequest: vi.fn() }));

const sessions: MappingSummary[] = [
  { tabId: 12, sessionId: 's1', platform: 'claude', createdAt: 1_700_000_000_000, entries: 3 },
];

function mockBackend(initial: MappingSummary[]): void {
  let current = initial;
  vi.mocked(sendRequest).mockImplementation((async (request: { type: string }) => {
    if (request.type === 'MAP_SUMMARY') return { ok: true, data: { sessions: current } };
    if (request.type === 'MAP_CLEAR') {
      const cleared = current.length;
      current = [];
      return { ok: true, data: { cleared } };
    }
    return { ok: false, error: 'unexpected' };
  }) as unknown as typeof sendRequest);
}

beforeEach(() => mockBackend(sessions));
afterEach(() => vi.clearAllMocks());

describe('PrivacyPage', () => {
  it('lists active mappings with counts only', async () => {
    render(<PrivacyPage />);
    expect(await screen.findByText('Claude')).toBeInTheDocument();
    expect(screen.getByText('#12')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
  });

  it('asks for confirmation before clearing, then refreshes the list', async () => {
    render(<PrivacyPage />);
    await screen.findByText('Claude');

    fireEvent.click(screen.getByRole('button', { name: 'Clear all temporary mappings' }));
    expect(sendRequest).not.toHaveBeenCalledWith({ type: 'MAP_CLEAR' });

    fireEvent.click(screen.getByRole('button', { name: 'Yes, clear' }));
    expect(await screen.findByText('Cleared 1 temporary mapping.')).toBeInTheDocument();
    expect(sendRequest).toHaveBeenCalledWith({ type: 'MAP_CLEAR' });
    expect(await screen.findByText('None right now.')).toBeInTheDocument();
  });

  it('lets the user cancel', async () => {
    render(<PrivacyPage />);
    await screen.findByText('Claude');
    fireEvent.click(screen.getByRole('button', { name: 'Clear all temporary mappings' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('button', { name: 'Clear all temporary mappings' })).toBeInTheDocument();
    expect(sendRequest).not.toHaveBeenCalledWith({ type: 'MAP_CLEAR' });
  });
});