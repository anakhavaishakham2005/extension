# Architecture

## Overview
- Content script + per-site adapter (DOM only) -> core (detect, confirm, mask, restore)
- Service worker: message router, tracking engine, sole writer to storage and IndexedDB
- Offscreen document + Web Worker: Transformers.js inference
- Popup and dashboard (React): read and write only via the service worker

## Messaging
- Requests (zod, `src/shared/messages.ts`): PING, OPEN_DASHBOARD, GET_SETTINGS, SET_SETTINGS, GET_TODAY, GET_RANGE, TAB_HELLO, PROMPT_SUBMITTED
- Reply: `{ ok: true, data } | { ok: false, error }`; errors never echo message contents
- Caller authentication (`background/caller.ts`): extension page, or top-frame content script on a supported platform
- Permissions per message type in `router.ts` (`ALLOWED`)
- Popup keeps a port (`aipg-popup`) open so popup focus does not pause tracking

## Content layer
- `adapters/*`, `adapters/dom.ts`, `adapterRuntime.ts`

## Tracking
- `SessionRegistry`, `TrackingEngine`, serialized in `background/tracking.ts`; `dailyRepository` (IndexedDB) is the only analytics store

## PII detection (Phase 6) `src/detection/`
- `engine.ts`: `detectPii(text, options)`; normalizes text, runs detectors (chunked above 40,000 chars), resolves overlaps, maps spans back to the original
- `normalize.ts`: NFKC, Indic/Arabic digits to ASCII, zero-width removal, offset map
- `detectors/*`: modular detectors (credentials, indian, health, financial, personal, international); `util.ts` has `patternDetector` and `cueDetector`
- `validators.ts`: Luhn, Verhoeff, GSTIN, IBAN
- `merge.ts`: highest confidence, then longest span, then registry order wins an overlap
- `redact.ts`: safe display of detected values (cards last 4, secrets hidden)
- `types.ts`: categories with labels and groups, confidence levels
- Phase 7 adds BERT-NER (names, locations) as another source feeding the same merge step

## Storage
- IndexedDB: analytics only (no prompts, no PII)
- chrome.storage.local: settings (platform toggles, limits)
- chrome.storage.session: tab sessions, tracking state, recent prompt ids, dashboard tab id; later PII mappings

## Build
- `vite build` (pages + public), `vite.background.config.ts` -> `background.js`, `vite.content.config.ts` -> `content.js`

## Decisions
- Service worker is the single writer
- Mappings deleted when the tab session ends; startup prune removes orphans
- Regex and validators for structured IDs; BERT-NER for names and locations only
- No remote code; only model data is downloaded