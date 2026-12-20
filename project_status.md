# Project Status

## Current phase
Phase 4: Usage tracking and tab sessions (awaiting user confirmation)

## Completed phases
- Phase 1: Project setup
- Phase 2: MV3 foundation, messaging, popup/dashboard routing
- Phase 3: Platform adapters (confirmed on live sites)

## Pending phases
5. Popup and dashboard UI, graphs, calendar heatmap (IndexedDB layer was done in Phase 4)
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
- Phases 1-3 features
- Tab sessions (storage.session) with lifecycle: hello, reload-safe, ends on close / navigation / platform switch / disable
- Timestamp-based tracking engine: active tab + focused window + not idle; suspension gap not credited; midnight split; heartbeat alarm
- IndexedDB `daily` store (date + platform): activeMs, prompts, sessions
- Prompt counting from confirmed submissions only, deduplicated by event id
- Caller authentication: content scripts limited to GET_SETTINGS, TAB_HELLO, PROMPT_SUBMITTED
- Temporary popup readout of today's stats

## Known issues
- Opening the toolbar popup might pause tracking on some Chrome versions (to verify, see TESTING.md)
- No extension icons yet
- Idle threshold fixed at 10 min (configurable in Phase 13)

## Decisions
- IndexedDB layer moved from Phase 5 to Phase 4
- Phase 8 (mapping) before Phase 9 (confirmation popup); mappings will be cleared when a session ends
- host_permissions added for the four AI hosts so tab URLs are visible for session validation
- Model: `Xenova/bert-base-NER` (q8, about 110 MB), re-verify in Phase 7