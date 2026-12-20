# Architecture

## Overview
- Content script + per-site adapter (DOM only) -> core (detect, confirm, mask, restore)
- Service worker: message router, tracking engine, sole writer to storage and IndexedDB
- Offscreen document + Web Worker: Transformers.js inference
- Popup and dashboard (React): read and write only via the service worker

## Messaging
- Requests: `PING`, `OPEN_DASHBOARD`, `GET_SETTINGS`, `SET_SETTINGS` (zod schemas in `src/shared/messages.ts`)
- Reply: `{ ok: true, data } | { ok: false, error }`; errors never echo message contents
- Broadcast `SETTINGS_UPDATED` reaches extension pages only; content scripts watch `chrome.storage.onChanged`
- Service worker accepts only `sender.id === chrome.runtime.id`

## Content layer (Phase 3)
- `adapters/*`: per-site selector config (`PlatformAdapter` interface); all site-specific DOM knowledge lives here
- `adapters/dom.ts`: shared read/replace helpers for textarea and contenteditable, visibility checks, heuristic input fallback
- `adapterRuntime.ts`: platform-independent observer; callbacks for input text, submission, responses, status
- Submission = Enter (no Shift) or send click, then the input must clear within 3 s
- Response completion = text stable for 1 s and platform not generating
- `live` flag separates new responses from old chat history
- Only new messages and the last two are re-read per scan

## Storage
- IndexedDB: analytics only (no prompts, no PII)
- chrome.storage.local: settings
- chrome.storage.session: dashboard tab id; later, temporary PII mappings `map:{tabId}:{sessionId}:{platform}`

## Build
- `vite build` -> popup and dashboard pages (+ copies `public/`)
- `vite build --config vite.background.config.ts` -> `dist/background.js`
- `vite build --config vite.content.config.ts` -> `dist/content.js`

## Decisions
- Service worker is the single writer
- Mappings deleted on tab close, startup sweep removes orphans
- Regex and validators for structured IDs; BERT-NER for names and locations only
- No remote code; only model data is downloaded