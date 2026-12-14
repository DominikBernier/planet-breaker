/* global window, document, Element, Image, ImageData, __frames, __pb -- the scene and diff functions run inside the page */
// Visual regression helper: render the same scenes deterministically and compare them.
//   node tools/snap.cjs shoot <dir> [url]     needs `npm run dev` running (default http://localhost:5173)
//   node tools/snap.cjs diff <dirA> <dirB>    prints how different each pair of shots is, writes <dirB>/diff-*.png
// Determinism: Math.random is seeded, performance.now is a fake clock, and requestAnimationFrame is driven
// by hand (60 fps), so two runs of the same code give the same frames. Headless, and pointer lock and
// fullscreen are stubbed (see CLAUDE.md).
const { chromium } = require('@playwright/test');
const fs = require('fs'), path = require('path');

const INIT = () => {
  let seed = 12345;
  const rng = st => () => { st.s = st.s + 0x6D2B79F5 | 0; let t = Math.imul(st.s ^ st.s >>> 15, 1 | st.s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  // three.js also calls Math.random (object UUIDs), and different versions make different numbers of
  // objects; giving its calls their own stream keeps the game's sequence, and so the planet, identical
  const game = rng({ s: seed }), lib = rng({ s: 777 }), E = Error;
  // only the direct caller counts (stack line 3): game code running inside a three.js callback such as traverse() stays on the game's stream
  Math.random = () => { const lim = E.stackTraceLimit; E.stackTraceLimit = 2; const st = new E().stack.split('\n')[2] || ''; E.stackTraceLimit = lim; return /three(\.min|\.module|\.core)?\.js|\/three\//.test(st) && !/\/src\//.test(st) ? lib() : game(); };
  let now = 0; performance.now = () => now;
  const q = []; window.requestAnimationFrame = f => { q.push(f); return q.length; };
  window.__frames = n => { for (let i = 0; i < n; i++) { now += 1000 / 60; for (const f of q.splice(0)) f(now); } };
  window.setTimeout = () => 0; // nothing timed in real time (e.g. the boss arriving after the intro)
  Element.prototype.requestPointerLock = function () {};
  Element.prototype.requestFullscreen = function () { return Promise.resolve(); };
};

// each scene: what to do before the shot (runs in the page)
const SCENES = {
  title: () => { __frames(40); },
  landing: () => { document.querySelector('#ovB').click(); __frames(1); const pb = __pb; for (let i = 0; i < 2000 && pb.P.intro; i++) __frames(1); __frames(30); },
  enemies: () => { const pb = __pb, p = pb.P.pos, up = p.clone().normalize(), f = pb.P.fwd.clone(), side = pb.perp(up);
    for (let k = 0; k < 4; k++) pb.spawnEnemy('soldier', p.clone().addScaledVector(f, 9 + k * 2).addScaledVector(side, (k - 1.5) * 2.5));
    pb.spawnEnemy('armor', p.clone().addScaledVector(f, 26).addScaledVector(side, 8)); pb.spawnJet && pb.spawnJet();
    pb.P.hp = pb.P.max; __frames(45); pb.P.hp = pb.P.max; },
  charge: () => { const pb = __pb; pb.abStart('ball'); __frames(70); pb.P.hp = pb.P.max; },
  sky: () => { const pb = __pb; pb.abCancel && pb.abCancel(); pb.P.fly = true; pb.P.pos.setLength(pb.P.pos.length() + 140); pb.gs.pitch = 0.6; __frames(20); pb.P.hp = pb.P.max; },
};

async function shoot(dir, url) {
  fs.mkdirSync(dir, { recursive: true });
  const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
    const errors = []; page.on('pageerror', e => errors.push(String(e))); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.addInitScript(INIT);
    await page.goto(url);
    await page.waitForFunction(() => window.__pb && window.__frames);
    for (const [name, fn] of Object.entries(SCENES)) {
      await page.evaluate(fn);
      // read the WebGL canvas in the same task as the frame that drew it (the 3D view only, no HUD)
      const url = await page.evaluate(() => { __frames(1); return document.querySelector('body > canvas').toDataURL('image/png'); });
      fs.writeFileSync(path.join(dir, name + '.png'), Buffer.from(url.split(',')[1], 'base64'));
      console.log('shot', name);
    }
    // a fingerprint of the generated world, to confirm both runs built the same planet
    const fp = await page.evaluate(() => { const pb = __pb; return { buildings: pb.buildings.length, b0: pb.buildings[0] && pb.buildings[0].pos ? pb.buildings[0].pos.toArray().map(v => +v.toFixed(3)) : null, enemies: pb.enemies.map(e => e.type).join(','), hero: pb.P.pos.toArray().map(v => +v.toFixed(3)) }; });
    fs.writeFileSync(path.join(dir, 'world.json'), JSON.stringify({ fp, errors }, null, 1));
    console.log(JSON.stringify(fp), errors.length ? 'ERRORS: ' + errors.slice(0, 5).join(' | ') : 'no errors');
  } finally { await browser.close(); }
}

async function diff(a, b) {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    for (const f of fs.readdirSync(a).filter(f => f.endsWith('.png') && !f.startsWith('diff-'))) {
      if (!fs.existsSync(path.join(b, f))) { console.log(f, 'missing in', b); continue; }
      const [A, B] = [a, b].map(d => 'data:image/png;base64,' + fs.readFileSync(path.join(d, f)).toString('base64'));
      const r = await page.evaluate(async ([A, B]) => {
        const load = s => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.src = s; });
        const [ia, ib] = await Promise.all([load(A), load(B)]), w = ia.width, h = ia.height;
        const px = i => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.drawImage(i, 0, 0); return x.getImageData(0, 0, w, h); };
        const da = px(ia), db = px(ib), out = new ImageData(w, h); let sum = [0, 0, 0], big = 0;
        for (let i = 0; i < da.data.length; i += 4) { let m = 0;
          for (let k = 0; k < 3; k++) { const d = db.data[i + k] - da.data[i + k]; sum[k] += d; m = Math.max(m, Math.abs(d)); }
          if (m > 24) big++; const v = Math.min(255, m * 4); out.data[i] = v; out.data[i + 1] = v; out.data[i + 2] = v; out.data[i + 3] = 255; }
        const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').putImageData(out, 0, 0);
        const n = w * h; return { bigPct: +(100 * big / n).toFixed(2), meanRGB: sum.map(s => +(s / n).toFixed(2)), png: c.toDataURL() };
      }, [A, B]);
      fs.writeFileSync(path.join(b, 'diff-' + f), Buffer.from(r.png.split(',')[1], 'base64'));
      console.log(f.padEnd(14), `pixels off by >24: ${r.bigPct}%`, ` mean shift (B-A) rgb: ${r.meanRGB.join(' ')}`);
    }
  } finally { await browser.close(); }
}

module.exports = { INIT, SCENES };
if (require.main !== module) return;
const [cmd, x, y] = process.argv.slice(2);
(cmd === 'shoot' ? shoot(x, y || 'http://localhost:5173/') : cmd === 'diff' ? diff(x, y) : Promise.reject(new Error('usage: shoot <dir> [url] | diff <dirA> <dirB>')))
  .catch(e => { console.error(e.message); process.exit(1); });
