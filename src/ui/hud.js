import {ac} from '../audio/sound.js';
import {syncItemMods} from '../hero/flight-stats.js';
import {GOAL,ITEMS,SZ} from '../core/constants.js';
import {camera,renderer} from '../core/renderer.js';
import {P,gs,items,setBuild} from '../core/state.js';
import {dashMax} from '../hero/flight.js';
import {$,TOUCH,clamp} from '../core/util.js';
import {SHW,SNIPED,sightLine} from '../enemies/enemies.js';
import {spawnBoss} from '../enemies/spawn.js';
import {grabRad} from '../hero/grab.js';
import {ABCD} from '../powers/specials.js';
import {menuView} from './title.js';
import {joy} from './touch.js';
import {camDir,curRad,inRange,punchPoint,ret,retDisc} from '../views/hero.js';
import {LMGOAL} from '../world/buildings.js';
import {cityName} from '../world/landmarks.js';
import {buildWorld,cities} from '../world/world.js';
// ---------- HUD and flow
function updateObj(){$('lv').textContent='Planet 1 · '+(cities.length?cityName():'Metro');$('obj').textContent=gs.bossDone?'City razed. Free play':gs.boss?'Defeat the Rival':`Buildings ${Math.min(gs.destroyed,GOAL)} / ${GOAL}  ·  Landmarks ${gs.lmDown} / ${Math.min(LMGOAL,gs.LMS.length)}`}
function renderItems(){$('items').innerHTML=ITEMS.filter(i=>items[i.k]).map(i=>`<span class="chip" style="--c:#${i.col.toString(16).padStart(6,'0')}"><b></b>${i.name}<em>×${items[i.k]}</em></span>`).join('')}
function toast(t,d){const el=$('toast');el.innerHTML='';const s=document.createElement('strong');s.textContent=t;el.append(s,d);el.classList.add('on');gs.toastT=2.4}
const OVP0=document.getElementById('ovP').textContent;
function overlay(t,p,b,alt){$('ovB4').hidden=t!=='Paused'&&t!=='Run over'&&t!=='City razed';document.body.classList.remove('playing');gs.lmb=false;joy.x=joy.y=0;$('ovT').textContent=t;$('ovP').textContent=p;$('ovB').textContent=b;$('ovB2').hidden=!alt;$('ovB3').hidden=t!=='Planet breaker'&&t!=='Run over'&&t!=='City razed';$('ovB5').hidden=t!=='Planet breaker';$('keys').hidden=$('note').hidden=t!=='Planet breaker';$('ov').style.display='flex'}
function lock(){if(gs.noLock)return;try{const r=renderer.domElement.requestPointerLock();if(r&&r.catch)r.catch(()=>{gs.noLock=true})}catch(e){gs.noLock=true}}
function resetRun(){for(const k in items)items[k]=0;syncItemMods(items);setBuild(gs.build);P.charges=dashMax();P.chargeT=0;P.max=150;P.hp=150;renderItems();buildWorld()}
function toMenu(){$('death').classList.remove('on');if(document.exitPointerLock)document.exitPointerLock();resetRun();gs.rags=[];P.rag=0;P.intro=null;P.knockT=0;P.dashT=0;P.vel.set(0,0,0);gs.capeReady=false;gs.menuK=1;gs.state='start';
 overlay('Planet breaker',OVP0,'Play',false);$('ov').classList.add('menu')}
function play(){ac();$('death').classList.remove('on');if(gs.state==='start'){const v=menuView();P.pos.copy(v.hp);P.fly=true;P.vel.set(0,0,0);P.fwd.copy(v.hf);P.intro={t:0,hx:0};gs.pitch=-.4}gs.state='play';$('ov').classList.remove('menu');$('ov').style.display='none';document.body.classList.add('playing');lock()}
// from the main menu a run starts with the normal build; Max flight starts fully upgraded (the endgame build, which
// reaches phase 4) and keeps it through deaths and new runs until the next run started from the menu
const fromMenuWith=k=>{if(gs.state==='start'&&gs.build!==k){setBuild(k);P.charges=dashMax()}};
$('ovB').onclick=()=>{fromMenuWith('start');if(gs.state==='dead')resetRun();play()};
$('ovB5').onclick=()=>{fromMenuWith('endgame');play()};
$('ovB2').onclick=()=>{resetRun();play()};
$('ovB4').onclick=()=>toMenu();
$('ovB3').onclick=()=>{fromMenuWith('start');const fromMenu=gs.state==='start';if(!fromMenu)resetRun();play();if(fromMenu)P.introBoss=true;else setTimeout(()=>{if(!gs.boss&&!gs.bossDone)spawnBoss()},50)};
// dash charges: one pip each, the next one filling up
function dashPips(){const w=$('stw'),n=dashMax();while(w.children.length<n)w.appendChild(document.createElement('i'));while(w.children.length>n)w.lastChild.remove();
 for(let i=0;i<n;i++)w.children[i].style.setProperty('--f',i<P.charges?1:i===P.charges?(P.chargeT*.999).toFixed(3):0);w.classList.toggle('low',P.charges<1);
 // spent: that pip flashes; pressed with none left: the bar shakes red
 const id=P.dashId||0;if(id!==pipId){pipId=id;const el=w.children[P.charges];if(el)el.animate([{background:'#fff',transform:'skewX(-20deg) scaleY(2.4)',boxShadow:'0 0 14px #9ff7ff'},{transform:'skewX(-20deg)',boxShadow:'0 0 0 #9ff7ff'}],{duration:320,easing:'ease-out'})}
 if(P.dashNo!==pipNo){pipNo=P.dashNo;w.animate([0,-6,6,-4,4,0].map(x=>({transform:`translateX(${x}px)`,filter:'hue-rotate(170deg) saturate(3)'})),{duration:260})}}
let pipId=0,pipNo=0;
function hud(){{const jw=$('jetw');const show=(gs.JETW||gs.MISW)&&gs.state==='play';jw.style.display=show?'block':'none';if(show){jw.textContent=gs.MISW?'INCOMING MISSILE · DASH':'JET LOCKING ON';jw.style.opacity=.6+.4*Math.sin(gs.T*(gs.MISW?30:10))}}{const lr=P.hp/P.max,lo=$('lowhp');lo.style.opacity=(gs.state==='play'||gs.state==='dying')&&lr<.3?(.35+.65*(1-lr/.3))*(.65+.35*Math.sin(gs.T*(lr<.15?9:5))):0}{const box=$('lms');if(box){while(box.children.length<gs.LMS.length){const d=document.createElement('div');d.className='lm';box.appendChild(d)}
  gs.LMS.forEach((L,i)=>{const el=box.children[i];if(!L.b||L.b.dead||gs.state!=='play'||gs.boss||gs.bossDone){el.style.display='none';return}const tp=L.b.mid.clone().addScaledVector(L.b.up,L.b.ny*.5+3),v=tp.clone().project(camera),beh=v.z>1;let x=v.x,y=v.y;if(beh){x=-x;y=-y}
   if(!L.seen){el.style.display='none';L.chk=(L.chk||0)-1;if(L.chk<=0){L.chk=12;if(!beh&&Math.abs(v.x)<.95&&Math.abs(v.y)<.95&&camera.position.distanceTo(L.b.mid)<300&&(sightLine(camera.position,L.b.mid,L.b)||sightLine(camera.position,tp,L.b))){L.seen=true;toast('Landmark discovered',L.def.name)}}if(!L.seen)return}
   const off=beh||Math.abs(x)>.94||Math.abs(y)>.9;if(off){x=clamp(x/Math.max(.2,Math.abs(y)+Math.abs(x))*1.4,-.9,.9);y=.8-i*.07}el.style.display='block';el.style.transform=`translate(${(x+1)/2*innerWidth}px,${(1-y)/2*innerHeight}px)`;
   const t=`◆ ${L.def.name} · ${Math.round(tp.distanceTo(P.pos))}m`;if(el._t!==t){el._t=t;el.textContent=t}el.classList.toggle('edge',off)})}}{const sm=$('shellmark'),sw=$('shellw');if(SHW.length&&gs.state==='play'){const v=SHW[0].clone().project(camera),beh=v.z>1;let x=v.x,y=v.y;if(beh){x=-x;y=-y}const off=beh||Math.abs(x)>.9||Math.abs(y)>.85;if(off){const m=Math.max(Math.abs(x)/.9,Math.abs(y)/.83);x/=m;y/=m}
  sm.style.display='block';sm.style.transform=`translate(${(x+1)/2*innerWidth}px,${(1-y)/2*innerHeight}px) scale(${1+.15*Math.sin(gs.T*14)})`;sw.style.display='block'}else{sm.style.display='none';sw.style.display='none'}}if(TOUCH)for(const k of['ball','beam','laser']){const b=document.querySelector('#touch [data-a='+k+']');if(!b)continue;const c=ABCD[k]||0,f=c/12;b.style.setProperty('--cd',f.toFixed(3));b.classList.toggle('cd',c>0);const tx=c>0?Math.ceil(c)+'s':{ball:'Ball',beam:'Beam',laser:'Laser'}[k];if(b.textContent!==tx)b.textContent=tx}
 {const ac=$('abcd');if(ac){const f=(k,n,l)=>`<span class="ab${ABCD[k]>0?' cd':''}"><b>${n}</b>${ABCD[k]>0?ABCD[k].toFixed(1)+'s':l}</span>`;const h=f('ball','Q','Ball')+f('beam','E','Beam')+f('laser','R','Laser')+`<span class="ab${P.ccd>0?' cd':''}"><b>Hold LMB</b>${P.ccd>0?P.ccd.toFixed(1)+'s':'Smash'}</span>`;if(ac._h!==h){ac._h=h;ac.innerHTML=h}}}{const tg=$('target');tg.style.display=SNIPED>0&&gs.state==='play'?'block':'none';if(SNIPED>0)tg.style.opacity=.55+.45*Math.sin(gs.T*(SNIPED>.78?40:12))}{const pe=$('prompt');const show=gs.boss&&!gs.boss.dead&&gs.boss.st==='dazed'&&!gs.HOLD&&gs.state==='play';pe.style.display=show?'block':'none';if(show)pe.textContent=TOUCH?'Rival dazed! Tap GRAB to grab him · Dash + charged punch to launch him':'Rival dazed! RIGHT CLICK to grab him · SHIFT + charged punch to launch him'}
 $('hpb').style.width=P.hp/P.max*100+'%';dashPips();$('hpt').textContent=`${Math.ceil(P.hp)} / ${P.max}`;
 let rad=curRad(),pp=punchPoint(rad),hot=false,ch=P.charge>0,cy=false;
 if(gs.grab&&gs.grab.p){rad=gs.grab.k==="tank"||gs.grab.k==="car"?2.2:grabRad();pp=gs.grab.p.clone();cy=true}else if(gs.HOLD){rad=.9;pp=P.pos.clone().addScaledVector(P.pos.clone().normalize(),1.35*SZ).addScaledVector(camDir(),8);cy=true}else hot=gs.state==='play'&&inRange(pp,rad);
 ret.position.copy(pp);retDisc.position.copy(pp);ret.quaternion.copy(camera.quaternion);retDisc.quaternion.copy(camera.quaternion);
 ret.scale.setScalar(rad);retDisc.scale.setScalar(rad);ret.material.color.set(cy?0x7ff5e9:ch?0xff5c3a:hot?0xffb36b:0xffffff);ret.material.opacity=cy||ch?.9:hot?.8:.28;retDisc.material.opacity=cy?.08+.15*P.gcharge:ch?.1+.15*P.charge:hot?.16:.05;retDisc.material.color.set(cy?0x7ff5e9:0xffb36b);
 ret.visible=retDisc.visible=false;
 {const bm=$('bossmark');if(gs.boss&&gs.state==='play'){const bp=gs.boss.pos.clone().addScaledVector(gs.boss.pos.clone().normalize(),2.2*gs.boss.d.s),v=bp.clone().project(camera),beh=v.z>1;let x=v.x,y=v.y;if(beh){x=-x;y=-y}
  const off=beh||Math.abs(x)>.92||Math.abs(y)>.88;if(off){const m=Math.max(Math.abs(x)/.92,Math.abs(y)/.86);x/=m;y/=m}
  bm.style.display='block';bm.style.transform=`translate(${(x+1)/2*innerWidth}px,${(1-y)/2*innerHeight}px) rotate(${off?Math.atan2(-y,x)*180/Math.PI+90:0}deg)`;bm.classList.toggle('edge',off)}else bm.style.display='none'}}
export {hud,lock,overlay,renderItems,toast,updateObj};
