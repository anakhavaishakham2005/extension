# Project Status

## Current phase
Phase 2: MV3 foundation (awaiting user confirmation)

## Completed phases
- Phase 1: Project setup (user ran checks; CSS typing fixed via `src/vite-env.d.ts`)

## Pending phases
3. Platform adapters
4. Usage tracking and tab sessions
5. IndexedDB, popup, dashboard, charts, heatmap
6. Regex PII detection
7. Transformers.js + BERT-NER
8. Temporary mapping system
9. Confirmation popup and selective masking
10. Prompt masking engine
11. Response restoration and copy
12. Usage limits
13. Settings and data management
14. Security audit, tests, packaging

## Implemented functionality
- MV3 manifest, service worker (`background.js`), strict CSP
- Typed, zod-validated messaging (requests, replies, broadcasts)
- Minimal settings service (platform toggles) in chrome.storage.local
- Popup (status + dashboard button), dashboard with hash routing (10 sections)
- Dashboard tab reuse (focus existing instead of duplicating)

## Known issues
- No extension icons yet
- If the dashboard tab is navigated to another site, the next "open" may focus that tab

## Decisions
- Phase 8 (mapping) before Phase 9 (confirmation popup)
- Manifest is static in `public/`; background built as IIFE by `vite.background.config.ts`
- Model: `Xenova/bert-base-NER` (q8, about 110 MB), re-verify in Phase 7