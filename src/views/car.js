import {gs} from '../core/state.js';
import {THREE} from '../lib/three.js';
import {MB} from './city-kit.js';
// ---------- car view: the mesh for a car. The car itself is data in world/cars.js (c.pos, c.q, c.rot);
// sync() copies that onto the mesh after the car moves. A car is one merged, vertex-coloured mesh. The front is -z.
const GLASS=0x2a3a58,TYRE=0x17171c,HUB=0xc9cbd8,BUMP=0x2e2e38,LAMP=0xfff2b8,TAIL=0xe83a3a;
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
function carMesh(kind,col){const k=KINDS[kind]||KINDS.sedan,m=new MB().base(0,0,0,0),{L,W,by,cabH,cabL,cabZ,wr,ax}=k,hw=W/2,dk=shade(col,.62);
 // lower body, darker sills, hood and boot
 m.box(0,(.22+by)/2,0,W,by-.22,L,col);m.box(0,.25,0,W+.02,.12,L-1.5,dk);
 // glasshouse with pillars and a roof
 const gy=by+cabH/2,gw=W-.18;
 if(k.van){m.box(0,by+cabH/2,.35,W-.02,cabH,L-1.6,col);m.box(0,by+cabH*.62,-L/2+1.0,W-.2,cabH*.48,.07,GLASS,[.6,0,0]);for(const s of[-1,1]){m.box(s*(hw+.005),by+cabH*.62,.8,.04,cabH*.42,2.4,GLASS);m.box(s*(hw+.005),by+cabH*.62,-L/2+1.35,.04,cabH*.42,.9,GLASS)}
  m.box(0,by+cabH+.04,.35,W-.1,.1,L-1.5,shade(col,1.08))}
 else{
  m.box(0,gy,cabZ,gw,cabH,cabL,GLASS);
  m.box(0,by+cabH+.04,cabZ,gw-.04,.08,cabL-.35,shade(col,1.06));
  for(const sx of[-1,1])for(const sz of[-1,.1,1])m.box(sx*gw/2,gy,cabZ+sz*cabL/2,.07,cabH+.02,.08,col); // pillars
  m.box(0,by+.02,cabZ-cabL/2-.12,gw,.07,.3,col,[-.5,0,0]); // cowl under the windscreen
  if(!k.low){m.box(0,by+cabH*.5,cabZ-cabL/2-.12,gw-.05,cabH,.06,GLASS,[.75,0,0]);m.box(0,by+cabH*.5,cabZ+cabL/2+.12,gw-.05,cabH,.06,GLASS,[-.6,0,0])}
  else{m.box(0,by+.1,cabZ-cabL/2-.3,gw,.08,.9,GLASS,[.45,0,0])}}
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
 return m.mesh()}
function makeCarView(col,kind){const g=new THREE.Group(),mesh=carMesh(kind||'sedan',col);g.add(mesh);gs.world.add(g);
 return {root:g,
  sync(c){g.position.copy(c.pos);g.quaternion.copy(c.q)},
  hide(){g.visible=false}}}
export {KINDS,makeCarView};
