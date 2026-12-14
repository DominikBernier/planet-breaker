# Planet breaker — handoff notes

Anime-styled 3D browser game: a superhero on a small spherical planet (radius R=150) with destructible voxel buildings, soldiers, tanks, jets and a boss ("the Rival").

## Running and testing
- `npm install` once, then `npm run dev` → http://localhost:5173 (Vite).
- `npm run lint` — ESLint. Errors mean real breakage (an undefined name is usually a missing import); warnings (unused vars etc.) are informational.
- `npm test` — Playwright smoke tests in headless Chromium (pointer lock and fullscreen are blocked by `tests/no-capture.js`; see CLAUDE.md for the testing rules) with software WebGL (no GPU needed), ~1.5 min. Reuses `npm run dev` if it is running.
  - `tests/smoke.spec.js` (desktop): intro, every enemy kind, melee, grab/throw, dash, ball/beam/laser, carving and craters, dying → "Try again" → new planet, then the real render loop. Fails on any page or console error.
  - `tests/touch.spec.js` (phone, landscape): touch layout switches on, the jump and punch buttons work.
  - Run both after every change that moves code around.
- `npm run build` → `dist/`.
- `window.__pb` exposes test hooks: `freeze(bool)`, `step(dt)`, `gs` (shared state), `P` (player), `enemies`, `buildings`, `pieces`, `cars`, `spawnEnemy`, `spawnJet`, `spawnBoss`, `spawnSquad`, `placeSniper`, `crater`, `carveAll`, `damageEnemy`, `punch`, `strike`, `hurt`, `startGrab`, `throwHeld`, `startDash`, `abStart`/`abRelease`, `laserStart`, `ABCD` (special cooldowns), `WAT` (water field), `animHero`, etc. `step()` runs the simulation only; visual-only updaters (`animHero`, `updDust`, `updSparks`, `updDrops`, `updFx`) run in the render loop.
- Hook gotchas: `spawnEnemy('sniper', pos)` crashes (snipers need a building perch — use `placeSniper()`), and `spawnEnemy('rival', pos)` crashes (its animation state is set by `spawnBoss()` — use that).

## Code layout (`src/`, ES modules; Three.js r128 still from the CDN via `src/lib/three.js`)
Section headers inside files still start with `// ----------`.

| File | What's there |
|---|---|
| `main.js` | entry: side-effect imports (hud, input, touch), `step(dt)` (the simulation tick), boot, render loop, `window.__pb` |
| `lib/three.js` | `export const THREE = window.THREE` — the only file to change for the npm upgrade |
| `core/state.js` | **`gs`** (shared mutable state, see below), `P` (player), `keys`, `items`, city frame `C`/`E1`/`E2`, `dirty` |
| `core/util.js` | `V3`/`Q4`, `clamp`, `rnd`, `pick`, `perp`, `orient`, scratch vectors `_v`, `_m`…, `TOUCH`, `$` |
| `core/renderer.js` | renderer, scene, camera, lights, `TOON()` cel material |
| `core/constants.js` | `R`, `G`, colours, shared geometries/materials, `fxMat`, `mat`, `cmat` |
| `render/look.js` | post shader: cel shading, ink outlines, atmosphere/sky, impact frames; sparks, stars, `renderFrame` |
| `audio/sound.js` | synth: wavetables, noise, filters, compressor, reverb; `sfx(kind,pos,vol)` |
| `fx/debris.js` | instanced chunks (`chunk`), smoke puffs (`dust`) |
| `fx/effects.js` | `fxSphere`/`fxRing`/`fxBeam`, converging energy motes |
| `world/mapping.js` | city (u,v) ↔ sphere (`cmap`, `cinv`) |
| `world/buildings.js` | hollow voxel grids, `carve`, `carveAll`, `solidAt`, structural collapse |
| `world/pieces.js` | falling rigid chunks (`makePiece`, `updPieces`, `pieceImpact`, `fragmentPiece`, `carvePieces`, `pieceAt`) |
| `world/roads.js` | road graph `nodes`/`edges` |
| `world/terrain.js` | height map with `hAt`, `GR(p)` = ground radius, `stamp`, `terrainMeshes`, `terrCand`, `craters`, trees/rocks |
| `world/props.js`, `world/cars.js` | instanced clutter (`knockProps`); traffic driving the road graph (`edgeAt`), fleeing `DANGER` zones |
| `world/water.js` | depth field `WAT`, flow sim, water meshes, `splash`, `crater` |
| `world/landmarks.js` | 10 landmark types `LMDEFS`, `makeStruct` |
| `world/world.js` | `buildWorld` (planet generation; also runs on restart) |
| `hero/model.js` | hero + Rival models (parts: head, torso, arms, legs), `animHero`, cape, ghosts, punch-range indicator, charge auras |
| `hero/player.js` | `updPlayer` (walk/fly/dash/heat re-entry/meteor strike/water), intro flight, `hurt`, death |
| `hero/combat.js` | punch combo `punch` → `strike` + `lunge` |
| `hero/grab.js` | `startGrab`, `ripGround`, `HOLD`, `throwHeld`, `updThrown`, `throwImpact` |
| `hero/ragdoll.js` | player ragdoll |
| `enemies/enemies.js` | enemy types `EN`, soldier/tank models (`makeHumanoid`), `spawnEnemy`, `damageEnemy`, `damageArea`, enemy weapons (rifles, sniper sight lines, tank shells), `updEnemies` |
| `enemies/spawn.js` | `spawnSquad`, `placeSniper`, `spawnBoss`, spawn timers `updSpawns` |
| `enemies/jets.js` | jet model, flight (`updJet`), contrails `TRAILS`, engine audio, missiles, `jetShatter`/`jetCrash`, `JETPTS` |
| `enemies/gore.js` | `gore(e,at,dir,power)` detaches head/arms/legs as `GIBS`, blood, `splat` decals |
| `enemies/enemy-ragdolls.js` | enemies launched by charged punches |
| `enemies/rival.js` | the Rival's state machine (hover/ram/charge/beam/repulse/dazed/super punch), its energy ball (`novaStart`) |
| `powers/specials.js` | Q energy ball, E beam (`abStart`/`abRelease`), R eye laser (`laserStart`), cooldowns `ABCD` |
| `powers/items.js` | orbs, heals, `grant` |
| `ui/hud.js` | `hud()`, `toast`, `overlay`, menu buttons, `play`/`resetRun`/`toMenu` |
| `ui/input.js` | mouse/keyboard listeners, shared action handlers (`spaceDown`, `punchDown`…) |
| `ui/touch.js` | touch joystick, look pad, buttons (`acts` map), touch auto-camera |
| `ui/camera.js`, `ui/title.js` | over-the-shoulder camera; title-screen view |

## Conventions
- **Shared mutable state lives on `gs`** (`core/state.js`): `gs.state`, `gs.T`, `gs.shake`, `gs.hitstop`, `gs.buildings`, `gs.enemies`, `gs.HOLD`, … ES modules can't assign to an imported variable, so anything reassigned by more than one module must be a `gs` property. Objects that are only mutated (`P`, `keys`, `ABCD`, `WAT`…) are exported directly. A `let` used by one module stays private to it.
- **Load order:** modules should only *define* things at load time. Code that runs at load and calls into other modules can hit a not-yet-initialised import. Boot work goes in `main.js`.
- Modules that only attach listeners must be imported for side effects in `main.js` (`import './ui/input.js'`), not reached by accident.
- **Moving code between files:** use `node tools/relink.cjs . src/main.js moves.json` (see the header of that file). It moves whole statements and recomputes every file's imports/exports from scope analysis, so nothing is guessed from names. Then `npm run lint && npm test`.

## History of the split
Done in commits: git + Vite → ESLint + smoke test → step 0 (module + `gs`) → step 1 core → step 2 world → step 3 hero/enemies → step 4 powers/UI/`main.js`. Code was moved verbatim (no gameplay changes).

## Next steps
1. View interface: gameplay should talk to models through `createView(kind)` → `root`, `sockets` (fist, head, eyes…), `play(action)`, `dismember(part)`, instead of writing joint rotations (`m.legs[0].th.rotation.x = …`) from gameplay code (grab wiggle, thrown flail, Rival poses, ragdolls) and detaching mesh parts in `gore()`.
2. Tuning file for gameplay-feel numbers (speeds, damage, cooldowns, knockback), maybe with a dev-only slider panel.
3. Upgrade Three.js r128 → current via npm (colour management / lighting changes; `TOON`, post shader and InstancedMesh colours need checking).
4. Then GLTF assets via a preloaded asset manifest (url, scale, rotation fix-up — current models face −Z, glTF faces +Z — bone→socket map, clip→action map), with the toon material swapped in. Gore and jet breakup depend on procedural parts (`m.head`, `m.arms`, `m.legs[i].th`, `JETPTS`), so imported models need named parts mapped to those.
