// Smoke test: boots the game, drives the simulation through every major system
// via the window.__pb test hooks, and fails on any page error or console error.
// Run after every refactor step:  npm test
import { test, expect } from '@playwright/test';

test('game boots and every major system runs without errors', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

  await page.goto('/');
  await expect(page.locator('#ovB')).toBeVisible();
  await page.waitForFunction(() => window.__pb && window.THREE);
  await page.locator('#ovB').click();

  // Step the sim by hand (fixed 1/60 s) so the run doesn't depend on machine speed.
  // `fn` is code run once before stepping, with the hooks object as `pb`.
  const run = (n, fn) => page.evaluate(({ n, fn }) => {
    const pb = window.__pb;
    if (fn) new Function('pb', fn)(pb);
    // keep the hero alive so later steps still test something
    for (let i = 0; i < n; i++) { pb.P.hp = pb.P.max; pb.step(1 / 60); }
    return {
      state: pb.state, intro: !!pb.P.intro, enemies: pb.enemies.length, cd: { ...pb.ABCD },
      busy: { ab: !!pb.P.ab, PB: !!pb.PB, LZ: !!pb.LZ, rag: !!pb.P.rag, grab: !!pb.grab, HOLD: !!pb.HOLD },
    };
  }, { n, fn });

  // Wait until the hero is free to act: nothing held, no grab, no special in flight, not ragdolled.
  const free = async () => {
    let s;
    for (let i = 0; i < 40; i++) {
      s = await run(30, 'if (pb.HOLD) pb.throwHeld(); else if (pb.grab) pb.releaseGrab();');
      if (!Object.values(s.busy).some(Boolean)) return s;
    }
    throw new Error('hero never became free: ' + JSON.stringify(s.busy));
  };

  await page.evaluate(() => window.__pb.freeze(true));

  await test.step('intro flight finishes', async () => {
    let s;
    for (let i = 0; i < 40 && (s = await run(60)).intro; i++);
    expect(s.intro).toBe(false);
    expect(s.state).toBe('play');
  });

  await test.step('spawn every enemy kind', async () => {
    const s = await run(300, `
      const p = pb.P.pos, side = pb.perp(p.clone().normalize());
      const near = d => p.clone().addScaledVector(side, d);
      pb.spawnEnemy('soldier', near(12));
      pb.spawnEnemy('tank', near(-20));
      pb.spawnEnemy('armor', near(-26));
      pb.spawnSquad(); pb.placeSniper(); // snipers need a building perch, so only via placeSniper
      pb.spawnJet(); pb.spawnBoss();
    `);
    expect(s.enemies).toBeGreaterThan(4);
  });

  await test.step('melee, grab and throw, dash', async () => {
    await run(30, 'pb.punch(0)');
    await run(60, 'pb.punch(1)');
    await free();
    await run(90, 'pb.startGrab()');
    await free(); // throws whatever was grabbed
    await run(60, 'pb.startDash()');
  });

  await test.step('specials: ball, beam, laser', async () => {
    // A used special goes on cooldown, so a cooldown > 0 proves it fired.
    // Enemies can knock the hero over mid-charge (cancelling it), so allow a few tries.
    const fire = async (k, start, steps, release) => {
      let s;
      for (let i = 0; i < 4; i++) {
        await free();
        s = await run(steps, `pb.ABCD.${k} = 0; ${start}`);
        if (release) s = await run(60, release);
        if (s.cd[k] > 0) return s;
      }
      throw new Error(k + ' never fired: ' + JSON.stringify(s.busy));
    };
    await fire('ball', "pb.abStart('ball')", 120, "pb.abRelease('ball')");
    await fire('beam', "pb.abStart('beam')", 120, "pb.abRelease('beam')");
    const s = await fire('laser', 'pb.laserStart()', 240);
    expect(s.state).toBe('play');
  });

  await test.step('destruction: carve buildings and crater the ground', async () => {
    const s = await run(300, `
      const b = pb.buildings.find(b => !b.dead);
      pb.carveAll(b.mid.clone(), 8);
      pb.crater(pb.P.pos.clone().add(pb.perp(pb.P.pos.clone().normalize()).multiplyScalar(30)), 10, 4);
    `);
    expect(s.state).toBe('play');
  });

  await test.step('real render loop runs (visual-only updaters)', async () => {
    await page.evaluate(() => window.__pb.freeze(false));
    await page.waitForTimeout(3000);
  });

  await page.screenshot({ path: 'test-results/smoke-end.png' });
  expect(errors, errors.join('\n')).toEqual([]);
});
