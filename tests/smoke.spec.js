// Smoke test: boots the game, drives the simulation through every major system
// via the window.__pb test hooks, and fails on any page error or console error.
// Run after every refactor step:  npm test
import { test, expect } from './no-capture.js'; // blocks pointer lock and fullscreen

test('game boots and every major system runs without errors', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

  await page.goto('/');
  await expect(page.locator('#ovB')).toBeVisible();
  await page.waitForFunction(() => window.__pb && window.THREE);
  await page.locator('#ovB').click();
  expect(await page.evaluate(() => document.pointerLockElement), 'Play must not capture the mouse in tests').toBeNull();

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

  await test.step('every view implements the contract (src/views/index.js)', async () => {
    const bad = await page.evaluate(() => {
      const pb = window.__pb, out = [];
      const limbs = ['kick', 'part', 'detach'];
      const need = { soldier: limbs, sniper: limbs, tank: limbs, boss: limbs, armor: ['aimBarrel', 'setBeacon', 'kick'], jet: ['thrust', 'kick'], rival: ['struggle'] };
      const seen = new Set();
      for (const e of pb.enemies) {
        const m = e.m; seen.add(e.type);
        if (!m.root || !m.root.isObject3D) out.push(e.type + ': root');
        if (!m.sockets || !Array.isArray(m.sockets.muzzles)) out.push(e.type + ': sockets.muzzles');
        if (typeof m.humanoid !== 'boolean') out.push(e.type + ': humanoid');
        if (m.humanoid && !(m.sockets.head && m.sockets.chest)) out.push(e.type + ': sockets.head/chest');
        for (const k of ['update', 'glow', ...(need[e.type] || [])]) if (typeof m[k] !== 'function') out.push(e.type + ': ' + k + '()');
      }
      for (const t of ['soldier', 'armor', 'jet', 'rival']) if (!seen.has(t)) out.push('no ' + t + ' spawned to check');
      const hs = pb.hero.sockets || {};
      for (const k of ['head', 'chest', 'fistR']) if (!hs[k] || !hs[k].isObject3D) out.push('hero: sockets.' + k);
      return out;
    });
    expect(bad).toEqual([]);
  });

  await test.step('tuning: the dev panel edits TUNE and the game uses it', async () => {
    await page.keyboard.press('Backquote');
    await expect(page.locator('#tunePanel')).toBeVisible();
    expect(await page.evaluate(() => document.pointerLockElement)).toBeNull();
    await page.locator('#tunePanel summary', { hasText: /^enemy$/ }).click(); // groups start collapsed
    const row = page.locator('#tunePanel .row', { has: page.locator('label[title^="enemy.soldier.hp:"]') });
    await row.locator('input[type=number]').fill('77');
    await row.locator('input[type=number]').press('Enter');
    const hp = await page.evaluate(() => {
      const pb = window.__pb, p = pb.P.pos, side = pb.perp(p.clone().normalize());
      return { tune: pb.TUNE.enemy.soldier.hp, spawned: pb.spawnEnemy('soldier', p.clone().addScaledVector(side, 12)).hp };
    });
    expect(hp).toEqual({ tune: 77, spawned: 77 });
    await page.locator('#tunePanel button[data-a=reset]').click();
    expect(await page.evaluate(() => [window.__pb.TUNE.enemy.soldier.hp, localStorage.getItem('pb.tune')])).toEqual([20, null]);
    await page.keyboard.press('Backquote');
    await expect(page.locator('#tunePanel')).toBeHidden();
  });

  await test.step('gore: limbs come off through the view', async () => {
    await run(1, `
      const p = pb.P.pos, side = pb.perp(p.clone().normalize());
      const a = pb.spawnEnemy('soldier', p.clone().addScaledVector(side, 9)), b = pb.spawnEnemy('soldier', p.clone().addScaledVector(side, -9));
      window.__g0 = pb.GIBS.length;
      pb.gore(a, a.pos.clone(), side.clone(), 1);   // light hit: one or two limbs
      pb.gore(b, b.pos.clone(), side.clone(), 2);   // big hit: all five limbs and the torso
      window.__g1 = pb.GIBS.length; window.__gibbed = !!b.gibbed;
    `);
    const g = await page.evaluate(() => ({ added: window.__g1 - window.__g0, gibbed: window.__gibbed }));
    expect(g.added, 'parts detached').toBeGreaterThanOrEqual(7);
    expect(g.gibbed).toBe(true);
    await run(120); // let the parts fly and land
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

  await test.step('dying and restarting rebuilds the planet', async () => {
    const before = await page.evaluate(() => { window.__oldBuildings = window.__pb.buildings; return window.__pb.buildings.length; });
    // hurt() puts the hero into 'dying'; the render loop shows the death overlay 2.6 s later
    const dying = await page.evaluate(() => { const pb = window.__pb; pb.hurt(pb.P.hp + 1); pb.step(1 / 60); return pb.gs.state; });
    expect(dying).toBe('dying');
    await page.evaluate(() => window.__pb.freeze(false));
    await page.waitForFunction(() => window.__pb.gs.state === 'dead', null, { timeout: 15_000 });
    await expect(page.locator('#ovB')).toBeVisible({ timeout: 15_000 });
    await page.locator('#ovB').click(); // "Try again": resetRun() -> buildWorld()
    await page.evaluate(() => window.__pb.freeze(true));
    let s;
    for (let i = 0; i < 40 && (s = await run(60)).intro; i++);
    expect(s.state).toBe('play');
    const after = await page.evaluate(() => window.__pb.buildings.filter(b => !b.dead).length);
    expect(after, 'new planet has buildings (first had ' + before + ')').toBeGreaterThan(0);
    expect(await page.evaluate(() => window.__pb.buildings !== window.__oldBuildings), 'world was rebuilt').toBe(true);
    await run(120); // a couple of seconds on the new planet
  });

  await test.step('real render loop runs (visual-only updaters)', async () => {
    await page.evaluate(() => window.__pb.freeze(false));
    await page.waitForTimeout(3000);
  });

  await page.screenshot({ path: 'test-results/smoke-end.png' });
  expect(errors, errors.join('\n')).toEqual([]);
});
