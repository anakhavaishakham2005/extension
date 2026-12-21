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
- Broadcast `SETTINGS_UPDATED` reaches extension pages only; content scripts watch `chrome.storage.onChanged`
- Popup keeps a port (`aipg-popup`) open; `popupPresence.ts` tracks it in memory

## Content layer
- `adapters/*`, `adapters/dom.ts`, `adapterRuntime.ts` (see Phase 3 notes in code)

## Tracking
- `SessionRegistry`, `TrackingEngine`, serialized in `background/tracking.ts`
- `reconcile()` credits time since lastSavedAt, then picks the tracked tab (active tab of focused window, or any non-minimized window while the popup is open; user not idle)
- Gap > 150 s = suspension (credited as 0); heartbeat alarm every 1 min
- `dailyRepository` (IndexedDB `daily`, key `date|platform`) is the only analytics store

## UI data flow
- `src/ui/useSettings`, `src/ui/useRange` call the service worker; popup polls `GET_TODAY` every 3 s, dashboard pages poll `GET_RANGE` every 5 s
- `src/shared/aggregate.ts` holds pure aggregation (summaries, daily series, heat levels, month grid)
- Charts: Recharts (dashboard bundle only)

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