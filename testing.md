# Testing

## Commands
- `npm.cmd run typecheck`
- `npm.cmd run lint`
- `npm.cmd test`
- `npm.cmd run build`

## Phase 3 results
- Automated: (fill in after running)
- Live check: reload extension, open each site, read `[AIPG] status` in the console (record results here)

## Known limitations
- Adapter unit tests use mock DOM written from my selector assumptions; they do not prove the live sites match
- E2E tests will use local mock AI pages, not the real sites