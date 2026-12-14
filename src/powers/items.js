import {sfx} from '../audio/sound.js';
import {BOXG,ITEMS,ORBG,SPH,fxMat} from '../core/constants.js';
import {TOON} from '../core/renderer.js';
import {P,gs,items} from '../core/state.js';
import {pick} from '../core/util.js';
import {THREE} from '../lib/three.js';
import {renderItems,toast} from '../ui/hud.js';
import {dropView,syncOrbView} from '../views/movers.js';
import {GR} from '../world/terrain.js';
// ---------- items
function spawnOrb(pos){const it=pick(ITEMS),m=new THREE.Mesh(ORBG,TOON({color:it.col,emissive:it.col,emissiveIntensity:.7,flatShading:true}));
 m.position.copy(pos);gs.world.add(m);gs.orbs.push({m,pos:pos.clone(),it,base:pos.clone(),up:pos.clone().normalize()})}
function spawnHeal(pos){const g=new THREE.Group(),m=TOON({color:0xff4d6d,emissive:0xff2050,emissiveIntensity:.8});for(const[sx,sy]of[[.9,.3],[.3,.9]]){const b=new THREE.Mesh(BOXG,m);b.scale.set(sx,sy,.3);g.add(b)}
 const gl=new THREE.Mesh(SPH,fxMat(0xff6a88,.35));gl.scale.setScalar(.8);g.add(gl);g.position.copy(pos);gs.world.add(g);gs.orbs.push({m:g,pos:pos.clone(),heal:true,base:pos.clone(),up:pos.clone().normalize()})}
function maybeHeal(pos){if(Math.random()<.05)spawnHeal(pos.clone().setLength(Math.max(GR(pos)+1.2,pos.length())))}
function grant(it){items[it.k]++;sfx('pickup');if(it.k==='hide'){P.max+=25;P.hp+=25}renderItems();toast(it.name,it.desc)}
function updOrbs(dt){const hd=P.pos.clone().addScaledVector(P.pos.clone().normalize(),1.1);
 for(const o of gs.orbs){o.pos.copy(o.base).addScaledVector(o.up,Math.sin(gs.T*3)*.3);syncOrbView(o,dt);if(o.pos.distanceTo(hd)<2.4){o.got=true;dropView(o);if(o.heal){P.hp=Math.min(P.max,P.hp+25);sfx('pickup');toast('+25 health','')}else grant(o.it)}}
 gs.orbs=gs.orbs.filter(o=>!o.got)}
export {grant,maybeHeal,spawnOrb,updOrbs};
