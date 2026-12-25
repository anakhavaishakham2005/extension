# Testing

## Commands
- `npm.cmd run typecheck`
- `npm.cmd run lint`
- `npm.cmd test`
- `npm.cmd run build`

## Phase 9 results
- Sandbox run by the assistant (strict TypeScript, ESLint, Vitest in jsdom; detection, mapping, messaging and popup code): typecheck clean, lint clean, 200 tests passed
- Not run by the assistant: live AI sites (fill in after running)

## Manual checklist (Phase 9), on ChatGPT / Claude / Gemini
1. Type "My name is Rahul Menon, mail rahul.menon@gmail.com, phone 9876543210", then pause: the popup appears about 0.7 s later with name, email and phone rows, all checked, with [name_1], [email_1], [phone_1]
2. Keep typing: the popup closes and typing is not interrupted
3. Uncheck the email: it shows "Kept as typed" and the button says "Mask selected (2)"
4. Cancel: nothing changes in the text; the same text does not bring the popup back
5. Mask selected: the popup says the items were confirmed and the text is unchanged; Privacy Protection shows the tab with the item count
6. "card 4111 1111 1111 1111 cvv 123": card shows only its last four digits, CVV is hidden
7. Inspect the page: the popup host has a closed shadow root
8. Disable the platform in the dashboard: no popup

## Known limitations
- Placeholders are reserved but the text is replaced only from Phase 10