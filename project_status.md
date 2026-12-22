# Project Status

## Current phase
Phase 7: Transformers.js + BERT-NER (awaiting user confirmation; real-model run pending)

## Completed phases
- Phases 1-5 (setup, MV3 foundation, adapters, tracking, popup/dashboard)
- Phase 6: Regex PII detection engine (confirmed)

## Pending phases
8. Temporary mapping system
9. Confirmation popup and selective masking
10. Prompt masking engine
11. Response restoration and copy
12. Usage limit warnings: centered in-page dialog with OK and Stop (closes the tab)
13. Settings and data management
14. Security audit, tests, packaging

## Implemented functionality
- Phases 1-6 features
- Local NER: `Xenova/bert-base-NER` (q8, about 109 MB) bundled in the extension under `public/models/bert-base-NER/`
- Offscreen document hosts Transformers.js v4 (WASM, single thread); service worker relays `NER_DETECT`, `MODEL_STATUS/LOAD/UNLOAD`
- Lazy load on first use, unload after 10 min idle, cool-down after a failed load, stale-request cancellation between chunks
- Names (PER) and places (LOC) only; results never above 'medium' confidence; combined with regex detections (`combineDetections`)
- Graceful fallback: if the model is missing or fails, detection continues with patterns only
- Dashboard: Model Management page (files, status, load/unload, download links); Detection Settings test page uses the model

## Known issues
- The real model run was not tested by the assistant (sandbox cannot reach Hugging Face or run Chrome); confirm with the manual checklist
- BERT-base-NER is English-oriented and case-sensitive; recall for Indian names is lower
- Texts over about 32,000 characters are only partly scanned by the model
- No extension icons yet; detection is not connected to the AI sites yet (Phases 8-10)

## Decisions
- Model and ONNX Runtime WASM ship inside the extension: no runtime downloads, no CDN, no Hugging Face permission
- Inference runs in the offscreen page (not in a nested Web Worker) to limit failure modes; it cannot block the AI tab or the service worker
- Transformers.js returns no character offsets, so entities are located by matching letters in order
- `useWasmCache=false` so no blob: scripts are needed under the extension CSP
- Phase 8 (mapping) before Phase 9 (confirmation popup)