# Project Status

## Current phase
Phase 3: Platform adapters (awaiting user confirmation, live-site check pending)

## Completed phases
- Phase 1: Project setup
- Phase 2: MV3 foundation, messaging, popup/dashboard routing

## Pending phases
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
- MV3 manifest, service worker, validated messaging, settings, popup, dashboard
- Adapters for ChatGPT, Claude, Gemini (selector lists + heuristic fallback)
- AdapterRuntime: input monitoring, submission detection (input must clear), response streaming/completion, status
- Content script that starts/stops live with the dashboard platform toggles
- Debug logging of lengths/counts only (`[AIPG]` in the page console)

## Known issues
- Selectors are unverified against the live sites; fix after the live check
- No extension icons yet
- Dashboard tab navigated to another site may be focused on next "open"
- Text replacement (`writeInputText`) is unit-tested only with mocks; verified on real sites in Phase 10

## Decisions
- Phase 8 (mapping) before Phase 9 (confirmation popup)
- Manifest is static in `public/`; background and content built as IIFE bundles
- Content script learns about settings via `chrome.storage.onChanged` (runtime.sendMessage does not reach content scripts)
- Model: `Xenova/bert-base-NER` (q8, about 110 MB), re-verify in Phase 7