import {P,gs,setBuild} from '../core/state.js';
import {TUNE} from '../core/tuning.js';
import {dashMax} from '../hero/flight.js';
// ---------- dev-only tuning panel: press ` (the key left of 1) to show or hide it.
// Loaded only by `npm run dev` (see main.js), so it never ships in a build. Every number in TUNE gets a
// slider and a box; changes apply at once and are kept in this browser (localStorage) until reset.
// "Copy changes" puts the edited values on the clipboard, ready to paste into src/core/tuning.js.

const KEY='pb.tune';
const DEF=JSON.parse(JSON.stringify(TUNE)); // the values written in tuning.js
const get=(o,path)=>path.reduce((a,k)=>a[k],o);
const set=(path,v)=>{get(TUNE,path.slice(0,-1))[path[path.length-1]]=v};
const leaves=(o,pre=[])=>Object.entries(o).flatMap(([k,v])=>typeof v==='object'?leaves(v,[...pre,k]):[[...pre,k]]);

// edits saved earlier in this browser
try{const saved=JSON.parse(localStorage.getItem(KEY)||'{}');for(const [p,v] of Object.entries(saved)){const path=p.split('.');try{if(typeof get(DEF,path)==='number')set(path,v)}catch{/* key no longer exists */}}}catch{/* bad JSON */}
const changed=()=>leaves(DEF).filter(p=>get(TUNE,p)!==get(DEF,p));
const save=()=>{const o={};for(const p of changed())o[p.join('.')]=get(TUNE,p);localStorage.setItem(KEY,JSON.stringify(o))};

const css=document.createElement('style');css.textContent=`
#tunePanel{position:fixed;top:8px;right:8px;bottom:8px;width:310px;z-index:1000;overflow:auto;display:none;
 background:rgba(14,10,24,.92);color:#e8e4f0;font:12px/1.3 system-ui,sans-serif;border:1px solid #4a3e66;border-radius:6px;padding:8px}
#tunePanel.on{display:block}
#tunePanel h3{margin:0 0 6px;font-size:13px}
#tunePanel .bar{display:flex;gap:6px;margin-bottom:6px}
#tunePanel button{flex:1;background:#2c2444;color:inherit;border:1px solid #5a4e7a;border-radius:4px;padding:4px;cursor:pointer}
#tunePanel button.sel{background:#7a5a1e;border-color:#ffd166}
#tunePanel details{margin:4px 0}
#tunePanel summary{cursor:pointer;font-weight:600;padding:2px 0}
#tunePanel .row{display:grid;grid-template-columns:96px 1fr 58px;gap:6px;align-items:center;margin:2px 0}
#tunePanel .row label{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:default}
#tunePanel .row.mod label{color:#ffd166}
#tunePanel input[type=number]{width:58px;background:#1c1630;color:inherit;border:1px solid #4a3e66;border-radius:3px}
#tunePanel .hint{opacity:.65;margin:6px 0 0}`;
document.head.appendChild(css);

const el=document.createElement('div');el.id='tunePanel';
el.innerHTML=`<h3>Tuning <span style="opacity:.6;font-weight:400">(src/core/tuning.js)</span></h3>
 <div class="bar"><button data-a="copy">Copy changes</button><button data-a="reset">Reset all</button></div>
 <div class="bar"><button data-b="start">Start of run</button><button data-b="endgame">Endgame flight</button></div>`;
const builds=()=>el.querySelectorAll('[data-b]').forEach(b=>b.classList.toggle('sel',b.dataset.b===gs.build));builds();
const rows=[];
for(const [group,vals] of Object.entries(DEF)){
 const det=document.createElement('details');det.innerHTML=`<summary>${group}</summary>`;el.appendChild(det);
 for(const p of leaves(vals,[group])){
  const def=get(DEF,p),int=Number.isInteger(def)&&def<10,max=def>0?def*3:1,step=int?1:max>=30?.5:max>=3?.05:.01;
  const r=document.createElement('div');r.className='row';
  r.innerHTML=`<label title="${p.join('.')}: ${def} in tuning.js (double-click to restore)">${p.slice(1).join('.')}</label>
   <input type="range" min="0" max="${max}" step="${step}"><input type="number" min="0" step="${step}">`;
  const [lab,rg,nb]=r.children;
  const show=()=>{const v=get(TUNE,p);rg.value=v;nb.value=v;r.classList.toggle('mod',v!==def);if(r.classList.contains('mod'))det.open=true};
  const put=v=>{v=Number(v);if(!Number.isFinite(v))return;set(p,v);save();show()};
  rg.addEventListener('input',()=>put(rg.value));nb.addEventListener('change',()=>put(nb.value));lab.addEventListener('dblclick',()=>put(def));
  det.appendChild(r);rows.push(show);show()}}
const hint=document.createElement('p');hint.className='hint';
hint.textContent='Gold = changed from tuning.js. Double-click a name to restore it. Enemy hit points apply to new spawns. Press ` to hide.';
el.appendChild(hint);document.body.appendChild(el);

el.addEventListener('click',e=>{const b=e.target.dataset&&e.target.dataset.b;if(b){setBuild(b);P.charges=dashMax();builds();return}
 const a=e.target.dataset&&e.target.dataset.a;if(!a)return;
 if(a==='reset'){for(const p of leaves(DEF))set(p,get(DEF,p));localStorage.removeItem(KEY);rows.forEach(f=>f())}
 if(a==='copy'){const c=changed(),txt=c.length?c.map(p=>`${p.join('.')}: ${get(TUNE,p)}   // was ${get(DEF,p)}`).join('\n'):'(no changes)';
  if(navigator.clipboard)navigator.clipboard.writeText(txt).catch(()=>{});e.target.textContent=c.length?`Copied ${c.length}`:'No changes';setTimeout(()=>{e.target.textContent='Copy changes'},1200)}});
// the game listens on window: keep clicks, wheel and typing inside the panel from punching, zooming or walking
for(const t of ['mousedown','mouseup','wheel','pointerdown','keydown','keyup'])el.addEventListener(t,e=>e.stopPropagation());

addEventListener('keydown',e=>{if(e.code!=='Backquote'||e.repeat)return;e.preventDefault();
 const on=el.classList.toggle('on');if(on&&document.pointerLockElement)document.exitPointerLock()},true); // capture: works with a box focused; freeing the mouse pauses, as Esc does
