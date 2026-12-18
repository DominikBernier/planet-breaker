import {THREE} from '../lib/three.js';
import {TOON} from '../core/renderer.js';
// ---------- city kit: small low-poly pieces (balconies, awnings, rooftop gear, furniture...) merged into one mesh per
// building. Every piece is an "item" that owns a range of vertices, so it can be wiped out on its own.
// A kit is drawn in its own frame: origin on the wall (or roof, or floor), +z pointing out of the wall, +y up.
const V3=THREE.Vector3,Q4=THREE.Quaternion,M4=THREE.Matrix4,EU=THREE.Euler,YAX=new V3(0,1,0);
const GEO={box:new THREE.BoxGeometry(1,1,1),cyl:new THREE.CylinderGeometry(.5,.5,1,8,1),ico:new THREE.IcosahedronGeometry(.5,0),
 cone:new THREE.ConeGeometry(.5,1,8,1),pyr:new THREE.ConeGeometry(.5,1,4,1),
 prism:((()=>{const s=new THREE.Shape();s.moveTo(-.5,0);s.lineTo(.5,0);s.lineTo(0,1);s.closePath();const g=new THREE.ExtrudeGeometry(s,{depth:1,bevelEnabled:false});g.translate(0,0,-.5);return g})())};
const COLS=new Map(),COL=h=>{let c=COLS.get(h);if(!c){const t=new THREE.Color(h);c=[t.r,t.g,t.b];COLS.set(h,c)}return c};
// ---- the sign atlas: one canvas of shop and building names, used by every sign
const LABELS=['BANK','CAFE','PIZZA','DINER','CINEMA','THEATRE','HOTEL','PHARMACY','BOOKS','MARKET','SUSHI','BAR','GYM','ARCADE','DELI','BAKERY','HOSPITAL','POLICE','FIRE DEPT','LIBRARY','MUSEUM','SCHOOL','CITY HALL','GAS','FLORIST','PUB','NOODLES','TACOS','TOYS','SHOES','OPEN','BUS'];
const LBG={BANK:'#1f6b4a',CAFE:'#7a4a2a',PIZZA:'#c9362f',DINER:'#d94a6a',CINEMA:'#2a2a6a',THEATRE:'#6a1f3a',HOTEL:'#2a4a7a',PHARMACY:'#16905f',BOOKS:'#6a4a8a',MARKET:'#d9822b',SUSHI:'#c03a4a',BAR:'#4a2a6a',GYM:'#2a6a8a',ARCADE:'#7a2ab0',DELI:'#b8742b',BAKERY:'#c8884a',
 HOSPITAL:'#d9eef2',POLICE:'#1f3f8a',['FIRE DEPT']:'#c42a2a',LIBRARY:'#4a5a3a',MUSEUM:'#5a4a3a',SCHOOL:'#b8862b',['CITY HALL']:'#3a4a6a',GAS:'#d93a2a',FLORIST:'#d95a9a',PUB:'#3a5a2a',NOODLES:'#d94a2a',TACOS:'#d9a22b',TOYS:'#2ab0b0',SHOES:'#8a2a5a',OPEN:'#1f7a3f',BUS:'#102a5a'};
const LW=256,LH=64,ATLAS_ROWS=17,SIGNS=(()=>{const c=document.createElement('canvas');c.width=LW*2;c.height=LH*ATLAS_ROWS;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);const rect={};
 LABELS.forEach((t,i)=>{const col=i%2,row=Math.floor(i/2),px=col*LW,py=row*LH;x.fillStyle=LBG[t]||'#333';x.fillRect(px,py,LW,LH);x.fillStyle='rgba(255,255,255,.22)';x.fillRect(px,py,LW,5);x.fillStyle='rgba(0,0,0,.25)';x.fillRect(px,py+LH-5,LW,5);
  x.strokeStyle='rgba(255,255,255,.55)';x.lineWidth=3;x.strokeRect(px+4,py+4,LW-8,LH-8);x.font='900 40px Impact, Arial Black, sans-serif';x.textAlign='center';x.textBaseline='middle';
  let fs=40;while(x.measureText(t).width>LW-34&&fs>16){fs-=2;x.font='900 '+fs+'px Impact, Arial Black, sans-serif'}
  x.lineWidth=5;x.strokeStyle='rgba(0,0,0,.55)';x.strokeText(t,px+LW/2,py+LH/2+2);x.fillStyle=t==='HOSPITAL'?'#c42a2a':'#fff7e0';x.fillText(t,px+LW/2,py+LH/2+2);
  rect[t]=[(px+2)/c.width,1-(py+LH-2)/c.height,(px+LW-2)/c.width,1-(py+2)/c.height]});
 const t=new THREE.CanvasTexture(c);t.anisotropy=4;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;
 const pl=[ (LW*2-8)/c.width,1-(LH*ATLAS_ROWS-8)/c.height]; // a white corner of the atlas: parts without a label point here
 return{tex:t,rect,plain:pl}})();
const DECORM=TOON({map:SIGNS.tex,vertexColors:true,roughness:.8});
// ---- the merger
const _p=new V3(),_s=new V3(),_n=new V3(),_q=new Q4(),_q2=new Q4(),_nq=new Q4(),_e=new EU(),_pm=new M4(),_s1=new V3(1,1,1);
class MB{constructor(){this.pos=[];this.nor=[];this.col=[];this.uv=[];this.idx=[];this.M=new M4();this.Q=new Q4();this.items=[]}
 base(x,y,z,yaw){this.Q.setFromAxisAngle(YAX,yaw||0);this.M.compose(_p.set(x,y,z),this.Q,_s1);this.o=[x,y,z];return this}
 part(g,x,y,z,sx,sy,sz,col,rot,fr){const rq=rot?_q2.setFromEuler(_e.set(rot[0],rot[1],rot[2])):_q2.identity();
  _pm.compose(_p.set(x,y,z),rq,_s.set(sx,sy,sz)).premultiply(this.M);_nq.copy(this.Q).multiply(rq);
  const P=g.attributes.position.array,N=g.attributes.normal.array,U=g.attributes.uv.array,c=COL(col),e=_pm.elements,pu=SIGNS.plain;
  const base=this.pos.length/3,ix=g.index?g.index.array:null;
 for(let i=0,n=P.length/3;i<n;i++){const px=P[i*3],py=P[i*3+1],pz=P[i*3+2];
   this.pos.push(e[0]*px+e[4]*py+e[8]*pz+e[12],e[1]*px+e[5]*py+e[9]*pz+e[13],e[2]*px+e[6]*py+e[10]*pz+e[14]);
   _n.set(N[i*3],N[i*3+1],N[i*3+2]).applyQuaternion(_nq);this.nor.push(_n.x,_n.y,_n.z);this.col.push(c[0],c[1],c[2]);
   if(fr&&N[i*3+2]>.9)this.uv.push(fr[0]+U[i*2]*(fr[2]-fr[0]),fr[1]+U[i*2+1]*(fr[3]-fr[1]));else this.uv.push(pu[0],pu[1])}
  if(ix)for(let i=0;i<ix.length;i++)this.idx.push(base+ix[i]);else for(let i=0,n=P.length/3;i<n;i++)this.idx.push(base+i)}
 box(x,y,z,sx,sy,sz,col,rot,fr){this.part(GEO.box,x,y,z,sx,sy,sz,col,rot,fr)}
 cyl(x,y,z,sx,sy,sz,col,rot){this.part(GEO.cyl,x,y,z,sx,sy,sz,col,rot)}
 ico(x,y,z,sx,sy,sz,col){this.part(GEO.ico,x,y,z,sx,sy,sz,col)}
 cone(x,y,z,sx,sy,sz,col,rot){this.part(GEO.cone,x,y,z,sx,sy,sz,col,rot)}
 pyr(x,y,z,sx,sy,sz,col,rot){this.part(GEO.pyr,x,y,z,sx,sy,sz,col,rot)}
 prism(x,y,z,sx,sy,sz,col,rot){this.part(GEO.prism,x,y,z,sx,sy,sz,col,rot)}
 board(x,y,z,w,h,label,rot,frame){this.box(x,y,z-.02,w+.1,h+.1,.1,frame||0x2a2640,rot);const r=rot?_q.setFromEuler(_e.set(rot[0],rot[1],rot[2])):null;
  let bx=x,by=y,bz=z;if(r){_n.set(0,0,.06).applyQuaternion(r);bx+=_n.x;by+=_n.y;bz+=_n.z}else bz+=.06;this.box(bx,by,bz,w,h,.04,0xffffff,rot,SIGNS.rect[label]||SIGNS.rect.OPEN)}
 // run kit(m,o) as one item at (x,y,z) facing yaw; bounds: centre (cx,cy,cz) relative to the item and radius r
 item(kit,x,y,z,yaw,o,anchor){this.base(x,y,z,yaw);const v0=this.pos.length/3;kit(this,o||{});const k=KITR[kit.name]||[0,1,0,1.5];
  const it={v0,v1:this.pos.length/3,anchor,cx:x+k[0],cy:y+k[1],cz:z+k[2],r:k[3],dead:false,col:o&&o.dc||(o&&o.col&&(kit.name==='sofa'||kit.name==='bed'||kit.name==='chair'))&&o.col||DC[kit.name]||0xb0a8c8};
  if(o&&o.rr)it.r=o.rr;
  // centre in building space: rotate the offset by yaw
  const sn=Math.sin(yaw||0),cs=Math.cos(yaw||0);it.cx=x+k[0]*cs+k[2]*sn;it.cz=z-k[0]*sn+k[2]*cs;
  this.items.push(it);return it}
 mesh(mat){if(!this.pos.length)return null;const g=new THREE.BufferGeometry(),nn=this.nor.length,no=new Int8Array(nn),cl=new Uint8Array(nn);for(let i=0;i<nn;i++){no[i]=Math.round(this.nor[i]*127);cl[i]=Math.round(this.col[i]*255)}
  g.setAttribute('position',new THREE.Float32BufferAttribute(this.pos,3));g.setAttribute('normal',new THREE.BufferAttribute(no,3,true));
  g.setAttribute('color',new THREE.BufferAttribute(cl,3,true));g.setAttribute('uv',new THREE.Float32BufferAttribute(this.uv,2));g.setIndex(new THREE.BufferAttribute(new Uint32Array(this.idx),1));
  g.attributes.position.setUsage(THREE.DynamicDrawUsage);const m=new THREE.Mesh(g,mat||DECORM);m.frustumCulled=false;m.matrixAutoUpdate=true;return m}}
// wipe one item's triangles (they collapse onto one point and vanish)
function wipe(mesh,it){const a=mesh.geometry.attributes.position,arr=a.array;for(let i=it.v0*3;i<it.v1*3;i+=3){arr[i]=arr[it.v0*3];arr[i+1]=arr[it.v0*3+1];arr[i+2]=arr[it.v0*3+2]}a.needsUpdate=true}
// ---- palette
const WALL=0xe9e5f2,TRIM=0xd8d4e8,STONE=0xb9b4cc,DK=0x3a3450,METAL=0x8d8fa6,METALD=0x5e5f78,GLS=0x3b5f9a,WOOD=0xb98a5a,WOODD=0x8a5f3a,GRN=0x3fae95,RED=0xe05468,WHT=0xf6f4fb,BRICK=0xb4654f,GOLD=0xf0c34a;
// ---- exterior wall kits
function balcony(m,o){const w=o.w||1.7,c=o.col||0xd7d3e6;m.box(0,.1,.55,w,.2,1.1,STONE);for(let i=0;i<4;i++)m.box(-w/2+.06+i*(w-.12)/3,.75,1.05,.05,.9,.05,c);
 m.box(0,1.22,1.05,w,.07,.07,c);m.box(0,.3,1.05,w,.06,.06,c);for(const s of[-1,1]){m.box(s*(w/2-.04),1.22,.55,.07,.07,1,c);m.box(s*(w/2-.04),.75,.55,.04,.9,.04,c)}
 if(o.plant!==false){m.ico(w*.28,.6,.5,.5,.55,.5,GRN)}if(o.chair){m.box(-w*.2,.45,.6,.4,.06,.4,WOOD);m.box(-w*.2,.7,.4,.4,.5,.05,WOOD)}}
function acWall(m,o){m.box(0,0,.18,.8,.06,.36,METALD);m.box(0,.34,.22,.8,.55,.45,0xdfe2ec);m.cyl(.0,.34,.46,.36,.04,.36,DK,[Math.PI/2,0,0]);m.box(0,.34,.47,.5,.04,.04,METAL);m.box(0,.34,.47,.04,.5,.04,METAL);m.box(.28,.52,.46,.12,.05,.02,0x6fd0a0)}
function awning(m,o){const w=o.w||2,d=o.d||1.1,h=o.h||3,n=Math.max(2,Math.round(w/.4)),sw=w/n,ang=Math.atan(.5/d),len=Math.hypot(d,.5);
 for(let i=0;i<n;i++){const c=i%2?o.c2||0xffffff:o.c1||RED,x=-w/2+sw*(i+.5);m.box(x,h-.25,d/2,sw,.06,len,c,[ang,0,0]);m.box(x,h-.6,d+.02,sw,.22,.05,c)}
 m.box(-w/2,h-.3,d/2,.05,.05,d,METALD);m.box(w/2,h-.3,d/2,.05,.05,d,METALD)}
function door(m,o){const w=o.w||1.4,h=o.h||2.5,c=o.col||0x6a4a8a;m.box(0,h/2,.06,w+.34,h+.18,.12,TRIM);m.box(0,h/2-.02,.1,w,h-.05,.08,c);if(o.glass!==false){m.box(0,h*.6,.15,w*.72,h*.5,.03,GLS);m.box(0,h*.6,.17,.04,h*.5,.03,TRIM)}
 m.box(w*.36,h*.42,.18,.06,.3,.06,GOLD);if(o.steps!==false){m.box(0,-.18,.5,w+1,.36,1,STONE);m.box(0,-.53,.95,w+1.5,.36,.9,0xa8a3be)}}
function sign(m,o){m.board(0,0,.1,o.w||3,o.h||.8,o.label||'OPEN',null,o.frame);m.box(-(o.w||3)/2+.3,(o.h||.8)/2+.12,.05,.06,.2,.06,METALD);m.box((o.w||3)/2-.3,(o.h||.8)/2+.12,.05,.06,.2,.06,METALD)}
function blade(m,o){m.box(0,0,.45,.07,.07,.9,METALD);m.board(0,-.5,.95,.8,.7,o.label||'OPEN',[0,Math.PI/2,0]);m.board(0,-.5,.95,.8,.7,o.label||'OPEN',[0,-Math.PI/2,0])}
function fireEscape(m,o){m.box(0,0,.6,2.2,.06,1.2,METALD);m.box(0,.95,1.15,2.2,.05,.05,METAL);m.box(0,.5,1.15,2.2,.04,.04,METAL);for(const s of[-1,1]){m.box(s*1.09,.95,.6,.05,.05,1.2,METAL);m.box(s*1.09,.5,.6,.04,.04,1.2,METAL)}
 for(let i=0;i<5;i++)m.box(-.9+i*.45,.5,1.15,.04,.9,.04,METAL);for(const s of[.5,.95])m.box(s,-2.2,.75,.05,4.6,.05,METAL);for(let i=0;i<8;i++)m.box(.72,-.3-i*.55,.75,.5,.04,.04,METAL)}
function flowerBox(m,o){m.box(0,0,.17,.95,.24,.3,WOODD);for(let i=0;i<4;i++)m.ico(-.35+i*.23,.24,.17,.26,.24,.26,i%2?GRN:(o.f||0xff7ab8))}
function pipe(m,o){const h=o.h||5;m.cyl(0,h/2,.12,.14,h,.14,METAL);for(let y=.5;y<h;y+=2)m.box(0,y,.06,.22,.08,.12,METALD)}
function coping(m,o){const w=o.w||3;m.box(0,.3,-.2,w,.6,.4,o.t||WALL);m.box(0,.64,-.2,w+.04,.1,.58,TRIM)}
function cornice(m,o){const w=o.w||3;m.box(0,.1,.12,w+.02,.5,.4,o.t||WALL);m.box(0,.4,.2,w+.02,.12,.56,TRIM)}
function column(m,o){const h=o.h||4;m.box(0,.15,.5,.8,.3,.8,TRIM);m.cyl(0,h/2,.5,.55,h-.6,.55,o.col||WHT);m.box(0,h-.15,.5,.8,.3,.8,TRIM)}
function portico(m,o){const w=o.w||7,h=o.h||4,n=Math.max(2,Math.round(w/1.8)),c=o.col||WHT;for(let i=0;i<n;i++){const x=-w/2+.5+i*(w-1)/(n-1);m.box(x,.15,1.4,.8,.3,.8,TRIM);m.cyl(x,h/2,1.4,.55,h-.6,.55,c);m.box(x,h-.15,1.4,.8,.3,.8,TRIM)}
 m.box(0,h+.35,.9,w+.8,.7,1.9,c);if(o.label)m.board(0,h+.38,1.88,Math.min(w,4.4),.5,o.label,null,0x2a2640);m.prism(0,h+.7,.9,w+.8,1.1,1.9,TRIM);m.box(0,-.18,1.7,w+1.4,.36,2.2,STONE);m.box(0,-.53,2.3,w+2,.36,1.6,0xa8a3be)}
function marquee(m,o){const w=o.w||5,c=o.col||0xc9362f;m.box(0,3.3,1,w,.35,2,c);m.box(0,3.55,2.02,w,.18,.05,GOLD);for(let i=0;i<Math.round(w/.5);i++)m.box(-w/2+.25+i*.5,3.12,2.02,.18,.12,.05,0xfff4b0);
 m.box(-w/2+.15,1.6,.9,.1,3.4,.1,METALD);m.box(w/2-.15,1.6,.9,.1,3.4,.1,METALD);m.board(0,4.4,.55,w*.9,1.1,o.label||'CINEMA',null,0x2a2640);
 for(const s of[-1,1]){m.box(s*(w/2+1.1),1.9,.08,1.3,1.9,.08,0x2a2640);m.box(s*(w/2+1.1),1.9,.13,1.1,1.7,.03,s>0?0xff8a3c:0x6fd0f0)}}
function lantern(m,o){m.box(0,0,.15,.06,.06,.3,METALD);m.box(0,-.2,.3,.22,.3,.22,0xffe8a0);m.box(0,-.02,.3,.28,.05,.28,METALD)}
function ledge(m,o){m.box(0,0,.14,o.w||2,.1,.3,TRIM)}
function bayWin(m,o){const w=o.w||1.8;m.box(0,1.2,.35,w,2.2,.7,o.t||WALL);m.box(0,1.3,.72,w-.3,1.4,.04,GLS);m.box(0,2.4,.4,w+.1,.1,.8,TRIM)}
function wallLamp(m){m.box(0,0,.1,.08,.08,.2,METALD);m.ico(0,-.12,.22,.22,.22,.22,0xfff0a8)}
// ---- roof kits (origin on the roof, centred)
function roofAC(m,o){const n=o.n||2;for(let i=0;i<n;i++){const x=(i-(n-1)/2)*1.9;m.box(x,.55,0,1.5,1.1,1.2,0xd9dce8);m.cyl(x,1.14,0,.9,.06,.9,DK);m.box(x+.3,1.0,.62,.5,.5,.04,METAL)}if(o.duct)m.box(0,.25,1.2,n*1.9,.3,.4,METAL)}
function waterTank(m){for(const[x,z]of[[-.9,-.9],[.9,-.9],[-.9,.9],[.9,.9]])m.cyl(x,.7,z,.14,1.4,.14,METALD);m.box(0,1.45,0,2.3,.1,2.3,METALD);m.cyl(0,2.7,0,2.2,2.4,2.2,0xa0724a);for(const y of[2.0,2.7,3.4])m.cyl(0,y,0,2.28,.1,2.28,DK);m.cone(0,4.25,0,2.4,1,2.4,0x6e4a2e)}
function antenna(m,o){const h=o.h||9;m.box(0,.4,0,1,.8,1,METALD);m.cyl(0,h/2,0,.18,h,.18,METAL);for(let i=0;i<3;i++)m.box(0,h*.35+i*h*.18,0,2.2-i*.6,.09,.09,METAL);m.ico(0,h+.2,0,.4,.4,.4,0xff4060);if(o.guy){m.box(1.4,h*.35,0,.04,h*.7,.04,METAL,[0,0,.35]);m.box(-1.4,h*.35,0,.04,h*.7,.04,METAL,[0,0,-.35])}}
function stairBox(m,o){m.box(0,1.2,0,o.w||3,2.4,o.d||2.4,o.t||WALL);m.box(0,1.25,(o.d||2.4)/2+.01,1.1,2,.06,DK);m.box(0,2.5,0,(o.w||3)+.3,.2,(o.d||2.4)+.3,TRIM)}
function billboard(m,o){for(const x of[-2,2])m.cyl(x,1.6,0,.28,3.2,.28,METALD);m.box(0,4.5,0,6.4,2.9,.3,0x2a2640);m.board(0,4.5,.17,6,2.5,o.label||'OPEN',null,0x2a2640);m.box(0,3.12,.1,6,.12,.5,METALD);m.box(0,5.6,.4,5.6,.1,.1,METALD)}
function solar(m,o){const n=o.n||3;for(let i=0;i<n;i++){const x=(i-(n-1)/2)*2.4;m.box(x,.6,0,2.2,.08,1.5,0x3a58a8,[-.55,0,0]);m.box(x,.62,0,2.3,.04,.04,TRIM,[-.55,0,0]);m.box(x,.3,-.55,.1,.6,.08,METALD);m.box(x,.12,.45,.1,.25,.08,METALD)}}
function helipad(m,o){const r=o.r||4;m.cyl(0,.08,0,r*2,.16,r*2,0x4c4c60);m.cyl(0,.17,0,r*1.7,.04,r*1.7,0xf4f0ff);m.cyl(0,.2,0,r*1.55,.04,r*1.55,0x4c4c60);m.box(-r*.28,.24,0,.4,.04,r*.9,GOLD);m.box(r*.28,.24,0,.4,.04,r*.9,GOLD);m.box(0,.24,0,r*.62,.04,.4,GOLD)}
function chimney(m,o){m.box(0,1,0,.9,2,.9,BRICK);m.box(0,2.05,0,1.1,.16,1.1,STONE);m.box(0,2.2,0,.5,.12,.5,DK)}
function vents(m){m.cyl(-.6,.5,0,.3,1,.3,METAL);m.cone(-.6,1.1,0,.6,.3,.6,METALD);m.cyl(.5,.35,.3,.4,.7,.4,METAL);m.box(.5,.75,.3,.55,.08,.55,METALD);m.cyl(.9,.8,-.3,.2,1.6,.2,METAL)}
function skylight(m,o){m.box(0,.25,0,o.w||2.2,.5,o.d||1.6,TRIM);m.box(0,.55,0,(o.w||2.2)-.3,.14,(o.d||1.6)-.3,GLS)}
function dish(m){m.cyl(0,.45,0,.12,.9,.12,METALD);m.cone(0,1.05,.0,1.3,.35,1.3,0xe9e5f2,[-2.1,0,0]);m.box(0,1.5,.55,.06,.06,.6,METAL)}
function hvac(m,o){m.box(0,.9,0,o.w||4,1.8,o.d||2.6,0xc4c8d6);for(let i=0;i<5;i++)m.box(0,.3+i*.32,(o.d||2.6)/2+.01,(o.w||4)-.5,.07,.04,METALD);m.cyl(-1,1.9,0,.9,.1,.9,DK);m.cyl(1,1.9,0,.9,.1,.9,DK)}
function spire(m,o){const h=o.h||9;m.box(0,.5,0,2,1,2,o.t||TRIM);m.pyr(0,1+h/2,0,1.6,h,1.6,o.col||METAL,[0,Math.PI/4,0])}
function dome(m,o){const r=o.r||3.4;m.cyl(0,.6,0,r*2.1,1.2,r*2.1,TRIM);m.ico(0,1.2,0,r*2,r*1.5,r*2,o.col||0x62b8b0);m.cyl(0,1.2+r*.78,0,.9,.6,.9,TRIM);m.cone(0,1.2+r*.78+.9,0,.8,1.2,.8,GOLD);}
function flagpole(m,o){m.cyl(0,3,0,.1,6,.1,METAL);m.box(.55,5.4,0,1.1,.7,.04,o.col||RED);m.ico(0,6.05,0,.2,.2,.2,GOLD)}
function steeple(m,o){m.box(0,2.5,0,3,5,3,o.t||STONE);m.box(0,5.1,0,3.3,.2,3.3,TRIM);m.box(0,6.3,0,2.2,2.2,2.2,o.t||STONE);m.pyr(0,10,0,2.8,5,2.8,0x5a4a8a,[0,Math.PI/4,0]);m.box(0,12.8,0,.12,1.2,.12,GOLD);m.box(0,13.1,0,.7,.12,.12,GOLD)}
function chimneyStack(m,o){m.cyl(0,o.h/2||5,0,1.6,o.h||10,1.6,0x9a8a96);m.cyl(0,(o.h||10)-.3,0,1.9,.6,1.9,0x5a4a58);m.cyl(0,(o.h||10)+.8,0,1.3,.3,1.3,0x3a3440)}
function silo(m,o){const h=o.h||12;m.cyl(0,h/2,0,3.6,h,3.6,0xd5d2e4);m.cone(0,h+.9,0,3.7,1.8,3.7,0xa8a4be);for(const y of[3,6,9])if(y<h)m.cyl(0,y,0,3.7,.12,3.7,METALD);m.box(2.2,h/2,0,.1,h,.1,METALD)}
function gasCanopy(m,o){const w=o.w||9,d=o.d||5;for(const x of[-w/2+.8,w/2-.8])for(const z of[-d/2+.6,d/2-.6])m.cyl(x,2.1,z,.45,4.2,.45,WHT);m.box(0,4.5,0,w,.5,d,0xd93a2a);m.box(0,4.28,0,w-.2,.06,d-.2,0xfff4c8);m.box(0,4.5,d/2+.01,w,.3,.04,WHT);
 for(const x of[-w/4,w/4]){m.box(x,.6,0,.7,1.2,.5,0xe0dde8);m.box(x,1.05,.26,.5,.3,.03,DK);m.box(x+.35,.8,0,.1,.5,.1,DK)}}
// ---- furniture (origin on the floor)
function table(m,o){const w=o.w||1.3;m.box(0,.75,0,w,.08,.9,o.col||WOOD);for(const x of[-1,1])for(const z of[-1,1])m.box(x*(w/2-.08),.37,z*.37,.07,.74,.07,WOODD)}
function chair(m,o){const c=o.col||WOOD;m.box(0,.45,0,.5,.07,.5,c);m.box(0,.82,-.22,.5,.7,.06,c);for(const x of[-1,1])for(const z of[-1,1])m.box(x*.2,.22,z*.2,.05,.44,.05,WOODD)}
function bed(m,o){m.box(0,.28,0,1.7,.4,2.2,WOODD);m.box(0,.6,.05,1.6,.24,2,o.col||0x7aa0d8);m.box(0,.78,-.8,.9,.14,.4,WHT);m.box(0,.7,-1.12,1.7,.9,.1,WOOD)}
function sofa(m,o){const c=o.col||0xd05a80;m.box(0,.3,0,2.1,.5,.9,c);m.box(0,.7,-.35,2.1,.5,.25,c);for(const s of[-1,1])m.box(s*1.0,.5,0,.22,.65,.9,c);m.box(-.4,.62,.05,.7,.12,.6,0xf0c0d0);m.box(.4,.62,.05,.7,.12,.6,0xf0c0d0)}
function tv(m){m.box(0,.3,0,1.4,.6,.5,WOODD);m.box(0,.95,0,1.2,.7,.08,0x1c1c28);m.box(0,.95,.045,1.1,.6,.02,0x3b5f9a);m.box(0,.65,0,.3,.1,.1,METALD)}
function fridge(m){m.box(0,.95,0,.85,1.9,.75,0xeaf0f4);m.box(0,1.15,.38,.8,.02,.02,METAL);m.box(.32,1.45,.4,.05,.5,.05,METAL);m.box(.32,.75,.4,.05,.5,.05,METAL)}
function stove(m){m.box(0,.45,0,.8,.9,.7,0xc9ccd8);m.box(0,.92,0,.8,.05,.7,DK);for(const[x,z]of[[-.2,-.15],[.2,-.15],[-.2,.15],[.2,.15]])m.cyl(x,.96,z,.22,.03,.22,0x777788);m.box(0,.5,.36,.6,.4,.03,DK)}
function counter(m,o){const w=o.w||2.4;m.box(0,.5,0,w,1,.7,o.col||0x8a6a9a);m.box(0,1.03,0,w+.1,.08,.8,o.top||WHT);if(o.reg){m.box(.5,1.25,0,.4,.3,.35,0x555568);m.box(.5,1.12,.1,.3,.1,.2,0xaab0c0)}}
function desk(m){m.box(0,.72,0,1.5,.07,.75,WOOD);m.box(-.7,.36,0,.08,.72,.7,WOODD);m.box(.7,.36,0,.08,.72,.7,WOODD);m.box(0,1.0,-.15,.55,.38,.05,0x1c1c28);m.box(0,1.0,-.12,.5,.32,.02,0x6fd0f0);m.box(0,.85,-.15,.1,.14,.08,METALD);m.box(0,.77,.12,.45,.03,.15,0x444458);m.box(0,.5,.6,.5,.07,.5,0x555570);m.box(0,.85,.82,.5,.7,.06,0x555570)}
function cubicle(m){m.box(0,.75,-.5,1.8,1.5,.08,0x8890b8);m.box(-.9,.75,0,.08,1.5,1,0x8890b8);m.box(0,.72,-.1,1.4,.06,.7,WOOD);m.box(0,.95,-.25,.5,.35,.04,0x1c1c28)}
function shelf(m,o){m.box(0,1,0,1.6,2,.45,WOODD);for(let i=0;i<4;i++){m.box(0,.3+i*.55,.02,1.5,.05,.42,WOOD);for(let k=0;k<5;k++)m.box(-.6+k*.3,.5+i*.55,.02,.14,.35,.3,[0xd05a6a,0x5a8ad0,0xe0b84a,0x5ab090,0x9a6ad0][(k+i)%5])}}
function toilet(m){m.box(0,.2,0,.4,.4,.5,WHT);m.box(0,.75,-.28,.4,.45,.18,WHT);m.cyl(0,.45,.05,.42,.1,.5,WHT)}
function bath(m){m.box(0,.3,0,.8,.6,1.7,WHT);m.box(0,.5,0,.6,.2,1.5,0x9fd0f0)}
function plant(m,o){m.cyl(0,.25,0,.5,.5,.5,0xb8664a);m.ico(0,.95,0,.9,1,.9,GRN);m.ico(.2,1.25,.1,.5,.5,.5,0x6fd09a)}
function stool(m){m.cyl(0,.65,0,.4,.08,.4,0xd05a6a);m.cyl(0,.32,0,.08,.64,.08,METALD);m.cyl(0,.03,0,.36,.05,.36,METALD)}
function seats(m,o){const n=o.n||4;for(let i=0;i<n;i++){const x=(i-(n-1)/2)*.7;m.box(x,.4,0,.62,.14,.6,0xb02a4a);m.box(x,.75,-.3,.62,.7,.12,0xb02a4a);m.box(x-.3,.55,0,.05,.35,.5,0x701a30);m.box(x+.3,.55,0,.05,.35,.5,0x701a30)}}
function crate(m,o){m.box(0,.45,0,.9,.9,.9,0xc89a5a);m.box(0,.46,0,.94,.1,.94,0x8a5f3a);if(o.two)m.box(.1,1.3,0,.8,.8,.8,0xd8aa6a)}
function barrel(m){m.cyl(0,.5,0,.7,1,.7,0x4a7aa0);for(const y of[.2,.8])m.cyl(0,y,0,.74,.08,.74,METALD)}
function machine(m){m.box(0,.9,0,1.8,1.8,1.2,0x5a8a9a);m.box(0,1.9,0,1.9,.1,1.3,METALD);m.cyl(.5,2.2,0,.7,.7,.7,0xe0b84a);m.box(-.5,1.1,.62,.5,.4,.04,DK);m.ico(-.5,1.3,.64,.18,.18,.18,0xff4060)}
function safe(m){m.box(0,.9,0,1.3,1.8,1.1,0x6a6c82);m.cyl(0,1.0,.57,.7,.1,.7,METAL,[Math.PI/2,0,0]);m.cyl(0,1.0,.62,.2,.08,.2,GOLD,[Math.PI/2,0,0]);m.box(.45,.5,.57,.05,.4,.05,METAL)}
function hbed(m){m.box(0,.55,0,.95,.2,2,WHT);m.box(0,.25,0,.8,.5,1.8,METALD);m.box(0,.7,-.5,.8,.12,.8,0x9fd0f0);m.box(-.5,.9,.2,.04,.4,1.2,METAL);m.box(.5,.9,.2,.04,.4,1.2,METAL)}
function lockers(m){for(let i=0;i<3;i++){m.box(-.62+i*.62,1,0,.58,2,.5,[0x4a8ad0,0x3a7ac0,0x5a9ae0][i]);m.box(-.62+i*.62,1.3,.26,.4,.02,.02,DK)}}
function tub(m){m.cyl(0,.5,0,.8,1,.8,0x6a8a6a)}
function piano(m){m.box(0,.55,0,1.5,.9,.7,0x1c1c28);m.box(0,.95,.05,1.5,.06,.7,0x2a2a3a);m.box(0,.75,.4,1.4,.08,.2,WHT)}
function ctable(m){m.box(0,.3,0,.9,.06,.6,WOOD);for(const x of[-1,1])for(const z of[-1,1])m.box(x*.38,.14,z*.24,.05,.28,.05,WOODD)}
function screen(m){m.box(0,1.5,0,5.4,2.7,.15,0x1c1c28);m.box(0,1.5,.08,5.1,2.4,.03,0xdfe6f0)}
function sink(m){m.box(0,.45,0,.9,.9,.62,0xd8d4e8);m.box(0,.93,0,.9,.05,.66,WHT);m.box(0,.97,0,.5,.06,.4,0x9fb0c8);m.box(0,1.15,-.22,.05,.3,.05,METAL);m.box(0,1.3,-.1,.05,.05,.25,METAL)}
function wardrobe(m){m.box(0,1,0,1.4,2,.6,WOODD);m.box(0,1,.31,1.3,1.9,.02,WOOD);m.box(-.06,1,.33,.04,.5,.03,METAL);m.box(.06,1,.33,.04,.5,.03,METAL)}
// an interior partition wall segment: o.len long, or just the lintel over a doorway
function pwall(m,o){const len=o.len||3,h=3.9,t=.18,c=o.col||0xe6e1ef;if(o.lintel){m.box(0,(h+2.4)/2,0,len,h-2.4,t,c);return}m.box(0,h/2,0,len,h,t,c);m.box(0,.08,0,len+.02,.16,t+.03,0xb9b4cc)}
function podium(m){m.box(0,.55,0,.9,1.1,.6,WOODD);m.box(0,1.15,0,1.0,.1,.7,WOOD)}
const KITS={balcony,acWall,awning,door,sign,blade,fireEscape,flowerBox,pipe,coping,cornice,column,portico,marquee,lantern,ledge,bayWin,wallLamp,roofAC,waterTank,antenna,stairBox,billboard,solar,helipad,chimney,vents,skylight,dish,hvac,spire,dome,flagpole,steeple,chimneyStack,silo,gasCanopy,
 table,chair,bed,sofa,tv,fridge,stove,counter,desk,cubicle,shelf,toilet,bath,plant,stool,seats,crate,barrel,machine,safe,hbed,lockers,tub,piano,podium,ctable,screen,sink,wardrobe,pwall};
// kit name -> [centre x,y,z relative to the item origin, radius] used to find what a blast or a body smashes through
const KITR={balcony:[0,.7,.6,1.3],acWall:[0,.3,.3,.7],awning:[0,2.7,.55,1.8],door:[0,1.2,.6,1.8],sign:[0,0,.1,1.8],blade:[0,-.3,.6,.8],fireEscape:[0,-1,.7,2.8],flowerBox:[0,.1,.2,.6],pipe:[0,2.5,.1,2.6],coping:[0,.3,-.2,1.6],cornice:[0,.2,.2,1.6],column:[0,2,.5,2.1],portico:[0,3,1.2,4.5],marquee:[0,2.8,1.2,3.6],lantern:[0,-.1,.3,.4],ledge:[0,0,.1,1.2],bayWin:[0,1.2,.35,1.5],wallLamp:[0,0,.1,.3],
 roofAC:[0,.6,0,2],waterTank:[0,2.2,0,2.6],antenna:[0,4.5,0,5],stairBox:[0,1.2,0,2.2],billboard:[0,3,0,4.2],solar:[0,.5,0,3.8],helipad:[0,.1,0,5],chimney:[0,1,0,1.4],vents:[0,.6,0,1.4],skylight:[0,.3,0,1.6],dish:[0,.9,0,1.2],hvac:[0,1,0,2.6],spire:[0,5,0,5.5],dome:[0,3,0,4.8],flagpole:[0,3,0,3.2],steeple:[0,6,0,7],chimneyStack:[0,5,0,6],silo:[0,6,0,6.5],gasCanopy:[0,2.5,0,6.5],
 table:[0,.5,0,.9],chair:[0,.5,0,.5],bed:[0,.5,0,1.5],sofa:[0,.5,0,1.3],tv:[0,.6,0,.9],fridge:[0,.9,0,.9],stove:[0,.5,0,.7],counter:[0,.6,0,1.4],desk:[0,.6,0,1],cubicle:[0,.7,-.2,1.1],shelf:[0,1,0,1.2],toilet:[0,.4,0,.5],bath:[0,.4,0,1],plant:[0,.7,0,.7],stool:[0,.4,0,.4],seats:[0,.5,0,1.5],crate:[0,.5,0,.7],barrel:[0,.5,0,.5],machine:[0,1,0,1.4],safe:[0,.9,0,1],hbed:[0,.5,0,1.2],lockers:[0,1,0,1.4],tub:[0,.5,0,.8],piano:[0,.6,0,1],podium:[0,.6,0,.6],ctable:[0,.3,0,.5],screen:[0,1.5,0,2.8],sink:[0,.5,0,.6],wardrobe:[0,1,0,1.1],pwall:[0,1.9,0,1.8]};
// the colour of the pieces a thing breaks into
const DC={table:0xb98a5a,chair:0xb98a5a,bed:0x7aa0d8,sofa:0xd05a80,tv:0x2a2a3c,fridge:0xeaf0f4,stove:0xc9ccd8,counter:0x8a6a9a,desk:0xb98a5a,cubicle:0x8890b8,shelf:0x8a5f3a,toilet:0xf6f4fb,bath:0xf6f4fb,plant:0x3fae95,stool:0xd05a6a,seats:0xb02a4a,crate:0xc89a5a,barrel:0x4a7aa0,machine:0x5a8a9a,safe:0x6a6c82,hbed:0xf6f4fb,lockers:0x4a8ad0,piano:0x2a2a3a,podium:0xb98a5a,ctable:0xb98a5a,screen:0xdfe6f0,sink:0xd8d4e8,wardrobe:0x8a5f3a,pwall:0xe6e1ef};
// kit functions have to be findable by name even after bundling
for(const k in KITS)Object.defineProperty(KITS[k],'name',{value:k});
export {DECORM,KITS,MB,SIGNS,wipe,WALL,TRIM,DC};
