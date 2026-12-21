# Project Status

## Current phase
Phase 5: Popup, dashboard analytics, charts, calendar (awaiting user confirmation)

## Completed phases
- Phase 1: Project setup
- Phase 2: MV3 foundation, messaging, popup/dashboard routing
- Phase 3: Platform adapters (confirmed on live sites)
- Phase 4: Usage tracking and tab sessions (confirmed)

## Pending phases
6. Regex PII detection
7. Transformers.js + BERT-NER
8. Temporary mapping system
9. Confirmation popup and selective masking
10. Prompt masking engine
11. Response restoration and copy
12. Usage limit warnings/notifications
13. Settings and data management
14. Security audit, tests, packaging

## Implemented functionality
- Phases 1-4 features
- Final popup: today's totals, platform breakdown with live ticking, tracking status, time/prompt limit progress, dashboard button
- Popup presence port: popup focus no longer pauses tracking
- Dashboard: Overview (today, 7 days, month, 30-day trend), Usage Analytics (today/7d/30d/month, charts, table), Calendar heatmap with month navigation and day details, AI Platforms, Usage Limits (configuration)
- `GET_RANGE` request and `dailyRepository.getRange`
- Settings now include `limits` (0 = off), defaulted for old saved settings

## Known issues
- Limit warnings not implemented yet (Phase 12)
- No extension icons yet
- Idle threshold fixed at 10 min (configurable in Phase 13)
- Dashboard sections for privacy, detection, model, data and general are placeholders

## Decisions
- IndexedDB layer was done in Phase 4
- Phase 8 (mapping) before Phase 9 (confirmation popup)
- Popup and dashboard read only through the service worker (`GET_TODAY`, `GET_RANGE`)
- Model: `Xenova/bert-base-NER` (q8, about 110 MB), re-verify in Phase 7