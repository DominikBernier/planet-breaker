# Planet breaker — handoff notes

Anime-styled 3D browser game: a superhero on a small spherical planet (radius R=188; every size that depends on it reads `R`, tests use `pb.R`) with destructible voxel buildings, soldiers, tanks, jets and a boss ("the Rival").

## Running and testing
- `npm install` once, then `npm run dev` → http://localhost:5173 (Vite). In dev, press ` (left of 1) for the tuning panel.
- `npm run lint` — ESLint. Errors mean real breakage (an undefined name is usually a missing import); warnings (unused vars etc.) are informational.
- `npm test` — Playwright smoke tests in headless Chromium (pointer lock and fullscreen are blocked by `tests/no-capture.js`; see CLAUDE.md for the testing rules) with software WebGL (no GPU needed), ~1.5 min. Reuses `npm run dev` if it is running.
  - `tests/smoke.spec.js` (desktop): intro, every enemy kind, every view implements the view contract, the tuning panel, gore through the view, melee, grab/throw, dash, flight phases, the flight controller (turn rate halves as speed doubles, acceleration is frame-rate independent), ball/beam/laser, carving and craters, dying → "Try again" → new planet, then the real render loop. Fails on any page or console error.
  - `tests/touch.spec.js` (phone, landscape): touch layout switches on, the jump and punch buttons work.
  - Run both after every change that moves code around.
- `npm run build` → `dist/`.
- `window.__pb` exposes test hooks: `freeze(bool)`, `step(dt)`, `gs` (shared state), `TUNE`, `THREE`, `scene`, `camera`, `P` (player), `enemies`, `buildings`, `pieces`, `cars`, `spawnEnemy`, `spawnJet`, `spawnBoss`, `spawnSquad`, `placeSniper`, `crater`, `carveAll`, `damageEnemy`, `punch`, `strike`, `hurt`, `startGrab`, `throwHeld`, `startDash`, `setBuild`, `flightStats`, `flightPhase`, `toonBlast`, `impactEvents`, `abStart`/`abRelease`, `laserStart`, `ABCD` (special cooldowns), `WAT` (water field), `animHero`, etc. `step()` runs the simulation only; visual-only updaters (`animHero`, `updDust`, `updSparks`, `updDrops`, `updFx`) run in the render loop.
- Hook gotchas: `spawnEnemy('sniper', pos)` crashes (snipers need a building perch — use `placeSniper()`). `spawnEnemy('rival', pos)` works, but only `spawnBoss()` sets up the full boss fight (timers, HUD bar).

## Code layout (`src/`, ES modules; Three.js r187 from npm, pinned, imported only via `src/lib/three.js`)
Section headers inside files still start with `// ----------`.

| File | What's there |
|---|---|
| `main.js` | entry: side-effect imports (hud, input, touch), `step(dt)` (the simulation tick), boot, render loop, `window.__pb` |
| `lib/three.js` | `THREE` for every module, plus the settings that keep the r128 look: colour management off (with `outputColorSpace = LinearSRGBColorSpace` and light intensities × π in `core/renderer.js`) |
| `core/state.js` | **`gs`** (shared mutable state, see below), `P` (player), `keys`, `items`, city frame `C`/`E1`/`E2`, `dirty` |
| `core/util.js` | `V3`/`Q4`, `clamp`, `rnd`, `pick`, `perp`, `orient`, scratch vectors `_v`, `_m`…, `TOUCH`, `$` |
| `core/renderer.js` | renderer, scene, camera, lights, `TOON()` cel material |
| `core/tuning.js` | **`TUNE`**: the gameplay-feel numbers (movement, dash, punches, throws, specials, enemy hit points and damage), with units and comments |
| `core/constants.js` | `R`, `G`, colours, shared geometries/materials, `fxMat`, `mat`, `cmat` |
| `render/look.js` | post shader: cel shading, ink outlines, atmosphere/sky, impact frames; sparks, stars, `renderFrame` |
| `audio/sound.js` | synth: wavetables, noise, filters, compressor, reverb; `sfx(kind,pos,vol)` |
| `audio/wind.js` | looping wind and fire noise that follows flight speed |
| `fx/debris.js` | instanced chunks (`chunk`), smoke puffs (`dust`) |
| `fx/effects.js` | `fxSphere`/`fxRing`/`fxBeam`, converging energy motes |
| `world/mapping.js` | city (u,v) ↔ sphere (`cmap`, `cinv`) |
| `world/buildings.js` | hollow voxel grids, `makeShaped(spec,u,v,yaw,ctx)`, `carve`, `carveAll`, `solidAt`, structural collapse |
| `world/archetypes.js` | building types as data (`ARCH`: size, storeys, shape, facade, details), `SHAPES` (a height per footprint column), `ZONES` (what each district builds), `buildSpec` |
| `world/decor.js` | exterior details (balconies, awnings, signs, rooftop gear) and lazily built interiors (furniture); each item is tied to a cell and dies with it or when `carve` passes through (`dropAnchor`, `killNear`) |
| `world/pieces.js` | falling rigid chunks (`makePiece`, `updPieces`, `pieceImpact`, `fragmentPiece`, `carvePieces`, `pieceAt`) |
| `world/roads.js` | road graph `nodes`/`edges` |
| `world/terrain.js` | height map with `hAt`, `GR(p)` = ground radius, `stamp`, `terrainMeshes`, `terrCand`, `craters`, trees/rocks |
| `enemies/civilians.js` | bystanders (`gs.enemies` entries of type `civilian`): stroll the pavements, flee from `DANGER` zones and the hero, never attack; `updCivilians` spawns them near the hero |
| `views/facades.js`, `views/city-kit.js`, `views/civilian.js`, `views/car.js` | facade atlas materials (ground-floor row + upper-floor row, tinted per building), the merged-geometry kit (`MB`, sign atlas, all balcony/awning/roof/furniture kits), the civilian model, the car models |
| `world/props.js`, `world/cars.js` | instanced clutter (`knockProps`); traffic driving the road graph (`edgeAt`), fleeing `DANGER` zones |
| `world/water.js` | depth field `WAT`, flow sim, water meshes, `splash`, `crater`, `trench`, `cracks` (lasting ground cracks around a cataclysm) |
| `world/landmarks.js` | 10 landmark types `LMDEFS`, `makeStruct` |
| `world/world.js` | `buildWorld` (planet generation; also runs on restart) |
| `hero/player.js` | `updPlayer` (walk/fly/dash/heat re-entry/meteor strike/water), intro flight, `hurt`, death |
| `hero/flight-config.js` | **`FLIGHT_CONFIG`** (base flight stats, handling, boost, body orientation, VFX, impact numbers) and **`PHASE_CONFIG`** (the 5 speed phases: threshold, look, camera shake/pull, destruction, gameplay flags). The one source of truth for flight numbers, with comments |
| `hero/flight-stats.js` | `flightStats`: base stats + modifiers (`addModifier({stat, type:'add'|'mult', value, sourceId})`, `removeModifier`, `setModifiers`), recomputed values in `.v`, emits `statsChanged`. `BUILDS`/`applyBuild` (start, endgame), `syncItemMods(items)` (items → modifiers) |
| `hero/flight-phase.js` | `flightPhase`: `current` (0..4), `progress` toward the next, `intensity` (0..1 overall), `update(speed)` with hysteresis, `phaseEnter`/`phaseExit` events |
| `hero/flight-controller.js` | movement: `flyVelocity` (acceleration = maxSpeed/timeToMaxSpeed, turning limited by `lateralAccel`, frame-rate independent), `flyBoost`, `carryRound`, `altMul` (thin air), `measure` (`P.latAcc`, `P.turn`) |
| `hero/flight.js` | glue: `airAt`, `dashMax`, `updCharges` (boost charges), `updStage` (`P.spdK`, feeds `flightPhase`), `updBank` |
| `hero/flight-impact.js` | flying into things: `makeImpact` describes each hit once (phase, progress, `impactPower`); `flightSmash` (buildings, enemies, cars), `wallBounce`, `flightGround` (crater/blast/meteor/cataclysm), the cataclysm's fire wave (`updShockwaves`), `digTrench`. Hooks: `impactEvents.on('smash' | 'groundSlam')` |
| `hero/combat.js` | punch combo `punch` → `strike` + `lunge` |
| `hero/grab.js` | `startGrab`, `ripGround`, `HOLD`, `throwHeld`, `updThrown`, `throwImpact` |
| `hero/ragdoll.js` | player ragdoll |
| `enemies/enemies.js` | enemy types `EN`, `spawnEnemy`, `damageEnemy`, `damageArea`, enemy weapons (rifles, sniper sight lines, tank shells), `updEnemies` |
| `enemies/spawn.js` | `spawnSquad`, `placeSniper`, `spawnBoss`, spawn timers `updSpawns` |
| `enemies/jets.js` | jet flight (`updJet`), contrails `TRAILS`, engine audio, missiles, `jetShatter`/`jetCrash` |
| `enemies/gore.js` | `gore(e,at,dir,power)` picks which limbs come off and asks the view to `detach` them, then flies them as `GIBS`; blood, `splat` decals |
| `enemies/enemy-ragdolls.js` | enemies launched by charged punches |
| `enemies/rival.js` | the Rival's state machine (hover/ram/charge/beam/repulse/dazed/super punch), its beam (`beamFire`/`updBeam`) and energy ball (`novaStart`) |
| `powers/specials.js` | Q energy ball, E beam (`abStart`/`abRelease`), R eye laser (`laserStart`), cooldowns `ABCD` |
| `powers/items.js` | orbs, heals, `grant` |
| `ui/hud.js` | `hud()`, `toast`, `overlay`, menu buttons, `play`/`resetRun`/`toMenu` |
| `ui/input.js` | mouse/keyboard listeners, shared action handlers (`punchDown`…; Space is `pressSpace` in `hero/player.js`) |
| `ui/touch.js` | touch joystick, look pad, buttons (`acts` map), touch auto-camera |
| `ui/tune-panel.js` | dev-only slider panel for `TUNE` (loaded by `main.js` only under `npm run dev`; edits kept in localStorage, "Copy changes" for pasting back) |
| `ui/flight-debug.js` | dev-only lil-gui flight panel, **F2**: upgrade tier slider (applies `debug:tier` modifiers), every `FLIGHT_CONFIG`/`PHASE_CONFIG` number, an overlay (speed, phase, progress, stats) and a velocity arrow; saved in localStorage `pb.flight`, Reset and Copy buttons |
| `core/events.js` | `emitter()`: a tiny `on`/`emit` used by flight stats, phases and impacts |
| `ui/camera.js`, `ui/title.js` | over-the-shoulder camera; title-screen view |
| `views/index.js` | **the view contract** (read its header) and `createView(type,d)`, the one place that decides which model an enemy gets |
| `views/hero.js` | hero model, `hero.sockets`, `animHero` (animates from `P`), cape, ghosts, punch-range indicator, charge auras |
| `views/flight-aura.js` | the wind streaks and fire around the flying hero, one look per speed phase (`PHASE_CONFIG[i].vfx`, eased by progress); both bend and trail behind turns, and fade out with the air (`airAt`). Also the phase 4 fire streak (`updTrail`) and the sonic boom on every phase-up (`phaseEnter`: vapour cone, rings, flash) |
| `views/flight-pose.js` | the flying body's orientation with quaternions: lean toward the velocity, bank from lateral acceleration, slerped (`placeBody`, `resetBody`) |
| `fx/toon-blast.js` | cartoon explosions (pooled instanced puffs with toon bands and a red ink outline): `toonBlast(c,radius,n,opt)`, `screenFlash(col,peak,dur)`; keeps animating at half speed through hit-stop |
| `views/space-rush.js` | speed in space: star dust that smears into lines, and a light trail |
| `views/soldier.js` | soldier / sniper / heavy soldier / Warden model (`makeHumanoid`): walk cycle, flinch, `kick`, `part`/`detach` for gore |
| `views/tank.js`, `views/jet.js` | tank (`aimBarrel`, `setBeacon`); jet (`thrust`, `JETPTS` breakup points) |
| `views/rival.js` | Rival model; `update(e,dt)` blends its pose from its state machine (`e.st`), pulses the core, swings the cape; `struggle` |
| `views/pieces.js` | falling building pieces: instanced cell meshes following `pc.pos`/`pc.q` |
| `views/fx-models.js` | models for effects and small gameplay objects, with the functions that move, fade and remove them (see Logic vs rendering) |
| `views/car.js`, `views/movers.js`, `views/ground.js` | car meshes (`sync` from `c.pos/c.q`); projectile, pickup and held/thrown meshes (`syncProjView`, `syncOrbView`, `syncHeldView`); the ground mesh following height-map edits (`groundEditBegin/End`, used by `crater()`) |
| `views/parts.js` | shared building blocks: faceted geometry, `rigPart`, `inkHulls` outlines |

## Conventions
- **Shared mutable state lives on `gs`** (`core/state.js`): `gs.state`, `gs.T`, `gs.shake`, `gs.hitstop`, `gs.buildings`, `gs.enemies`, `gs.HOLD`, … ES modules can't assign to an imported variable, so anything reassigned by more than one module must be a `gs` property. Objects that are only mutated (`P`, `keys`, `ABCD`, `WAT`…) are exported directly. A `let` used by one module stays private to it.
- **Load order:** modules should only *define* things at load time. Code that runs at load and calls into other modules can hit a not-yet-initialised import. Boot work goes in `main.js`.
- Modules that only attach listeners must be imported for side effects in `main.js` (`import './ui/input.js'`), not reached by accident.
- **Logic vs rendering (see CLAUDE.md):** game state lives in plain data and views copy it onto meshes. Cars (`c.pos`, `c.q`, `c.rot`), projectiles (`pr.pos`), pickups (`o.pos`), the Rival's charging ball (`e.ballPos`) and the charge orb (`P.ab.pos`, `P.ab.sz`) and whatever the hero holds or throws (`gs.HOLD` / `gs.thrown` records: `pos`, `q`, `sc`; a held car shares `c.pos`/`c.q`; `syncHeldView` in views/movers.js) work this way; the hero model is placed by `placeHero(dt)` (views/hero.js) right after `updPlayer` in `step()`. Gameplay files (`enemies/`, `hero/`, `powers/`) no longer build meshes or materials: effect and small-object models (shots, sniper sight, jet trails, pickups, Rival orb/ball/fist flame/nova, the hero's charge orb, eye lasers and beam, fire cones, splats, grab cracks and torn-out chunks) come from `views/fx-models.js`; gameplay keeps the returned handle, passes it back to that file's functions, and adds/removes with `addModel`/`removeModel`. Falling building pieces keep their rigid-body state as data (`pc.pos`, `pc.q`, cells as `pc.core`/`pc.pid`); `views/pieces.js` builds their instanced cell meshes, hides cut cells and copies the transform after `updPieces`. Torn-off limbs fly as data (`GIBS` records: `pos`, `q`, `sc`; `syncGib` copies them onto the limb). Enemy models are posed from data: gameplay computes `e.modelPos`/`e.modelQ` (position and rotation, ragdoll and knockdown tilt included) and `poseEnemy(e)` copies them onto `m.root`; a held or thrown enemy's record shares those two. Socket positions are read through `socketWorld`/`socketPoint`/`worldPos` (views/fx-models.js). The hero's and the Rival's beams both come from `makeBeamFx` (colours `HEROBEAM`/`RIVALBEAM`); the Rival's beam logic (`beamFire`, `updBeam`) lives in `enemies/rival.js`. Still tangled: the world builders (`world/`) make their own meshes; logic calls effects and sound inline (only worth an event layer if logic should run without rendering). The eye laser starts at the head socket on purpose: it reads through the view contract, and a data origin would detach the beam from the eyes. Vector maths (`V3`, `Q4`, `THREE.Euler`) is currently treated as plain maths in logic, not as a rendering dependency.
- **Views:** gameplay works from the entity (`e.pos`, `e.vel`, `e.st`, `P`) and talks to its model only through the view contract in `src/views/index.js`: `root` (placement), `sockets` (head, chest, fistR, muzzles), `update`, `glow`, `part`/`detach` and a few per-type verbs. ESLint makes reading model internals (`m.legs`, `m.armorM`, `hero.head`…) outside `src/views/` an error. New visual behaviour goes into the view as a method; gameplay calls it where the event happens.
- **Tuning:** a number that changes how the game feels goes in `TUNE` (`core/tuning.js`) and is read where it is used (`TUNE.dash.speed`, never copied into a local at load time), so the panel can change it live. Visual-only numbers (effect sizes, colours) stay in the code.
- **Character size:** `SZ` in `core/constants.js` scales the hero and everyone on foot (models, body offsets, collision, camera). Multiply any new offset from a character's feet by it. Vehicles, props and buildings are world-sized.
- **Space and landing:** Space jumps from the ground and starts flight in the air. Flight only ends on the ground: sinking onto it with C (below stage 2), hitting it hard, or being knocked down (`setDown` in `hero/player.js`).
- **Flight and run upgrades:** speed is the Starborn's weapon. Flight numbers live in `hero/flight-config.js`, not `TUNE`: `FLIGHT_CONFIG` for stats and handling, `PHASE_CONFIG` for what each speed phase looks like and does (read it with `flightPhase.current`; there is no `P.stage` any more). Stats that items or upgrades change go through `flightStats` modifiers (`addModifier({stat:'maxSpeed', type:'mult', value:1.2, sourceId:'boots'})`), never edits to the config; a new run's base stats top out in phase 2, so only upgrades open up 3 and 4. Every hit costs a share of the speed (`TUNE.cost` x the `hitCost` stat). Enemies lead their shots at a flyer, so straight lines get hit and turns dodge (`TUNE.aa`). In phase 1 a building throws him back and keeps a dent (`wallBounce`, `TUNE.impact.bounce`); from phase 2 he goes through (`destruction.passWalls`), from 3 he kills instead of shoving. Phase 4 blows up every building in a cartoon fireball and a steep crash is the cataclysm (crater, a fire wave out to `crash.wave` m, lasting cracks, the camera backing off: `gs.camKick`). The camera's follow is the original one on purpose (the user rejected a rework); only `camera.pull` and the crash zoom-out were added on request. `P.fwd` is where the player looks; `P.face` is where the body points (`updFace` in `hero/player.js`: the flight or run direction, or the aim while fighting). Upgrades earned during a run should multiply `stats` (`core/state.js`, reset by `resetRun`), never edit `TUNE`. `setBuild('start' | 'endgame')` swaps in a whole set to test balance; the tuning panel has buttons for it.
- **Moving code between files:** use `node tools/relink.cjs . src/main.js moves.json` (see the header of that file; it keeps package imports such as `three` where they are). It moves whole statements and recomputes every file's imports/exports from scope analysis, so nothing is guessed from names. Then `npm run lint && npm test`.

- Not in `TUNE` yet: the Rival's attack damage and timings (`enemies/rival.js`), knockback strengths, gravity `G`, item bonuses. Move them in when you start tuning them.

- **Visual checks:** `node tools/snap.cjs shoot <dir>` renders five fixed scenes deterministically (seeded random, fake clock, headless) from the running dev server; `node tools/snap.cjs diff <dirA> <dirB>` compares two sets and writes diff images. Shoot before and after a rendering change (the GLTF swap, shader edits) to see what moved. The charge and sky scenes can differ by about 1–2.5% of pixels between two runs of the same code (glow and particle noise); to rule out a real change there, shoot the same code twice and compare.
- **Three.js upgrade (r128 → r187):** checked with snap: colours and lighting match (mean shift 1–4/255). One known difference: water over a freshly made crater shows as blue water in r187 where r128 showed nothing (the water simulation is identical; only the rendering differs). Look at it in play; r187 is probably the correct one. The JS bundle is now ~980 kB (Three.js included instead of the CDN).
- `tests/touch.spec.js` failed once in 5 runs at "jump button presses jump" (the tap did not register); not reproduced since.

## Cities (how they are made)
- **Planet and cities:** `R=188`. Metro is 4x4 blocks (`BIGC` in `world/world.js`), the three towns 3x3 (`TOWNC`). Blocks get a zone (`zoneOf`): downtown core, shops and entertainment around it, one civic block, homes in the corners; the ring between the grid and the ring road has an industrial sector and shops, schools, hospitals, gas stations; houses in the suburbs. `ZONES` in `archetypes.js` lists the weighted building types per zone.
- **A building** is a spec from `buildSpec`: `hm` = storeys per footprint column (podium + tower, L, stepped, twin...). `makeShaped` turns it into the usual hollow cell grid (`b.occ`, slabs every `FLOOR` rows) with a facade material from `views/facades.js` (two-row atlas: the shader picks the ground-floor tile for storey 0), then `dress()` adds the details as one merged mesh `b.dec`. Keep the cell budget (about 200 to 300k cells in total): `cells` in each archetype is its cap.
- **Details and interiors** are items in a merged vertex-coloured mesh (`MB` in `views/city-kit.js`); an item owns a vertex range that is collapsed to hide it. Furniture (`b.int`) is built the first time a building takes damage (`ensureInterior` from `removeCell`). To add a kit: write it in `city-kit.js`, add it to `KITS` and `KITR` (centre and radius for blasts), use it from a recipe in `archetypes.js` (`sp`) or `decor.js`.
- **Civilians** use `TUNE.enemy.civilian`; any hit or kill adds a `DANGER` zone, which also makes cars and civilians flee. **Cars** are `KINDS` in `views/car.js` (front is -z).
- Visual check of a single building type or street: see `tools/snap.cjs` for the deterministic render; buildings expose `b.arch`, `b.front` (street face 0..3), `b.dec.items`.

## History of the split
Done in commits: git + Vite → ESLint + smoke test → step 0 (module + `gs`) → step 1 core → step 2 world → step 3 hero/enemies → step 4 powers/UI/`main.js` → views (phase 1: builders into `src/views/`; phase 2: the contract) → tuning file → Three.js r187. Code was moved verbatim and pose code moved into views unchanged (no gameplay changes).

## Next steps
1. GLTF assets via a preloaded asset manifest (url, scale, rotation fix-up — current models face −Z, glTF faces +Z — bone→socket map, clip→action map), with the toon material swapped in. A GLTF view implements the same contract: `update` maps `e.st`/speed to animation clips, `part`/`detach` hide a limb on the skinned mesh and return a pre-cut limb mesh, and the jet needs its own breakup points instead of `JETPTS`.

## Cities, second pass (interiors, people, buses)
- Lots are filled recursively (`fillLot` in world.js): a building in one corner, then the leftover strips; anything too small becomes a park (green, trees, benches). Midtown ring zone added between downtown and the rest.
- `world/rooms.js` (pure logic) cuts each storey into rooms and furnishes them per building type (apartment units: kitchen/living/bedrooms/bath; bank: lobby, teller line, offices, vault; hotels/hospitals/schools: corridor with rooms; theatres, churches, shops, restaurants, offices ...). `decor.js` `floorPlan(b,s)` caches the plan per storey; `ensureInterior` turns it into furniture plus `pwall` partition segments (made at the first hit on a building).
- Furniture and partitions break into more, bigger chunks that fly with the blow (`killItem`).
- Civilians: also stand indoors (`peekSpot`, plan "spots") and wait at bus stops (`gs.busStops`); up to 56 outside and 30 inside.
- Vehicles: 8 city buses (`makeCar('bus')`) stop at bus stops; every car/bus has people inside (transparent glass mesh, `occ` count; a burst of red chunks when it explodes).
- Intersections have zebra crossings, stop lines and traffic lights (`tlight` prop).
- Smoke test: `window.__open()` teleports to flat open ground before the flight steps; the smash test prefers plain box buildings. It is still occasionally flaky (about 1 run in 6) in the dash/aim checks.
