import {BOXG,CYL,R,RW,S,addCracks} from '../core/constants.js';
import {TOON,scene} from '../core/renderer.js';
import {C,E1,E2,P,dirty,gs} from '../core/state.js';
import {$,V3,clamp,orient,perp,pick,ri,rnd,rndDir} from '../core/util.js';
import {BLEED,GIBS} from '../enemies/gore.js';
import {CH,DUST} from '../fx/debris.js';
import {THREE} from '../lib/three.js';
import {updateObj} from '../ui/hud.js';
import {SPLATS,TRAILS,crackRadius} from '../views/fx-models.js';
import {ARCH,ZONES,buildSpec} from './archetypes.js';
import {makeShaped,toWorld} from './buildings.js';
import {DANGER,makeCar} from './cars.js';
import {addPropW,footRelief,lmBuild,lmSites} from './landmarks.js';
import {cinv,cmap,quadGrid} from './mapping.js';
import {addProp,initProps} from './props.js';
import {along,along3,cityRoads,disc3,line,linkEdge,nearestSeg,ribbon3,ringR,roadDist,subdiv} from './roads.js';
import {FUR,GDX,GDY,GDZ,GR,HH,HMAP,HMASK,HW,craters,hAt,makeRock,maskAt,stamp,terrainMeshes} from './terrain.js';
import {initWater} from './water.js';
// ---------- world
// city sizes (metres): nb x nb blocks of bp, a ring road at ring, houses out to outr. side/mid/houses: how many side streets, mid-size buildings and houses
const BIGC={nb:4,bp:40,ring:132,outr:172,side:10,mid:58,houses:80},TOWNC={nb:3,bp:36,ring:94,outr:124,side:6,mid:26,houses:36};
const _wv=new V3(),_wv2=new V3();
const CNAMES=['Metro','Coralton','Vesper Reach','Lumen Bay'];let cities=[],rivers=[],forests=[];
function useCity(k){C.copy(k.C);E1.copy(k.E1);E2.copy(k.E2);gs.NB=k.nb;gs.BP=k.bp;gs.HC=gs.NB*gs.BP/2;gs.RING=k.ring;gs.OUTR=k.outr;gs.ringPh=k.ph;gs.segs=k.segs}
const angTo=(a,b)=>Math.acos(clamp(a.clone().normalize().dot(b.clone().normalize()),-1,1))*R;
function buildWorld(){
 if(gs.world)scene.remove(gs.world);gs.world=new THREE.Group();scene.add(gs.world);
 gs.HOLD=null;gs.grab=null;if(typeof gs.PB!=='undefined'){gs.PB=null;P.ab=null}crackRadius(0);gs.thrown=[];TRAILS.length=0;DANGER.length=0;GIBS.length=0;BLEED.length=0;SPLATS.length=0;terrainMeshes.length=0;gs.novas=[];gs.atmo=0;gs.atmoT=0;craters.length=0;P.fly=false;gs.buildings=[];gs.pieces=[];gs.enemies=[];gs.cars=[];gs.orbs=[];gs.projs=[];gs.fx=[];gs.props=[];dirty.clear();gs.destroyed=0;gs.boss=null;gs.bossDone=false;gs.squadT=6;gs.tankT=40;gs.sniperT=15;gs.armorT=45;gs.lmDown=0;gs.jetT=60;gs.clearT=0;
 gs.nodes=[];gs.edges=[];gs.busStops=[];gs.bridges=[];rivers=[];forests=[];
 for(const c of CH)c.life=0;for(const d of DUST)d.m.visible=false;
 // --- cities: the big Metro next to where you start, three towns spread over the far side of the planet
 const sa=(BIGC.outr+24)/R,C0=new V3(0,Math.cos(sa),Math.sin(sa)),A=C0.clone().negate(),U=perp(A),W=new V3().crossVectors(A,U),az=rnd(0,6.28);
 const mk=(c,big,name)=>{const e1=perp(c);return{name,C:c.clone(),E1:e1,E2:new V3().crossVectors(c,e1),...(big?BIGC:TOWNC),big,ph:[rnd(0,6),rnd(0,6)],segs:[],exits:[]}};
 cities=[mk(C0,true,CNAMES[0])];cities[0].E1=new V3(1,0,0);cities[0].E2=new V3().crossVectors(C0,cities[0].E1);
 for(let i=0;i<3;i++){const a=az+i*2.094+rnd(-.15,.15),d=A.clone().multiplyScalar(Math.cos(1.05)).addScaledVector(U,Math.cos(a)*Math.sin(1.05)).addScaledVector(W,Math.sin(a)*Math.sin(1.05)).normalize();cities.push(mk(d,false,CNAMES[i+1]))}
 for(const k of cities)k.rad=k.outr+14;
 // highway links (a loop through all four cities); each city reserves one exit per link, pointing at the other city
 const links=[[0,1],[1,2],[2,3],[3,0]];
 for(const[i,j]of links)for(const[x,y]of[[i,j],[j,i]]){useCity(cities[x]);const q=cinv(cities[y].C.clone().multiplyScalar(R)),t=Math.atan2(q[1],q[0]);cities[x].exits.push({t,to:y})}
 for(const k of cities){k.exits.sort((a,b)=>a.t-b.t);for(let i=1;i<k.exits.length;i++)if(k.exits[i].t-k.exits[i-1].t<.7)k.exits[i].t=k.exits[i-1].t+.7}
 for(const k of cities){useCity(k);const r=cityRoads(k);k.culs=r.culs}
 const hw=[],mids=[];
 for(const[i,j]of links){const a=cities[i],b=cities[j],ea=a.exits.find(e=>e.to===j),eb=b.exits.find(e=>e.to===i);
  useCity(a);const ra=ea.out.map(q=>cmap(q[0],q[1],0));useCity(b);const rb=eb.out.map(q=>cmap(q[0],q[1],0)).reverse();
  const pa=ra[ra.length-1].clone().normalize(),pb=rb[0].clone().normalize(),ang=pa.angleTo(pb),n=Math.ceil(ang*R/2.5),side=new V3().crossVectors(pa,pb).normalize();
  let best=null,bs=1e9;
  for(let tr=0;tr<16;tr++){const ph=rnd(0,6),amp=rnd(0,16)*(tr%2?1:-1),mid=[];
   for(let s=1;s<n;s++){const t=s/n,q=pa.clone().multiplyScalar(Math.sin((1-t)*ang)).addScaledVector(pb,Math.sin(t*ang)).divideScalar(Math.sin(ang));
    q.addScaledVector(side,amp/R*Math.sin(t*Math.PI)*(1+.4*Math.sin(t*Math.PI*3+ph)));mid.push(q.normalize().multiplyScalar(R))}
   let bad=0;for(const q of mid){for(const k of cities)if(k!==a&&k!==b&&angTo(q,k.C)<k.rad+8)bad+=3;for(const m of mids)for(let x=0;x<m.length;x+=2)if(m[x].distanceToSquared(q)<(RW+8)**2)bad++}
   if(bad<bs){bs=bad;best=mid}if(!bad)break}
  mids.push(best);hw.push(linkEdge({a:ea.node,b:eb.node,wp:[...ra,...best,...rb],kind:'hwy'}))}
 const hwPts=[];for(const e of hw)for(const p of along3(e.wp,6))hwPts.push(p);
 const inCity=(p,m)=>cities.some(k=>angTo(p,k.C)<k.rad+(m||0));
 const nearHw=(p,d)=>hwPts.some(q=>q.distanceToSquared(p)<d*d);
 // --- rivers: meander across the open land, steering away from cities
 for(let r=0;r<5;r++){let p=null;for(let t=0;t<200&&!p;t++){const q=rndDir().multiplyScalar(R);if(!inCity(q,30))p=q}if(!p)continue;
  let h=perp(p.clone().normalize()).applyAxisAngle(p.clone().normalize(),rnd(0,6.28)),wpr=[p.clone()],w=rnd(9,13);
  for(let s=0;s<140;s++){const up=p.clone().normalize();h.addScaledVector(up,-h.dot(up)).normalize();let turn=rnd(-.12,.12);
   for(const k of cities){const d=angTo(p,k.C);if(d<k.rad+40){const away=p.clone().normalize().sub(k.C).normalize();turn+=Math.sign(h.clone().cross(up).dot(away))*-.18}}
   h.applyAxisAngle(up,turn);const np=p.clone().addScaledVector(h,3).setLength(R);if(inCity(np,12))break;p=np;wpr.push(p.clone())}
  if(wpr.length>25)rivers.push({wp:wpr,w})}
 // --- height map
 HMAP.fill(0);HMASK.fill(0);FUR.fill(0);
 for(let i=0;i<HW*HH;i++){const x=GDX[i],y=GDY[i],z=GDZ[i];HMAP[i]=(Math.sin(x*5.1+y*2)*Math.sin(z*4.3+1)+Math.sin(x*11+z*9)*.35)*.9}
 const peaks=[];
 for(let m=0;m<22;m++){let p=null;for(let t=0;t<300&&!p;t++){const q=rndDir().multiplyScalar(R);if(!inCity(q,40)&&!nearHw(q,34)&&q.distanceTo(new V3(0,R,0))>45&&rivers.every(rv=>rv.wp.every(w=>w.distanceToSquared(q)>26*26)))p=q}if(!p)continue;
  let h=perp(p.clone().normalize()).applyAxisAngle(p.clone().normalize(),rnd(0,6.28));const np=ri(3,7);
  for(let k=0;k<np;k++){const up=p.clone().normalize();h.addScaledVector(up,-h.dot(up)).normalize().applyAxisAngle(up,rnd(-.5,.5));
   const pk=p.clone();if(!inCity(pk,30)&&!nearHw(pk,26))peaks.push({p:pk,h:rnd(9,24),r:rnd(15,25)});p=p.clone().addScaledVector(h,rnd(9,14)).setLength(R)}}
 for(const pk of peaks)stamp(pk.p,pk.r*1.9/R,(i,d)=>{const f=Math.exp(-((d/pk.r)**2)*1.6)*pk.h*(1+.18*Math.sin(GDX[i]*90+GDZ[i]*70));if(f>HMAP[i])HMAP[i]=f;if(f>5)HMASK[i]=3});
 for(const k of cities)stamp(k.C,(k.rad+30)/R,(i,d)=>{const f=clamp((d-k.rad)/30,0,1);HMAP[i]*=f*f;if(HMASK[i]===3&&f<.5)HMASK[i]=0});
 for(const p of hwPts)stamp(p,14/R,(i,d)=>{const f=clamp((d-RW/2-2)/8,0,1);HMAP[i]*=f});
 lmSites(inCity,nearHw);
 // --- forests (marked before rivers so banks win)
 for(let f=0;f<34;f++){let c=null;for(let t=0;t<200&&!c;t++){const q=rndDir().multiplyScalar(R);if(!inCity(q,12)&&!nearHw(q,14)&&hAt(q)<3)c=q}if(c){const fr=rnd(14,24);forests.push({c,r:fr});stamp(c,fr/R,(i,d)=>{if(!HMASK[i])HMASK[i]=2})}}
 for(const rv of rivers)for(const p of along3(rv.wp,1.5))stamp(p,(rv.w/2+5)/R,(i,d)=>{const f=d<rv.w/2-.5?-3.2:-3.2+(d-rv.w/2+.5)/5.5*4.2;if(f<HMAP[i])HMAP[i]=f;HMASK[i]=1});
 // --- bridges wherever a highway crosses a river
 for(const e of hw){let span=null;const flush=()=>{if(span&&span.length>1){const wp=span;const c=wp[Math.floor(wp.length/2)].clone();gs.bridges.push({wp,c,r2:(wp[0].distanceTo(wp[wp.length-1])/2+8)**2})}span=null};
  for(let i=0;i<e.wp.length;i++){const p=e.wp[i],wet=rivers.some(rv=>rv.wp.some(q=>q.distanceToSquared(p)<(rv.w/2+4)**2));if(wet){(span=span||[e.wp[Math.max(0,i-1)]]).push(p)}else if(span){span.push(p);flush()}}flush()}
 // --- roads, water, bridges
 const dp=[],dc=[],ASP=0x2e2a3d,SW=0xa69fbd,DASH=0x7ff5e9;
 for(const e of gs.edges){if(e.kind==='side'||e.kind==='ring'||e.kind==='conn')ribbon3(dp,dc,e.wp,RW+3.2,.045,SW);ribbon3(dp,dc,e.wp,RW,.06,ASP);
  const ds=along3(e.wp,2.5);if(ds.length>3)ribbon3(dp,dc,ds.slice(1,-1),.28,.09,DASH,true)}
 for(const k of cities){useCity(k);for(const q of k.culs){const cp=cmap(q[0],q[1],0);disc3(dp,dc,cp,7.2,.044,SW);disc3(dp,dc,cp,5.6,.058,ASP)}}
 const BR=TOON({color:0xcfc6e6}),PIL=TOON({color:0x8c84a6});
 for(const b of gs.bridges){ribbon3(dp,dc,b.wp,RW+2.4,.03,0xcfc6e6);
  for(let i=1;i<b.wp.length;i++)for(const sd of[-1,1]){const a=b.wp[i-1],c2=b.wp[i],up=a.clone().normalize(),sdv=c2.clone().sub(a).cross(up).normalize(),m=a.clone().lerp(c2,.5).addScaledVector(sdv,sd*(RW/2+1)).setLength(R+.55);
   const rail=new THREE.Mesh(BOXG,BR);rail.position.copy(m);orient(rail,up,c2.clone().sub(a).normalize());rail.scale.set(.25,1,a.distanceTo(c2)+.05);gs.world.add(rail)}
  const mid=b.wp[Math.floor(b.wp.length/2)],up=mid.clone().normalize();for(const sd of[-1,1]){const t=b.wp[Math.min(b.wp.length-1,Math.floor(b.wp.length/2)+1)].clone().sub(mid).normalize(),s2=t.clone().cross(up).normalize();
   const pl=new THREE.Mesh(CYL,PIL);pl.position.copy(mid).addScaledVector(s2,sd*RW/3).setLength(R-1.6);orient(pl,up,t);pl.scale.set(1.1,3.4,1.1);gs.world.add(pl)}}
 const dg=new THREE.BufferGeometry();dg.setAttribute('position',new THREE.Float32BufferAttribute(dp,3));dg.setAttribute('color',new THREE.Float32BufferAttribute(dc,3));dg.computeVertexNormals();
 {const dm=new THREE.Mesh(dg,addCracks(TOON({vertexColors:true,roughness:.95,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2}),2));gs.world.add(dm);terrainMeshes.push(dm)}
 // --- buildings and props per city
 for(const k of cities){useCity(k);
  for(const e of hw)for(const q of e.wp)if(angTo(q,k.C)<k.rad+20){const a=cinv(q);gs.segs.push([a[0],a[1],a[0]+.01,a[1]])}
  const big=k.big,plazas=[],alleys=[],used=new Set(),NBc=(gs.NB-1)/2,civ=[ri(0,1)?0:gs.NB-1,ri(0,1)?0:gs.NB-1];k.indA=rnd(0,6.28);
  // what a block is for: a downtown core, shops and entertainment around it, one civic block, homes in the corners
  const ctx={near:RW/2+9,sd:(b,x,y,z)=>{toWorld(b,_wv.set(x,y,z),_wv2);const q=cinv(_wv2);return roadDist(q[0],q[1])}};
  const wpick=pool=>{let r=Math.random()*pool.reduce((s0,e0)=>s0+e0[1],0);for(const q of pool){r-=q[1];if(r<=0)return q}return pool[0]};
  const fitPool=(zone,lw,ld)=>ZONES[zone].filter(([n])=>{const A=ARCH[n];return lw-1>=A.size[0]&&ld-1>=A.size[0]&&!(A.sp.single&&used.has(n))});
  // fill a lot: the first building goes in a random corner, then the two strips left over are filled the same way (smaller types), so blocks end up solid
  const pickSpec=(zone,lw,ld,dcl)=>{const pool=fitPool(zone,lw,ld);
   for(let t=0;t<6&&pool.length;t++){const e0=wpick(pool),spec=buildSpec(e0[0],lw,ld,dcl);if(!spec){pool.splice(pool.indexOf(e0),1);continue}if(spec.single)used.add(e0[0]);return spec}return null};
  const greenery=(x0,y0,x1,y1)=>{if(x1-x0<4||y1-y0<4)return;if(x1-x0>=6&&y1-y0>=6)quadGrid(dp,dc,x0+.5,y0+.5,x1-.5,y1-.5,.045,0x3f9a66,3);
   const n=Math.min(6,Math.floor((x1-x0)*(y1-y0)/22));for(let i=0;i<n;i++)addProp(pick(['treeA','treeB','treeA','bench','flowerbed','planter']),rnd(x0+1,x1-1),rnd(y0+1,y1-1))};
  const fillLot=(zone,x0,y0,x1,y1,dcl,depth)=>{const lw=Math.floor(x1-x0),ld=Math.floor(y1-y0);if(lw<7||ld<7){greenery(x0,y0,x1,y1);return}
   const spec=pickSpec(zone,lw,ld,dcl);if(!spec){greenery(x0,y0,x1,y1);return}
   const nx=spec.nx,nz=spec.nz,sx=Math.random()<.5,sz=Math.random()<.5,bx0=sx?x0:x1-nx,bz0=sz?y0:y1-nz,G3=1.4;
   makeShaped(spec,bx0+nx/2,bz0+nz/2,0,ctx);if(depth>=2){return}
   fillLot(zone==='downtown'||zone==='civic'?'midtown':zone,sx?x0+nx+G3:x0,y0,sx?x1:x1-nx-G3,y1,dcl*.6,depth+1);
   fillLot(zone==='downtown'||zone==='civic'?'midtown':zone,sx?x0:x1-nx,sz?y0+nz+G3:y0,sx?x0+nx:x1,sz?y1:y1-nz-G3,dcl*.6,depth+1)};
  const zoneOf=(bi,bj)=>{const dd=Math.hypot(bi-NBc,bj-NBc);if(dd<(big?1.2:.5))return big?'downtown':'town';if(dd<(big?1.7:1.2))return big?'midtown':'commercial';return bi===civ[0]&&bj===civ[1]?'civic':'residential'};
  for(let bi=0;bi<gs.NB;bi++)for(let bj=0;bj<gs.NB;bj++){
   const a0=-gs.HC+bi*gs.BP+RW/2+2.2,a1=-gs.HC+(bi+1)*gs.BP-RW/2-2.2,b0=-gs.HC+bj*gs.BP+RW/2+2.2,b1=-gs.HC+(bj+1)*gs.BP-RW/2-2.2,dc0=Math.hypot((a0+a1)/2,(b0+b1)/2)/(gs.HC*1.2),r=Math.random(),zone=zoneOf(bi,bj);
   if(r<(zone==='civic'||zone==='downtown'?.08:.14)){plazas.push([a0,b0,a1,b1,zone]);quadGrid(dp,dc,a0,b0,a1,b1,.04,zone==='downtown'||zone==='civic'||zone==='midtown'?0xb7a9cc:0x3f9a66,3);continue}
   const m=(a0+a1)/2+rnd(-2,2),n=(b0+b1)/2+rnd(-2,2),G2=1.4,q2=Math.random();let lots=[[a0,b0,a1,b1]];
   const nl=zone==='downtown'?(q2<.5?1:2):zone==='civic'?(q2<.6?1:2):(q2<.35?1:q2<.8?2:4);
   if(nl===2){if(Math.random()<.5){lots=[[a0,b0,m-G2,b1],[m+G2,b0,a1,b1]];alleys.push([[m,b0],[m,b1]])}else{lots=[[a0,b0,a1,n-G2],[a0,n+G2,a1,b1]];alleys.push([[a0,n],[a1,n]])}}
   else if(nl===4){lots=[[a0,b0,m-G2,n-G2],[m+G2,b0,a1,n-G2],[a0,n+G2,m-G2,b1],[m+G2,n+G2,a1,b1]];alleys.push([[m,b0],[m,b1]],[[a0,n],[a1,n]])}
   for(const[x0,y0,x1,y1]of lots)fillLot(zone,x0,y0,x1,y1,1-Math.min(dc0,1),0)}
  const placed=[],free=(u,v,r,gap)=>roadDist(u,v)>r+RW/2+(gap||2)&&placed.every(o=>Math.hypot(o[0]-u,o[1]-v)>o[2]+r+2)&&!(Math.abs(u)<gs.HC+RW/2+r+1&&Math.abs(v)<gs.HC+RW/2+r+1);
  // between the grid and the ring road: shops and homes, an industrial sector, schools, hospitals, gas stations
  for(let t=0,q=0;t<1800&&q<k.mid;t++){const a=rnd(0,6.283),d=rnd(gs.HC,ringR(a)-RW),u=d*Math.cos(a),v=d*Math.sin(a),ind=Math.abs(((a-k.indA+3*Math.PI)%(2*Math.PI))-Math.PI)<1.05,
    zone=ind?'industrial':big?'ring':'townRing',pool=ZONES[zone].filter(([nm])=>!(ARCH[nm].sp.single&&used.has(nm)));if(!pool.length)continue;
   const e0=wpick(pool),A0=ARCH[e0[0]],spec=buildSpec(e0[0],ri(A0.size[0],A0.size[1])+1,ri(A0.size[0],A0.size[1])+1,0);if(!spec)continue;
   const r=.5*Math.hypot(spec.nx,spec.nz),rd=roadDist(u,v);
   if(Math.hypot(u,v)+r>ringR(a)-RW/2-2||rd>r+RW/2+9||!free(u,v,r))continue;
   placed.push([u,v,r]);q++;if(spec.single)used.add(e0[0]);const sg=nearestSeg(u,v);makeShaped(spec,u,v,Math.atan2(sg[2]-sg[0],sg[3]-sg[1]),ctx)}
  const houses=[];
  for(let t=0,q=0;t<3000&&q<k.houses;t++){const a=rnd(0,6.283),d=rnd(gs.RING+8,gs.OUTR+12),u=d*Math.cos(a),v=d*Math.sin(a),spec=buildSpec('house',9,9,0),r=.5*Math.hypot(spec.nx,spec.nz);
   const rd=roadDist(u,v);if(rd>r+RW/2+7||!free(u,v,r,1.5))continue;placed.push([u,v,r]);q++;
   const sg=nearestSeg(u,v),yaw=Math.atan2(sg[2]-sg[0],sg[3]-sg[1]);makeShaped(spec,u,v,yaw,ctx);houses.push([u,v,r,yaw])}
  const GL=[];for(let i=0;i<=gs.NB;i++)GL.push(-gs.HC+i*gs.BP);
  // intersections: zebra crossings on every arm, a stop line, and traffic lights on two opposite corners
  for(let i=0;i<=gs.NB;i++)for(let j=0;j<=gs.NB;j++){const U=GL[i],V=GL[j],edgeI=i===0||i===gs.NB,edgeJ=j===0||j===gs.NB;
   for(const[du,dv]of[[1,0],[-1,0],[0,1],[0,-1]]){const wu=du!==0;if((wu&&((du>0&&i===gs.NB)||(du<0&&i===0)))||(!wu&&((dv>0&&j===gs.NB)||(dv<0&&j===0))))continue;
    const off=RW/2+1.7;for(let t=-RW/2+.6;t<=RW/2-.5;t+=1.15){const cu=wu?U+du*off:U+t,cv=wu?V+t:V+dv*off;
     if(wu)quadGrid(dp,dc,cu-1.15,cv-.3,cu+1.15,cv+.3,.075,0xf4f1fa,3);else quadGrid(dp,dc,cu-.3,cv-1.15,cu+.3,cv+1.15,.075,0xf4f1fa,3)}
    const sl=RW/2+3.7;if(wu)quadGrid(dp,dc,U+du*sl-.2,V-(du>0?RW/2:0),U+du*sl+.2,V+(du>0?0:RW/2),.075,0xf4f1fa,3);else quadGrid(dp,dc,U-(dv>0?RW/2:0),V+dv*sl-.2,U+(dv>0?0:RW/2),V+dv*sl+.2,.075,0xf4f1fa,3)}
   if(!(edgeI&&edgeJ)){const o=RW/2+1.5;addProp('tlight',U+o,V+o,Math.atan2(-1,-1));addProp('tlight',U-o,V-o,Math.atan2(1,1))}}
  for(const e of gs.edges){if(!e.pts||angTo(e.wp[0],k.C)>k.rad+30)continue;const pts=subdiv(e.pts,3),gr=e.kind==='grid',off=RW/2+(gr?1:1.1);
   for(const o of along(pts,gr?6.5:9)){const nx=o.tv,ny=-o.tu;
    for(const sd of[-1,1]){if(gr&&GL.some(L=>Math.abs(o.u-L)<RW)&&GL.some(M=>Math.abs(o.v-M)<RW))continue;
     const r=Math.random(),ty=r<.3?'lamp':r<.55?pick(['treeA','treeB']):r<.66?'bench':r<.74?'hydrant':r<.8?'mailbox':r<.86?'busstop':r<.94?'planter':'cone';
     const u=o.u+nx*off*sd,v=o.v+ny*off*sd;if(!gr&&Math.abs(u)<gs.HC+5&&Math.abs(v)<gs.HC+5)continue;
     addProp(ty,u,v,Math.atan2(o.tu,o.tv)+(sd>0?Math.PI:0)+(ty==='bench'||ty==='busstop'?0:rnd(-.3,.3)));if(ty==='busstop'&&gr)gs.busStops.push(cmap(u,v,0).normalize().multiplyScalar(R))}}}
  for(const[a,b]of alleys)for(const o of along(line(a,b,2),4)){if(Math.random()<.55)addProp(pick(['dumpster','crates','crates','cone']),o.u+o.tv*rnd(-.6,.6),o.v-o.tu*rnd(-.6,.6),Math.atan2(o.tu,o.tv))}
  for(const[a0,b0,a1,b1,zone]of plazas){const cx=(a0+a1)/2,cz=(b0+b1)/2,sq=zone==='downtown'||zone==='civic';addProp('fountain',cx,cz,0);if(sq){addProp('statue',cx+rnd(8,11),cz,rnd(0,6));addProp('statue',cx-rnd(8,11),cz,rnd(0,6));for(let i=0;i<3;i++)addProp('newsstand',rnd(a0+2,a1-2),rnd(b0+2,b1-2))}else for(let i=0;i<2;i++)addProp('kiosk',rnd(a0+3,a1-3),rnd(b0+3,b1-3));
   for(let i=0;i<(sq?8:14);i++)addProp(pick(sq?['bench','bench','planter','lamp','flowerbed','trashcan']:['treeA','treeB','treeA','treeB','bench','flowerbed','lamp']),rnd(a0+1,a1-1),rnd(b0+1,b1-1))}
  for(const[u,v,r,yaw]of houses){for(let i=0;i<3;i++){const a=rnd(0,6.28),d=r+rnd(1.5,3.5);addProp(pick(['treeA','treeB']),u+Math.cos(a)*d,v+Math.sin(a)*d)}
   addProp('mailbox',u+Math.sin(yaw)*(r+1.6),v+Math.cos(yaw)*(r+1.6),yaw)}}
 lmBuild();
 footRelief();
 { // --- planet surface: displaced, low-poly faceted, coloured by zone
 const pg0=new THREE.SphereGeometry(R,360,200),pa0=pg0.attributes.position,cols=[],p=new V3(),c=new THREE.Color();
 const G1=new THREE.Color(0x1a5a4e),G2=new THREE.Color(0x2f8a5c),F1=new THREE.Color(0x134a3c),K1=new THREE.Color(0x6f6888),K2=new THREE.Color(0x817a9a),M1=new THREE.Color(0x7d7092),M2=new THREE.Color(0x938aa6),
  ROCK=new THREE.Color(0x6c5a86),SNOW=new THREE.Color(0xf6eefc),SAND=new THREE.Color(0xd9c49c);
 for(let i=0;i<pa0.count;i++){p.fromBufferAttribute(pa0,i);const h=hAt(p),n=clamp((Math.sin(p.x*.05)*Math.sin(p.y*.04+1)*Math.sin(p.z*.06)+Math.sin(p.x*.14+p.y*.11)*.25)*.6+.5,0,1);
  let best=null,bd=1e9;for(const k of cities){const d=angTo(p,k.C);if(d<bd){bd=d;best=k}}
  if(bd<best.rad+4){useCity(best);const[u,v]=cinv(p),lim=gs.HC+RW/2+1.5;if(Math.abs(u)<lim&&Math.abs(v)<lim)c.copy(K1).lerp(K2,n);else if(Math.hypot(u,v)<ringR(Math.atan2(v,u))+RW/2+2)c.copy(M1).lerp(M2,n);else c.copy(G1).lerp(G2,n)}
  else{const m=maskAt(p);if(m===1)c.copy(SAND).lerp(G2,clamp((h+1)/3,0,.6));else if(h>16)c.copy(SNOW);else if(h>4.5)c.copy(ROCK).lerp(SNOW,clamp((h-11)/6,0,1)*.4).offsetHSL(0,0,n*.06);else if(m===2)c.copy(F1).lerp(G1,n*.5);else c.copy(G1).lerp(G2,n)}
  p.setLength(R+h);pa0.setXYZ(i,p.x,p.y,p.z);cols.push(c.r,c.g,c.b)}
 pg0.setAttribute('color',new THREE.Float32BufferAttribute(cols,3));const pg=pg0.toNonIndexed();pg.computeVertexNormals();
 {const gm=new THREE.Mesh(pg,addCracks(TOON({vertexColors:true,roughness:.95}),2));gm.userData.ground=1;gs.world.add(gm);terrainMeshes.push(gm)}
 }
 initWater();
 // --- the open land: forests, scattered trees, crystals, lamps along highways
 const wild=(q,road)=>!inCity(q,4)&&!nearHw(q,road||8)&&maskAt(q)!==1&&gs.LMS.every(s=>s.q.distanceTo(q)>s.r+5);
 for(const f of forests){const up=f.c.clone().normalize(),ax=perp(up);for(let i=0;i<Math.round(f.r*2.2);i++){const q=f.c.clone().applyAxisAngle(ax.clone().applyAxisAngle(up,rnd(0,6.28)),Math.sqrt(Math.random())*f.r/R);
  if(wild(q)&&hAt(q)<4)addPropW(pick(['treeA','treeB']),q)}}
 for(let i=0;i<640;i++){const d=rndDir().multiplyScalar(R);if(!wild(d)||d.distanceTo(new V3(0,R,0))<8)continue;const h=hAt(d);if(h>6){if(Math.random()<.35)makeRock(d.clone().normalize())}else if(Math.random()<.7)addPropW(pick(['treeA','treeB']),d)}
 for(const e of hw)for(const q of along3(e.wp,14)){if(inCity(q,2))continue;const up=q.clone().normalize(),s=perp(up);addPropW('lamp',q.clone().addScaledVector(s,RW/2+1.2))}
 initProps();
 const dg2=new THREE.BufferGeometry();dg2.setAttribute('position',new THREE.Float32BufferAttribute(dp.slice(dg.attributes.position.array.length),3));
 if(dp.length>dg.attributes.position.array.length){dg2.setAttribute('color',new THREE.Float32BufferAttribute(dc.slice(dg.attributes.color.array.length),3));dg2.computeVertexNormals();{const m2=new THREE.Mesh(dg2,addCracks(TOON({vertexColors:true,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2}),2));gs.world.add(m2);terrainMeshes.push(m2)}}
 for(let i=0;i<56;i++)makeCar();for(let i=0;i<8;i++)makeCar('bus');
 P.pos.set(0,GR(new V3(0,R,0)),0);P.vel.set(0,0,0);P.latAcc.set(0,0,0);P.fwd.set(0,0,1);P.face.set(0,0,1);P.dashBuf=0;P.lunge=0;P.bncT=0;P.thruAt=-9;gs.pitch=-.2;gs.snapCam=true;gs.capeReady=false;P.dashT=0;P.boostT=0;P.stage=0;P.spdK=0;P.bank=0;P.dig=null;P.punchT=9;
 $('bossbar').style.display='none';updateObj()}
export {angTo,buildWorld,cities,rivers};
