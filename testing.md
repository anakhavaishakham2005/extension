# Testing

## Commands
- `npm.cmd run typecheck`
- `npm.cmd run lint`
- `npm.cmd test`
- `npm.cmd run build`

## Phase 5 results
- Automated: (fill in after running)
- Manual: see checklist below

## Manual checklist (Phase 5)
1. Popup on an AI tab: "Tracking <platform>" and the time keeps ticking every second while open
2. Popup open ~15 s: tracked time keeps growing (no pause)
3. Dashboard Overview shows today's totals matching the popup
4. Usage Analytics: all four period buttons work; charts and table update
5. Calendar: today's cell is shaded, hover shows date and usage, click shows details, Prev/Next work, Next disabled on the current month
6. Usage Limits: set 1 minute and 1 prompt, Save; popup bars appear and turn red when exceeded; 0 shows "no limit set"
7. Change a limit in the dashboard while the popup is closed, open the popup: new limit shown

## Known limitations
- Charts are not covered by automated tests (Recharts needs a real layout); pure aggregation and the calendar are
- E2E tests will use local mock AI pages, not the real sites