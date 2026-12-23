# Project Status

## Current phase
Phase 8: Temporary mapping system (awaiting user confirmation)

## Completed phases
- Phases 1-6 (setup, MV3 foundation, adapters, tracking, popup/dashboard, regex detection)
- Phase 7: Local BERT-NER (confirmed working; Indian names are sometimes missed by the model, a known limitation)

## Pending phases
9. Confirmation popup and selective masking
10. Prompt masking engine
11. Response restoration and copy
12. Usage limit warnings: centered in-page dialog with OK and Stop (closes the tab)
13. Settings and data management
14. Security audit, tests, packaging

## Implemented functionality
- Phases 1-7 features
- Temporary placeholder mapping per tab session (`[name_1]`, `[email_1]`, `[phone_1]`, `[card_1]` ...)
- Same value (written differently) -> same placeholder; per-category counters; secrets compared exactly
- Stored only in chrome.storage.session under `map:{tabId}:{sessionId}:{platform}`; never in IndexedDB, storage.local or logs
- Isolation by tab, session and platform; tab and platform come from the message sender, session from the registry
- Deleted when the session ends (tab closed, navigated away, platform switched or disabled); startup sweep removes orphans
- Messages: `MAP_ASSIGN`, `MAP_RESOLVE` (content scripts, own tab only), `MAP_SUMMARY`, `MAP_CLEAR` (extension pages)
- Dashboard "Privacy Protection" page: privacy summary, active mapping counts, "Clear all temporary mappings"

## Known issues
- Not connected to prompt masking yet (Phases 9-10) or response restoration (Phase 11)
- Mappings are lost when the extension is reloaded (storage.session is cleared); old placeholders cannot then be restored
- Originals sit unencrypted in browser memory (storage.session) and briefly in service-worker memory
- 500 entries per session maximum; further values return null and must not be sent unmasked (Phase 10)
- No extension icons yet

## Decisions
- Tab session lifecycle owns the mapping lifecycle (`onSessionEnded` hook in the tracking engine)
- A page reload keeps the session and mapping; leaving the site or closing the tab ends them
- Shared `sessionRegistry` module used by tracking and mapping
- Phase 9 (confirmation popup) next, then Phase 10 (masking engine) uses `MAP_ASSIGN`