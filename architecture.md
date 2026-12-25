# Architecture

## Overview
- Content script + per-site adapter (DOM only) -> core (detect, confirm, mask, restore)
- Service worker: message router, tracking engine, sole writer to storage and IndexedDB, relay to the offscreen model page
- Offscreen document (`src/ml/offscreen.html`): hosts Transformers.js and the NER model
- Popup and dashboard (React): read and write only via the service worker

## Messaging
- Requests: PING, OPEN_DASHBOARD, GET_SETTINGS, SET_SETTINGS, GET_TODAY, GET_RANGE, TAB_HELLO, PROMPT_SUBMITTED, MODEL_STATUS, MODEL_LOAD, MODEL_UNLOAD, NER_DETECT
- Model management is extension-only; `NER_DETECT` is allowed for extension pages and content scripts (content-script keys are prefixed with the tab id)
- Service worker -> offscreen messages use `{ target: 'offscreen', op }` (validated with zod); the offscreen page accepts only the extension's own non-tab senders

## Local model (Phase 7)
- Files: `public/models/bert-base-NER/{config.json,tokenizer.json,tokenizer_config.json,onnx/model_quantized.onnx}`; WASM runtime bundled by Vite
- `ml/nerService.ts`: lazy single-flight load, idle unload, retry cool-down, chunked inference, stale check between chunks
- `ml/nerPostprocess.ts`: chunking (800 chars, overlap), label mapping (PER -> name, LOC -> location), locating words in text, dedupe
- `ml/controller.ts`: status (file check + state), load/unload, detect with per-key latest-request tracking
- `ml/transformersLoader.ts`: local-only configuration (no remote models, no CDN, no browser cache)
- `detection/combine.ts`: merges model detections with regex detections (confidence, then length, then regex first)
- If the model is unavailable the result says so and callers keep regex results

## PII detection (Phase 6) and storage, tracking, build
- See Phase 6 notes: modular regex detectors, validators, overlap resolution, redaction for display
- IndexedDB analytics only; settings in chrome.storage.local; sessions and (later) PII mappings in chrome.storage.session
- Build: pages (popup, dashboard, offscreen) via `vite build`; background and content as IIFE bundles

## Decisions
- Service worker is the single writer; mappings deleted when the tab session ends
- Regex and validators for structured IDs; BERT-NER for names and locations only
- No remote code; no runtime downloads

## Temporary mapping (Phase 8)
- `mapping/mappingManager.ts`: per-session record {counters, entries[placeholder, category, key, value]} plus an index of summaries; all operations serialized
- `mapping/normalize.ts`: comparison keys (phones ignore +91/0, names/emails ignore case and spaces, identifiers ignore spaces/hyphens, secrets exact)
- `mapping/placeholders.ts`: `[prefix_n]` format and detection pattern (used by Phase 11)
- `background/mapping.ts`: resolves the caller's session from tab id + `sessionRegistry`; returns null when the tab has no session
- Lifecycle: `TrackingEngine.endSession` -> `onSessionEnded` -> `mappingApi.clearSession`; `init()` sweeps mappings of dead sessions
- Storage: chrome.storage.session only (memory, trusted contexts only, cleared on browser close / extension reload)
- Requests: `MAP_ASSIGN` / `MAP_RESOLVE` content-only; `MAP_SUMMARY` / `MAP_CLEAR` extension-only; summaries never contain values

## Confirmation popup (Phase 9) `src/content/prompt`, `src/content/ui`
- `promptGuard.ts`: debounce (700 ms), detection (regex now, local model in parallel with a 3 s limit), grouping, dismissal memory, preview/assign requests, hands `ConfirmedMasking` to `onConfirmed`
- `groups.ts`: folds repeated values (same normalization as the mapping), safe display text, signature of a set of findings
- `fingerprint.ts`: length + FNV-1a fingerprint to detect changed text without keeping it
- `ui/confirmDialog.ts`: closed shadow root, CSSOM styling, text-only rendering, key events isolated from the page, non-modal and focus-neutral
- `MAP_PREVIEW` (content only): placeholders that `MAP_ASSIGN` would return, nothing stored
- Flow: input event -> wait 700 ms -> detect -> group -> preview -> popup -> (select) -> Mask -> `MAP_ASSIGN` -> `onConfirmed` (Phase 10 replaces the text)