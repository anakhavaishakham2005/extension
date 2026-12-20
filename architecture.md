# Architecture

## Overview
- Content script + per-site adapter (DOM only) -> core (detect, confirm, mask, restore)
- Service worker: message router, tracking engine, sole writer to storage and IndexedDB
- Offscreen document + Web Worker: Transformers.js inference
- Popup and dashboard (React): read and write only via the service worker

## Messaging
- Requests (zod, `src/shared/messages.ts`): PING, OPEN_DASHBOARD, GET_SETTINGS, SET_SETTINGS, GET_TODAY, TAB_HELLO, PROMPT_SUBMITTED
- Reply: `{ ok: true, data } | { ok: false, error }`; errors never echo message contents
- Caller authentication (`background/caller.ts`): extension page, or top-frame content script on a supported platform (tab id from sender)
- Permissions per message type in `router.ts` (`ALLOWED`); content scripts cannot change settings or read stats
- Broadcast `SETTINGS_UPDATED` reaches extension pages only; content scripts watch `chrome.storage.onChanged`

## Content layer
- `adapters/*`: per-site selectors; `adapters/dom.ts`: read/replace helpers; `adapterRuntime.ts`: observer, submission, responses
- Submission = Enter or send click, then the input must clear within 3 s

## Tracking (Phase 4)
- `SessionRegistry`: tab -> {sessionId, platform, startedAt} in chrome.storage.session
- `TrackingEngine`: one running segment {tabId, sessionId, platform, lastSavedAt} in chrome.storage.session
- Events -> `reconcile()`: credit time since lastSavedAt, then pick the tracked tab (active tab of focused, non-minimized window, user not idle, tab has a session)
- Gap > 150 s between saves = suspension, credited as 0; heartbeat alarm every 1 min
- Segments are split at local midnight; sessions counted on the day they start
- All engine calls are serialized in `background/tracking.ts`
- `dailyRepository` (IndexedDB `daily`: key `date|platform`) is the only analytics store

## Storage
- IndexedDB: analytics only (no prompts, no PII)
- chrome.storage.local: settings
- chrome.storage.session: tab sessions, tracking state, recent prompt ids, dashboard tab id; later PII mappings `map:{tabId}:{sessionId}:{platform}`

## Build
- `vite build` (pages + public), `vite.background.config.ts` -> `background.js`, `vite.content.config.ts` -> `content.js`

## Decisions
- Service worker is the single writer
- Mappings deleted when the tab session ends; startup prune removes orphans
- Regex and validators for structured IDs; BERT-NER for names and locations only
- No remote code; only model data is downloaded