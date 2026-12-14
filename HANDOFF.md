# Planet breaker — handoff notes

Anime-styled 3D browser game: a superhero on a small spherical planet (radius R=150) with destructible voxel buildings, soldiers, tanks, jets and a boss ("the Rival").

## Files
- `index.html` — page, HUD markup and CSS, menu/overlay, touch buttons. Loads Three.js r128 from cdnjs, then `game.js`.
- `game.js` — the whole game (~2,300 lines, plain ES5-ish JS, one block scope, no build step).

## Running and testing
- Must be served over http (any static server). Opening the file directly mostly works too.
- `window.__pb` exposes test hooks: `freeze(bool)`, `step(dt)`, `spectate(pos,target,up)`, `P` (player), `enemies`, `buildings`, `pieces`, `cars`, `spawnEnemy`, `spawnJet`, `crater`, `carveAll`, `damageEnemy`, `punch`, `strike`, `laserStart`, `ABCD` (special cooldowns), `WAT` (water field), `animHero`, etc.
- Testing so far was done headless with Playwright + SwiftShader: load page, click `#ovB` (start), `__pb.freeze(true)`, step the sim manually, screenshot. Note `step()` runs the simulation only; visual-only updaters (`animHero`, `updDust`, `updSparks`, `updDrops`, `updFx`) run in the render loop.

## Map of game.js (section headers in the file start with `// ----------`)
| Section | What's there |
|---|---|
| helpers, renderer, constants | V3 helpers, `clamp`, `rnd`, `pick`, shared geometries/materials, `TOON()` cel material |
| look | post-process shader: cel shading, ink outlines, atmosphere/sky (sky composited behind effects using alpha), impact frames |
| debris / smoke | instanced chunks (`chunk`), smoke puffs (`dust`) |
| sound | synth: wavetables, noise buffers, filters, compressor, reverb; `sfx(kind,pos,vol)`; per-kind rate limits `SFXT` |
| buildings | hollow voxel grids (`makeBuilding`, `makeStruct` for landmarks), `carve`, `carveAll`, `solidAt`, structural collapse |
| falling pieces | rigid chunks with rotation (`makePiece`, `makeFragPiece`, `fragFromPts`, `updPieces`, `pieceImpact`, `fragmentPiece`, `carvePieces`, `pieceAt`) |
| roads / terrain | road graph `nodes`/`edges` (`edgeAt`), height map `HMAP` (720×360) with `hAt`, `GR(p)` = ground radius, `stamp`, `crater` |
| props / cars | instanced clutter (`knockProps`); cars drive the road graph, flee `DANGER` zones, avoid wrecked road (`roadBad`) |
| hero model / cape / auras | humanoid builder (`makeHumanoid`, parts: head, torso, arms, legs), verlet cape, charge auras |
| player | `updPlayer` (walk/fly/dash/heat re-entry/meteor strike/water wading & floating), combo `punch` → `strike` + `lunge`, `hurt`, `ragdoll` |
| grab & throw | `startGrab`, `ripGround`, `HOLD`, `throwHeld`, `updThrown`, `throwImpact` |
| enemies | soldiers/snipers/heavy soldiers, tanks (`armor`, artillery), jets (`updJet` flight model, `jetShatter`, `jetCrash`, contrails `TRAILS`, engine audio `updJetAudio`) |
| gore | `gore(e,at,dir,power)` detaches head/arms/legs as `GIBS`, blood `drop`s, `splat` decals |
| Rival | state machine (hover/ram/charge/beam/repulse/dazed/super punch), `rivalKnock`, `startDaze` |
| water | depth field `WAT` on the height-map grid, flow sim `wStep`, tiled water meshes `wBuild`, `splash`, `wake`, `waterBlast` |
| specials | Q energy ball, E beam (`abStart`/`abRelease`), R eye laser (`laserStart`/`updLaser`), 12 s cooldowns in `ABCD` |
| world / landmarks | `buildWorld` (planet generation per level), 10 landmark types `LMDEFS` (5 per map) |
| HUD / touch | `hud()`, overlays, touch joystick + buttons (`acts` map) |

## Suggested refactor order
1. Put in git, run under Vite unchanged, confirm it plays the same.
2. Split `game.js` into ES modules along the sections above (shared state module for `P`, `enemies`, `buildings`, `world`, `scene`, `camera`, `T`, `state`). Test after each move, commit each step.
3. Separately, upgrade Three.js r128 → current via npm (colour management / lighting changes; `TOON`, post shader and InstancedMesh colours need checking).
4. Then add GLTF assets. Note: gore and jet breakup depend on procedural model parts (`m.head`, `m.arms`, `m.legs[i].th`, `JETPTS` voxel points), so imported models need named parts mapped to those.
