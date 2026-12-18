import {gs} from '../core/state.js';
import {THREE} from '../lib/three.js';
import {TOON} from '../core/renderer.js';
import {MB,SIGNS} from './city-kit.js';
// ---------- car view: the mesh for a car. The car itself is data in world/cars.js (c.pos, c.q, c.rot);
// sync() copies that onto the mesh after the car moves. A car is one merged, vertex-coloured mesh. The front is -z.
const GLASS=0x2a3a58,TYRE=0x17171c,HUB=0xc9cbd8,BUMP=0x2e2e38,LAMP=0xfff2b8,TAIL=0xe83a3a;
const GLASSM=TOON({map:SIGNS.tex,vertexColors:true,transparent:true,opacity:.38,depthWrite:false,roughness:.3});
const SKIN=[0xf2c9a0,0xe0a878,0xc68a5a,0x8d5a3a,0xf7d8b8],HAIR=[0x2a1f1a,0x4a3020,0xd8b050,0x8a3a1a,0x9a9aa8,0x15151a],SHIRT=[0xd05a80,0x5a8ad0,0xe0b84a,0x5ab090,0x9a6ad0,0xc8884a,0xeeeeee,0x3a4a6a];
const pk=a=>a[Math.floor(Math.random()*a.length)];
// a person seen through a window: torso, head, hair (facing -z unless yaw turns them)
function person(m,x,ty,z,sc){const s=sc||1;m.box(x,ty,z,.38*s,.46*s,.24*s,pk(SHIRT));m.ico(x,ty+.36*s,z,.27*s,.27*s,.27*s,pk(SKIN));m.box(x,ty+.46*s,z+.03*s,.29*s,.1*s,.27*s,pk(HAIR))}
const shade=(h,f)=>new THREE.Color(h).multiplyScalar(f).getHex();
// the shared body: L length, W width, by top of the lower body, cab (height, length, centre z), wr wheel radius
const KINDS={
 sedan:{L:4.5,W:1.82,by:.88,cabH:.52,cabL:2.1,cabZ:.35,wr:.34,ax:1.38},
 hatch:{L:3.9,W:1.78,by:.9,cabH:.56,cabL:2.3,cabZ:.45,wr:.33,ax:1.2},
 suv:{L:4.6,W:1.9,by:1.1,cabH:.62,cabL:2.7,cabZ:.4,wr:.4,ax:1.42,rack:1},
 pickup:{L:5.1,W:1.92,by:1.1,cabH:.6,cabL:1.5,cabZ:-.45,wr:.4,ax:1.6,bed:1},
 van:{L:4.9,W:1.9,by:1.12,cabH:.95,cabL:3.9,cabZ:.45,wr:.36,ax:1.55,van:1},
 taxi:{L:4.5,W:1.82,by:.88,cabH:.52,cabL:2.1,cabZ:.35,wr:.34,ax:1.38,taxi:1},
 sports:{L:4.2,W:1.88,by:.72,cabH:.42,cabL:1.5,cabZ:.2,wr:.33,ax:1.3,low:1}};
function carMesh(kind,col){if(kind==='bus')return busMesh(col);const k=KINDS[kind]||KINDS.sedan,m=new MB().base(0,0,0,0),gm=new MB().base(0,0,0,0),{L,W,by,cabH,cabL,cabZ,wr,ax}=k,hw=W/2,dk=shade(col,.62);
 // lower body, darker sills, hood and boot
 m.box(0,(.22+by)/2,0,W,by-.22,L,col);m.box(0,.25,0,W+.02,.12,L-1.5,dk);
 // glasshouse with pillars and a roof
 const gy=by+cabH/2,gw=W-.18;
 if(k.van){m.box(0,by+cabH/2,.35,W-.02,cabH,L-1.6,col);gm.box(0,by+cabH*.62,-L/2+1.0,W-.2,cabH*.48,.07,GLASS,[.6,0,0]);for(const s of[-1,1]){gm.box(s*(hw+.005),by+cabH*.62,.8,.04,cabH*.42,2.4,GLASS);gm.box(s*(hw+.005),by+cabH*.62,-L/2+1.35,.04,cabH*.42,.9,GLASS)}
  m.box(0,by+cabH+.04,.35,W-.1,.1,L-1.5,shade(col,1.08))}
 else{
  gm.box(0,gy,cabZ,gw,cabH,cabL,GLASS);
  m.box(0,by+cabH+.04,cabZ,gw-.04,.08,cabL-.35,shade(col,1.06));
  for(const sx of[-1,1])for(const sz of[-1,.1,1])m.box(sx*gw/2,gy,cabZ+sz*cabL/2,.07,cabH+.02,.08,col); // pillars
  m.box(0,by+.02,cabZ-cabL/2-.12,gw,.07,.3,col,[-.5,0,0]); // cowl under the windscreen
  if(!k.low){gm.box(0,by+cabH*.5,cabZ-cabL/2-.12,gw-.05,cabH,.06,GLASS,[.75,0,0]);gm.box(0,by+cabH*.5,cabZ+cabL/2+.12,gw-.05,cabH,.06,GLASS,[-.6,0,0])}
  else{gm.box(0,by+.1,cabZ-cabL/2-.3,gw,.08,.9,GLASS,[.45,0,0])}}
 // hood and boot lines
 if(!k.van&&!k.bed){m.box(0,by+.01,-L/2+.7,W-.06,.06,1.2,shade(col,1.1));m.box(0,by+.01,L/2-.5,W-.06,.06,.8,shade(col,1.1))}
 if(k.bed){m.box(0,by+.02,L/2-1.15,W-.04,.1,2.1,dk);for(const s of[-1,1])m.box(s*(hw-.04),by+.34,L/2-1.15,.08,.5,2.1,col);m.box(0,by+.34,L/2-.04,W-.04,.5,.08,col);m.box(0,by+.34,L/2-2.2,W-.04,.5,.08,col);m.box(0,by+.05,-L/2+.9,W-.06,.06,1.3,shade(col,1.1))}
 if(k.rack)for(const s of[-1,1])m.box(s*(hw-.3),by+cabH+.14,cabZ,.06,.06,cabL-.5,0x555566);
 if(k.taxi){m.box(0,by+cabH+.2,cabZ,.7,.2,.3,0xfff3a0);m.box(0,by+cabH*.45,0,W+.02,.1,L-.2,0x1a1a22)}
 // bumpers, grille, lamps, plates, mirrors
 for(const z of[-1,1])m.box(0,.36,z*(L/2-.03),W+.02,.22,.2,BUMP);
 m.box(0,.62,-L/2-.01,W*.5,.2,.06,0x1e1e26);
 for(const s of[-1,1]){m.box(s*(hw-.32),.7,-L/2,.38,.16,.08,LAMP);m.box(s*(hw-.3),.66,L/2,.4,.16,.08,TAIL);m.box(s*(hw+.05),by+.08,cabZ-cabL/2+.2,.1,.12,.2,col)}
 m.box(0,.5,L/2+.02,.5,.14,.04,0xf4f4ff);m.box(0,.46,-L/2-.02,.5,.14,.04,0xf4f4ff);
 // wheels: tyre, bright hub, dark arch above
 for(const sx of[-1,1])for(const z of[-ax,ax]){const x=sx*(hw-.1);m.cyl(x,wr,z,wr*2,.26,wr*2,TYRE,[0,0,Math.PI/2]);m.cyl(x+sx*.14,wr,z,wr*1.2,.04,wr*1.2,HUB,[0,0,Math.PI/2]);m.box(sx*(hw-.02),wr+.34,z,.06,.3,wr*2.4,0x0e0e12)}
 // people: the driver always (left seat), a front passenger sometimes, a couple in the back of the bigger cars
 let occ=0;const sc=Math.min(1,cabH/.52),fz=k.van?-L/2+1.9:cabZ-cabL/2+.75,ty=by+.02*sc;
 const seat=(x,z)=>{person(m,x,ty,z,sc);occ++};seat(-hw*.46,fz);m.cyl(-hw*.46,by+.12*sc,fz-.28,.34,.03,.34,0x222230,[.9,0,0]);
 if(Math.random()<.45)seat(hw*.46,fz);if(!k.low&&!k.bed&&!k.van){if(Math.random()<.3)seat(-hw*.46,fz+1.05);if(Math.random()<.3)seat(hw*.46,fz+1.05)}
 return{body:m.mesh(),glass:gm.mesh(GLASSM),occ}}
// a city bus: long body, a band of windows with people in it, doors on the right side (+x), destination sign
function busMesh(col){const m=new MB().base(0,0,0,0),gm=new MB().base(0,0,0,0),L=10.6,W=2.55,hw=W/2,dk=shade(col,.6),lt=0xf2f0f8;
 m.box(0,.72,0,W,.95,L,col);m.box(0,.3,0,W+.02,.2,L-2.4,dk);m.box(0,1.18,0,W+.03,.14,L+.02,lt);m.box(0,2.78,0,W+.04,.4,L+.02,lt);
 gm.box(0,1.9,0,W-.08,1.2,L-.5,GLASS);
 for(let i=0;i<=8;i++)for(const s of[-1,1])m.box(s*(hw-.02),1.9,-L/2+.6+i*(L-1.2)/8,.08,1.24,.12,col);
 // doors on the right, front and middle
 for(const z of[-L/2+1.7,.5]){m.box(hw+.02,1.05,z,.06,1.75,1.15,0x1d3550);m.box(hw+.045,1.05,z,.03,1.65,.06,lt)}
 // windscreen, driver, destination sign, lamps, bumpers
 gm.box(0,1.75,-L/2-.01,W-.2,1.45,.06,GLASS);m.board(0,2.62,-L/2-.04,1.7,.34,'BUS',[0,Math.PI,0]);
 for(const s of[-1,1]){m.box(s*(hw-.3),.62,-L/2-.02,.4,.2,.08,LAMP);m.box(s*(hw-.3),.7,L/2+.02,.4,.2,.08,TAIL)}
 for(const z of[-1,1])m.box(0,.3,z*(L/2+.02),W+.04,.24,.12,BUMP);m.box(0,.5,L/2+.03,.8,.16,.04,0xf4f4ff);
 m.box(0,3.05,-.6,1.6,.2,2.4,0xc9cbd8);m.box(0,3.05,3,1.2,.18,1.6,0xc9cbd8); // roof units
 for(const sx of[-1,1])for(const z of[-L/2+2.1,L/2-2.3]){const x=sx*(hw-.08);m.cyl(x,.52,z,1.04,.3,1.04,TYRE,[0,0,Math.PI/2]);m.cyl(x+sx*.16,.52,z,.6,.04,.6,HUB,[0,0,Math.PI/2]);m.box(sx*(hw-.02),.72,z,.06,.55,1.5,0x0e0e12)}
 let occ=0;const put=(x,z,seated)=>{person(m,x,seated?1.45:1.62,z,1.05);occ++};
 m.cyl(-.8,1.6,-L/2+.95,.4,.03,.4,0x222230,[.9,0,0]);put(-.8,-L/2+1.1,true);
 for(let i=0;i<10;i++){const z=-L/2+2.6+Math.random()*(L-4.2),x=(Math.random()<.5?-1:1)*(.35+Math.random()*.55);if(Math.random()<.8)put(x,z,false)}
 return{body:m.mesh(),glass:gm.mesh(GLASSM),occ}}

function makeCarView(col,kind){const g=new THREE.Group(),cm=carMesh(kind||'sedan',col);g.add(cm.body);if(cm.glass){cm.glass.renderOrder=2;g.add(cm.glass)}gs.world.add(g);
 return {root:g,occ:cm.occ,
  sync(c){g.position.copy(c.pos);g.quaternion.copy(c.q)},
  hide(){g.visible=false}}}
export {KINDS,makeCarView};
