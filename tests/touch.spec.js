// Touch smoke test: a phone in landscape. Checks the touch layout switches on and the
// on-screen buttons drive the game (tapping, not the __pb hooks), with no page or console errors.
import { test, expect } from './no-capture.js'; // blocks pointer lock and fullscreen

test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });

test('touch controls boot and work without errors', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

  await page.goto('/');
  await expect(page.locator('body')).toHaveClass(/touch/);
  await page.locator('#ovB').tap();
  // fast-forward the intro flight (software rendering is too slow to sit through it in real time), then keep the
  // simulation frozen while the buttons are tested: in a random world an enemy hit or the Rival arriving could
  // knock the hero down in the meantime, and the jump handler ignores input while the hero is down or grabbing
  await page.evaluate(() => { const pb = window.__pb; pb.freeze(true); for (let i = 0; i < 3000 && pb.P.intro; i++) pb.step(1 / 60); });
  expect(await page.evaluate(() => !!window.__pb.P.intro)).toBe(false);
  await page.waitForTimeout(500);

  // jump: the jump handler runs (spaceT resets) and the hero takes off (upward speed)
  await page.evaluate(() => { window.__pb.P.spaceT = 9; });
  await page.locator('#touch [data-a=jump]').tap();
  await page.waitForTimeout(100);
  const j = await page.evaluate(() => { const pb = window.__pb; return { spaceT: pb.P.spaceT, up: pb.P.vel.dot(pb.P.pos.clone().normalize()), rag: pb.P.rag, grab: !!pb.gs.grab, state: pb.gs.state }; });
  expect(j.spaceT, 'jump button presses jump ' + JSON.stringify(j)).toBeLessThan(1);
  expect(j.up, 'hero jumped').toBeGreaterThan(5);

  // punch: the combo timer resets when a punch is thrown
  await page.evaluate(() => { window.__pb.P.punchT = 9; });
  await page.locator('#touch [data-a=punch]').tap();
  await page.waitForTimeout(100);
  expect(await page.evaluate(() => window.__pb.P.punchT), 'punch button punches').toBeLessThan(1);
  await page.evaluate(() => window.__pb.freeze(false));

  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'test-results/touch-end.png' });
  expect(errors, errors.join('\n')).toEqual([]);
});
