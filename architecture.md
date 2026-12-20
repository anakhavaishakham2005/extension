# Architecture

## Overview
- Content script + per-site adapter (DOM only) -> core (detect, confirm, mask, restore)
- Service worker: message router, tracking engine, sole writer to storage and IndexedDB
- Offscreen document + Web Worker: Transformers.js inference
- Popup and dashboard (React): read and write only via the service worker

## Messaging (Phase 2)
- Requests: `PING`, `OPEN_DASHBOARD`, `GET_SETTINGS`, `SET_SETTINGS` (zod schema in `src/shared/messages.ts`)
- Reply: `{ ok: true, data } | { ok: false, error }`; errors never echo message contents
- Broadcast: `SETTINGS_UPDATED` from service worker to open extension pages
- Service worker accepts only `sender.id === chrome.runtime.id`
- UI uses `sendRequest` / `onBroadcast` from `src/shared/client.ts`

## Storage
- IndexedDB: analytics only (no prompts, no PII)
- chrome.storage.local: settings
- chrome.storage.session: dashboard tab id; later, temporary PII mappings `map:{tabId}:{sessionId}:{platform}`

## Build
- `vite build` -> popup and dashboard pages (+ copies `public/`)
- `vite build --config vite.background.config.ts` -> `dist/background.js`

## Decisions
- Service worker is the single writer
- Mappings deleted on tab close, startup sweep removes orphans
- Regex and validators for structured IDs; BERT-NER for names and locations only
- No remote code; only model data is downloaded