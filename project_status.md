# Project Status

## Current phase
Phase 6: Regex PII detection engine (awaiting user confirmation)

## Completed phases
- Phase 1: Project setup
- Phase 2: MV3 foundation, messaging, popup/dashboard routing
- Phase 3: Platform adapters (confirmed on live sites)
- Phase 4: Usage tracking and tab sessions (confirmed)
- Phase 5: Popup, dashboard analytics, charts, calendar (confirmed)

## Pending phases
7. Transformers.js + BERT-NER
8. Temporary mapping system
9. Confirmation popup and selective masking
10. Prompt masking engine
11. Response restoration and copy
12. Usage limit warnings: centered in-page dialog with OK and Stop (closes the tab)
13. Settings and data management
14. Security audit, tests, packaging

## Implemented functionality
- Phases 1-5 features
- `detectPii(text, { enabled, minConfidence })`: local regex + validation engine, about 45 categories
- Checksums: Luhn (cards, Canadian SIN), Verhoeff (Aadhaar), GSTIN, IBAN mod-97
- Cue-based detection for ambiguous numbers (bank account, CVV, OTP, PIN code, DOB, passport, policies...)
- Names (explicit cues only) and addresses ("Address:" lines)
- Unicode handling: NFKC, Indic/Arabic digits, zero-width characters; spans map back to the original text
- Overlap resolution by confidence, length, detector order
- `redactForDisplay` for the future confirmation popup
- Dashboard "Detection Settings" page with a local test area (category selection arrives in Phase 13)

## Known issues
- No extension icons yet
- Names and locations are only found through explicit cues until Phase 7 (BERT-NER)
- Medical information linked to a person cannot be found by regex
- Only the first line of a multi-line recovery-code list is detected
- Detection is best-effort: it cannot guarantee every sensitive value is found
- Detection is not wired to the AI sites yet (Phases 8-10)

## Decisions
- Phase 8 (mapping) before Phase 9 (confirmation popup)
- Detection returns every occurrence; the mapping manager (Phase 8) assigns one placeholder per distinct value
- No caching of detected text inside the engine (avoids keeping original text in memory); the content layer will skip unchanged text
- Model: `Xenova/bert-base-NER` (q8, about 110 MB), re-verify in Phase 7