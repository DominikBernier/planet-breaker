import {emitter} from '../core/events.js';
import {FLIGHT_CONFIG} from './flight-config.js';
// ---------- upgradeable flight stats. Items (later) call addModifier / removeModifier; flight code reads flightStats.v.
// final value = (base + sum of 'add' modifiers) x product of 'mult' modifiers. Recomputed only when something changes,
// then 'statsChanged' is emitted with the new values.
class FlightStats{
 constructor(base){this.base=base;this.mods=[];this.v={};this.ev=emitter();this.recompute()}
 // {stat, type:'add'|'mult', value, sourceId}. One source may add several modifiers; removeModifier drops them all.
 addModifier(m){if(!(m.stat in this.base))throw new Error('unknown flight stat: '+m.stat);if(m.type!=='add'&&m.type!=='mult')throw new Error('modifier type must be add or mult');
  this.mods.push({stat:m.stat,type:m.type,value:m.value,sourceId:m.sourceId});this.recompute()}
 removeModifier(sourceId){const n=this.mods.length;this.mods=this.mods.filter(m=>m.sourceId!==sourceId);if(this.mods.length!==n)this.recompute()}
 // replace everything one source gives in a single recompute
 setModifiers(sourceId,list){this.mods=this.mods.filter(m=>m.sourceId!==sourceId);for(const m of list)this.mods.push({...m,sourceId});this.recompute()}
 hasSource(sourceId){return this.mods.some(m=>m.sourceId===sourceId)}
 // call after editing base values directly (the debug panel does)
 recompute(){for(const k in this.base){let a=this.base[k],m=1;for(const x of this.mods)if(x.stat===k){if(x.type==='add')a+=x.value;else m*=x.value}this.v[k]=a*m}
  this.ev.emit('statsChanged',this.v)}
 on(e,f){return this.ev.on(e,f)}}
const flightStats=new FlightStats(FLIGHT_CONFIG.base);

// test builds (dev panel, smoke test): a new run, and one that stacked flight upgrades. Same numbers as before the rework.
const BUILDS={start:[],endgame:[
 {stat:'maxSpeed',type:'mult',value:1.7},{stat:'boostSpeed',type:'mult',value:1.7},{stat:'impactPower',type:'mult',value:1.2},
 {stat:'hitCost',type:'mult',value:.15},{stat:'boostCharges',type:'add',value:2},{stat:'boostRecharge',type:'mult',value:1/1.5}]};
function applyBuild(k){flightStats.setModifiers('build',BUILDS[k]||[])}
// the items that exist today: Boots add 5% top speed each
function syncItemMods(items){flightStats.setModifiers('item:boots',items.boots?[{stat:'maxSpeed',type:'mult',value:1+.05*items.boots}]:[])}
export {BUILDS,FlightStats,applyBuild,flightStats,syncItemMods};
