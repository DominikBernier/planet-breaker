// Every test imports `test` and `expect` from here instead of '@playwright/test'.
// Before any page script runs, this disables pointer lock and fullscreen, so starting
// the game in a test can never capture the mouse or take over the screen.
import { test as base, expect } from '@playwright/test';

export const test = base.extend({
  page: async ({ page }, use) => {
    await page.addInitScript(() => {
      const none = () => Promise.resolve();
      Element.prototype.requestPointerLock = none;
      Element.prototype.requestFullscreen = none;
      Element.prototype.webkitRequestFullscreen = none;
    });
    await use(page);
  },
});

export { expect };
