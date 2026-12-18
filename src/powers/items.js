import {sfx} from '../audio/sound.js';
import {syncItemMods} from '../hero/flight-stats.js';
import {ITEMS,SZ} from '../core/constants.js';
import {P,gs,items} from '../core/state.js';
import {pick} from '../core/util.js';
import {renderItems,toast} from '../ui/hud.js';
import {makeHealModel,makeOrbModel} from '../views/fx-models.js';
import {dropView,syncOrbView} from '../views/movers.js';
import {GR} from '../world/terrain.js';
// ---------- items
function spawnOrb(pos){const it=pick(ITEMS),m=makeOrbModel(it.col,pos);
 gs.orbs.push({m,pos:pos.clone(),it,base:pos.clone(),up:pos.clone().normalize()})}
function spawnHeal(pos){const g=makeHealModel(pos);gs.orbs.push({m:g,pos:pos.clone(),heal:true,base:pos.clone(),up:pos.clone().normalize()})}
function maybeHeal(pos){if(Math.random()<.05)spawnHeal(pos.clone().setLength(Math.max(GR(pos)+1.2,pos.length())))}
function grant(it){items[it.k]++;syncItemMods(items);sfx('pickup');if(it.k==='hide'){P.max+=25;P.hp+=25}renderItems();toast(it.name,it.desc)}
function updOrbs(dt){const hd=P.pos.clone().addScaledVector(P.pos.clone().normalize(),1.1*SZ);
 for(const o of gs.orbs){o.pos.copy(o.base).addScaledVector(o.up,Math.sin(gs.T*3)*.3);syncOrbView(o,dt);if(o.pos.distanceTo(hd)<2.4){o.got=true;dropView(o);if(o.heal){P.hp=Math.min(P.max,P.hp+25);sfx('pickup');toast('+25 health','')}else grant(o.it)}}
 gs.orbs=gs.orbs.filter(o=>!o.got)}
export {grant,maybeHeal,spawnOrb,updOrbs};
