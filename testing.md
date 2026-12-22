# Testing

## Commands
- `npm.cmd run typecheck`
- `npm.cmd run lint`
- `npm.cmd test`
- `npm.cmd run build`

## Phase 6 results
- Sandbox run by the assistant (TypeScript strict, ESLint, Vitest, detection + playground only): typecheck clean, lint clean, 75 detection tests passed in 9 files
- User run in the full project: (fill in after running)

## Manual checklist (Phase 6)
1. Dashboard > Detection Settings > "Load sample (fake data)": 15 items found, sensitive ones partly hidden
2. Type "my number is 9876543210": phone found (medium)
3. Type "order 1234567890 on 2026-01-05, version 3.11.2": nothing found
4. Type an invalid Aadhaar-like number "2341 2341 2345": nothing found; add the word "Aadhaar:" before it: low confidence

## Known limitations
- Detector accuracy is checked with known samples, not a large real-world corpus
- Charts and live sites are verified manually; E2E tests will use local mock AI pages