import {makeCivilian} from './civilian.js';
import {makeJetModel} from './jet.js';
import {makeRivalModel} from './rival.js';
import {makeHumanoid} from './soldier.js';
import {makeTankModel} from './tank.js';
// ---------- views: everything that decides how a character or vehicle LOOKS lives in src/views/.
// Gameplay (movement, AI, collisions, damage, hitboxes) never touches a model's internals; it only uses
// the contract below. To swap the procedural models for GLTF assets, write new factories that return
// objects with the same contract and change createView() (and the hero in views/hero.js). Physics,
// speeds, hit ranges and AI stay as they are, because they work from the entity (e.pos, e.vel, e.st, P),
// never from the mesh.
//
// The contract (every view):
//   root                 THREE.Object3D. Gameplay positions and orients it every frame (feet at the origin,
//                        "up" along local +Y, facing local -Z today; an imported model can be wrapped in a
//                        group to match).
//   sockets              attachment points gameplay may read world positions from:
//                          head, chest, fistR   (humanoids)   muzzles[]   (anything that shoots)
//   humanoid             true if it has limbs (it can be gibbed / dismembered)
//   update(e, dt, sp)    called once per frame at the point the entity's update used to pose it; animates
//                        from the entity's state: e.st / e.t (Rival state machine), e.vel, e.flash (hit
//                        flash), e.stag (stagger); sp = soldier movement speed 0..1.2
//   glow(r, g=r, b=g)    emissive glow, 0..1 (hit flash, charge-up, grabbed)
// Per-type verbs (called by gameplay at the moment they happen):
//   soldier  kick(T)                 dangling from the hero's hand
//            part(name) detach(name, world)   gore: 'head' 'armL' 'armR' 'legL' 'legR' 'torso';
//                                    detach moves the part into `world` keeping its world transform and
//                                    returns it (or null if it is already off). A GLTF view would hide the
//                                    limb on the skinned mesh and return a pre-cut limb mesh instead.
//   tank     aimBarrel(pitch)  setBeacon(on)  kick(T) (no-op)
//   jet      thrust(speed)  kick(T) (no-op); JETPTS in views/jet.js are the voxel points the airframe
//            breaks into when shot down
//   Rival    struggle(T)               held in the hero's hand
//   hero     (views/hero.js) animHero(dt) and the cape animate from P every frame; sockets as above
//
// ESLint enforces the boundary: outside src/views/, reading model internals such as m.legs, m.arms,
// m.torso, m.armorM, hero.head is an error (see eslint.config.js).

function createView(type,d){
 return type==='rival'?makeRivalModel():type==='armor'?makeTankModel():type==='jet'?makeJetModel():type==='civilian'?makeCivilian(d):makeHumanoid(d,type)}
export {createView};
