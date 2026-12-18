import {TOON} from './renderer.js';
import {gs} from './state.js';
import {V3} from './util.js';
import {THREE} from '../lib/three.js';
// ---------- constants, geometry, materials
// SZ: size of the hero and of everyone on foot against the world (1 = 2.5 m tall hero). Model scale, body offsets,
// collision and camera distance all follow it; speeds are tuned to match in core/tuning.js
const SZ=.7;
// R: planet radius. It was 150; 188 is 25% more room (56% more surface) for the bigger, more detailed cities
const R=188,S=1,G=30,SINK=.3,RW=7,GOAL=10,FLOOR=5;gs.NB=4;gs.BP=40;gs.HC=gs.NB*gs.BP/2;
const FAC=[0xd9739a,0x8c7ad8,0x45ab9b,0xe0a35a,0x5a8fd6,0xc95b72,0x78b85e,0xdc8556,0xa98ad6,0x4fb6c0];
const CARC=[0xd64545,0x3d7bd9,0xf2c14e,0xeeeeee,0x2b2b2b,0x4caf7a,0xff8a3c];
const BOXG=new THREE.BoxGeometry(1,1,1),CYL=new THREE.CylinderGeometry(.5,.5,1,8),ICO=new THREE.IcosahedronGeometry(1,1),
 CELLG=new THREE.BoxGeometry(1,1,1),RINGG=new THREE.RingGeometry(.9,1,48),DISC=new THREE.CircleGeometry(1,40),SPH=new THREE.IcosahedronGeometry(1,2),
 TRUNK=new THREE.CylinderGeometry(.15,.2,1.2,5),CONE=new THREE.ConeGeometry(.9,2.4,6),ROCK=new THREE.DodecahedronGeometry(.7,0),SHARD=new THREE.IcosahedronGeometry(.6,0),
 ORBG=new THREE.OctahedronGeometry(.6),WHEEL=new THREE.CylinderGeometry(.36,.36,.3,10),TRACER=new THREE.BoxGeometry(.08,.08,1.2),BEAM=new THREE.CylinderGeometry(.5,.5,1,6);
const MC=new Map(),cmat=c=>{if(!MC.has(c))MC.set(c,TOON({color:c,flatShading:true,roughness:.85}));return MC.get(c)};
const mat=(c,e)=>TOON({color:c,roughness:.6,flatShading:true,emissive:e||0});
const fxMat=(c,o)=>new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:o,depthWrite:false,blending:THREE.AdditiveBlending});
// facade textures: one tile = 2 cells wide x one storey (5 cells) tall, mapped from each cell's position so walls read as one surface
function tex(draw){const c=document.createElement('canvas');c.width=64;c.height=128;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,64,128);draw(x);
 const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.NearestFilter;t.anisotropy=4;return t}
const TEX=[
 tex(x=>{x.fillStyle='#2a2f5a';x.fillRect(10,18,44,74);x.fillStyle='#5b6fb0';x.fillRect(10,18,44,14)}),
 tex(x=>{x.fillStyle='#24345e';x.fillRect(0,22,64,70);x.fillStyle='#4d74a8';x.fillRect(0,22,64,12);x.fillStyle='#fff';x.fillRect(31,22,2,70)}),
 tex(x=>{x.fillStyle='#2c5a78';x.fillRect(3,8,58,96);x.fillStyle='#62b3c9';x.fillRect(3,8,58,22);x.fillStyle='#fff';x.fillRect(31,8,2,96)})];
const SHELL=TEX.map(t=>{const m=TOON({map:t,roughness:.7});
 m.onBeforeCompile=sh=>{sh.vertexShader=sh.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
#ifdef USE_INSTANCING
 vec3 lp=(instanceMatrix*vec4(position,1.0)).xyz;vec3 an=abs(normal);
 if(an.y>0.5)vMapUv=vec2(0.01,0.995);else vMapUv=(an.x>0.5?lp.zy:lp.xy)*vec2(0.5,${(1/FLOOR).toFixed(3)});
#endif`)};return m});
const COREM=TOON({roughness:.95,flatShading:true});
// cracks drawn by the surfaces themselves: a voronoi crack network inside the grab radius,
// clipped to the grabbed building's own volume so it can never spill past its edges
const CRK={cC:{value:new V3()},cR:{value:0},cK:{value:0},cInv:{value:new THREE.Matrix4()},cMin:{value:new V3()},cMax:{value:new V3()},cSeed:{value:0}};
const CRK_HEAD=`uniform vec3 cC,cMin,cMax;uniform float cR,cK,cSeed;uniform mat4 cInv;varying vec3 vCrW;
vec3 crkH(vec3 p){p=vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6)));return fract(sin(p)*43758.5453);}
float crkV(vec3 x){vec3 p=floor(x),f=fract(x);float d1=8.,d2=8.;for(int k=-1;k<=1;k++)for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec3 b=vec3(float(i),float(j),float(k));vec3 r=b+crkH(p+b)-f;float d=dot(r,r);if(d<d1){d2=d1;d1=d;}else if(d<d2)d2=d;}return sqrt(d2)-sqrt(d1);}
`;
const CRK_BODY=`if(cR>0.&&abs(cK-float(CRK_KIND))<.5){float dd=distance(vCrW,cC);bool ok=dd<cR;
#if CRK_KIND==1
 vec3 lp=(cInv*vec4(vCrW,1.)).xyz;ok=ok&&all(greaterThan(lp,cMin))&&all(lessThan(lp,cMax));
#endif
 if(ok){float m=1.-dd/cR;float e=crkV(vCrW*.85+cSeed);float w=.025+.1*m;float c=1.-smoothstep(w*.55,w,e);
  float e2=crkV(vCrW*2.2+cSeed*1.7);c=max(c,(1.-smoothstep(.015,.045,e2))*smoothstep(.25,.75,m)*.85);
  gl_FragColor.rgb*=1.-.28*m*m;gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.09,.02,.13),c);}}
`;
function addCracks(m,kind){m.defines=Object.assign(m.defines||{},{CRK_KIND:kind});const prev=m.onBeforeCompile;const tag='crk'+kind+(m.map?'m':'')+(m.vertexColors?'v':'');
 m.customProgramCacheKey=()=>tag;
 m.onBeforeCompile=(sh,r)=>{if(prev)prev(sh,r);Object.assign(sh.uniforms,CRK);
  sh.vertexShader='varying vec3 vCrW;\n'+sh.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n#ifdef USE_INSTANCING\nvCrW=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;\n#else\nvCrW=(modelMatrix*vec4(transformed,1.)).xyz;\n#endif');
  sh.fragmentShader=CRK_HEAD+sh.fragmentShader.replace('#include <tonemapping_fragment>',CRK_BODY+'#include <tonemapping_fragment>')};return m}
SHELL.forEach(m=>addCracks(m,1));addCracks(COREM,1);
const ITEMS=[
 {k:'knuckles',name:'Brass knuckles',desc:'+25% punch damage, +15% punch area',col:0xffd166},
 {k:'boots',name:'Comet boots',desc:'+15% run speed, +5% flight speed',col:0x8fd3ff},
 {k:'core',name:'Seismic core',desc:'Much bigger punch area',col:0xff8f3f},
 {k:'leech',name:'Leech gland',desc:'Heal 3 HP on hit',col:0x7cf29a},
 {k:'hide',name:'Titan hide',desc:'+25 max HP',col:0xc49bff}];
export {SZ,BEAM,BOXG,CARC,CELLG,CONE,COREM,CRK,CYL,DISC,FAC,FLOOR,G,GOAL,ICO,ITEMS,ORBG,R,RINGG,RW,S,SHARD,SHELL,SINK,SPH,TRACER,WHEEL,addCracks,cmat,fxMat,mat};
