# Planet breaker — notes for Claude

Read HANDOFF.md for the code layout, conventions and test hooks.

## Architecture rules
- Keep game logic and state separate from rendering. Logic modules shouldn't depend on three.js objects.
- Don't add multiplayer infrastructure.

## Browser & Playwright Testing Rules
- Always run Playwright in **headless mode** (`headless: true`). Never launch a visible/headed browser window unless explicitly asked.
- Never trigger `requestPointerLock()`, click the game canvas to capture the mouse, or simulate fullscreen during automated Playwright tests.
- Close all browser instances (`browser.close()`) immediately when a test finishes.

How this is enforced here:
- `playwright.config.js` sets `headless: true`, and `tests/no-capture.js` (used by every test) stubs out `requestPointerLock` and `requestFullscreen` before the page loads, so pressing Play can't grab the mouse. New tests must import `test`/`expect` from `./no-capture.js`, not from `@playwright/test`.
- `npm test` uses Playwright's own browser fixtures, which close the browser when each test ends. A standalone script that calls `chromium.launch()` must call `browser.close()` in a `finally`.
- The same rules apply to the built-in browser pane (it is a real window on the user's screen): before starting the game there, run `__pb.gs.noLock = true` (the game's own "don't lock" flag) or stub `Element.prototype.requestPointerLock`. Start the game with `document.querySelector('#ovB').click()` from JavaScript, and never click or send mouse input to the game canvas.
