# Testing

## Commands
- `npm.cmd run typecheck`
- `npm.cmd run lint`
- `npm.cmd test`
- `npm.cmd run build`

## Phase 4 results
- Automated: (fill in after running)
- Manual: see checklist below (record results)

## Manual tracking checklist
1. Stay on an AI tab ~2 min; popup total grows by about 2 min
2. Switch to another tab ~1 min: AI time does not grow
3. Switch to another app / minimize: time pauses
4. Two AI tabs: only the visible one accrues
5. Send a prompt: prompts +1 (Shift+Enter or unsent text: no change)
6. Close the tab: session ends, "Tracking" becomes paused
7. Reload the tab: session count unchanged
8. Open the toolbar popup on an AI tab for ~15 s: check time keeps growing
9. Disable the platform in the dashboard: tracking stops and no new prompts are counted

## Known limitations
- Adapter and tracking unit tests use mocks; live behavior verified manually
- E2E tests will use local mock AI pages, not the real sites