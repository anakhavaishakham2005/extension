# Project Status

## Current phase
Phase 9: Confirmation popup and selective masking (awaiting user confirmation)

## Completed phases
- Phases 1-7 (setup, MV3, adapters, tracking, popup/dashboard, regex detection, local NER)
- Phase 8: Temporary mapping system (confirmed)

## Pending phases
10. Prompt masking engine (replace text in the box, verify the submitted prompt, block submit while unreviewed)
11. Response restoration and copy
12. Usage limit warnings: centered in-page dialog with OK and Stop (closes the tab)
13. Settings and data management
14. Security audit, tests, packaging

## Implemented functionality
- Phases 1-8 features
- `PromptGuard`: 700 ms after typing stops, regex + local model detection, then the confirmation popup
- Popup (closed shadow DOM, bottom-right, never takes focus): one row per distinct value with checkbox (checked), category, partly hidden original, placeholder preview; Select all; Mask selected (N); Cancel
- Placeholder preview (`MAP_PREVIEW`) stores nothing; `MAP_ASSIGN` reserves placeholders only for checked items on Mask
- Cancel remembers the findings, so the same set is not offered again until it changes
- Typing resumes -> popup closes; unchanged text is not rechecked (fingerprint, no text copy)
- Model warm-up on the first keystroke; if the model is slower than 3 s the popup uses pattern results only
- Only medium and high confidence items are offered (`POPUP_MIN_CONFIDENCE`, configurable in Phase 13)

## Known issues
- Mask does not change the prompt text yet (Phase 10); the popup says so after confirming
- Sending is not blocked while findings are unreviewed (Phase 10)
- Popup is fixed bottom-right and may overlap the AI site's composer on small windows
- After clicking in the popup, focus is not returned to the prompt box (Phase 10)
- Live-site behavior of the popup unverified by the assistant
- No extension icons yet

## Decisions
- Popup styling uses the CSS object model (no style tags), so strict page security policies cannot block it
- Preview does not persist originals; they are stored only after the user confirms
- Phase 10 receives `ConfirmedMasking` (groups with spans and placeholders) through `onConfirmed`