import {THREE} from '../lib/three.js';
import GUI from 'lil-gui';
import {P,gs} from '../core/state.js';
import {scene} from '../core/renderer.js';
import {FLIGHT_CONFIG,PHASE_CONFIG} from '../hero/flight-config.js';
import {flightStats} from '../hero/flight-stats.js';
import {flightPhase} from '../hero/flight-phase.js';
// ---------- dev-only flight debug: press F2 to show or hide it. Loaded only by `npm run dev` (see main.js).
// A lil-gui panel for FLIGHT_CONFIG, the FlightStats base values and PHASE_CONFIG, an upgrade tier slider
// (applies modifiers from source 'debug:tier'), an overlay with speed, phase, progress, turn radius and the
// active modifiers, and an arrow showing the velocity. Edits apply at once and are kept in this browser until
// "Reset"; "Copy changes" puts them on the clipboard, ready to paste into src/hero/flight-config.js.

const KEY='pb.flight';
const SRC={config:FLIGHT_CONFIG,phases:PHASE_CONFIG};
const DEF=JSON.parse(JSON.stringify(SRC));
// numbers, booleans and strings under an object, as [path, value]; skips nested objects of FLIGHT_CONFIG (base has its own entry)
const leaves=(o,pre=[])=>Object.entries(o).flatMap(([k,v])=>v&&typeof v==='object'?leaves(v,[...pre,k]):[[[...pre,k],v]]);
const getP=(o,p)=>p.reduce((a,k)=>a==null?a:a[k],o);
const setP=(o,p,v)=>{const t=getP(o,p.slice(0,-1));if(t&&typeof t==='object')t[p[p.length-1]]=v};
const changed=()=>leaves(DEF).filter(([p,v])=>getP(SRC,p)!==v).map(([p])=>[p.join('.'),getP(SRC,p)]);
const save=()=>localStorage.setItem(KEY,JSON.stringify({...Object.fromEntries(changed()),tier:state.tier}));
const state={tier:0,arrow:true,overlay:true};

// edits saved earlier in this browser
try{const saved=JSON.parse(localStorage.getItem(KEY)||'{}');
 for(const [k,v] of Object.entries(saved)){if(k==='tier'){state.tier=v;continue}const p=k.split('.');if(typeof getP(DEF,p)===typeof v)setP(SRC,p,v)}}catch{/* bad JSON */}
flightStats.recompute();

// upgrade tier: what a stack of flight items might do, to feel how the phases scale. Tier 5 reaches phase 4.
function applyTier(t){state.tier=t;flightStats.setModifiers('debug:tier',t>0?[
 {stat:'maxSpeed',type:'mult',value:1+.14*t},{stat:'boostSpeed',type:'mult',value:1+.14*t},
 {stat:'lateralAccel',type:'mult',value:1+.08*t},{stat:'impactPower',type:'mult',value:1+.1*t}]:[]);
 const o=JSON.parse(localStorage.getItem(KEY)||'{}');o.tier=t;localStorage.setItem(KEY,JSON.stringify(o))}
applyTier(state.tier);

// ---------- the panel
const gui=new GUI({title:'Flight (F2)',width:300});gui.domElement.style.zIndex='1001';gui.hide();
for(const t of ['mousedown','mouseup','wheel','pointerdown','keydown','keyup'])gui.domElement.addEventListener(t,e=>e.stopPropagation());
const RANGE={maxSpeed:[10,200,1],boostSpeed:[10,250,1],timeToMaxSpeed:[.3,15,.1],boostRampTime:[.05,3,.05],lateralAccel:[5,400,1],
 boostDuration:[0,5,.05],boostCharges:[0,8,1],boostRecharge:[.2,10,.1],impactPower:[.1,5,.05],hitCost:[0,2,.05],
 hysteresis:[0,.4,.01],phase4Span:[.05,1,.01],threshold:[0,250,1],radius:[0,12,.1],dmg:[0,1500,5],shake:[0,.5,.01]};
const gen=v=>[0,Math.max(1,Math.abs(v)*3),Math.abs(v)>=10?1:.01];
function addNum(f,obj,k,onCh){const [a,b,s]=RANGE[k]||gen(obj[k]);return f.add(obj,k,a,b,s).onChange(onCh)}
const top=gui.addFolder('Upgrades');
top.add(state,'tier',0,5,1).name('upgrade tier').onChange(applyTier);
top.add(state,'overlay').name('overlay');top.add(state,'arrow').name('velocity arrow');
const fb=gui.addFolder('FlightStats base');
for(const k in FLIGHT_CONFIG.base)addNum(fb,FLIGHT_CONFIG.base,k,()=>flightStats.recompute());
const fc=gui.addFolder('FLIGHT_CONFIG');
for(const k in FLIGHT_CONFIG)if(typeof FLIGHT_CONFIG[k]==='number')addNum(fc,FLIGHT_CONFIG,k);
for(const sec of ['handling','boost','orient','vfx','impact']){const f=fc.addFolder(sec);for(const k in FLIGHT_CONFIG[sec])addNum(f,FLIGHT_CONFIG[sec],k)}
const fp=gui.addFolder('Phases');fp.close();
PHASE_CONFIG.forEach((ph,i)=>{const f=fp.addFolder('Phase '+i);f.close();
 if(i>0)addNum(f,ph,'threshold');
 const d=f.addFolder('destruction');d.close();
 for(const k in ph.destruction){const v=ph.destruction[k];if(typeof v==='number')addNum(d,ph.destruction,k);else if(typeof v==='boolean')d.add(ph.destruction,k);
  else if(k==='ground')d.add(ph.destruction,k,['none','crater','blast','meteor','cataclysm']);else if(v&&typeof v==='object')for(const j in v){if(typeof v[j]==='number')addNum(d,v,j).name(k+' '+j);else if(v[j]&&typeof v[j]==='object')for(const q in v[j])addNum(d,v[j],q).name(k+' '+j+' '+q)}}
 const c=f.addFolder('camera');c.close();for(const k in ph.camera)addNum(c,ph.camera,k);
 const g=f.addFolder('gameplay');g.close();for(const k in ph.gameplay)g.add(ph.gameplay,k);
 const x=f.addFolder('vfx');x.close();for(const k in ph.vfx)addNum(x,ph.vfx,k)});
gui.onChange(save);
gui.add({reset(){const deep=(t,s)=>{for(const k in s){if(s[k]&&typeof s[k]==='object'&&t[k])deep(t[k],s[k]);else t[k]=s[k]}};deep(SRC,DEF);
  localStorage.removeItem(KEY);applyTier(0);flightStats.recompute();gui.controllersRecursive().forEach(c=>c.updateDisplay())}},'reset').name('Reset to flight-config.js');
gui.add({copy(){const t=changed().map(([k,v])=>`${k}: ${JSON.stringify(v)}`).join('\n')||'(no changes)';navigator.clipboard?.writeText(t);console.log(t)}},'copy').name('Copy changes');

// ---------- the overlay
const css=document.createElement('style');css.textContent=`
#flightDbg{position:fixed;left:8px;bottom:8px;z-index:1000;display:none;min-width:250px;pointer-events:none;
 background:rgba(10,8,18,.82);color:#e8e4f0;font:12px/1.35 ui-monospace,Consolas,monospace;border:1px solid #4a3e66;border-radius:6px;padding:7px 9px;white-space:pre}
#flightDbg.on{display:block}
#flightDbg .bar{display:inline-block;width:120px;height:7px;background:#2a2340;vertical-align:middle;border-radius:3px;overflow:hidden}
#flightDbg .bar i{display:block;height:100%;background:linear-gradient(90deg,#8fd3ff,#ffb347,#ff5533)}
#flightDbg b{color:#ffd98a;font-weight:600}`;
document.head.appendChild(css);
const ov=document.createElement('div');ov.id='flightDbg';document.body.appendChild(ov);

// ---------- the velocity arrow (debug view only)
const arrow=new THREE.ArrowHelper(new THREE.Vector3(0,1,0),new THREE.Vector3(),1,0x33ffcc,1.2,.6);
arrow.visible=false;arrow.renderOrder=999;arrow.traverse(o=>{if(o.material){o.material.depthTest=false;o.material.transparent=true}});scene.add(arrow);

// measured sideways acceleration in the horizontal plane, for the turn radius
const _v0=new THREE.Vector3(),_a=new THREE.Vector3(),_up=new THREE.Vector3(),_side=new THREE.Vector3(),_d=new THREE.Vector3();
let on=false,last=performance.now(),aLat=0,have=false;
function frame(){requestAnimationFrame(frame);const now=performance.now(),dt=Math.min(.1,(now-last)/1000);last=now;
 arrow.visible=on&&state.arrow&&P.fly;ov.classList.toggle('on',on&&state.overlay);
 if(!on)return;
 const sp=P.vel.length();
 if(have&&dt>0&&gs.state==='play'){_a.subVectors(P.vel,_v0).divideScalar(dt);_up.copy(P.pos).normalize();_d.copy(P.vel).addScaledVector(_up,-P.vel.dot(_up));
  if(_d.lengthSq()>1){_side.crossVectors(_up,_d.normalize());const lat=Math.abs(_a.dot(_side));aLat+=(lat-aLat)*(1-Math.exp(-8*dt))}}
 _v0.copy(P.vel);have=true;
 if(arrow.visible&&sp>.5){arrow.position.copy(P.pos);arrow.setDirection(_d.copy(P.vel).divideScalar(sp));arrow.setLength(2+sp*.12,1.2,.6)}
 const S=flightStats.v,ph=flightPhase.current,pr=flightPhase.progress,hs=sp*sp;
 const r=aLat>.5?hs/aLat:Infinity,rTheo=hs/Math.max(.01,S.lateralAccel);
 const mods=flightStats.mods.map(m=>`  ${m.sourceId.padEnd(12)} ${m.stat} ${m.type==='add'?(m.value>=0?'+':'')+m.value:'x'+(+m.value.toFixed(3))}`).join('\n')||'  (none)';
 ov.innerHTML=`<b>speed</b> ${sp.toFixed(1)} m/s   phase speed ${flightPhase.speed.toFixed(1)}\n`+
  `<b>phase</b> ${ph}  <span class="bar"><i style="width:${(pr*100).toFixed(0)}%"></i></span> ${(pr*100).toFixed(0)}%\n`+
  `<b>turn</b> radius ${r===Infinity?'∞ (straight)':r.toFixed(1)+' m'}   side accel ${aLat.toFixed(1)}\n`+
  `     radius at full grip ${rTheo.toFixed(1)} m\n`+
  `<b>stats</b> max ${S.maxSpeed.toFixed(1)}  boost ${S.boostSpeed.toFixed(1)}  grip ${S.lateralAccel.toFixed(0)}\n`+
  `      impact x${S.impactPower.toFixed(2)}  charges ${Math.round(S.boostCharges)}  hit cost x${S.hitCost.toFixed(2)}\n`+
  `<b>modifiers</b>\n${mods}`}
requestAnimationFrame(frame);

addEventListener('keydown',e=>{if(e.code!=='F2'||e.repeat)return;e.preventDefault();on=!on;if(on)gui.show();else gui.hide()});
