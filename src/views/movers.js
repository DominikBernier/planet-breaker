import {gs} from '../core/state.js';
// ---------- views for small moving things whose state is data elsewhere: projectiles (gs.projs) and
// pickups (gs.orbs), and what the hero holds or throws (gs.HOLD, gs.thrown: pos, q). Logic moves .pos; these copy it onto the mesh and add the purely visual motion.
function syncProjView(pr,dt){const m=pr.m;m.position.copy(pr.pos);
 if(pr.kind==='e'||pr.kind==='pe')m.rotation.y+=dt*6;          // energy balls spin
 else if(pr.kind==='missile')m.lookAt(pr.pos.clone().add(pr.v))} // missiles point where they fly
function syncOrbView(o,dt){o.m.position.copy(o.pos);o.m.rotation.y+=dt*2}
function dropView(o){gs.world.remove(o.m)}
function syncHeldView(h){h.obj.position.copy(h.pos);h.obj.quaternion.copy(h.q)}
// moves a model that has no data of its own to follow (a tank shaking while the hero strains to lift it)
function moveModel(root,pos){root.position.copy(pos)}
export {dropView,moveModel,syncHeldView,syncOrbView,syncProjView};
