# Testing

## Commands
- `npm.cmd run typecheck`
- `npm.cmd run lint`
- `npm.cmd test`
- `npm.cmd run build`

## Phase 8 results
- Sandbox run by the assistant (strict TypeScript, ESLint, Vitest in jsdom; mapping, tracking, messaging and Privacy page code): typecheck clean, lint clean, 167 tests passed
- User run in the full project: (fill in after running)

## Manual checklist (Phase 8), using the page console of an AI tab
1. Choose the "AI Privacy Guard" context in the console dropdown, run `chrome.runtime.sendMessage({type:'MAP_ASSIGN', items:[{category:'name', value:'Rahul'}]}).then(console.log)`: placeholders ['[name_1]']
2. Run it again: still `[name_1]`; with value 'Priya': `[name_2]`
3. In a second tab on another AI site, assign 'Rahul': `[name_1]` again (independent)
4. Dashboard > Privacy Protection > Refresh: two rows with item counts, no values
5. Reload the first AI tab: the mapping is still there; close it: after Refresh its row is gone
6. Navigate a tab to a non-AI site: its row disappears
7. "Clear all temporary mappings" asks for confirmation, then empties the list

## Known limitations
- The manual console check stands in for masking, which arrives in Phase 10