# Testing

## Commands
- `npm.cmd run typecheck`
- `npm.cmd run lint`
- `npm.cmd test`
- `npm.cmd run build`

## Phase 7 results
- Sandbox run by the assistant (strict TypeScript, ESLint, Vitest; ML, detection and messaging code): typecheck clean, lint clean, 132 tests passed; the offscreen page bundles with Vite and the bundle contains no eval or new Function
- Not run by the assistant: the real model, Chrome, the full project (fill in after running)

## Manual checklist (Phase 7)
1. Model Management: all 4 files OK; "Load model now" reaches "Loaded and ready"
2. Offscreen console (chrome://extensions > Inspect views: offscreen.html): no red errors
3. Detection Settings > "Load sample": Priya Nair and Bengaluru appear after about 1 second
4. "I met Anita Sharma in Mumbai": a name and a location are found
5. Rename `dist\models\bert-base-NER`, reload the extension: status says files missing and the test page shows "pattern results only"
6. Network tab of the offscreen page shows no requests outside chrome-extension://

## Known limitations
- Model accuracy is not measured on a large corpus
- E2E tests will use local mock AI pages, not the real sites