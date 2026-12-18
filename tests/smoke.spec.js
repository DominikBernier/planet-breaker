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
  await page.waitForFunction(() => window.__pb);
  await page.locator('#ovB').click();
  expect(await page.evaluate(() => document.pointerLockElement), 'Play must not capture the mouse in tests').toBeNull();

  // Cities are dense and the wilds are full of trees, so flight tests start from flat open ground far from both
  await page.evaluate(() => {
    window.__open = () => { const pb = window.__pb, P = pb.P;
      let best = null, bd = -1; const up0 = P.pos.clone().normalize(), pr = pb.gs.props.map(x => x.p);
        for (let i = 0; i < 1500; i++) { const d = up0.clone().set(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1).normalize(), q = d.clone().multiplyScalar(pb.R), h = pb.hAt(q);
          if (!(h > 0.3 && h < 3)) continue; let m = 1e9; for (const b of pb.buildings) m = Math.min(m, b.O.distanceTo(q) - 40); for (const p of pr) m = Math.min(m, p.distanceTo(q)); if (m > bd) { bd = m; best = d; } if (bd > 40) break; }
        if (best) { P.pos.copy(best).multiplyScalar(pb.R + 30); const f = P.fwd.clone().addScaledVector(best, -P.fwd.dot(best)); if (f.lengthSq() < 1e-4) f.set(1, 0, 0).addScaledVector(best, -best.x); P.fwd.copy(f.normalize()); P.face.copy(P.fwd); pb.gs.snapCam = true; window.__openSpot = bd; }
    };
  });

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

  await test.step('flight: speed builds up in stages, dashes are charges, speed smashes buildings', async () => {
    await free();
    const r = await page.evaluate(() => {
      const pb = window.__pb, P = pb.P, out = {};
      const key = (code, down) => dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code }));
      const step = n => { for (let i = 0; i < n; i++) { P.hp = P.max; P.rag = 0; P.knockT = 0; pb.step(1 / 60); } };
      const air = h => { P.fly = true; P.flyT = 1; P.boostT = 0; P.pos.setLength(pb.R + h); P.vel.set(0, 0, 0); pb.setPitch(0); };
      key('ShiftLeft', false); pb.setBuild('start');
      key('KeyW', true); for (let i = 0; i < 4 && !(out.startLate > 1); i++) { air(60); step(600); out.startLate = pb.flightPhase.current; } // again if he ran into a tower
      P.charges = 2; pb.startDash(); step(3); out.startDash = pb.flightPhase.current; step(90); out.startAfter = pb.flightPhase.current; key('KeyW', false);
      pb.setBuild('endgame'); air(60); key('KeyW', true); step(60); out.early = pb.flightPhase.current; step(600); out.late = pb.flightPhase.current; out.fast = P.vel.length();
      key('KeyW', false); step(30); out.glide = P.vel.length();
      air(60); P.charges = 4; key('KeyW', true); pb.startDash(); out.charges = P.charges; step(60); out.dashed = P.vel.length(); out.spent = P.charges; step(200); out.refilled = P.charges; key('KeyW', false);
      // straight through a building at each end of the scale
      const used = new Set(); // a fresh building each time: an old tunnel would let him straight through
      const blocks = () => pb.buildings.reduce((n, b) => n + b.alive, 0); // all of them: a neighbour may be in the way
      const hit = (v, build) => { pb.setBuild(build); const pool = pb.buildings.filter(b => !b.dead && !b.lm && b.ny > 20 && !used.has(b) && b.hm[(b.nx >> 1) + b.nx * (b.nz >> 1)] * 5 + 1 >= b.ny && Math.min(b.nx, b.nz) >= 12 && b.hm.every(h => h === 0 || h === b.H) && b.hm.filter(h => h).length > b.nx * b.nz * 0.9), cand = (pool.length ? pool : pb.buildings.filter(b => !b.dead && !b.lm && b.ny > 20 && !used.has(b) && b.hm[(b.nx >> 1) + b.nx * (b.nz >> 1)] * 5 + 1 >= b.ny)).sort((a, c) => c.alive - a.alive), b = cand[0], up = b.mid.clone().normalize(), a0 = blocks(); let d = pb.perp(up), found = false; used.add(b);
        // cities are dense now: come in from a side where the run-up is not inside a neighbouring building
        for (let k = 0; k < 8; k++) { const dd = pb.perp(up).applyAxisAngle(up, k * Math.PI / 4), st = b.mid.clone().addScaledVector(dd, -(Math.max(b.nx, b.nz) / 2 + 6)); if (![0, 2, 4, 6, 8].some(t => pb.solidAt(st.clone().addScaledVector(dd, t)))) { d = dd; found = true; break; } }
        (out.dbg = out.dbg || []).push([b.arch, b.alive, b.nx, b.nz, b.ny, found]);
        P.fwd.copy(d); P.pos.copy(b.mid).addScaledVector(d, -(Math.max(b.nx, b.nz) / 2 + 6)); const l = b.mid.length(); air(0); P.pos.setLength(l); P.vel.copy(d).multiplyScalar(v); let keep = 1; out.back = 0; for (let i = 0; i < 50; i++) { const s = P.vel.length(); step(1); out.back = Math.min(out.back, P.vel.dot(d)); keep = Math.min(keep, P.vel.length() / s); } out[build + v] = keep; return a0 - blocks(); };
      out.slow = hit(26, 'endgame'); out.slowBack = out.back; out.top = hit(85, 'endgame'); hit(48, 'start'); out.fastBack = out.back; hit(48, 'endgame'); pb.setBuild('start');
      return out;
    });
    expect(r.startLate, 'a new run tops out at stage 2').toBe(2);
    expect(r.startDash, 'a base dash tops out in phase 2 (boostSpeed under the phase 3 threshold)').toBe(2);
    expect(r.startAfter, 'only for a moment').toBe(2);
    expect(r.start48, 'walls cost a new run a lot of speed').toBeLessThan(0.85);
    expect(r.endgame48, 'and an upgraded one little').toBeGreaterThan(r.start48 + 0.1);
    expect(r.early, 'still slow after a second').toBeLessThan(3);
    expect(r.late, 'upgrades reach the top stage without dashing').toBe(4);
    expect(r.glide, 'keeps most of the speed right after letting go').toBeGreaterThan(r.fast * 0.6);
    expect([r.charges, r.spent, r.refilled]).toEqual([3, 3, 4]);
    expect(r.dashed, 'a dash leaves him fast').toBeGreaterThan(40);
    expect(r.slow, 'stage 1 makes a hole ' + JSON.stringify(r.dbg)).toBeGreaterThan(0);
    expect(r.slowBack, 'and throws him back').toBeLessThan(-5);
    expect(r.fastBack, 'stage 2 goes through').toBeGreaterThan(-1);
    expect(r.top, 'stage 4 destroys far more').toBeGreaterThan(r.slow * 4);
  });

  await test.step('flight controller: turn radius grows with speed squared, top speed takes the same time at any upgrade', async () => {
    const r = await page.evaluate(() => {
      const pb = window.__pb, P = pb.P, out = {};
      const key = (code, down) => dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code }));
      const step = n => { for (let i = 0; i < n; i++) { P.hp = P.max; P.rag = 0; P.knockT = 0; pb.step(1 / 60); } };
      const air = h => { P.fly = true; P.flyT = 1; P.boostT = 0; P.lunge = 0; P.pos.setLength(pb.R + h); P.vel.set(0, 0, 0); pb.setPitch(0); };
      // high above the city, nothing to run into; thin air scales both runs alike
      const turnRate = sp => { air(150); const up = P.pos.clone().normalize(), t = pb.perp(up); P.fwd.copy(t); P.vel.copy(t).applyAxisAngle(up, 1).multiplyScalar(sp);
        key('KeyW', true); step(6); key('KeyW', false); return (1 - P.vel.clone().normalize().angleTo(P.fwd)) / 0.1; };
      pb.setBuild('start'); out.w50 = turnRate(50); out.w100 = turnRate(100); // both above hover speed (thin air raises it up here)
      const timeTo = build => { pb.setBuild(build); air(150); P.fwd.copy(pb.perp(P.pos.clone().normalize())); key('KeyW', true); let n = 0, top = 0;
        for (; n < 1200; n++) { step(1); const s = P.vel.length(); if (s > top) top = s; if (n > 30 && s >= 0.9 * pb.flightStats.v.maxSpeed * (1 + Math.min(2.5, Math.max(0, (P.pos.length() - pb.R - 40) / 90)))) break; }
        key('KeyW', false); return n / 60; };
      out.tStart = timeTo('start'); out.tEnd = timeTo('endgame'); pb.setBuild('start');
      return out;
    });
    expect(r.w50 / r.w100, 'half the speed turns twice as fast (radius ~ speed squared) ' + JSON.stringify(r)).toBeGreaterThan(1.7);
    expect(r.w50 / r.w100).toBeLessThan(2.3);
    expect(r.tEnd / r.tStart, 'upgraded top speed is reached in about the same time ' + JSON.stringify(r)).toBeGreaterThan(0.8);
    expect(r.tEnd / r.tStart).toBeLessThan(1.25);
  });

  await test.step('flight stats take modifiers, phases have hysteresis, a phase 4 crash is a cataclysm', async () => {
    const r = await page.evaluate(() => {
      const pb = window.__pb, P = pb.P, gs = pb.gs, S = pb.flightStats, F = pb.flightPhase, out = {};
      const step = n => { for (let i = 0; i < n; i++) { P.rag = 0; P.knockT = 0; pb.step(1 / 60); } };
      pb.setBuild('start'); out.m0 = S.v.maxSpeed; let changed = 0; const off = S.on('statsChanged', () => changed++);
      S.addModifier({ stat: 'maxSpeed', type: 'mult', value: 1.5, sourceId: 'test' }); out.m1 = S.v.maxSpeed;
      S.removeModifier('test'); out.m2 = S.v.maxSpeed; out.changed = changed; if (typeof off === 'function') off();
      const t3 = F.threshold(3); F.update(t3 + 1); out.up = F.current; F.update(t3 * 0.97); out.held = F.current; F.update(t3 * 0.85); out.down = F.current; F.update(0);
      // straight down into the ground at phase 4
      pb.setBuild('endgame'); let slam = null; const offSlam = pb.impactEvents.on('groundSlam', e => { slam = slam || { ground: e.impact.cfg.ground, phase: e.impact.phase }; });
      P.hp = P.max; P.fly = true; P.flyT = 1; P.pos.setLength(pb.R + 45); pb.setPitch(-1.2);
      for (let i = 0; i < 120 && P.fly; i++) { const u = P.pos.clone().normalize(); P.vel.copy(u).multiplyScalar(-110); P.dashDir.copy(u).negate(); step(1); }
      offSlam(); out.slam = slam; out.kick = !!gs.camKick; out.ground = P.pos.length() - pb.R;
      step(240); out.hp = P.hp; out.max = P.max; pb.setBuild('start');
      return out;
    });
    expect(r.m1, 'a x1.5 modifier raises max speed ' + JSON.stringify(r)).toBeCloseTo(r.m0 * 1.5, 3);
    expect(r.m2, 'and removing it restores it').toBeCloseTo(r.m0, 3);
    expect(r.changed, 'statsChanged on each change').toBeGreaterThanOrEqual(2);
    expect([r.up, r.held, r.down], 'phase 3 entered, held just under its threshold, left well under it').toEqual([3, 3, 2]);
    expect(r.slam, 'the crash is a cataclysm').toEqual({ ground: 'cataclysm', phase: 4 });
    expect(r.kick, 'the camera backs off to show it').toBe(true);
    expect(r.ground, 'the crater is not a pit').toBeGreaterThan(-9);
    expect(r.hp, 'his own wreckage does not hurt him').toBe(r.max);
  });

  await test.step('mid speed shoves enemies, high speed kills; the hero faces where he flies; dashes lunge', async () => {
    await free();
    const r = await page.evaluate(() => {
      const pb = window.__pb, P = pb.P, out = {};
      const key = (code, down) => dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code }));
      const air = v => { P.hp = P.max; P.rag = 0; P.knockT = 0; P.fly = true; P.flyT = 1; P.boostT = 0; P.dashT = 0; P.dashBuf = 0; P.aimT = 0; P.punchT = 9; P.charges = 2; P.pos.setLength(188); pb.setPitch(0); P.vel.copy(P.fwd).multiplyScalar(v); };
      const step = n => { for (let i = 0; i < n; i++) { P.hp = P.max; pb.step(1 / 60); } };
      pb.setBuild('endgame');
      window.__open(); // flat open ground, away from buildings and scenery
      const ram = (type, v) => { air(v); const e = pb.spawnEnemy(type, P.pos.clone().addScaledVector(P.fwd, 6)), d = P.fwd.clone(), p0 = e.pos.clone(); key('KeyW', true); step(30); key('KeyW', false);
        const o = { alive: !e.ko && !e.dead, moved: e.pos.clone().sub(p0).dot(d) }; e.dead = true; pb.gs.enemies = pb.gs.enemies.filter(x => x !== e); return o; };
      out.s1 = ram('soldier', 26); out.s2 = ram('soldier', 45); out.t2 = ram('tank', 45); out.s3 = ram('soldier', 85);
      air(0); key('KeyD', true); step(90); out.strafe = P.face.dot(P.vel.clone().normalize()); out.strafeAim = P.face.dot(P.fwd);
      pb.punch(); step(12); out.punch = P.face.dot(P.fwd); key('KeyD', false);
      const travel = dash => { air(85); key('KeyW', true); step(2); const p0 = P.pos.clone(); if (dash) pb.startDash(); step(15); key('KeyW', false); return P.pos.distanceTo(p0); };
      out.lunge = travel(true) - travel(false);
      pb.setBuild('start'); air(20); pb.startDash(); pb.startDash(); step(30); out.buffered = P.charges; P.charges = 0; P.dashT = 0; const no = P.dashNo; pb.startDash(); out.denied = P.dashNo - no;
      return out;
    });
    for (const k of ['s1', 's2', 't2']) { expect(r[k].alive, k + ' survives').toBe(true); expect(r[k].moved, k + ' is pushed back').toBeGreaterThan(2); }
    expect(r.s3.alive, 'stage 3 kills a soldier').toBe(false);
    expect(r.strafe, 'faces his flight direction').toBeGreaterThan(0.9);
    expect(r.strafeAim).toBeLessThan(0.5);
    expect(r.punch, 'turns to the aim when punching').toBeGreaterThan(0.9);
    expect(r.lunge, 'a dash jumps ahead even at top speed').toBeGreaterThan(5);
    expect(r.buffered, 'a second press during a dash is kept').toBe(0);
    expect(r.denied).toBe(1);
  });

  await test.step('space jumps then flies; flight ends only on the ground, with C or a hard hit', async () => {
    await page.evaluate(() => window.__open());
    await free();
    const r = await page.evaluate(() => {
      const pb = window.__pb, P = pb.P, V = pb.THREE.Vector3, out = {};
      const key = (code, down) => dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code }));
      const calm = () => { for (const e of pb.gs.enemies) e.dead = true; for (const q of pb.gs.projs) q.life = 0; }; // nobody knocks him about
      const step = n => { for (let i = 0; i < n; i++) { calm(); P.hp = P.max; P.rag = 0; P.knockT = 0; pb.step(1 / 60); } };
      const tap = () => { key('Space', true); step(3); key('Space', false); };
      const alt = () => P.pos.length() - pb.R - pb.hAt(P.pos);
      let n; // dry open ground
      for (let i = 0; i < 20000; i++) { n = new V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(); const q = n.clone().multiplyScalar(pb.R); if (Math.abs(pb.hAt(q)) < 2 && !pb.waterDepth(q) && pb.buildings.every(b => b.mid.distanceTo(q) > 35)) break; }
      const put = h => { P.fly = h > 0; P.flyT = 1; P.dashT = 0; P.boostT = 0; P.lgT = 0; P.pos.copy(n).setLength(pb.R + pb.hAt(n) + h); P.vel.set(0, 0, 0); pb.setPitch(0); };
      key('ShiftLeft', false); put(0); step(20);
      tap(); out.jump = !P.fly && alt() > 0.1; step(6); tap(); out.second = P.fly;
      step(40); tap(); step(30); out.tapKeeps = P.fly; step(120); out.hovers = P.fly && alt() > 1;
      // slow flight answers at once: reverse and stop
      put(40); P.vel.copy(P.fwd).multiplyScalar(12); key('KeyS', true); step(36); out.back = P.vel.dot(P.fwd); key('KeyS', false); step(36); out.stopped = P.vel.length();
      put(40); pb.setPitch(-1); key('Space', true); step(150); out.climb = P.vel.length(); key('Space', false);
      put(0.3); step(60); out.low = P.fly;
      put(6); key('KeyC', true); step(150); key('KeyC', false); out.c = P.fly; out.cAlt = alt();
      put(25); P.vel.copy(n).multiplyScalar(-45); step(150); out.crash = P.fly;
      return out;
    });
    expect(r.jump, 'first press jumps').toBe(true);
    expect(r.second, 'second press flies at once').toBe(true);
    expect(r.tapKeeps, 'tapping space in flight does not cancel it').toBe(true);
    expect(r.hovers).toBe(true);
    expect(r.back, 'reverses quickly at low speed').toBeLessThan(-7);
    expect(r.stopped, 'stops quickly at low speed').toBeLessThan(2);
    expect(r.climb, 'climbing builds speed even while looking down').toBeGreaterThan(30);
    expect(r.low, 'touching the ground without C keeps flying').toBe(true);
    expect(r.c, 'sinking onto the ground with C lands').toBe(false);
    expect(Math.abs(r.cAlt)).toBeLessThan(0.5);
    expect(r.crash, 'a crash ends flight').toBe(false);
  });

  await test.step('low fast flight digs a trench, and the hero can look straight down in the air', async () => {
    await page.evaluate(() => window.__open());
    await free();
    const r = await page.evaluate(() => {
      const pb = window.__pb, P = pb.P, V = pb.THREE.Vector3, out = {};
      const key = (code, down) => dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code }));
      // a dry stretch of open ground
      let n, t;
      for (let i = 0; i < 20000; i++) {
        n = new V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(); t = pb.perp(n);
        const ok = [0, 1, 2, 3].every(k => { const q = n.clone().multiplyScalar(pb.R).addScaledVector(t, k * 12).setLength(pb.R); return Math.abs(pb.hAt(q)) < 2 && !pb.waterDepth(q) && pb.buildings.every(b => b.mid.distanceTo(q) > 22); });
        if (ok) break;
      }
      pb.setBuild('endgame');
      const spot = n.clone().multiplyScalar(pb.R).addScaledVector(t, 18);
      const pass = (h, v) => { const a = pb.hAt(spot); P.fly = true; P.flyT = 1; P.boostT = 0; P.dig = null; P.rag = 0; P.knockT = 0; P.pos.copy(n).setLength(pb.R + pb.hAt(n) + h); P.fwd.copy(t); pb.setPitch(0); P.vel.copy(t).multiplyScalar(v);
        key('KeyW', true); for (let i = 0; i < 30 / v * 60; i++) { P.hp = P.max; P.vel.setLength(v); pb.step(1 / 60); } key('KeyW', false); return pb.hAt(spot) - a; };
      out.high = pass(20, 99); out.slow = pass(1.5, 25); out.fast = pass(1.5, 99); out.again = pass(1.5, 99);
      const down = () => { for (let i = 0; i < 40; i++) dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowDown' })); return pb.gs.pitch; };
      P.fly = true; P.pos.setLength(270); P.vel.set(0, 0, 0); out.airPitch = down();
      pb.setPitch(0); P.fly = false; P.pos.setLength(pb.R + pb.hAt(P.pos)); out.footPitch = down(); pb.setBuild('start');
      return out;
    });
    expect(Math.abs(r.high), 'high up leaves the ground alone').toBeLessThan(0.05);
    expect(Math.abs(r.slow), 'slow flight does not dig').toBeLessThan(0.05);
    expect(r.fast, 'fast and low digs').toBeLessThan(-1);
    expect(r.again, 'a second pass does not keep digging deeper').toBeGreaterThan(-1);
    expect(r.airPitch).toBeLessThan(-1.5);
    expect(r.footPitch).toBeCloseTo(-1.1, 2);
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
