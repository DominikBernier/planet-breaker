'use strict';
{
// shared mutable game state: every variable that several parts of the game reassign
const gs={};
// ---------- helpers
const V3=THREE.Vector3,Q4=THREE.Quaternion,$=id=>document.getElementById(id);
const rnd=(a,b)=>a+Math.random()*(b-a),ri=(a,b)=>Math.floor(rnd(a,b+1)),pick=a=>a[Math.floor(Math.random()*a.length)];
const clamp=(x,a,b)=>x<a?a:x>b?b:x,damp=(a,b,k,dt)=>a+(b-a)*(1-Math.exp(-k*dt));
const rndDir=()=>{const u=rnd(-1,1),t=rnd(0,6.2832),s=Math.sqrt(1-u*u);return new V3(s*Math.cos(t),u,s*Math.sin(t))};
const perp=u=>new V3().crossVectors(Math.abs(u.y)<.9?new V3(0,1,0):new V3(1,0,0),u).normalize();
const _m=new THREE.Matrix4(),_q=new Q4(),_v=new V3(),_v2=new V3(),_w=new V3(),_o=new THREE.Object3D(),_c=new THREE.Color();
const ZERO=new THREE.Matrix4().makeScale(0,0,0),YAX=new V3(0,1,0),ZAX=new V3(0,0,1);
function basis(up,fwd,q){const r=new V3().crossVectors(fwd,up).normalize();_m.makeBasis(r,up,new V3().crossVectors(r,up));return q.setFromRotationMatrix(_m)}
const orient=(o,up,fwd)=>basis(up,fwd,o.quaternion);
const TOUCH=matchMedia('(pointer: coarse)').matches&&navigator.maxTouchPoints>0;

// ---------- renderer
const renderer=new THREE.WebGLRenderer({antialias:false});renderer.setClearColor(0x000000,0); // empty pixels keep alpha 0 so effects drawn against the sky get composited over it
renderer.setPixelRatio(Math.min(devicePixelRatio,TOUCH?1.5:2));renderer.setSize(innerWidth,innerHeight);
document.body.prepend(renderer.domElement);
const scene=new THREE.Scene();
const camera=new THREE.PerspectiveCamera(70,innerWidth/innerHeight,.45,3000);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
scene.add(new THREE.HemisphereLight(0xb8d0ff,0x2a3260,.42));
const sun=new THREE.DirectionalLight(0xfff0d8,.95);scene.add(sun);
const GRAD=(()=>{const v=[70,70,70,135,135,205,205,255,255],d=new Uint8Array(v.length*4);v.forEach((x,i)=>{d[i*4]=d[i*4+1]=d[i*4+2]=x;d[i*4+3]=255});
 const t=new THREE.DataTexture(d,v.length,1,THREE.RGBAFormat);t.minFilter=t.magFilter=THREE.LinearFilter;t.generateMipmaps=false;t.needsUpdate=true;return t})();
const TOON=o=>{o=Object.assign({},o);delete o.roughness;delete o.metalness;delete o.flatShading;o.gradientMap=GRAD;return new THREE.MeshToonMaterial(o)};
// ---------- constants, geometry, materials
const R=150,S=1,G=30,SINK=.3,RW=7,GOAL=10,FLOOR=5;gs.NB=3;gs.BP=40;gs.HC=gs.NB*gs.BP/2;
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
 if(an.y>0.5)vUv=vec2(0.01,0.995);else vUv=(an.x>0.5?lp.zy:lp.xy)*vec2(0.5,${(1/FLOOR).toFixed(3)});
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
 {k:'boots',name:'Comet boots',desc:'+15% move speed',col:0x8fd3ff},
 {k:'core',name:'Seismic core',desc:'Much bigger punch area',col:0xff8f3f},
 {k:'leech',name:'Leech gland',desc:'Heal 3 HP on hit',col:0x7cf29a},
 {k:'hide',name:'Titan hide',desc:'+25 max HP',col:0xc49bff}];

// ---------- look: soft cel-shading, ink outlines, alien dusk atmosphere, anime impact frames
const RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
const PR=TOUCH?Math.min(devicePixelRatio,1.15):Math.min(Math.max(devicePixelRatio,1.25),2);
const rt=new THREE.WebGLRenderTarget(1,1,{minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});rt.depthTexture=new THREE.DepthTexture();rt.depthTexture.type=THREE.UnsignedIntType;
const postU={tC:{value:rt.texture},tD:{value:rt.depthTexture},res:{value:new THREE.Vector2(1,1)},near:{value:camera.near},far:{value:camera.far},
 invProj:{value:new THREE.Matrix4()},camW:{value:new THREE.Matrix4()},up:{value:new V3(0,1,0)},sunD:{value:new V3(1,0,0)},
 ink:{value:0},lines:{value:0},atmo:{value:0},atmoC:{value:new THREE.Color(.85,.1,.45)},space:{value:1},camP:{value:new V3()},iC:{value:new THREE.Vector2(.5,.5)},seed:{value:0},focus:{value:0}};
const postM=new THREE.ShaderMaterial({uniforms:postU,depthTest:false,depthWrite:false,
 vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
 fragmentShader:`uniform sampler2D tC,tD;uniform vec2 res,iC;uniform float near,far,ink,lines,seed,focus,atmo,space;uniform vec3 camP;uniform vec3 atmoC;uniform mat4 invProj,camW;uniform vec3 up,sunD;varying vec2 vUv;
float lin(float d){float z=d*2.-1.;return 2.*near*far/(far+near-z*(far-near));}
float iw(vec2 o){return 1./lin(texture2D(tD,vUv+o).x);}
float h1(float n){return fract(sin(n)*43758.5453);}
void main(){
 vec2 px=1./res;float d=texture2D(tD,vUv).x;vec3 col=texture2D(tC,vUv).rgb;
 vec4 v=invProj*vec4(vUv*2.-1.,1.,1.);v/=v.w;vec3 dir=normalize((camW*vec4(v.xyz,0.)).xyz);
 float el=dot(dir,up),sd=max(dot(dir,sunD),0.);
 vec3 sky=mix(vec3(.5,.7,.93),vec3(.3,.53,.88),smoothstep(-.06,.25,el));sky=mix(sky,vec3(.12,.24,.62),smoothstep(.25,.9,el));
 sky=mix(sky,mix(atmoC*.65,atmoC*.15,smoothstep(-.05,.6,el)),atmo*.85);
 sky+=vec3(1.,.93,.8)*(1.-atmo*.7)*(pow(sd,10.)*.25+smoothstep(.9975,.9985,sd)*.9);
 float tca=dot(-camP,dir),hh=length(camP+dir*max(tca,0.));vec3 cpn=normalize(camP+dir*max(tca,0.));float lit=clamp(dot(cpn,sunD)*.6+.55,0.,1.);
 vec3 atmC=mix(vec3(.18,.24,.62),vec3(.5,.8,1.),lit);
 if(space>.001){vec3 g=floor(dir*380.),fr=fract(dir*380.)-.5;float hs=h1(dot(g,vec3(12.9898,78.233,37.719)));
  float st=step(.9955,hs)*smoothstep(.5,.05,length(fr))*(.35+.65*h1(hs*91.7));
  vec3 g2=floor(dir*130.),f2=fract(dir*130.)-.5;float h2=h1(dot(g2,vec3(41.3,17.9,93.1)));st+=step(.9975,h2)*smoothstep(.45,.0,length(f2))*1.4;
  float nb=pow(max(0.,.5+.5*sin(dir.x*2.3+dir.y*3.1+1.)*sin(dir.z*2.7-dir.y*1.3)),3.);
  vec3 spc=vec3(.015,.01,.045)+vec3(.32,.07,.38)*nb*.55+vec3(.05,.2,.35)*pow(max(0.,sin(dir.y*2.1-dir.x*1.7+2.)),4.)*.35;
  float gl=step(0.,tca)*exp(-max(hh-151.,0.)/11.)*smoothstep(130.,151.,hh);
  spc+=st*vec3(1.,.95,.9)*(1.-clamp(gl*2.,0.,1.))+atmC*gl*1.25+vec3(1.,.9,.75)*(pow(sd,60.)*.5+smoothstep(.9992,.9996,sd)*1.5);
  sky=mix(sky,spc,space);}
 if(d>=.99999){vec4 c4=texture2D(tC,vUv);col=c4.rgb+sky*(1.-clamp(c4.a,0.,1.));}else{
  float L=lin(d),w=1./L,t=1.8;
  float e=abs(iw(vec2(px.x*t,0.))+iw(vec2(-px.x*t,0.))-2.*w)+abs(iw(vec2(0.,px.y*t))+iw(vec2(0.,-px.y*t))-2.*w);e/=w;
  float f=clamp((L-25.)/330.,0.,1.);f=f*(2.-f)*.82;f*=1.-smoothstep(650.,950.,L)*.5;
  col=mix(col,vec3(.1,.03,.16),smoothstep(.02,.07,e)*.95*(1.-f));
  f*=1.-space;col=mix(col,mix(vec3(.5,.66,.88),sky,.5),f*.8);
  col=mix(col,atmC*1.1,space*smoothstep(95.,151.,hh)*.55*(.4+.6*lit));}
 col=mix(col,col*(atmoC*.7+.45)+atmoC*.07,atmo*.55);
 float lum=dot(col,vec3(.299,.587,.114));col=mix(vec3(lum),col,1.32);
 col=mix(col*vec3(.86,.8,1.08),col,smoothstep(.12,.65,lum));
 vec2 q=vUv-.5;col*=1.-dot(q,q)*.5;
 vec2 p=vUv-iC;p.x*=res.x/res.y;float a=atan(p.y,p.x),r=length(p);
 if(ink>.5){float l2=dot(col,vec3(.3,.59,.11));col=ink<1.5?mix(vec3(.93,.74,.52),vec3(.07,.02,.1),step(.4,l2)):mix(vec3(.1,0.,.05),vec3(1.,.2,.34),step(.4,l2));}
 float ln=step(.8,h1(floor(a*46.)+seed))*smoothstep(.08,.55,r);
 col=mix(col,ink>.5&&ink<1.5?vec3(0.):vec3(1.),ln*lines);
 vec2 pc=vUv-.5;pc.x*=res.x/res.y;float lc=step(.87,h1(floor(atan(pc.y,pc.x)*70.)+floor(seed*7.)))*smoothstep(.32,.85,length(pc));
 col=mix(col,vec3(1.,.9,.96),lc*focus*.4);
 gl_FragColor=vec4(col,1.);}`});
const postScene=new THREE.Scene(),postCam=new THREE.OrthographicCamera(-1,1,1,-1,0,1),pq=new THREE.Mesh(new THREE.PlaneGeometry(2,2),postM);pq.frustumCulled=false;postScene.add(pq);
function sizeRT(){rt.setSize(Math.round(innerWidth*PR),Math.round(innerHeight*PR));postU.res.value.set(Math.round(innerWidth*PR),Math.round(innerHeight*PR))}
sizeRT();addEventListener('resize',sizeRT);
gs.impT=9;gs.impHeavy=0;const impP=new V3();
function impactFrame(p,heavy){if(gs.impT<.05&&gs.impHeavy>heavy)return;gs.impT=0;gs.impHeavy=RM?0:heavy;impP.copy(p);postU.seed.value=Math.random()*100}
function cullHorizon(){const cp=camera.position,cl=cp.length(),hc=Math.acos(Math.min(1,R/cl)),cn=_v.copy(cp).normalize();
 for(const b of gs.buildings){const top=R+b.ny*S+2;b.g.visible=Math.acos(clamp(cn.dot(b.up),-1,1))<hc+Math.acos(R/top)+.03}}
function renderFrame(rdt){cullHorizon();
 gs.impT+=rdt;const s=impP.clone().project(camera);postU.iC.value.set((s.x+1)/2,(s.y+1)/2);
 postU.ink.value=gs.impHeavy&&gs.impT<.035?1:gs.impHeavy&&gs.impT<.08?2:0;
 const dur=gs.impHeavy?.36:.15;postU.lines.value=gs.impT<dur?(1-gs.impT/dur)*(gs.impHeavy?1:.7)*(RM?.4:1):0;
 if(gs.impT<dur&&Math.random()<.5)postU.seed.value=Math.random()*100;
 postU.focus.value=Math.max(P.charge,P.dashT>0?(P.fly?.95:.55):0,P.gcharge*.5);
 renderer.setRenderTarget(rt);renderer.render(scene,camera);renderer.setRenderTarget(null);
 postU.invProj.value.copy(camera.projectionMatrixInverse);postU.camW.value.copy(camera.matrixWorld);postU.up.value.copy(P.pos).normalize();postU.sunD.value.copy(sun.position).sub(gs.menuK>.5?ORIG:P.pos).normalize();postU.camP.value.copy(camera.position);postU.space.value=Math.max(gs.menuK*gs.menuK*(3-2*gs.menuK),spaceAlt());
 renderer.render(postScene,postCam)}
// sky bodies
{const gp=new THREE.Group(),pl=new THREE.Mesh(new THREE.SphereGeometry(240,48,32),TOON({color:0x5fd8c9}));gp.add(pl);
 const ring=new THREE.Mesh(new THREE.RingGeometry(310,470,96),TOON({color:0xffd9b8,side:THREE.DoubleSide}));ring.rotation.x=1.25;ring.rotation.y=.3;gp.add(ring);
 gp.position.set(-1100,650,-1500);scene.add(gp);
 for(const[r,c,x,y,z]of[[70,0xffc6a0,1300,380,500],[34,0xd7b8ff,900,-700,1300]]){const m=new THREE.Mesh(new THREE.IcosahedronGeometry(r,3),TOON({color:c}));m.position.set(x,y,z);scene.add(m)}}
// sparks: additive streaks stretched along their velocity
const SPN=700,spMesh=new THREE.InstancedMesh(BOXG,new THREE.MeshBasicMaterial({transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false}),SPN);
spMesh.frustumCulled=false;scene.add(spMesh);const SPK=[];gs.spI=0;
for(let i=0;i<SPN;i++){SPK.push({p:new V3(),v:new V3(),life:0,max:1});spMesh.setMatrixAt(i,ZERO);spMesh.setColorAt(i,_c.set(0xffffff))}
const SPC=[0xffe0a0,0xfff1a8,0xffb36b,0xff7ab8,0x9ff7ff];
function sparks(p,n,speed,cols,dir){for(let i=0;i<n;i++){const s=SPK[gs.spI],id=gs.spI;gs.spI=(gs.spI+1)%SPN;s.p.copy(p);s.v.copy(rndDir()).multiplyScalar(speed*rnd(.35,1));
 if(dir)s.v.addScaledVector(dir,speed*rnd(.3,.9));s.max=s.life=rnd(.18,.45);spMesh.setColorAt(id,_c.set(pick(cols||SPC)))}spMesh.instanceColor.needsUpdate=true}
function updSparks(dt){for(let i=0;i<SPN;i++){const s=SPK[i];if(s.life<=0){if(s.max){s.max=0;spMesh.setMatrixAt(i,ZERO)}continue}
 s.life-=dt;s.p.addScaledVector(s.v,dt);s.v.multiplyScalar(1-3*dt).addScaledVector(_v.copy(s.p).normalize(),-G*.25*dt);
 const k=Math.max(0,s.life/s.max),sp=s.v.length();_o.position.copy(s.p);_o.quaternion.setFromUnitVectors(ZAX,_v.copy(s.v).divideScalar(sp||1));
 _o.scale.set(.13*k+.01,.13*k+.01,(.2+sp*.045)*k+.01);_o.updateMatrix();spMesh.setMatrixAt(i,_o.matrix)}spMesh.instanceMatrix.needsUpdate=true}
// impact star flashes
const starTex=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');x.translate(64,64);
 const star=(n,ro,ri,col)=>{x.beginPath();for(let i=0;i<n*2;i++){const a=i*Math.PI/n,r=i%2?ri:ro;x.lineTo(Math.cos(a)*r,Math.sin(a)*r)}x.closePath();x.fillStyle=col;x.fill()};
 x.rotate(Math.PI/8);star(4,44,7,'rgba(255,255,255,.55)');x.rotate(-Math.PI/8);star(4,63,9,'#fff');
 const g=x.createRadialGradient(0,0,0,0,0,26);g.addColorStop(0,'#fff');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(-30,-30,60,60);return new THREE.CanvasTexture(c)})();
const STARS=[...Array(10)].map(()=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:starTex,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,depthTest:false,toneMapped:false}));
 m.renderOrder=12;m.visible=false;scene.add(m);return{m,t:9,dur:.16,s:1,rot:0}});let stI=0;
function starFlash(p,size,col,dur){size*=.75;if(col===undefined||col===0xffffff)col=0xffc27a;const s=STARS[stI];stI=(stI+1)%STARS.length;s.m.position.copy(p);s.t=0;s.dur=dur||.16;s.s=size;s.rot=rnd(0,1.6);s.m.material.color.set(col||0xffffff);s.m.visible=true}
const _qz=new Q4();
function updStars(dt){for(const s of STARS){if(!s.m.visible)continue;s.t+=dt;const k=s.t/s.dur;if(k>=1){s.m.visible=false;continue}
 s.m.quaternion.copy(camera.quaternion).multiply(_qz.setFromAxisAngle(ZAX,s.rot));s.m.scale.setScalar(s.s*(.5+.9*Math.sqrt(k)));s.m.material.opacity=(1-k*k)*.6}}
// floating motes around the player
const MOTN=360,moteOff=new Float32Array(MOTN*3),moteGeo=new THREE.BufferGeometry(),motePos=new Float32Array(MOTN*3);
for(let i=0;i<MOTN*3;i++)moteOff[i]=rnd(-40,40);moteGeo.setAttribute('position',new THREE.BufferAttribute(motePos,3));
const motes=new THREE.Points(moteGeo,new THREE.PointsMaterial({color:0xffd6f2,size:.28,transparent:true,opacity:.85,blending:THREE.AdditiveBlending,depthWrite:false}));motes.frustumCulled=false;motes.visible=false;scene.add(motes);
function updMotes(dt){for(let i=0;i<MOTN;i++){let x=moteOff[i*3]+Math.sin(gs.T*.6+i)*dt*.8,y=moteOff[i*3+1]+dt*(.4+(i%5)*.12),z=moteOff[i*3+2]+Math.cos(gs.T*.5+i*1.7)*dt*.8;
 if(y>40)y-=80;moteOff[i*3]=x;moteOff[i*3+1]=y;moteOff[i*3+2]=z;
 let px=P.pos.x+x,py=P.pos.y+y,pz=P.pos.z+z;const l=Math.hypot(px,py,pz);if(l<R+.3){const f=(R+.3)/l;px*=f;py*=f;pz*=f}
 motePos[i*3]=px;motePos[i*3+1]=py;motePos[i*3+2]=pz}moteGeo.attributes.position.needsUpdate=true}

// ---------- debris: irregular shards in one instanced mesh, plus dust puffs
const CHN=3000,chunkMesh=new THREE.InstancedMesh(SHARD,TOON({roughness:.85,flatShading:true}),CHN);
chunkMesh.frustumCulled=false;scene.add(chunkMesh);
const CH=[];let chI=0;
for(let i=0;i<CHN;i++){CH.push({p:new V3(),v:new V3(),r:new THREE.Euler(),w:new V3(),k:new V3(1,1,1),s:0,life:0});chunkMesh.setMatrixAt(i,ZERO);chunkMesh.setColorAt(i,_c.set(0xffffff))}
function chunk(pos,vel,size,color,life){const i=chI,c=CH[i];chI=(chI+1)%CHN;c.p.copy(pos);c.v.copy(vel);c.r.set(rnd(0,6),rnd(0,6),rnd(0,6));
 c.w.set(rnd(-9,9),rnd(-9,9),rnd(-9,9));c.k.set(rnd(.5,1.3),rnd(.35,1),rnd(.5,1.3));c.s=size;c.life=life||rnd(3,5.5);
 chunkMesh.setColorAt(i,_c.set(color).offsetHSL(0,0,rnd(-.06,.04)));chunkMesh.instanceColor.needsUpdate=true}
function burst(pos,color,n,size,speed){const up=pos.clone().normalize(),p=new V3();
 for(let i=0;i<n;i++){p.copy(pos).add(rndDir().multiplyScalar(size*.6));chunk(p,rndDir().multiplyScalar(speed*rnd(.3,1)).addScaledVector(up,speed*.5),size*rnd(.4,1),color)}}
function updChunks(dt){
 for(let i=0;i<CHN;i++){const c=CH[i];
  if(c.life<=0){if(c.s){c.s=0;chunkMesh.setMatrixAt(i,ZERO)}continue}
  c.life-=dt;const up=_v.copy(c.p).normalize();c.v.addScaledVector(up,-G*dt);c.p.addScaledVector(c.v,dt);
  const fl=GR(c.p)+c.s*.3,r=c.p.length();
  if(r<fl){c.p.multiplyScalar(fl/r);const vr=c.v.dot(up);if(vr<0)c.v.addScaledVector(up,-vr*1.3);c.v.multiplyScalar(.75);c.w.multiplyScalar(.7)}
  c.r.x+=c.w.x*dt;c.r.y+=c.w.y*dt;c.r.z+=c.w.z*dt;const s=Math.max(.0001,c.life<.6?c.s*c.life/.6:c.s);
  _o.position.copy(c.p);_o.rotation.copy(c.r);_o.scale.set(s*c.k.x,s*c.k.y,s*c.k.z);_o.updateMatrix();chunkMesh.setMatrixAt(i,_o.matrix)}
 chunkMesh.instanceMatrix.needsUpdate=true}
// smoke: chunky cel-shaded puffs (a core ball plus lumps) that burst out, billow up, then pinch away instead of
// fading like fog. they write depth so the ink pass outlines them, which gives the anime look
const PUFFG=new THREE.IcosahedronGeometry(1,3),SMOKE=[0x8f8a96,0x7d7884,0x9c97a2,0x6f6a76];
const DUST=[...Array(90)].map(()=>{const mt=TOON({color:0x8f8a96,transparent:true,opacity:.5,depthWrite:false}),m=new THREE.Mesh(PUFFG,mt);
 const bumps=[0,1,2,3,4].map(i=>{const b=new THREE.Mesh(PUFFG,mt);m.add(b);return b});m.visible=false;scene.add(m);return{m,bumps,t:9,dur:1,v:new V3(),s0:1,s1:3,o:.5,w:new V3(),ph:0,an:new V3(1,1,1)}});
gs.duI=0;
function seedPuff(d){d.ph=rnd(0,6.3);d.w.set(rnd(-1,1),rnd(-1,1),rnd(-1,1)).multiplyScalar(rnd(.4,1.4));d.m.rotation.set(rnd(0,6),rnd(0,6),rnd(0,6));
 const tr=rndDir();d.an.set(rnd(1.1,1.6),rnd(.55,.8),rnd(.8,1.1));d.bumps.forEach((b,i)=>{const o=tr.clone().multiplyScalar((i+1)*rnd(.45,.6)).add(rndDir().multiplyScalar(rnd(.15,.45)));b.position.copy(o);b.userData.o=o.clone();b.userData.s=Math.max(.25,.8-i*.11)*rnd(.85,1.15);b.userData.ph=rnd(0,6.3)})}
function dust(p,size,n,col){for(let i=0;i<n;i++){const d=DUST[gs.duI];gs.duI=(gs.duI+1)%DUST.length;const up=p.clone().normalize();d.m.position.copy(p).add(rndDir().multiplyScalar(size*.45));
 d.v.copy(rndDir()).multiplyScalar(size*rnd(1.4,2.4)).addScaledVector(up,size*rnd(.5,1));d.t=0;d.dur=rnd(1.1,1.9);d.s0=size*.25;d.s1=size*rnd(.75,1.15);d.o=1;
 d.m.material.color.set(col===undefined||col===0xe0dcd4?pick(SMOKE):col);d.m.visible=true;seedPuff(d)}}
function updDust(dt){for(const d of DUST){if(!d.m.visible)continue;d.t+=dt;const k=d.t/d.dur;if(k>=1){d.m.visible=false;continue}
 const up=_v.copy(d.m.position).normalize();d.m.position.addScaledVector(d.v,dt);d.v.multiplyScalar(Math.exp(-3.2*dt)).addScaledVector(up,2.2*dt*(d.s1>3?1.4:1));
 d.m.rotation.x+=d.w.x*dt*.5;d.m.rotation.y+=d.w.y*dt*.5;d.m.rotation.z+=d.w.z*dt*.5;
 const grow=1-Math.pow(1-Math.min(1,k/.22),3),pinch=k>.55?1-Math.pow((k-.55)/.45,1.6):1;const sc=Math.max(.001,(d.s0+(d.s1-d.s0)*grow)*pinch);d.m.scale.set(sc*d.an.x*(1+.08*Math.sin(gs.T*2.3+d.ph)),sc*d.an.y*(1+.08*Math.cos(gs.T*1.9+d.ph)),sc*d.an.z);
 for(const b of d.bumps){const u=b.userData;b.position.copy(u.o).multiplyScalar(1+k*.9);b.scale.setScalar(Math.max(.05,u.s*(1+.25*Math.sin(gs.T*2.6+u.ph))*(k>.5?1-(k-.5)/.5*.7:1)))}
 d.m.material.opacity=d.o*.55*(k<.08?k/.08:1)*(k>.55?1-(k-.55)/.45:1)}}

// ---------- sound: a small synth. Single-cycle wavetables + noise colours through resonant filters, a soft compressor and a short reverb
let AC=null;gs.muted=false;let AU=null;const SFXT={};
function ac(){if(AC===null){try{AC=new(window.AudioContext||window.webkitAudioContext)();const a=AC,n=a.sampleRate;
 const mk=(len,fn)=>{const b=a.createBuffer(1,len,n),d=b.getChannelData(0);fn(d);return b};
 const white=mk(n*2,d=>{for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1});
 const brown=mk(n*2,d=>{let l=0;for(let i=0;i<d.length;i++){l=(l+.02*(Math.random()*2-1))/1.02;d[i]=l*3.5}});
 const pink=mk(n*2,d=>{let b0=0,b1=0,b2=0;for(let i=0;i<d.length;i++){const w=Math.random()*2-1;b0=.99765*b0+w*.099;b1=.963*b1+w*.2965;b2=.57*b2+w*1.0526;d[i]=(b0+b1+b2+w*.1848)*.2}});
 const ir=mk(Math.floor(n*2.2),d=>{for(let i=0;i<d.length;i++){const k=i/d.length;d[i]=(Math.random()*2-1)*Math.pow(1-k,3.2)*(k<.01?k*100:1)}});
 // single-cycle waves (harmonic recipes)
 const wave=h=>{const re=new Float32Array(h.length+1),im=new Float32Array(h.length+1);h.forEach((v,i)=>im[i+1]=v);return a.createPeriodicWave(re,im)};
 const W={grit:wave([1,.55,.42,.3,.26,.2,.17,.14,.12,.1,.08,.07]),hollow:wave([1,0,.35,0,.2,0,.12,0,.08]),glass:wave([1,.1,.5,.05,.3,.02,.18]),growl:wave([1,.8,.2,.6,.1,.45,.05,.3])};
 const comp=a.createDynamicsCompressor();comp.threshold.value=-20;comp.knee.value=18;comp.ratio.value=4;comp.attack.value=.004;comp.release.value=.25;
 const master=a.createGain();master.gain.value=.55;master.connect(comp);comp.connect(a.destination);
 const rv=a.createConvolver();rv.buffer=ir;const rvg=a.createGain();rvg.gain.value=.35;rv.connect(rvg);rvg.connect(master);
 AU={white,brown,pink,W,master,rv}}catch(e){AC=false}}return AC}
function sfx(kind,pos,amt){const a=ac();if(!a||gs.muted||!AU)return;try{if(a.state==='suspended')a.resume();
 let vol=amt||1;if(pos){vol*=clamp(1-pos.distanceTo(P.pos)/110,0,1);if(vol<.03)return}
 const t=a.currentTime,gap={shot:.05,crumble:.08,hit:.03,whiff:.05,rumble:.25,laser:.06,boom:.06,charged:.1,splash:.08}[kind]||0;if(gap&&t-(SFXT[kind]||-9)<gap)return;SFXT[kind]=t;
 const out=(node,wet)=>{node.connect(AU.master);if(wet){const s=a.createGain();s.gain.value=wet;node.connect(s);s.connect(AU.rv)}};
 const env=(g,v,at,dur,t0)=>{t0=t0||t;g.gain.setValueAtTime(0.0001,t0);g.gain.linearRampToValueAtTime(v*vol,t0+at);g.gain.exponentialRampToValueAtTime(.0001,t0+dur)};
 // noise through a (swept) filter
 const nz=(buf,type,f0,f1,q,v,dur,o)=>{o=o||{};const t0=t+(o.d||0),s=a.createBufferSource();s.buffer=AU[buf];const fl=a.createBiquadFilter();fl.type=type;fl.Q.value=q;
  fl.frequency.setValueAtTime(f0,t0);fl.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t0+(o.sw||dur));const g=a.createGain();env(g,v,o.at||.004,dur,t0);s.connect(fl);fl.connect(g);out(g,o.wet);s.start(t0,Math.random()*1.4);s.stop(t0+dur+.05)};
 // single-cycle oscillator through a resonant filter sweep
 const osc=(w,p0,p1,type,f0,f1,q,v,dur,o)=>{o=o||{};const t0=t+(o.d||0),s=a.createOscillator();if(AU.W[w])s.setPeriodicWave(AU.W[w]);else s.type=w;s.frequency.setValueAtTime(p0,t0);s.frequency.exponentialRampToValueAtTime(Math.max(10,p1),t0+(o.ps||dur));
  if(o.det)s.detune.value=o.det;const fl=a.createBiquadFilter();fl.type=type;fl.Q.value=q;fl.frequency.setValueAtTime(f0,t0);fl.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t0+(o.sw||dur));
  const g=a.createGain();env(g,v,o.at||.005,dur,t0);s.connect(fl);fl.connect(g);out(g,o.wet);s.start(t0);s.stop(t0+dur+.05)};
 // rock crumble: a cloud of tiny filtered noise grains, thinning out and dropping in pitch
 const grains=(n,len,fLo,fHi,v,wet)=>{for(let i=0;i<n;i++){const k=i/n,d=len*Math.pow(k,1.4)+Math.random()*.03,f=rnd(fLo,fHi)*(1-.5*k);nz('white','bandpass',f,f*.7,rnd(2,6),v*(1-.6*k)*rnd(.5,1),rnd(.015,.05),{d,wet})}};
 switch(kind){
  case'whiff':nz('pink','bandpass',500,2600,3,.5,.16,{at:.03,sw:.12});break;
  case'hit':osc('sine',150,48,'lowpass',900,300,.7,.5,.22);nz('brown','lowpass',1400,220,1.2,.45,.22);grains(5,.12,700,2200,.18);break;
  case'heavy':osc('sine',90,28,'lowpass',500,120,.7,.7,.75,{wet:.3});osc('growl',70,32,'lowpass',1100,140,6,.22,.6);nz('brown','lowpass',1500,110,1.4,.8,.95,{wet:.35});grains(12,.5,400,1800,.22,.2);break;
  case'crumble':nz('brown','lowpass',600,160,1,.35,rnd(.6,.9));grains(ri(14,20),rnd(.5,.8),300,2600,.26,.15);break;
  case'rip':osc('grit',58,36,'lowpass',1000,180,9,.28,.7);nz('brown','lowpass',900,140,1,.55,.75);grains(22,.6,250,2200,.3,.2);break;
  case'boom':osc('sine',60,24,'lowpass',400,90,.7,.75,1.3,{wet:.4});nz('brown','lowpass',2400,70,1.1,.95,1.6,{wet:.5,sw:1.3});nz('white','lowpass',5000,300,.7,.18,.35);grains(16,1,300,2000,.2,.35);break;
  case'shot':nz('white','bandpass',2400,900,1.4,.2,.07);osc('triangle',900,260,'lowpass',2500,600,1,.05,.05);break;
  case'laser':osc('sawtooth',260,140,'lowpass',4200,260,16,.14,.45,{wet:.35,sw:.35});osc('sine',1900,520,'lowpass',8000,8000,.5,.06,.25,{wet:.2});break;
  case'charged':osc('glass',190,560,'bandpass',420,3200,8,.55,.55,{at:.06,wet:.3});osc('glass',190,560,'bandpass',420,3200,8,.35,.55,{at:.06,det:14});break;
  case'rumble':nz('brown','lowpass',150,90,.8,.7,1.4,{at:.2});osc('sine',42,34,'lowpass',200,200,.5,.25,1.3,{at:.2});break;
  case'splash':nz('white','bandpass',2400,700,1.1,.42,.55,{wet:.3,sw:.45});grains(14,.55,900,3200,.12,.25);nz('brown','lowpass',700,140,1,.3,.45,{wet:.2});break;
  case'whoosh':nz('pink','bandpass',280,1500,4.5,.32,.5,{at:.12,sw:.3,wet:.15});break;
  case'pickup':[660,880,1320].forEach((f,i)=>osc('hollow',f,f,'lowpass',3000,3000,.7,.12,.18,{d:i*.06,wet:.25}));break;
  case'hurt':osc('hollow',300,120,'lowpass',1200,300,4,.22,.2);nz('brown','lowpass',800,200,1,.25,.18);break}
 }catch(e){}}

// ---------- state
gs.spec=null;gs.frozen=false;gs.state='start';gs.world=null;gs.buildings=[];gs.pieces=[];gs.enemies=[];gs.cars=[];gs.orbs=[];gs.projs=[];gs.fx=[];let dirty=new Set(),C=new V3(),E1=new V3(),E2=new V3();gs.destroyed=0;gs.boss=null;gs.bossDone=false;gs.T=0;gs.yaw=0;gs.pitch=-.2;gs.shake=0;gs.camDist=10;gs.noLock=false;gs.rmb=false;gs.snapCam=true;gs.toastT=0;gs.clearT=0;gs.squadT=6;gs.tankT=40;gs.sniperT=15;gs.heroPh=0;gs.hitstop=0;gs.lmb=false;
const items={knuckles:0,boots:0,core:0,leech:0,hide:0};
const P={pos:new V3(),vel:new V3(),fwd:new V3(0,0,1),hp:150,max:150,grounded:false,jumps:0,cd:0,dashCd:0,dashT:0,punchT:9,side:0,flipT:9,land:0,ghostT:0,wish:new V3(),
 hold:0,charge:0,heavyT:9,knockT:0,rag:0,ragA:0,ragAx:new V3(1,0,0),ragDir:new V3(0,0,1),ragSkid:false,ragD:0,ragT:0,ragFree:9,stam:1,dashHeld:false,stamCd:0,fly:false,flyT:0,spaceT:9,throwT:9,impCd:0,gcharge:0,dashTot:0,wish3:new V3(),dashDir:new V3(0,0,1)};
const keys={};

// ---------- city mapping: (u,v) on the tangent plane at C, wrapped onto the sphere
function cmap(u,v,h){const d=Math.hypot(u,v),o=new V3();if(d<1e-6)return o.copy(C).multiplyScalar(R+(h||0));
 const a=d/R;o.copy(E1).multiplyScalar(u/d).addScaledVector(E2,v/d).multiplyScalar(Math.sin(a)).addScaledVector(C,Math.cos(a));return o.multiplyScalar(R+(h||0))}
function cinv(p){const n=p.clone().normalize(),cd=clamp(n.dot(C),-1,1),a=Math.acos(cd),t=n.addScaledVector(C,-cd),l=t.length();
 if(l<1e-6)return[0,0];t.divideScalar(l);return[a*R*t.dot(E1),a*R*t.dot(E2)]}
function quadGrid(arr,cols,u0,v0,u1,v1,h,color,step){const nu=Math.max(1,Math.ceil((u1-u0)/step)),nv=Math.max(1,Math.ceil((v1-v0)/step)),c=new THREE.Color(color);
 for(let a=0;a<nu;a++)for(let b=0;b<nv;b++){const ua=u0+(u1-u0)*a/nu,ub=u0+(u1-u0)*(a+1)/nu,va=v0+(v1-v0)*b/nv,vb=v0+(v1-v0)*(b+1)/nv;
  const p1=cmap(ua,va,h),p2=cmap(ub,va,h),p3=cmap(ub,vb,h),p4=cmap(ua,vb,h);
  for(const p of[p1,p2,p3,p1,p3,p4]){arr.push(p.x,p.y,p.z);cols.push(c.r,c.g,c.b)}}}

// ---------- buildings: hollow grids of small cells (walls + floor slabs) you can carve
const idx=(b,i,j,k)=>i+b.nx*(k+b.nz*j);
function lcell(b,c,o){const i=c%b.nx,k=Math.floor(c/b.nx)%b.nz,j=Math.floor(c/(b.nx*b.nz));return o.set((i-(b.nx-1)/2)*S,j*S+S/2,(k-(b.nz-1)/2)*S)}
const toLocal=(b,p,o)=>o.copy(p).sub(b.O).applyQuaternion(b.qi),toWorld=(b,l,o)=>o.copy(l).applyQuaternion(b.q).add(b.O);
const cellCount=(nx,ny,nz)=>ny*(2*nx+2*nz-4)+Math.ceil(ny/FLOOR)*(nx-2)*(nz-2);
function makeBuilding(u,v,nx,ny,nz,yaw,house){
 const up=cmap(u,v,0).normalize(),fw=cmap(u,v+1,0).sub(cmap(u,v,0)).normalize().applyAxisAngle(up,yaw||0),n=nx*ny*nz;
 const b={nx,ny,nz,n,occ:new Uint8Array(n),occ0:null,core:new Uint8Array(n),dmg:new Uint8Array(n),iid:new Int32Array(n),col:new Uint32Array(n),slab:new Uint8Array(ny),band0:[],
  O:up.clone().multiplyScalar(R-SINK),q:new Q4(),qi:new Q4(),up,alive:0,total:0,dead:false,sniper:null,g:new THREE.Group()};
 basis(up,fw,b.q);b.qi.copy(b.q).invert();b.g.position.copy(b.O);b.g.quaternion.copy(b.q);
 const st=Math.random(),sb=!house&&ny>20&&nx>=9&&nz>=9&&st<.4?Math.floor(ny*rnd(.5,.7)/FLOOR)*FLOOR:999,stilts=!house&&st>.78&&ny>12;
 for(let j=0;j<ny;j++)b.slab[j]=j===0||j===ny-1||j%FLOOR===0?1:0;
 for(let j=0;j<ny;j++){const ins=house?Math.max(0,j-(ny-3)):j>sb?2:0,x0=ins,x1=nx-1-ins,z0=ins,z1=nz-1-ins,bi=Math.floor(j/FLOOR);if(b.band0[bi]===undefined)b.band0[bi]=0;
  for(let k=z0;k<=z1;k++)for(let i=x0;i<=x1;i++){const edge=i===x0||i===x1||k===z0||k===z1;let on=b.slab[j]||edge;
   if(on&&!b.slab[j]&&stilts&&j<FLOOR)on=((i===x0||i===x1)&&(k-z0)%3===0)||((k===z0||k===z1)&&(i-x0)%3===0);
   if(!on)continue;const c=idx(b,i,j,k);b.occ[c]=1;b.alive++;b.core[c]=edge?0:1;if(!b.slab[j])b.band0[bi]++}}
 b.total=b.alive;b.occ0=b.occ.slice();
 const fc=new THREE.Color(pick(FAC)),rc=new THREE.Color(pick([0xb0507a,0x6f5aa8,0x3f8f8a,0xc0705a])),ti=house?0:Math.floor(Math.random()*3);let ns=0,nc=0;
 for(let c=0;c<n;c++){if(!b.occ[c])continue;const j=Math.floor(c/(nx*nz));b.iid[c]=b.core[c]?nc++:ns++;
  if(house&&j>=ny-2&&j>0)_c.copy(rc);else _c.copy(fc).multiplyScalar(b.core[c]?(j===ny-1?.62:.5):1);b.col[c]=_c.getHex()}
 b.shell=new THREE.InstancedMesh(CELLG,SHELL[ti],Math.max(ns,1));b.coreM=new THREE.InstancedMesh(CELLG,COREM,Math.max(nc,1));
 for(const m of[b.shell,b.coreM]){m.frustumCulled=false;m.setMatrixAt(0,ZERO);m.setColorAt(0,_c.set(0xffffff))}
 for(let c=0;c<n;c++){if(!b.occ[c])continue;const m=b.core[c]?b.coreM:b.shell;lcell(b,c,_v);_m.makeScale(S,S,S).setPosition(_v);m.setMatrixAt(b.iid[c],_m);m.setColorAt(b.iid[c],_c.set(b.col[c]))}
 b.g.add(b.shell,b.coreM);gs.world.add(b.g);
 b.mid=toWorld(b,new V3(0,ny*S/2,0),new V3());b.br=.5*S*Math.hypot(nx,ny,nz)+.6;
 gs.buildings.push(b)}
function removeCell(b,c,deb,dir,spd){
 if(!b.occ[c])return;b.occ[c]=0;b.alive--;const m=b.core[c]?b.coreM:b.shell;m.setMatrixAt(b.iid[c],ZERO);m.instanceMatrix.needsUpdate=true;
 if(deb){const p=toWorld(b,lcell(b,c,new V3()),new V3()),up=p.clone().normalize();spd=spd||1;
  for(let t=0;t<deb;t++){const vel=rndDir().multiplyScalar(rnd(2,7)).addScaledVector(up,rnd(2,7));if(dir)vel.addScaledVector(dir,rnd(6,16)*spd);chunk(p,vel,rnd(.25,.75),b.col[c])}}}
const _L=new V3();
function cellRange(b,L,rad){const hx=(b.nx-1)/2,hz=(b.nz-1)/2;return[Math.max(0,Math.round((L.x-rad)/S+hx)),Math.min(b.nx-1,Math.round((L.x+rad)/S+hx)),
 Math.max(0,Math.floor((L.y-rad)/S)),Math.min(b.ny-1,Math.floor((L.y+rad)/S)),Math.max(0,Math.round((L.z-rad)/S+hz)),Math.min(b.nz-1,Math.round((L.z+rad)/S+hz))]}
function carve(b,P0,rad,deb,dir,test,spd){
 toLocal(b,P0,_L);const r2=rad*rad,hx=(b.nx-1)/2,hz=(b.nz-1)/2;let n=0;
 const[i0,i1,j0,j1,k0,k1]=cellRange(b,_L,rad);
 for(let j=j0;j<=j1;j++)for(let k=k0;k<=k1;k++)for(let i=i0;i<=i1;i++){const c=idx(b,i,j,k);if(!b.occ[c])continue;
  const dx=(i-hx)*S-_L.x,dy=j*S+S/2-_L.y,dz=(k-hz)*S-_L.z;
  if(dx*dx+dy*dy+dz*dz<r2){if(test)return 1;removeCell(b,c,deb&&(Math.random()<deb?1:0),dir,spd);n++}}
 if(!n)return 0;
 // ragged edges: cells around the hole get knocked loose, tilted and darkened
 const e=rad+1.4,e2=e*e,[a0,a1,c0,c1,d0,d1]=cellRange(b,_L,e);let touched=false;
 for(let j=c0;j<=c1;j++)for(let k=d0;k<=d1;k++)for(let i=a0;i<=a1;i++){const c=idx(b,i,j,k);if(!b.occ[c]||b.dmg[c])continue;
  const dx=(i-hx)*S-_L.x,dy=j*S+S/2-_L.y,dz=(k-hz)*S-_L.z;if(dx*dx+dy*dy+dz*dz>e2||Math.random()>.7)continue;
  b.dmg[c]=1;touched=true;const m=b.core[c]?b.coreM:b.shell;lcell(b,c,_o.position);_o.position.x+=rnd(-.12,.12);_o.position.y+=rnd(-.15,.05);_o.position.z+=rnd(-.12,.12);
  _o.rotation.set(rnd(-.3,.3),rnd(-.3,.3),rnd(-.3,.3));_o.scale.set(S*rnd(.72,.95),S*rnd(.72,.95),S*rnd(.72,.95));_o.updateMatrix();m.setMatrixAt(b.iid[c],_o.matrix);
  m.setColorAt(b.iid[c],_c.set(b.col[c]).multiplyScalar(rnd(.62,.8)));m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true}
 dirty.add(b);return n}
function carveAll(p,rad,deb,dir,spd){let n=0;for(const b of gs.buildings)if(b.mid.distanceToSquared(p)<(b.br+rad)**2)n+=carve(b,p,rad,deb,dir,false,spd);if(n>3&&typeof addDanger==='function')addDanger(p,22+rad*2+Math.min(20,n/20));return n}
function solidAt(p){for(const b of gs.buildings){if(b.mid.distanceToSquared(p)>b.br*b.br)continue;toLocal(b,p,_L);
  const i=Math.round(_L.x/S+(b.nx-1)/2),j=Math.floor(_L.y/S),k=Math.round(_L.z/S+(b.nz-1)/2);
  if(i>=0&&j>=0&&k>=0&&i<b.nx&&j<b.ny&&k<b.nz&&b.occ[idx(b,i,j,k)])return b}return null}
const _cp=new V3(),_n=new V3();
function collide(center,rad,nAcc){let any=false;
 for(const b of gs.buildings){if(b.mid.distanceToSquared(center)>(b.br+rad)**2)continue;
  toLocal(b,center,_L);const hx=(b.nx-1)/2,hz=(b.nz-1)/2;let moved=false;
  const[i0,i1,j0,j1,k0,k1]=cellRange(b,_L,rad);
  for(let j=j0;j<=j1;j++)for(let k=k0;k<=k1;k++)for(let i=i0;i<=i1;i++){if(!b.occ[idx(b,i,j,k)])continue;
   const cx=(i-hx)*S,cy=j*S+S/2,cz=(k-hz)*S;
   _cp.set(clamp(_L.x,cx-S/2,cx+S/2),clamp(_L.y,cy-S/2,cy+S/2),clamp(_L.z,cz-S/2,cz+S/2));
   _n.subVectors(_L,_cp);let d=_n.length();if(d>=rad)continue;
   if(d<1e-5){_n.set(0,1,0);d=0}else _n.divideScalar(d);
   _L.addScaledVector(_n,rad-d);if(nAcc)nAcc.add(_n.applyQuaternion(b.q));moved=any=true}
  if(moved)toWorld(b,_L,center)}
 return any}
function structural(b){
 const{nx,ny,nz,occ,n}=b,NZ=nx*nz,mk=new Uint8Array(n),st=[];
 for(let c=0;c<NZ;c++)if(occ[c]){mk[c]=1;st.push(c)}
 const nb=(c,f)=>{const i=c%nx,k=Math.floor(c/nx)%nz,j=Math.floor(c/NZ);if(i>0)f(c-1);if(i<nx-1)f(c+1);if(k>0)f(c-nx);if(k<nz-1)f(c+nx);if(j>0)f(c-NZ);if(j<ny-1)f(c+NZ)};
 while(st.length){const c=st.pop();nb(c,d=>{if(occ[d]&&!mk[d]){mk[d]=1;st.push(d)}})}
 for(let c=0;c<n;c++)if(occ[c]&&!mk[c]){const cl=[c];mk[c]=1;
  for(let q=0;q<cl.length;q++)nb(cl[q],d=>{if(occ[d]&&!mk[d]){mk[d]=1;cl.push(d)}});
  if(cl.length<=4)cl.forEach(d=>removeCell(b,d,2));else makePiece(b,cl,null)}
 if(b.dead)return;
 if(b.lm){if(b.alive<b.total*.3)razed(b);return}
 // a storey whose walls are mostly gone gives way, and everything above it comes down
 const cur=b.band0.map(()=>0);for(let c=0;c<n;c++){if(!occ[c])continue;const j=Math.floor(c/NZ);if(!b.slab[j])cur[Math.floor(j/FLOOR)]++}
 for(let k=0;k<cur.length;k++){if(b.band0[k]<8||cur[k]>=b.band0[k]*.5)continue;
  const j0=k*FLOOR+1,cl=[];for(let c=j0*NZ;c<n;c++)if(occ[c])cl.push(c);
  if(cl.length){const d=new V3();for(let c=j0*NZ;c<Math.min(n,(j0+FLOOR-1)*NZ);c++)if(b.occ0[c]&&!occ[c]){lcell(b,c,_v);d.x+=_v.x;d.z+=_v.z}makePiece(b,cl,d)}
  if(k<=1)razed(b);break}
 if(!b.dead&&b.alive<b.total*.45)razed(b)}
function razed(b){if(b.dead)return;b.dead=true;
 if(b.lm){gs.lmDown++;toast('Landmark destroyed!',`${b.lm.name}  (${gs.lmDown}/${LMGOAL})`);for(let i=0;i<3;i++)spawnOrb(toWorld(b,new V3(rnd(-4,4),1.3,b.nz*S/2+3+i*2),new V3()));sfx('heavy',b.mid,1);gs.shake=Math.max(gs.shake,.5)}
 else{gs.destroyed++;spawnOrb(toWorld(b,new V3(0,1.3,b.nz*S/2+2.5),new V3()))}updateObj();
 if(gs.destroyed>=GOAL&&gs.lmDown>=Math.min(LMGOAL,gs.LMS.length)&&!gs.boss&&!gs.bossDone)spawnBoss()}
const LMGOAL=5;

// ---------- falling pieces: rigid chunks of building that crumble where they hit
function makePiece(b,list,lean){
 const n=list.length,cL=new V3(),pts=list.map(c=>{const p=lcell(b,c,new V3());cL.add(p);return p});cL.divideScalar(n);
 const ns=list.filter(c=>!b.core[c]).length,ms=new THREE.InstancedMesh(CELLG,b.shell.material,Math.max(ns,1)),mc=new THREE.InstancedMesh(CELLG,COREM,Math.max(n-ns,1));
 const pm=[],pid=[];let a=0,z=0;
 for(const m of[ms,mc]){m.frustumCulled=false;m.position.copy(cL).negate();m.setMatrixAt(0,ZERO);m.setColorAt(0,_c.set(0xffffff))}
 list.forEach((c,i)=>{const m=b.core[c]?mc:ms,id=b.core[c]?z++:a++;pm.push(m);pid.push(id);_m.makeScale(S,S,S).setPosition(pts[i]);m.setMatrixAt(id,_m);m.setColorAt(id,_c.set(b.dmg[c]?_c.set(b.col[c]).multiplyScalar(.7):b.col[c]))});
 pts.forEach(p=>p.sub(cL));
 list.forEach(c=>removeCell(b,c,0));
 const g=new THREE.Group();g.add(ms,mc);toWorld(b,cL,g.position);g.quaternion.copy(b.q);gs.world.add(g);
 const pc={g,ms,mc,pm,pid,off:pts,al:new Uint8Array(n).fill(1),cols:list.map(c=>b.col[c]),left:n,vel:new V3(),av:new V3(),axis:null,w:0,wa:0,cd:0,life:14,samples:[]};
 if(lean){const d=lean.clone();if(d.lengthSq()<.01)d.set(rnd(-1,1),0,rnd(-1,1));d.y=0;d.normalize();
  let ext=0,ymin=1e9;for(const p of pts){ext=Math.max(ext,p.x*d.x+p.z*d.z);ymin=Math.min(ymin,p.y)}
  pc.pivot=toWorld(b,new V3(cL.x+d.x*ext,cL.y+ymin-S/2,cL.z+d.z*ext),new V3());
  pc.axis=new V3().crossVectors(YAX,d).applyQuaternion(b.q).normalize();pc.w=.25;pc.wa=rnd(.8,1.1);pc.ang=0;pc.maxAng=rnd(1.05,1.45);pc.vel.set(0,0,0)}
 pc.o0=pts[0].clone();pc.map=new Map();pc.rad=0;pts.forEach((o,i)=>{pc.map.set(pkey(pc,o),i);pc.rad=Math.max(pc.rad,o.length())});pc.pcd=0;
 samplePiece(pc);gs.pieces.push(pc);sfx('crumble',g.position,1.2)}
const pkey=(pc,o)=>Math.round((o.x-pc.o0.x)/S)*1048576+Math.round((o.y-pc.o0.y)/S)*1024+Math.round((o.z-pc.o0.z)/S);
function samplePiece(pc){const s=new Set();
 const dirs=[[0,-1,0]];for(const a of[-1,1])for(const bb of[-1,1])for(const c of[-1,1])dirs.push([a,bb,c]);
 for(const[a,bb,c]of dirs){let best=-1,bv=-1e9;
  for(let i=0;i<pc.off.length;i++){if(!pc.al[i])continue;const o=pc.off[i],d=a*o.x+bb*o.y*1.5+c*o.z-(a===0?(Math.abs(o.x)+Math.abs(o.z))*.5:0);if(d>bv){bv=d;best=i}}
  if(best>=0)s.add(best)}
 const al=[];for(let i=0;i<pc.off.length;i++)if(pc.al[i])al.push(i);const st=Math.max(1,Math.floor(al.length/22));for(let i=0;i<al.length;i+=st)s.add(al[i]);
 pc.samples=[...s]}
function updPieces(dt){
 for(const pc of gs.pieces){
  const up=_v.copy(pc.g.position).normalize();pc.vel.addScaledVector(up,-G*1.35*dt);pc.g.position.addScaledVector(pc.vel,dt);
  if(pc.axis){if(pc.ang<pc.maxAng)pc.w=Math.min(2.6,pc.w+pc.wa*dt*2.2*(1+pc.ang));else pc.w*=Math.exp(-7*dt);
   const da=pc.w*dt;pc.ang+=da;_q.setFromAxisAngle(pc.axis,da);pc.g.quaternion.premultiply(_q);
   pc.pivot.addScaledVector(pc.vel,dt);pc.g.position.sub(pc.pivot).applyQuaternion(_q).add(pc.pivot)}
  else{const w=pc.av.length();if(w>1e-4){_q.setFromAxisAngle(_pav.copy(pc.av).divideScalar(w),w*dt);pc.g.quaternion.premultiply(_q);pc.av.multiplyScalar(Math.exp(-.35*dt))}}
  pc.cd-=dt;pc.life-=dt;
  if(pc.cd<=0)for(const si of pc.samples){const wp=pc.off[si].clone().applyQuaternion(pc.g.quaternion).add(pc.g.position);
   let hit=null;if(wp.length()<Math.max(GR(wp),pc.jet?waterR(wp):0)+.2)hit='g';else hit=solidAt(wp);
   if(hit==='g'&&pc.jet){jetCrash(pc,wp);break}
   if(hit){pieceImpact(pc,wp,hit);pc.cd=.05;break}}
  if(pc.jet&&!pc.gone){if(pc.fire)fireAt(pc.fire,pc.g.position,pc.vel.lengthSq()>1?pc.vel:_v.copy(pc.g.position).normalize(),pc.fk);pc.ft-=dt;if(pc.ft<=0){pc.ft=.045;heatTrail(pc.g.position,pc.vel,.8,1.2);if(Math.random()<.25)dust(pc.g.position.clone(),.8,1,0x3a3436)}if(pc.life<.4)jetCrash(pc,pc.g.position.clone())}
  if(pc.gone)continue;
  if(pc.left<4||pc.life<=0||!pc.samples.length){pieceShatter(pc);pc.gone=true}}
 // falling pieces crashing into each other break apart where they touch
 for(let a=0;a<gs.pieces.length;a++)for(let b=a+1;b<gs.pieces.length;b++){const A=gs.pieces[a],B=gs.pieces[b];if(A.gone||B.gone||A.pcd>0||B.pcd>0)continue;
  if(A.g.position.distanceTo(B.g.position)>A.rad+B.rad+1)continue;
  const hit=pieceTouch(A,B)||pieceTouch(B,A);if(hit){pieceClash(A,B,hit);A.pcd=B.pcd=.035}}
 for(const pc of gs.pieces)pc.pcd-=dt;
 gs.pieces=gs.pieces.filter(p=>!p.gone)}
const _pq=new Q4(),_pav=new V3();
// rigid-body style response: pieces bounce, spin and get redirected when they hit each other, buildings or the ground
function freeBody(pc){if(pc.axis){const wv=pc.axis.clone().multiplyScalar(pc.w);pc.vel.add(new V3().crossVectors(wv,pc.g.position.clone().sub(pc.pivot)).clampLength(0,10));pc.av.copy(wv);pc.axis=null}}
const pVel=(pc,wp)=>pc.vel.clone().add(new V3().crossVectors(pc.av,wp.clone().sub(pc.g.position)));
function pieceImpulse(A,B,wp,n,e){freeBody(A);if(B)freeBody(B);
 const vr=pVel(A,wp);if(B)vr.sub(pVel(B,wp));const vn=vr.dot(n);if(vn>=0)return 0;
 const mA=Math.max(8,A.left),IA=mA*Math.max(1,.3*A.rad*A.rad),rA=wp.clone().sub(A.g.position);let den=1/mA+new V3().crossVectors(rA,n).lengthSq()/IA;
 let mB=0,IB=0,rB=null;if(B){mB=Math.max(8,B.left);IB=mB*Math.max(1,.3*B.rad*B.rad);rB=wp.clone().sub(B.g.position);den+=1/mB+new V3().crossVectors(rB,n).lengthSq()/IB}
 const j=-(1+e)*vn/den,J=n.clone().multiplyScalar(j),vt=vr.clone().addScaledVector(n,-vn),fr=Math.min(1,.35*j/((vt.length()+1e-3)*(1/mA+(B?1/mB:0))*1.5));
 A.vel.addScaledVector(J,1/mA).addScaledVector(vt,-fr*(B?mB/(mA+mB):1));A.av.add(new V3().crossVectors(rA,J).divideScalar(IA).multiplyScalar(.35));
 if(B){B.vel.addScaledVector(J,-1/mB).addScaledVector(vt,fr*mA/(mA+mB));B.av.sub(new V3().crossVectors(rB,J).divideScalar(IB).multiplyScalar(.35))}
 for(const pc of B?[A,B]:[A])if(pc.av.length()>1.2)pc.av.setLength(1.2);return j}
function pieceTouch(A,B){_pq.copy(B.g.quaternion).invert();const st=Math.max(1,Math.floor(A.left/140)),bc=B.g.position,br2=(B.rad+1)**2;for(let si=0;si<A.off.length;si+=st){if(!A.al[si])continue;const wp=A.off[si].clone().applyQuaternion(A.g.quaternion).add(A.g.position);if(wp.distanceToSquared(bc)>br2)continue;
  const lp=wp.clone().sub(B.g.position).applyQuaternion(_pq),i=B.map.get(pkey(B,lp));if(i!==undefined&&B.al[i])return wp}return null}
function pieceAt(p){for(const pc of gs.pieces){if(pc.gone||pc.g.position.distanceToSquared(p)>(pc.rad+1)**2)continue;const lp=p.clone().sub(pc.g.position).applyQuaternion(_q.copy(pc.g.quaternion).invert()),i=pc.map.get(pkey(pc,lp));if(i!==undefined&&pc.al[i])return pc}return null}
function carvePieces(p,rad,push){let t=0;for(const pc of gs.pieces.slice()){if(pc.gone||(pc.frag&&pc.life>8.7)||pc.g.position.distanceTo(p)>rad+pc.rad)continue;const n=pieceCut(pc,p,rad);if(n){t+=n;samplePiece(pc);if(push){// a big blast breaks a falling building into flying chunks instead of lifting it as one light block
   if(push>=8&&!pc.frag&&pc.left>40){fragmentPiece(pc,p);continue}
   const d=pc.g.position.clone().sub(p);const l=d.length()||1;pc.vel.addScaledVector(d,push/l*Math.min(1,rad/l)*Math.min(1,250/pc.left))}}}return t}
function makeFragPiece(offs,cols,gpos,quat,vel){const n=offs.length,ms=new THREE.InstancedMesh(CELLG,PLAINM,n),mc=new THREE.InstancedMesh(CELLG,COREM,1);
 for(const m of[ms,mc]){m.frustumCulled=false;m.setMatrixAt(0,ZERO);m.setColorAt(0,_c.set(0xffffff))}const pm=[],pid=[];
 offs.forEach((o,i)=>{pm.push(ms);pid.push(i);_m.makeScale(S,S,S).setPosition(o);ms.setMatrixAt(i,_m);ms.setColorAt(i,_c.set(cols[i]))});
 const g=new THREE.Group();g.add(ms,mc);g.position.copy(gpos);g.quaternion.copy(quat);gs.world.add(g);
 const f={g,ms,mc,pm,pid,off:offs,al:new Uint8Array(n).fill(1),cols,left:n,vel,av:rndDir().multiplyScalar(rnd(.6,1.6)),axis:null,w:0,wa:0,cd:.12,life:9,samples:[],frag:1,o0:offs[0].clone(),map:new Map(),rad:0,pcd:.15};
 offs.forEach((o,i)=>{f.map.set(pkey(f,o),i);f.rad=Math.max(f.rad,o.length())});samplePiece(f);gs.pieces.push(f);return f}
function fragFromPts(pts,cols,pos,quat,vel,c,kmin){const n=pts.length;if(n<4)return;const k=clamp(Math.max(kmin||2,Math.round(n/24)),2,9),seeds=[];for(let j=0;j<k;j++)seeds.push(pts[Math.floor(Math.random()*n)]);
 const gr=seeds.map(()=>[]);pts.forEach((q,i)=>{let b=0,bd=1e9;for(let j=0;j<k;j++){const d=q.distanceToSquared(seeds[j]);if(d<bd){bd=d;b=j}}gr[b].push(i)});
 for(const g of gr){if(g.length<3){for(const i of g)chunk(pts[i].clone().applyQuaternion(quat).add(pos),rndDir().multiplyScalar(8),rnd(.3,.7),cols[i]);continue}
  const cL=new V3();g.forEach(i=>cL.add(pts[i]));cL.divideScalar(g.length);const gp=cL.clone().applyQuaternion(quat).add(pos),up=gp.clone().normalize();gp.addScaledVector(up,1);const out=gp.clone().sub(c);out.addScaledVector(up,-out.dot(up)*.4);if(out.lengthSq()<1e-3)out.copy(rndDir());out.normalize();
  makeFragPiece(g.map(i=>pts[i].clone().sub(cL)),g.map(i=>cols[i]),gp,quat,vel.clone().multiplyScalar(.35).addScaledVector(out,rnd(8,17)).addScaledVector(up,rnd(4,10)))}}
function rockPts(o){const sx=o.scale.x,sy=o.scale.y,sz=o.scale.z,r=Math.ceil(Math.max(sx,sy,sz)),pts=[];for(let x=-r;x<=r;x++)for(let y=-r;y<=r;y++)for(let z=-r;z<=r;z++)if((x/sx)**2+(y/sy)**2+(z/sz)**2<=.95)pts.push(new V3(x,y,z));return pts}
function shatterHeld(t,c){const o=t.obj,vel=(t.vel||new V3()).clone();
 if(t.kind==='bld'&&t.pts&&t.cols){fragFromPts(t.pts.map(q=>q.clone()),t.cols,o.position.clone(),o.quaternion.clone(),vel,c);return true}
 if(t.kind==='rock'){const pts=rockPts(o),base=new THREE.Color(o.material.color.getHex()),cols=pts.map(()=>base.clone().multiplyScalar(rnd(.75,1.1)).getHex());const q=new Q4();fragFromPts(pts,cols,o.position.clone(),q,vel,c);return true}return false}
function fragmentPiece(pc,c,kf){kf=kf||1;const al=[];for(let i=0;i<pc.off.length;i++)if(pc.al[i])al.push(i);if(al.length<40)return;
 const k=clamp(Math.round(al.length/170),3,10),seeds=[];for(let j=0;j<k;j++)seeds.push(pc.off[al[Math.floor(Math.random()*al.length)]]);
 const groups=seeds.map(()=>[]);for(const i of al){let b=0,bd=1e9;for(let j=0;j<k;j++){const d=pc.off[i].distanceToSquared(seeds[j]);if(d<bd){bd=d;b=j}}groups[b].push(i)}
 gs.world.remove(pc.g);pc.gone=true;pc.samples=[];
 for(const g of groups)if(g.length>=4)spawnFrag(pc,g,c,kf);
 dust(pc.g.position.clone(),5,4);sparks(pc.g.position.clone(),30,14);sfx('crumble',pc.g.position,1.3)}
function spawnFrag(pc,idx,c,k){k=k||1;const n=idx.length,cL=new V3();idx.forEach(i=>cL.add(pc.off[i]));cL.divideScalar(n);
 const isC=i=>pc.pm[i]===pc.mc,ns=idx.filter(i=>!isC(i)).length,ms=new THREE.InstancedMesh(CELLG,pc.ms.material,Math.max(ns,1)),mc=new THREE.InstancedMesh(CELLG,pc.mc.material,Math.max(n-ns,1));
 for(const m of[ms,mc]){m.frustumCulled=false;m.setMatrixAt(0,ZERO);m.setColorAt(0,_c.set(0xffffff))}
 const pm=[],pid=[],offs=[],cols=[];let a=0,z=0;
 idx.forEach(i=>{const m=isC(i)?mc:ms,id=isC(i)?z++:a++,o=pc.off[i].clone().sub(cL);pm.push(m);pid.push(id);offs.push(o);cols.push(pc.cols[i]);_m.makeScale(S,S,S).setPosition(o);m.setMatrixAt(id,_m);m.setColorAt(id,_c.set(pc.cols[i]))});
 const g=new THREE.Group();g.add(ms,mc);g.position.copy(cL).applyQuaternion(pc.g.quaternion).add(pc.g.position);g.quaternion.copy(pc.g.quaternion);gs.world.add(g);
 const up=g.position.clone().normalize(),out=g.position.clone().sub(c);out.addScaledVector(up,-out.dot(up)*.5);out.normalize();
 const f={g,ms,mc,pm,pid,off:offs,al:new Uint8Array(n).fill(1),cols,left:n,vel:pc.vel.clone().multiplyScalar(k<1?.8:.6).addScaledVector(out,rnd(10,22)*k).addScaledVector(up,rnd(4,10)*k),
  av:rndDir().multiplyScalar(rnd(.5,1.4)),axis:null,w:0,wa:0,cd:.1,life:10,samples:[],frag:1,o0:offs[0].clone(),map:new Map(),rad:0,pcd:.15};
 offs.forEach((o,i)=>{f.map.set(pkey(f,o),i);f.rad=Math.max(f.rad,o.length())});samplePiece(f);gs.pieces.push(f)}
function pieceCut(pc,wp,rad){const lp=wp.clone().sub(pc.g.position).applyQuaternion(_q.copy(pc.g.quaternion).invert()),up=wp.clone().normalize();let n=0;
 for(let i=0;i<pc.off.length;i++){if(!pc.al[i]||pc.off[i].distanceTo(lp)>rad)continue;pc.al[i]=0;pc.left--;pc.pm[i].setMatrixAt(pc.pid[i],ZERO);
  if(n++<24){const p=pc.off[i].clone().applyQuaternion(pc.g.quaternion).add(pc.g.position);chunk(p,pc.vel.clone().multiplyScalar(.3).add(rndDir().multiplyScalar(8)).addScaledVector(up,rnd(3,9)),rnd(.3,.9),pc.cols[i])}}
 pc.ms.instanceMatrix.needsUpdate=pc.mc.instanceMatrix.needsUpdate=true;return n}
function pieceClash(A,B,wp){const nA=A.g.position.clone().sub(wp).normalize(),nB=B.g.position.clone().sub(wp).normalize(),nn=nA.sub(nB);if(nn.lengthSq()<1e-4)nn.copy(rndDir());nn.normalize();
 pieceImpulse(A,B,wp,nn,0);A.g.position.addScaledVector(nn,.05);B.g.position.addScaledVector(nn,-.05);
 {const mA=Math.max(8,A.left),mB=Math.max(8,B.left),vc=A.vel.clone().multiplyScalar(mA).addScaledVector(B.vel,mB).divideScalar(mA+mB).multiplyScalar(.96);A.vel.lerp(vc,.55);B.vel.lerp(vc,.55)}A.av.multiplyScalar(.75);B.av.multiplyScalar(.75);
 const n=pieceCut(A,wp,3.3)+pieceCut(B,wp,3.3);window.__clash=(window.__clash||0)+1;
 dust(wp,3.5,2);sparks(wp,14,10);if(Math.random()<.4)fxRing(wp,wp.clone().normalize(),5,0xd9cbb0,.4,.3);knockProps(wp,6,14);damageArea(wp,5,80,{player:10,src:'crush'});sfx('crumble',wp);
 gs.shake=Math.max(gs.shake,clamp(1-wp.distanceTo(P.pos)/70,0,1)*.35);samplePiece(A);samplePiece(B)}
function pieceImpact(pc,wp,hit){
 if(hit==='g'&&!pc.frag&&pc.left>50&&!(pc.axis&&pc.ang<.35)){const up0=wp.clone().normalize(),vi=-pc.vel.dot(up0)+(pc.axis?pc.w*pc.rad*.5:0);if(vi>4){fragmentPiece(pc,wp,.45);dust(wp,5,4);fxRing(wp.clone().addScaledVector(up0,.3),up0,pc.rad*1.2,0xd9cbb0,.5,.4);gs.shake=Math.max(gs.shake,clamp(1-wp.distanceTo(P.pos)/70,0,1)*.4);return}}
 const lp=wp.clone().sub(pc.g.position).applyQuaternion(_q.copy(pc.g.quaternion).invert()),up=wp.clone().normalize();let n=0;
 const early=pc.axis&&pc.ang<.35,cutR=pc.frag?(pc.life>8.6?0:1.4):early?3.3:hit==='g'?3:2.6;
 for(let i=0;i<pc.off.length;i++){if(!pc.al[i]||pc.off[i].distanceTo(lp)>cutR)continue;pc.al[i]=0;pc.left--;pc.pm[i].setMatrixAt(pc.pid[i],ZERO);
  if(n++<34){const p=pc.off[i].clone().applyQuaternion(pc.g.quaternion).add(pc.g.position);
   chunk(p,pc.vel.clone().multiplyScalar(.35).add(rndDir().multiplyScalar(7)).addScaledVector(up,rnd(3,9)),rnd(.3,.9),pc.cols[i])}}
 pc.ms.instanceMatrix.needsUpdate=pc.mc.instanceMatrix.needsUpdate=true;
 if(hit!=='g'){carve(hit,wp,2.8+Math.min(3,pc.vel.length()*.07),.6,pc.vel.lengthSq()>1?pc.vel.clone().normalize():null);if(Math.random()<.5)sparks(wp,8,8)}
 if(early){const vr=pc.vel.dot(up);if(vr<0)pc.vel.addScaledVector(up,-vr*.62);pc.vel.multiplyScalar(.9)}
 else{const n=hit==='g'?up.clone():pc.g.position.clone().sub(wp).normalize();pieceImpulse(pc,null,wp,n,0);
  if(hit==='g'){const vr=pc.vel.dot(up);if(vr>0)pc.vel.addScaledVector(up,-vr);pc.vel.addScaledVector(pc.vel.clone().addScaledVector(up,-pc.vel.dot(up)),-.45);pc.av.multiplyScalar(.5)}else{pc.vel.multiplyScalar(.85);pc.av.multiplyScalar(.8)}}
 if(Math.random()<.5)dust(wp,3.5,2);if(Math.random()<.3)fxRing(wp,up,5,0xd9cbb0,.45,.3);
 damageArea(wp,5,80,{player:10,src:'crush'});knockProps(wp,6.5,14);sfx('crumble',wp);
 gs.shake=Math.max(gs.shake,clamp(1-wp.distanceTo(P.pos)/70,0,1)*.35);
 samplePiece(pc)}
function pieceShatter(pc){let k=0;for(let i=0;i<pc.off.length;i++){if(!pc.al[i])continue;if(k<80&&Math.random()<.35){k++;const p=pc.off[i].clone().applyQuaternion(pc.g.quaternion).add(pc.g.position);chunk(p,rndDir().multiplyScalar(5),rnd(.3,.8),pc.cols[i])}}gs.world.remove(pc.g)}

// ---------- scenery
function makeTree(d){const g=new THREE.Group(),h=rnd(2.5,6),st=new THREE.Mesh(CYL,cmat(0x2f6f7a));st.scale.set(.32,h,.32);st.position.y=h/2;g.add(st);
 const col=pick([0xff7ab8,0x7ff0e0,0xc59bff,0xffb36b]);for(let i=0;i<ri(1,3);i++){const b=new THREE.Mesh(ICO,cmat(col));b.scale.set(rnd(.9,1.7),rnd(.7,1.2),rnd(.9,1.7));b.position.set(rnd(-.5,.5),h+rnd(-.6,.4),rnd(-.5,.5));g.add(b)}
 g.scale.setScalar(rnd(.8,1.4));g.position.copy(d).multiplyScalar(R);orient(g,d,perp(d));g.rotateY(rnd(0,6));gs.world.add(g)}
function makeRock(d){const m=new THREE.Mesh(ORBG,cmat(pick([0x6fd6e8,0xb28cff,0xff9ccf])));m.scale.set(rnd(.8,1.8),rnd(1.5,4),rnd(.8,1.8));m.position.copy(d).multiplyScalar(GR(d)+.4);orient(m,d,perp(d));m.rotateX(rnd(-.4,.4));m.rotateZ(rnd(-.4,.4));gs.world.add(m)}
// ---------- road network: one graph for the whole planet (city streets + highways), stored as 3D polylines
gs.nodes=[];gs.edges=[];gs.segs=[];gs.RING=82;gs.OUTR=128;
function addNode(u,v,p3){gs.nodes.push({u,v,p:p3||cmap(u,v,0),e:[]});return gs.nodes.length-1}
function linkEdge(e){const cum=[0];for(let i=1;i<e.wp.length;i++)cum.push(cum[i-1]+e.wp[i].distanceTo(e.wp[i-1]));e.cum=cum;e.len=cum[cum.length-1];gs.edges.push(e);gs.nodes[e.a].e.push(e);gs.nodes[e.b].e.push(e);return e}
function addEdge(a,b,pts,kind){for(let i=1;i<pts.length;i++)gs.segs.push([pts[i-1][0],pts[i-1][1],pts[i][0],pts[i][1]]);
 return linkEdge({a,b,pts,wp:subdiv(pts,2.5).map(q=>cmap(q[0],q[1],0)),kind})}
const line=(a,b,step)=>{const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/(step||4))),o=[];for(let i=0;i<=n;i++)o.push([a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n]);return o};
const quad=(a,m,b,n)=>{const o=[];for(let i=0;i<=n;i++){const t=i/n,s=1-t;o.push([s*s*a[0]+2*s*t*m[0]+t*t*b[0],s*s*a[1]+2*s*t*m[1]+t*t*b[1]])}return o};
gs.ringPh=[0,0];const ringR=t=>gs.RING*(1+.05*Math.sin(3*t+gs.ringPh[0])+.03*Math.sin(5*t+gs.ringPh[1])),ringPt=t=>[ringR(t)*Math.cos(t),ringR(t)*Math.sin(t)];
function roadDist(u,v){let best=1e9;for(const[a,b,c,d]of gs.segs){const dx=c-a,dy=d-b,l2=dx*dx+dy*dy||1,t=clamp(((u-a)*dx+(v-b)*dy)/l2,0,1),x=a+dx*t-u,y=b+dy*t-v,q=x*x+y*y;if(q<best)best=q}return Math.sqrt(best)}
function nearestSeg(u,v){let best=1e9,bs=null;for(const s of gs.segs){const[a,b,c,d]=s,dx=c-a,dy=d-b,l2=dx*dx+dy*dy||1,t=clamp(((u-a)*dx+(v-b)*dy)/l2,0,1),x=a+dx*t-u,y=b+dy*t-v,q=x*x+y*y;if(q<best){best=q;bs=s}}return bs}
// one city's streets: a downtown grid, connectors out to a winding ring road, and smooth side streets ending in cul-de-sacs
function cityRoads(k){
 const L=[];for(let i=0;i<=gs.NB;i++)L.push(-gs.HC+i*gs.BP);const gid=L.map(x=>L.map(y=>addNode(x,y))),N=gs.NB;
 for(let i=0;i<=N;i++)for(let j=0;j<=N;j++){if(i<N)addEdge(gid[i][j],gid[i+1][j],line([L[i],L[j]],[L[i+1],L[j]]),'grid');if(j<N)addEdge(gid[i][j],gid[i][j+1],line([L[i],L[j]],[L[i],L[j+1]]),'grid')}
 const TAU=6.283185,nt=t=>((t%TAU)+TAU)%TAU,rn=[],angOk=(t,lst,m)=>lst.every(r=>Math.abs(Math.atan2(Math.sin(t-r.t),Math.cos(t-r.t)))>m);
 for(let q=1;q<N;q++)for(const[ni,nj,ou,ov]of[[0,q,-1,0],[N,q,1,0],[q,0,0,-1],[q,N,0,1]]){const n=gs.nodes[gid[ni][nj]],t=nt(Math.atan2(n.v+ov*20,n.u+ou*20)+rnd(-.08,.08)),rp=ringPt(t);
  const id=addNode(rp[0],rp[1]);rn.push({t,id});addEdge(gid[ni][nj],id,quad([n.u,n.v],[n.u+ou*(gs.RING-gs.HC)*.5,n.v+ov*(gs.RING-gs.HC)*.5],rp,12),'conn')}
 // reserved highway exits: a ring node plus a straight run out past the suburbs
 for(const ex of k.exits){ex.t=nt(ex.t);while(!angOk(ex.t,rn,.22))ex.t=nt(ex.t+.12);const rp=ringPt(ex.t);ex.node=addNode(rp[0],rp[1]);rn.push({t:ex.t,id:ex.node});
  ex.out=line(rp,[(gs.OUTR+22)*Math.cos(ex.t),(gs.OUTR+22)*Math.sin(ex.t)],2.5);for(let i=1;i<ex.out.length;i++)gs.segs.push([ex.out[i-1][0],ex.out[i-1][1],ex.out[i][0],ex.out[i][1]])}
 const culs=[],sideList=[];
 for(let s=0;s<k.side;s++){for(let tr=0;tr<40;tr++){const t=rnd(0,6.283);if(!angOk(t,rn,.32)||!angOk(t,k.exits,.55))continue;
   const rp=ringPt(t);let a=t,curv=rnd(-.01,.01),p=rp,ok=true;const pts=[rp],len=rnd(.5,.75)*(gs.OUTR-gs.RING+26);
   for(let d=0;d<len;d+=3){curv=clamp(curv+rnd(-.005,.005),-.02,.02);a+=curv*3;const r=Math.hypot(p[0],p[1])+3;p=[r*Math.cos(a),r*Math.sin(a)];pts.push(p);
    if(pts.length>4&&roadDist(p[0],p[1])<RW+5){ok=false;break}}
   if(!ok||pts.length<6)continue;const id=addNode(rp[0],rp[1]);rn.push({t,id});addEdge(id,addNode(p[0],p[1]),pts,'side');culs.push(p);break}}
 rn.sort((x,y)=>x.t-y.t);
 for(let q=0;q<rn.length;q++){const a=rn[q],b=rn[(q+1)%rn.length];let tb=b.t;if(q===rn.length-1)tb+=TAU;const pts=[ringPt(a.t)];
  for(let t=a.t+.03;t<tb-.01;t+=.03)pts.push(ringPt(t));pts.push(ringPt(tb));addEdge(a.id,b.id,pts,'ring')}
 return{culs}}
// smooth strip along a 3D polyline: each point gets its own side vector from neighbouring points, so corners never spike
function ribbon3(arr,cols,wp,w,h,color,pairs){const c=new THREE.Color(color),n=wp.length,L=[],Rr=[],t=new V3(),s=new V3();
 for(let i=0;i<n;i++){t.subVectors(wp[Math.min(i+1,n-1)],wp[Math.max(i-1,0)]);if(pairs)t.subVectors(wp[i%2?i:i+1]||wp[i],wp[i%2?i-1:i]);
  const up=wp[i].clone().normalize();s.crossVectors(t,up).normalize().multiplyScalar(w/2);L.push(wp[i].clone().sub(s).setLength(R+h));Rr.push(wp[i].clone().add(s).setLength(R+h))}
 for(let i=1;i<n;i++){if(pairs&&i%2===0)continue;for(const p of[L[i-1],L[i],Rr[i],L[i-1],Rr[i],Rr[i-1]]){arr.push(p.x,p.y,p.z);cols.push(c.r,c.g,c.b)}}}
function disc3(arr,cols,p,r,h,color){const c=new THREE.Color(color),up=p.clone().normalize(),a=perp(up),b=new V3().crossVectors(up,a),m=up.clone().multiplyScalar(R+h);
 for(let i=0;i<16;i++){const q1=p.clone().addScaledVector(a,Math.cos(i/16*6.283)*r).addScaledVector(b,Math.sin(i/16*6.283)*r).setLength(R+h),q2=p.clone().addScaledVector(a,Math.cos((i+1)/16*6.283)*r).addScaledVector(b,Math.sin((i+1)/16*6.283)*r).setLength(R+h);
  for(const q of[m,q2,q1]){arr.push(q.x,q.y,q.z);cols.push(c.r,c.g,c.b)}}}
const along=(pts,step)=>{const o=[];let acc=0;for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);
 for(let d=step-acc;d<l;d+=step){const t=d/l;o.push({u:a[0]+(b[0]-a[0])*t,v:a[1]+(b[1]-a[1])*t,tu:(b[0]-a[0])/l,tv:(b[1]-a[1])/l})}acc=(acc+l)%step}return o};
const along3=(wp,step)=>{const o=[];let acc=0;for(let i=1;i<wp.length;i++){const l=wp[i].distanceTo(wp[i-1]);for(let d=step-acc;d<l;d+=step)o.push(wp[i-1].clone().lerp(wp[i],d/l));acc=(acc+l)%step}return o};
const subdiv=(pts,step)=>{const o=[pts[0]];for(let i=1;i<pts.length;i++){const s=line(pts[i-1],pts[i],step);for(let k=1;k<s.length;k++)o.push(s[k])}return o};

// ---------- terrain: a height map over the whole planet (mountains, riverbeds, gentle hills), flattened under cities and roads
const HW=720,HH=360,HMAP=new Float32Array(HW*HH),HMASK=new Uint8Array(HW*HH),GDX=new Float32Array(HW*HH),GDY=new Float32Array(HW*HH),GDZ=new Float32Array(HW*HH);
for(let y=0;y<HH;y++){const lat=y/(HH-1)*Math.PI-Math.PI/2;for(let x=0;x<HW;x++){const lon=x/HW*2*Math.PI-Math.PI,i=y*HW+x;GDX[i]=Math.cos(lat)*Math.cos(lon);GDY[i]=Math.sin(lat);GDZ[i]=Math.cos(lat)*Math.sin(lon)}}
function stamp(c,ang,fn){const n=c.clone().normalize(),lat0=Math.asin(clamp(n.y,-1,1)),lon0=Math.atan2(n.z,n.x),ca=Math.cos(ang);
 const y0=Math.max(0,Math.floor((lat0-ang+Math.PI/2)/Math.PI*(HH-1))),y1=Math.min(HH-1,Math.ceil((lat0+ang+Math.PI/2)/Math.PI*(HH-1)));
 for(let y=y0;y<=y1;y++){const lat=y/(HH-1)*Math.PI-Math.PI/2,cl=Math.cos(lat),dl=cl<.02?Math.PI:Math.min(Math.PI,ang/cl+.01);
  const x0=Math.floor((lon0-dl+Math.PI)/(2*Math.PI)*HW),x1=Math.ceil((lon0+dl+Math.PI)/(2*Math.PI)*HW);
  for(let xx=x0;xx<=x1;xx++){const x=((xx%HW)+HW)%HW,i=y*HW+x,d=GDX[i]*n.x+GDY[i]*n.y+GDZ[i]*n.z;if(d<ca)continue;fn(i,Math.acos(Math.min(1,d))*R)}}}
const _hn=new V3();
function hAt(p){const n=_hn.copy(p).normalize(),fx=(Math.atan2(n.z,n.x)+Math.PI)/(2*Math.PI)*HW,fy=(Math.asin(clamp(n.y,-1,1))+Math.PI/2)/Math.PI*(HH-1);
 const x0=Math.floor(fx),y0=Math.min(HH-2,Math.floor(fy)),tx=fx-x0,ty=fy-y0,xa=((x0%HW)+HW)%HW,xb=(xa+1)%HW;
 return(HMAP[y0*HW+xa]*(1-tx)+HMAP[y0*HW+xb]*tx)*(1-ty)+(HMAP[(y0+1)*HW+xa]*(1-tx)+HMAP[(y0+1)*HW+xb]*tx)*ty}
const maskAt=p=>{const n=_hn.copy(p).normalize();return HMASK[Math.round((Math.asin(clamp(n.y,-1,1))+Math.PI/2)/Math.PI*(HH-1))*HW+((Math.round((Math.atan2(n.z,n.x)+Math.PI)/(2*Math.PI)*HW)%HW)+HW)%HW]};
gs.bridges=[];const _gA=new V3(),_gB=new V3();
function GR(p){let g=R+hAt(p);if(gs.bridges.length){for(const b of gs.bridges){if(b.c.distanceToSquared(p)>b.r2)continue;
 for(let i=1;i<b.wp.length;i++){const a=b.wp[i-1],c=b.wp[i],ab=_v2.subVectors(c,a),t=clamp(_w.subVectors(p,a).dot(ab)/ab.lengthSq(),0,1);
  if(_gB.copy(a).addScaledVector(ab,t).distanceTo(p)<RW/2+1&&p.length()>R-.6){g=Math.max(g,R+.08);break}}}}return g}

// ---------- props: everyday city clutter in one instanced mesh per type; anything nearby gets knocked flying
const PM=(x,y,z,sx,sy,sz,rx,ry,rz)=>new THREE.Matrix4().compose(new V3(x,y,z),new Q4().setFromEuler(new THREE.Euler(rx||0,ry||0,rz||0)),new V3(sx,sy,sz));
function mergeParts(parts){const pos=[],col=[];for(const[geo,color,mtx]of parts){const g=(geo.index?geo.toNonIndexed():geo.clone()).applyMatrix4(mtx),p=g.attributes.position.array,c=new THREE.Color(color);
 for(let i=0;i<p.length;i+=3){pos.push(p[i],p[i+1],p[i+2]);col.push(c.r,c.g,c.b)}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.computeVertexNormals();return g}
const DK=0x3a3450,PT={
 treeA:{h:4.4,r:.7,m:1,p:[[CYL,0x2f6f7a,PM(0,1.6,0,.32,3.2,.32)],[ICO,0xff7ab8,PM(0,3.6,0,1.3,1,1.3)],[ICO,0xff9ccf,PM(.6,3,.4,.7,.6,.7)]]},
 treeB:{h:4.4,r:.7,m:1,p:[[CYL,0x2f6f7a,PM(0,1.6,0,.32,3.2,.32)],[ICO,0x7ff0e0,PM(0,3.5,0,1.2,1.1,1.2)],[ICO,0xc59bff,PM(-.5,3.1,-.3,.7,.6,.7)]]},
 lamp:{h:4.4,r:.3,m:.6,p:[[CYL,DK,PM(0,2.1,0,.16,4.2,.16)],[BOXG,DK,PM(0,4.15,.5,.1,.1,1.1)],[BOXG,0xfff1a8,PM(0,4.02,1,.45,.18,.6)]]},
 bench:{h:1.1,r:.9,m:.8,p:[[BOXG,0xd98a5a,PM(0,.5,0,1.8,.14,.6)],[BOXG,0xd98a5a,PM(0,.85,.27,1.8,.45,.1)],[BOXG,DK,PM(-.8,.25,0,.1,.5,.5)],[BOXG,DK,PM(.8,.25,0,.1,.5,.5)]]},
 kiosk:{h:2.6,r:1.4,m:2.2,p:[[BOXG,0xf7e4c6,PM(0,.55,0,2.4,1.1,1.6)],[BOXG,0xffffff,PM(0,1.16,0,2.6,.12,1.8)],[CYL,DK,PM(-1.1,1.8,.7,.08,1.3,.08)],[CYL,DK,PM(1.1,1.8,.7,.08,1.3,.08)],
  [BOXG,0xff5c8a,PM(0,2.45,.1,2.8,.14,2.2,.14)],[BOXG,0xffffff,PM(-.75,2.46,.1,.45,.16,2.2,.14)],[BOXG,0xffffff,PM(.75,2.46,.1,.45,.16,2.2,.14)]]},
 dumpster:{h:1.4,r:1.1,m:1.8,p:[[BOXG,0x3f9c8c,PM(0,.62,0,2,1.2,1.2)],[BOXG,0x2f6f7a,PM(0,1.28,0,2.05,.12,1.25)]]},
 crates:{h:2,r:.7,m:.7,p:[[BOXG,0xc89a5a,PM(0,.45,0,.9,.9,.9)],[BOXG,0xd8aa6a,PM(.15,1.3,.05,.8,.8,.8,0,.5)]]},
 cone:{h:.8,r:.35,m:.2,p:[[CONE,0xff8a3c,PM(0,.42,0,.35,.33,.35)],[BOXG,0xff8a3c,PM(0,.03,0,.6,.06,.6)]]},
 hydrant:{h:.95,r:.3,m:.5,p:[[CYL,0xff4f6a,PM(0,.4,0,.35,.8,.35)],[ICO,0xff4f6a,PM(0,.85,0,.2,.15,.2)],[BOXG,0xff4f6a,PM(0,.5,0,.6,.12,.12)]]},
 planter:{h:1.3,r:.8,m:1.2,p:[[BOXG,0x8c84a6,PM(0,.3,0,1.4,.6,1.4)],[ICO,0x3fae95,PM(0,.85,0,.7,.5,.7)]]},
 busstop:{h:2.7,r:1.6,m:1.6,p:[[BOXG,0x7ff5e9,PM(0,2.6,0,3.1,.12,1.4)],[BOXG,0xaee4ff,PM(0,1.5,-.6,3,1.8,.08)],[CYL,DK,PM(-1.45,1.3,-.6,.1,2.6,.1)],[CYL,DK,PM(1.45,1.3,-.6,.1,2.6,.1)],[BOXG,0xd98a5a,PM(0,.5,-.3,2.4,.12,.5)]]},
 mailbox:{h:1.3,r:.3,m:.4,p:[[CYL,DK,PM(0,.45,0,.1,.9,.1)],[BOXG,0x3d7bd9,PM(0,1.05,0,.5,.5,.4)]]}};
for(const k in PT){const t=PT[k];t.geo=mergeParts(t.p);t.mat=TOON({vertexColors:true});t.TY=new THREE.Matrix4().makeTranslation(0,-t.h/2,0)}
gs.props=[];
function addProp(type,u,v,yaw){const t=PT[type],up=cmap(u,v,0).normalize(),g=GR(up),p=up.clone().multiplyScalar(g+t.h/2);
 if(solidAt(up.clone().multiplyScalar(g+1))||solidAt(up.clone().multiplyScalar(g+.3)))return;
 const q=new Q4();basis(up,perp(up),q);q.multiply(_q.setFromAxisAngle(YAX,yaw===undefined?rnd(0,6.28):yaw));
 gs.props.push({type,t,p,q,vel:new V3(),w:new V3(),ws:0,st:0,id:-1,hit:0})}
function initProps(){const by={};for(const pr of gs.props){(by[pr.type]=by[pr.type]||[]).push(pr)}
 for(const k in by){const t=PT[k],m=new THREE.InstancedMesh(t.geo,t.mat,by[k].length);m.frustumCulled=false;t.mesh=m;
  by[k].forEach((pr,i)=>{pr.id=i;setPropM(pr)});gs.world.add(m)}}
function setPropM(pr){_m.compose(pr.p,pr.q,_v2.set(1,1,1)).multiply(pr.t.TY);pr.t.mesh.setMatrixAt(pr.id,_m);pr.t.mesh.instanceMatrix.needsUpdate=true}
// anything within rad gets thrown outward from p (plus along dir), harder the closer it is
function knockProps(p,rad,power,dir){const r2=rad*rad;
 for(const pr of gs.props){const d2=pr.p.distanceToSquared(p);if(d2>r2)continue;const d=Math.sqrt(d2),f=(1-d/rad)*power/Math.sqrt(pr.t.m)+3,up=_v.copy(pr.p).normalize();
  const away=pr.p.clone().sub(p);away.addScaledVector(up,-away.dot(up));if(away.lengthSq()<1e-4)away.copy(perp(up));away.normalize();
  pr.vel.copy(away).multiplyScalar(f).addScaledVector(up,f*.6+2);if(dir)pr.vel.addScaledVector(dir,f*.45);pr.w.copy(rndDir());pr.ws=rnd(4,11)/Math.sqrt(pr.t.m);pr.st=1;pr.hit=0}}
function updProps(dt){const pu=_v2.copy(P.pos).normalize(),ps=P.vel.length();
 for(const pr of gs.props){
  if(pr.st!==1){if(ps>5&&!P.fly&&pr.p.distanceToSquared(P.pos)<(pr.t.r+.6)**2)knockProps(pr.p.clone().addScaledVector(P.vel,-.1/ps),pr.t.r+1,ps*.8,P.vel.clone().normalize());continue}
  const up=_v.copy(pr.p).normalize();pr.vel.addScaledVector(up,-G*dt);const prev=pr.p.clone();pr.p.addScaledVector(pr.vel,dt);
  pr.q.premultiply(_q.setFromAxisAngle(pr.w,pr.ws*dt));
  if(solidAt(pr.p)){pr.p.copy(prev);pr.vel.multiplyScalar(-.3)}
  const fl=GR(pr.p)+pr.t.r*.45,r=pr.p.length();
  if(r<fl){pr.p.multiplyScalar(fl/r);const vr=pr.vel.dot(up);if(vr<0)pr.vel.addScaledVector(up,-vr*1.35);pr.vel.multiplyScalar(.7);pr.ws*=.6;
   if(pr.vel.lengthSq()<.8){pr.st=2;pr.vel.set(0,0,0)}}
  if(!pr.hit)for(const e of gs.enemies)if(!e.ko&&!e.held&&!e.thrown&&capDist(e,pr.p)<pr.t.r){damageEnemy(e,25*pr.t.m,pr.vel.clone().normalize());pr.hit=1;break}
  setPropM(pr)}}

// ---------- cars: placed once at load, they drive the road graph and turn at junctions
function makeCar(){const g=new THREE.Group(),col=pick(CARC),body=new THREE.Mesh(BOXG,cmat(col)),cab=new THREE.Mesh(BOXG,cmat(0x2a3240));
 body.scale.set(1.8,.7,3.8);body.position.y=.65;cab.scale.set(1.6,.6,2);cab.position.set(0,1.25,.25);g.add(body,cab);
 for(const x of[-.85,.85])for(const z of[-1.2,1.2]){const w=new THREE.Mesh(WHEEL,cmat(0x141414));w.rotation.z=Math.PI/2;w.position.set(x,.36,z);g.add(w)}
 gs.world.add(g);const e=pick(gs.edges),c={g,col,dead:false,fly:false,held:false,thrown:false,vel:new V3(),spin:new V3(),t:0,e,fwd:Math.random()<.5,s:rnd(0,e.len),spd:rnd(7,11)};gs.cars.push(c);placeCar(c)}
function edgeAt(e,s,fwd){s=clamp(s,0,e.len);if(!fwd)s=e.len-s;let i=1;while(i<e.cum.length-1&&e.cum[i]<s)i++;
 const a=e.wp[i-1],b=e.wp[i],l=e.cum[i]-e.cum[i-1]||1,t=(s-e.cum[i-1])/l,tg=b.clone().sub(a).normalize();if(!fwd)tg.negate();return[a.clone().lerp(b,t),tg]}
const _cq=new Q4();
function placeCar(c,dt){const[p,tg]=edgeAt(c.e,c.s,c.fwd),up=p.clone().normalize(),pos=p.clone().addScaledVector(tg.clone().cross(up).normalize(),1.8);pos.setLength(GR(pos));
 basis(up,tg,_cq);
 if(!dt){c.g.position.copy(pos);c.g.quaternion.copy(_cq);return}  // corners are eased so lane changes at junctions don't pop
 c.g.position.lerp(pos,1-Math.exp(-9*dt));c.g.quaternion.slerp(_cq,1-Math.exp(-7*dt))}
// cars: flee from fresh destruction and from the hero, turn around before wrecked road, and pick routes that are still intact
const DANGER=[];
function addDanger(p,r){for(const d of DANGER)if(d.p.distanceToSquared(p)<64){d.t=7;d.r=Math.max(d.r,r);return}DANGER.push({p:p.clone(),r,t:7});if(DANGER.length>40)DANGER.shift()}
function roadBad(e,s,fwd){s=clamp(s,0,e.len);const[p]=edgeAt(e,s,fwd);if(hAt(p)<-.7)return true;const q=p.clone().setLength(GR(p)+1);return solidAt(q)||pieceAt(q)}
function carUturn(c){c.fwd=!c.fwd;c.s=Math.max(0,c.e.len-c.s);c.ut=1.2}
function updCars(dt){for(let i=DANGER.length-1;i>=0;i--){DANGER[i].t-=dt;if(DANGER[i].t<=0)DANGER.splice(i,1)}
 for(const c of gs.cars){if(c.held||c.thrown||c.grabbed||c.dead)continue;
 if(c.fly){c.t+=dt;const up=c.g.position.clone().normalize();c.vel.addScaledVector(up,-G*dt);c.g.position.addScaledVector(c.vel,dt);
  c.g.rotation.x+=c.spin.x*dt;c.g.rotation.z+=c.spin.z*dt;if(c.t>.2&&(c.g.position.length()<GR(c.g.position)+.4||solidAt(c.g.position))||c.t>5)explodeCar(c);continue}
 const cp=c.g.position;c.ut=(c.ut||0)-dt;c.pan=Math.max(0,(c.pan||0)-dt);
 let dz=null,dd=1e9;for(const d of DANGER){const q=d.p.distanceTo(cp);if(q<d.r&&q<dd){dd=q;dz=d.p}}
 if(gs.state==='play'&&!P.intro){const q=P.pos.distanceTo(cp);if(q<16&&q<dd){dd=q;dz=P.pos}}
 if(dz){c.pan=3.5;c.park=false;const[,tg]=edgeAt(c.e,c.s,c.fwd);if(c.ut<=0&&tg.dot(dz.clone().sub(cp))>0)carUturn(c)}
 if((c.chk=(c.chk||0)-dt)<=0){c.chk=c.park?.6:.15; // look down the road
  const ahead=roadBad(c.e,c.s+5,c.fwd)||roadBad(c.e,c.s+10,c.fwd),here=roadBad(c.e,c.s,c.fwd);
  if(here&&hAt(cp)<-1.2){c.park=true} // stuck in a crater: abandoned
  else if(ahead){if(c.ut<=0&&!(roadBad(c.e,c.e.len-c.s+5,!c.fwd)||roadBad(c.e,c.e.len-c.s+10,!c.fwd))){carUturn(c);c.park=false}else c.park=true}
  else if(c.park&&!here)c.park=false}
 const spd=c.park?0:c.spd*(c.pan>0?2.3:1);c.s+=spd*dt;
 if(c.s>=c.e.len){const nd=gs.nodes[c.fwd?c.e.b:c.e.a],ni=gs.nodes.indexOf(nd);
  let opts=nd.e.filter(x=>x!==c.e).map(x=>({x,f:x.a===ni})).filter(o=>!(roadBad(o.x,1,o.f)||roadBad(o.x,5,o.f)||roadBad(o.x,10,o.f)));
  if(dz&&opts.length>1){opts.sort((A,B)=>{const ta=edgeAt(A.x,6,A.f)[0].distanceTo(dz),tb=edgeAt(B.x,6,B.f)[0].distanceTo(dz);return tb-ta});opts=[opts[0]]}
  c.s-=c.e.len;if(opts.length){const o=pick(opts);c.e=o.x;c.fwd=o.f}else{c.fwd=!c.fwd;c.s=0}}
 placeCar(c,dt)}}
function launchCar(c,dir){if(c.fly||c.dead)return;c.fly=true;c.t=0;const up=c.g.position.clone().normalize();c.vel.copy(dir).multiplyScalar(20).addScaledVector(up,12);c.spin.set(rnd(-6,6),0,rnd(-6,6))}
function explodeCar(c){if(c.dead)return;c.dead=true;c.g.visible=false;const p=c.g.position.clone();sparks(p,30,18,[0xffb36b,0xfff1a8,0xff6a3c]);starFlash(p,7,0xffa060,.2);knockProps(p,8,18);
 burst(p,c.col,10,.6,9);burst(p,0xff8a3c,6,.5,8);dust(p,3,3,0x4a4440);sfx('boom',p);fxSphere(p,4,0xff8a3c,.35,.6);damageArea(p,5,60,{player:12});gs.shake=Math.max(gs.shake,clamp(1-p.distanceTo(P.pos)/40,0,1)*.4)}

// ---------- effects
function addFx(m,dur,s0,s1,o0){gs.world.add(m);gs.fx.push({m,t:0,dur,s0,s1,o0})}
function fxSphere(p,rad,col,dur,o){if(col===0xffffff){col=0xffe2b8;o*=.8}const m=new THREE.Mesh(SPH,fxMat(col,o));m.position.copy(p);addFx(m,dur,rad*.35,rad,o)}
function fxRing(p,up,rad,col,dur,o){if(col===0xffffff){col=0xffe2b8;o*=.8}const m=new THREE.Mesh(RINGG,fxMat(col,o));m.material.side=THREE.DoubleSide;m.position.copy(p);m.quaternion.setFromUnitVectors(ZAX,up);addFx(m,dur,.2,rad,o)}
function fxBeam(a,b,col,w,dur,o){const m=new THREE.Mesh(BEAM,fxMat(col,o)),d=b.clone().sub(a),l=d.length();m.position.copy(a).addScaledVector(d,.5);
 m.quaternion.setFromUnitVectors(YAX,d.divideScalar(l||1));m.scale.set(w,l,w);gs.world.add(m);gs.fx.push({m,t:0,dur,o0:o,beam:1})}
function updFx(dt){for(const f of gs.fx){f.t+=dt;const k=Math.min(1,f.t/f.dur);if(!f.beam)f.m.scale.setScalar(f.s0+(f.s1-f.s0)*(1-(1-k)*(1-k)));f.m.material.opacity=f.o0*(1-k)}
 gs.fx=gs.fx.filter(f=>{if(f.t<f.dur)return true;gs.world.remove(f.m);return false})}

// ---------- hero model
// ---------- character models: low-poly faceted armour, toon shaded, ink outlined (front faces -Z)
const facet=g=>{g=g.index?g.toNonIndexed():g.clone();g.computeVertexNormals();return g};
const FICO=facet(new THREE.IcosahedronGeometry(1,0)),FOCT=facet(new THREE.OctahedronGeometry(1,0)),FDOD=facet(new THREE.DodecahedronGeometry(1,0)),
 FCYL6=facet(new THREE.CylinderGeometry(.5,.5,1,6)),FCYLT=facet(new THREE.CylinderGeometry(.56,.42,1,6)),FCONE=facet(new THREE.ConeGeometry(.5,1,5)),FBOX=facet(new THREE.BoxGeometry(1,1,1)),
 FWEDGE=facet(new THREE.CylinderGeometry(.5,.32,1,4,1)),FCAP=facet(new THREE.SphereGeometry(1,7,4,0,Math.PI*2,0,Math.PI/2));
const HEART=(()=>{const s=new THREE.Shape();s.moveTo(0,-.55);s.lineTo(-.62,.08);s.lineTo(-.5,.42);s.lineTo(-.22,.5);s.lineTo(0,.28);s.lineTo(.22,.5);s.lineTo(.5,.42);s.lineTo(.62,.08);s.closePath();
 const g=new THREE.ExtrudeGeometry(s,{depth:.25,bevelEnabled:true,bevelThickness:.12,bevelSize:.08,bevelSegments:1});g.translate(0,0,-.12);return facet(g)})();
function rigPart(root){return(geo,m,sx,sy,sz,x,y,z,par,rx,ry,rz,noInk)=>{const me=new THREE.Mesh(geo,m);me.scale.set(sx,sy,sz);me.position.set(x,y,z);if(rx||ry||rz)me.rotation.set(rx||0,ry||0,rz||0);if(noInk)me.userData.noInk=1;par.add(me);return me}}
function inkHulls(root,col,k){const inkM=new THREE.MeshBasicMaterial({color:col,side:THREE.BackSide});const ms=[];root.traverse(o=>{if(o.isMesh&&!o.userData.noInk)ms.push(o)});
 for(const m of ms){const h=new THREE.Mesh(m.geometry,inkM);h.scale.setScalar(k);h.userData.noInk=1;m.add(h)}}
function makeHeroModel(c){
 const root=new THREE.Group(),M={suit:mat(c.suit),armor:mat(c.armor),dark:mat(c.dark),gold:mat(c.gold,0x221100),skin:mat(c.skin),hair:mat(c.hair),
  glow:new THREE.MeshBasicMaterial({color:0xfff2a8,toneMapped:false}),ink:new THREE.MeshBasicMaterial({color:0x1a0f22})};
 const part=rigPart(root);
 const hips=new THREE.Group();hips.position.y=.95;root.add(hips);
 part(FCYLT,M.suit,.46,.26,.32,0,-.02,0,hips);
 const legs=[-1,1].map(s=>{const th=new THREE.Group();th.position.set(s*.16,-.06,0);hips.add(th);
  part(FCYLT,M.suit,.27,.5,.27,0,-.25,0,th);part(FICO,M.armor,.12,.11,.08,0,-.5,-.1,th);
  const kn=new THREE.Group();kn.position.y=-.5;th.add(kn);
  part(FCYL6,M.gold,.26,.12,.26,0,-.06,0,kn);part(FCYLT,M.gold,.23,.36,.23,0,-.24,0,kn);part(FWEDGE,M.gold,.22,.13,.34,0,-.45,-.07,kn,Math.PI/2,0,0);return{th,kn}});
 const torso=new THREE.Group();hips.add(torso);
 part(FCYLT,M.suit,.5,.42,.34,0,.3,0,torso);
 part(FCYL6,M.gold,.54,.11,.36,0,.07,0,torso);part(FOCT,M.gold,.09,.09,.04,0,.07,-.19,torso,0,0,0,1);
 part(FCYLT,M.suit,.74,.46,.44,0,.76,0,torso);
 part(FDOD,M.armor,.36,.24,.16,0,.8,-.13,torso);
 const em=part(HEART,M.glow,.2,.2,.2,0,.79,-.27,torso,0,0,0,1);
 part(FCYL6,M.skin,.17,.14,.17,0,1.07,0,torso);
 const head=new THREE.Group();head.position.y=1.3;torso.add(head);
 part(FICO,M.skin,.24,.29,.26,0,0,-.01,head);part(FBOX,M.skin,.2,.12,.18,0,-.14,-.05,head);
 part(FCAP,M.hair,.27,.24,.28,0,.04,.03,head);
 for(const[x,y,z,rx,rz,l]of[[0,.24,-.08,-.9,0,.32],[-.12,.2,-.06,-.75,.45,.26],[.12,.2,-.06,-.75,-.45,.26],[-.06,.27,.08,.4,.25,.28],[.07,.27,.08,.45,-.2,.28],[0,.18,.2,1.25,0,.26],[-.18,.08,.1,.7,1.05,.2],[.18,.08,.1,.7,-1.05,.2]])
  part(FCONE,M.hair,.2,l*1.25,.2,x,y,z,head,rx,0,rz);
 for(const s of[-1,1]){part(FBOX,M.ink,.06,.035,.02,s*.085,.0,-.255,head,0,0,0,1);part(FBOX,M.ink,.09,.022,.02,s*.09,.065,-.255,head,0,0,s*-.32,1)}
 const arms=[-1,1].map(s=>{const sh=new THREE.Group();sh.rotation.order='YXZ';sh.position.set(s*.52,.93,0);torso.add(sh);
  part(FDOD,M.armor,.22,.17,.2,s*.05,.04,0,sh,0,0,s*-.3);
  const tw=new THREE.Group();sh.add(tw);part(FCYLT,M.suit,.19,.44,.19,0,-.22,0,tw);const el=new THREE.Group();el.position.y=-.45;tw.add(el);
  part(FCYLT,M.armor,.21,.36,.21,0,-.18,0,el);part(FCYL6,M.armor,.25,.07,.25,0,-.34,0,el);
  const fist=part(FICO,M.skin,.2,.2,.2,0,-.43,0,el);return{sh,tw,el,fist}});
 inkHulls(root,0x1a0826,1.12);
 return{root,hips,torso,head,legs,arms,M,em}}
function makeRivalModel(){const root=new THREE.Group(),M={armor:mat(0x4b4160),plate:mat(0x342c44),gold:mat(0xd9a43a,0x2a1400),cape:mat(0x9b2335),
  core:new THREE.MeshBasicMaterial({color:0xffb27a,toneMapped:false}),eye:new THREE.MeshBasicMaterial({color:0xffe066,toneMapped:false}),ink:new THREE.MeshBasicMaterial({color:0x140818})};
 const part=rigPart(root);
 const hips=new THREE.Group();hips.position.y=.95;root.add(hips);
 part(FCYLT,M.plate,.56,.3,.4,0,-.02,0,hips);part(FWEDGE,M.armor,.3,.32,.1,0,-.2,-.2,hips,Math.PI,0,0);
 const legs=[-1,1].map(s=>{const th=new THREE.Group();th.position.set(s*.22,-.08,0);hips.add(th);
  part(FCYLT,M.armor,.34,.5,.34,0,-.25,0,th);part(FDOD,M.armor,.17,.15,.13,0,-.5,-.12,th);part(FCYL6,M.gold,.22,.05,.08,0,-.42,-.17,th,0,0,0,1);
  const kn=new THREE.Group();kn.position.y=-.5;th.add(kn);
  part(FCYLT,M.armor,.36,.4,.38,0,-.22,0,kn);part(FCYL6,M.gold,.39,.07,.41,0,-.05,0,kn);part(FBOX,M.plate,.36,.18,.52,0,-.44,-.08,kn);part(FCYL6,M.gold,.38,.05,.5,0,-.36,-.06,kn);return{th,kn}});
 const torso=new THREE.Group();hips.add(torso);
 part(FCYLT,M.plate,.6,.4,.42,0,.28,0,torso);
 part(FCYL6,M.gold,.66,.15,.46,0,.07,0,torso);part(FWEDGE,M.gold,.22,.16,.08,0,.06,-.24,torso,Math.PI,0,0,1);
 part(FCYLT,M.armor,1.0,.58,.6,0,.78,0,torso);part(FDOD,M.armor,.5,.3,.22,0,.78,-.17,torso);
 for(const s of[-1,1])part(FBOX,M.gold,.05,.42,.05,s*.13,.8,-.33,torso,0,0,s*.62,1);
 const core=part(FOCT,M.core,.13,.17,.09,0,.82,-.36,torso,0,0,0,1);const coreG=part(SPH,fxMat(0xff6a3a,.5),.15,.15,.17,0,.82,-.36,torso,0,0,0,1);
 part(FCYL6,M.plate,.26,.14,.26,0,1.1,0,torso);
 const head=new THREE.Group();head.position.y=1.32;head.scale.setScalar(1.18);torso.add(head);
 part(FICO,M.armor,.28,.32,.3,0,.02,0,head);part(FBOX,M.armor,.07,.12,.36,0,.3,.02,head);
 part(FDOD,M.gold,.22,.27,.09,0,-.03,-.25,head);part(FWEDGE,M.gold,.12,.14,.06,0,-.2,-.27,head,Math.PI,0,0,1);part(FBOX,M.ink,.26,.06,.03,0,.06,-.31,head,0,0,0,1);
 for(const s of[-1,1]){part(FBOX,M.eye,.07,.035,.02,s*.07,.05,-.33,head,0,0,s*-.25,1);part(FCYL6,M.plate,.1,.06,.1,s*.29,.02,0,head,0,0,Math.PI/2)}
 const arms=[-1,1].map(s=>{const sh=new THREE.Group();sh.rotation.order='YXZ';sh.position.set(s*.72,.95,0);torso.add(sh);
  part(FDOD,M.armor,.36,.28,.34,s*.08,.08,0,sh,0,0,s*-.25);part(FCYL6,M.gold,.36,.06,.38,s*.1,-.08,0,sh,0,0,s*-.25);
  for(const[a,b,l]of[[0,.0,.46],[-.5,.6,.34],[.5,.6,.34]])part(FCONE,M.gold,.16,l,.16,s*(.14+.1*Math.abs(a)),.36,b?(a<0?-.14:.14):0,sh,a*.6,0,s*-.45);
  part(FCYLT,M.plate,.27,.44,.27,0,-.24,0,sh);const el=new THREE.Group();el.position.y=-.47;sh.add(el);
  part(FCYLT,M.armor,.36,.4,.36,0,-.2,0,el);part(FCYL6,M.gold,.39,.07,.39,0,-.05,0,el);part(FCYL6,M.gold,.38,.06,.38,0,-.34,0,el);
  const fist=part(FDOD,M.plate,.24,.24,.24,0,-.48,0,el);return{sh,el,fist}});
 const pivot=new THREE.Group();pivot.position.set(0,1.02,.3);torso.add(pivot);const capeM=new THREE.MeshToonMaterial({color:0x9b2335,gradientMap:GRAD,side:THREE.DoubleSide});
 part(FBOX,capeM,1.0,.9,.05,0,-.42,0,pivot);const low=new THREE.Group();low.position.y=-.86;pivot.add(low);part(FBOX,capeM,1.12,.9,.05,0,-.43,0,low);part(FWEDGE,capeM,.5,.3,.05,0,-.98,0,low,Math.PI,0,0);
 part(FCYL6,M.plate,.5,.12,.2,0,.0,-.05,pivot,0,0,Math.PI/2);pivot.visible=false;
 inkHulls(root,0x140818,1.1);
 root.scale.setScalar(1.95);return{root,hips,torso,head,legs,arms,cape:pivot,capeLow:low,core,coreG,M,armorM:M.armor,muzzles:[]}}

const FISTG=new THREE.Mesh(SPH,new THREE.MeshBasicMaterial({color:0xffb36b,transparent:true,opacity:.3,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false}));FISTG.scale.setScalar(1.45);
const hero=makeHeroModel({suit:0x2f5ec8,armor:0x5f95ea,dark:0x1d3a8a,gold:0xf2c037,skin:0xf3c9a0,hair:0x1e1a26});scene.add(hero.root);hero.arms[1].fist.add(FISTG);
const A={};const J=(n,t,k,dt)=>(A[n]=damp(A[n]===undefined?t:A[n],t,k,dt));
// two-bone IK for the hero's arms (used for the crossed-arms pose on the title screen); targets are in torso space
const _ik={S:new V3(),E:new V3(),d:new V3(),pp:new V3(),u:new V3(),f:new V3(),X:new V3(),Y:new V3(),Z:new V3(),m:new THREE.Matrix4()};
function armIK(arm,T,pole){const k=_ik,a=.45,b=.45,S=k.S.copy(arm.sh.position);k.d.copy(T).sub(S);let d=k.d.length();d=Math.min(d,a+b-.02);k.d.normalize();
 const al=Math.acos(clamp((a*a+d*d-b*b)/(2*a*d),-1,1));k.pp.copy(pole).addScaledVector(k.d,-pole.dot(k.d)).normalize();
 k.E.copy(S).addScaledVector(k.d,a*Math.cos(al)).addScaledVector(k.pp,a*Math.sin(al));k.u.copy(k.E).sub(S).normalize();k.f.copy(T).sub(k.E).normalize();
 const th=Math.acos(clamp(k.u.dot(k.f),-1,1));k.Y.copy(k.u).negate();k.Z.copy(k.f).addScaledVector(k.Y,-k.f.dot(k.Y));if(k.Z.lengthSq()<1e-6)k.Z.set(0,0,-1);k.Z.normalize().negate();k.X.crossVectors(k.Y,k.Z);
 k.m.makeBasis(k.X,k.Y,k.Z);arm.sh.quaternion.setFromRotationMatrix(k.m);arm.tw.rotation.y=0;arm.el.rotation.x=th}
const HIP={x:-.1,z:.66,y:-1.5,e:1.5};
function animHero(dt){
 const up=_v.copy(P.pos).normalize(),vr=P.vel.dot(up),sp=Math.sqrt(Math.max(0,P.vel.lengthSq()-vr*vr)),s=clamp(sp/runSpeed(),0,1.3);
 P.idleT=(s<=.05&&P.grounded&&P.punchT>.4&&!P.charge&&!gs.grab&&!gs.HOLD&&P.throwT>.3)?(P.idleT||0)+dt:0;
 gs.heroPh+=dt*(5+7*s)*(s>.05?1:0);
 const t={thL:0,knL:-.1,thR:0,knR:-.1,shLx:0,shLz:-.12,elL:.25,shRx:0,shRz:.12,elR:.25,tx:Math.sin(gs.T*2)*.03,ty:0,hy:.95};
 if(P.rag){const f=gs.T*14;if(P.ragSkid)Object.assign(t,{thL:.3,knL:-.3,thR:.15,knR:-.5,shLx:2.6,shRx:2.8,shLz:-.4,shRz:.4,elL:.3,elR:.3,tx:0,hy:.95});
  else Object.assign(t,{thL:.9+Math.sin(f)*.6,knL:-1+Math.sin(f*1.3)*.5,thR:-.4+Math.cos(f)*.6,knR:-.6,shLx:2.2+Math.sin(f*1.1)*.8,shRx:-.6+Math.cos(f*.9)*1.2,shLz:-1.2,shRz:1.3,elL:.8,elR:.5,tx:.4})}
 else if(P.fly){const fs=clamp(P.vel.length()/flySpeed(),0,1.2);
  const hsF=sp/flySpeed();
  if(P.dashT>0){const u0=P.pos.clone().normalize(),cu=P.dashDir.dot(u0),cf=P.dashDir.dot(P.fwd);
   if(cu>.55)Object.assign(t,{thL:.05,knL:-.15,thR:-.12,knR:-.3,shRx:3.05,shRz:-.08,elR:0,shLx:.15,shLz:-.28,elL:.35,tx:.04,hx:-.12,hy:.95}); // rocketing up: fist to the sky, legs together
   else if(cu<-.55)Object.assign(t,{thL:1.35,knL:-1.95,thR:-.08,knR:-.12,shLx:-.35,shRx:-.35,shLz:-1.75,shRz:1.75,elL:1.25,elR:1.25,tx:.22,hx:.12,hy:.95}); // dropping feet-first into a stomp
   else if(cf<-.4)Object.assign(t,{thL:1.0,knL:-1.25,thR:.45,knR:-.6,shLx:1.3,shRx:1.45,shLz:-.3,shRz:.3,elL:1.35,elR:1.1,tx:.28,hx:.5,hy:.95}); // shooting backwards: leaning back, guard up
   else Object.assign(t,{thL:.2,knL:-.95,thR:-.05,knR:-.12,shLx:.55,shLz:-.15,elL:1.75,shLy:.5,shRx:3.0,shRz:-.05,elR:0,tx:0,hx:clamp(-1.45+gs.pitch*.6,-1.6,-.5)})}
  else if(vr>3&&vr>sp*.7)Object.assign(t,{thL:.05,knL:-.15,thR:-.05,knR:-.1,shLz:-.18,shRz:.18,shLx:-.15,shRx:-.15,elL:.1,elR:.1,tx:.04,hx:.06,hy:.95});
  else if(vr<-3&&-vr>sp*.7)Object.assign(t,{thL:.28,knL:-.6,thR:-.06,knR:-.35,shLz:-.85,shRz:.85,shLx:.22,shRx:.22,elL:.45,elR:.45,tx:-.06,hx:-.1,hy:.95+Math.sin(gs.T*3)*.05});
  else Object.assign(t,{thL:.25,knL:-.55,thR:-.1,knR:-.3,shLz:-.6,shRz:.6,shLx:.2,shRx:.2,elL:.4,elR:.4,tx:-.05,hx:-.12-.5*clamp(hsF,0,1.2),hy:.95+Math.sin(gs.T*3)*.07*(1-clamp(hsF,0,1))})}
 else if(P.dashT>0&&P.dashDir.dot(P.fwd)<-.4)Object.assign(t,{tx:.35,hy:.86,thL:.85,knL:-.95,thR:-.35,knR:-.45,shLx:1.2,shRx:1.35,shLz:-.3,shRz:.3,elL:1.4,elR:1.2}); // back-dash: skidding backwards
 else if(P.dashT>0){const a=Math.sin(gs.T*26);Object.assign(t,{tx:-.75,hy:.88,thL:.9*a-.1,knL:-.4-Math.max(0,-a)*1.3,thR:-.9*a-.1,knR:-.4-Math.max(0,a)*1.3,shLx:-1.1*a,shRx:1.1*a,shLz:-.2,shRz:.2,elL:1.5,elR:1.5})}
 else if(!P.grounded){if(vr>1.5)Object.assign(t,{thL:1.2,knL:-1.7,thR:-.35,knR:-.5,shLx:.9,shRx:-.6,shLz:-.4,shRz:.5,tx:-.1});
  else Object.assign(t,{thL:.45,knL:-.7,thR:.15,knR:-.3,shLz:-1.15,shRz:1.15,shLx:.2,shRx:.2,tx:.05})}
 else if(s<=.05&&P.grounded&&P.dashT<=0&&(P.idleT||0)>.5){const br=Math.sin(gs.T*2.1);Object.assign(t,{shLx:HIP.x,shRx:HIP.x,shLz:-HIP.z,shRz:HIP.z,twL:HIP.y,twR:-HIP.y,elL:HIP.e,elR:HIP.e,thL:.05,thR:.05,knL:-.08,knR:-.08,tx:-.05+br*.02,hy:.95+br*.008,legW:.12})}
 else if(s>.05){const a=Math.sin(gs.heroPh),b=Math.cos(gs.heroPh);
  Object.assign(t,{thL:a*.85*s,thR:-a*.85*s,knL:-(.15+1.2*Math.max(0,b))*s,knR:-(.15+1.2*Math.max(0,-b))*s,shLx:-a*.75*s,shRx:a*.75*s,elL:.35+.7*s,elR:.35+.7*s,tx:-.22*s,ty:a*.15*s,hy:.95+Math.abs(b)*.08*s-.04*s})}
 if(P.swim&&!P.rag&&P.dashT<=0){const a=Math.sin(gs.T*(s>.05?6:3)),b=Math.cos(gs.T*(s>.05?6:3));Object.assign(t,s>.05?{tx:-.9,hy:.92,shLx:1.6+a*.9,shRx:1.6-a*.9,shLz:-.5,shRz:.5,elL:.4,elR:.4,thL:.25+a*.5,knL:-.3,thR:.25-a*.5,knR:-.3}:{tx:-.1,hy:.95,shLx:.35,shRx:.35,shLz:-1.1-a*.25,shRz:1.1+a*.25,elL:.5,elR:.5,thL:.35+a*.3,knL:-.6,thR:.1-a*.3,knR:-.5})}
 if(P.intro)Object.assign(t,P.intro.t<.45?{shLx:.4,shRx:.4,elL:1.6,elR:1.6,shLz:.2,shRz:-.2,hx:P.intro.hx}:{thL:0,knL:-.05,thR:0,knR:-.05,shLx:3.05,shRx:3.05,shLz:.12,shRz:-.12,elL:0,elR:0,tx:0,hx:P.intro.hx});
 if(P.ab&&P.ab.kind==='ball'){const q=Math.min(1,P.ab.t/1.7);Object.assign(t,{shLx:1.2+gs.pitch*.6,shRx:1.2+gs.pitch*.6,shLz:.4,shRz:-.4,elL:.75-q*.3,elR:.75-q*.3,tx:-.15,hy:.9,thL:.35,knL:-.6,thR:.35,knR:-.6,legW:.14})}
 if(P.ab&&P.ab.kind==='beam')Object.assign(t,{shRx:-.6,elR:1.7,shRz:.3,shLx:1.0,elL:1.3,shLz:.1,ty:-.6,tx:-.1,thL:.45,knL:-.6,thR:-.3,knR:-.3});
 if(gs.PB&&gs.PB.fade<0)Object.assign(t,{shRx:Math.PI/2+gs.pitch*.9,elR:0,shRz:0,shLx:-.3,elL:1.4,ty:.3,tx:-.1,thL:.45,knL:-.6,thR:-.35,knR:-.3});
 else if((P.abT=(P.abT===undefined?9:P.abT+dt))<.35&&!P.ab)Object.assign(t,{shLx:1.55+gs.pitch,shRx:1.55+gs.pitch,elL:0,elR:0,shLz:.15,shRz:-.15,tx:-.25});
 const cb=P.combo===undefined?-1:P.combo,pt=P.punchT,punching=pt<(cb===3?.45:.3),arm=P.side?'R':'L',oth=P.side?'L':'R';
 if(punching){const aim=Math.PI/2+gs.pitch*.95-(A.tx||0),sg=P.side?1:-1;
  if(cb===1){ // cross: big hip turn, rear foot pivots
   if(pt<.03){t['sh'+arm+'x']=-.5;t['el'+arm]=1.9}else if(pt<.2){t['sh'+arm+'x']=aim;t['el'+arm]=0;t['sh'+arm+'z']=0}
   t['sh'+oth+'x']=-.6;t['el'+oth]=1.6;t.ty=sg*.75;t.tx=-.18;t.thL=-.25;t.knL=-.35;t.thR=.35;t.knR=-.3}
  else if(cb===2){ // uppercut: dip low, then drive the fist up through the target
   if(pt<.05){t['sh'+arm+'x']=-.1;t['el'+arm]=2.1;t.hy=.84;t.tx=.12;t.ty=sg*-.35;t.thL=.6;t.knL=-1;t.thR=.5;t.knR=-.9}
   else{t['sh'+arm+'x']=aim+.75;t['el'+arm]=1.15;t['sh'+arm+'z']=sg*-.1;t.hy=1.0;t.tx=-.28;t.ty=sg*.35;t.thL=.1;t.knL=-.2;t.thR=-.15;t.knR=-.1}
   t['sh'+oth+'x']=-.4;t['el'+oth]=1.6}
  else if(cb===3){ // finisher: coil back, then lunge into a full-body haymaker
   if(pt<.1){t['sh'+arm+'x']=-.95;t['el'+arm]=1.95;t['sh'+arm+'z']=.35;t.ty=-.85;t.tx=.12;t.hy=.9;t.thL=.35;t.knL=-.7;t.thR=-.2;t.knR=-.6;t['sh'+oth+'x']=.9;t['el'+oth]=.6}
   else{t['sh'+arm+'x']=aim+.05;t['el'+arm]=0;t['sh'+arm+'z']=0;t.ty=.95;t.tx=-.5;t.hy=.86;t.thL=.85;t.knL=-.9;t.thR=-.55;t.knR=-.15;t['sh'+oth+'x']=-.7;t['el'+oth]=1.5;t.legW=.12}}
  else{ // jab (and the charged smash)
   if(pt<.03){t['sh'+arm+'x']=-.6;t['el'+arm]=1.8}else if(pt<.18){t['sh'+arm+'x']=aim;t['el'+arm]=0;t['sh'+arm+'z']=0}
   t['sh'+oth+'x']=-.5;t['el'+oth]=1.4;t.ty=sg*.45}}
 if(gs.HOLD&&gs.HOLD.kind==='rival')Object.assign(t,{shLx:1.45+gs.pitch,shRx:1.45+gs.pitch,elL:.25,elR:.25,shLz:.15,shRz:-.15,tx:-.15});
 else if(gs.HOLD)Object.assign(t,{shLx:3.1,shRx:3.1,elL:.12,elR:.12,shLz:-.2,shRz:.2,tx:.02});
 const strain=Math.sin(gs.T*58)*.035*(.3+P.gcharge)+(P.jolt||0)*.9,pull=gs.HOLD&&gs.HOLD.anim!==undefined&&gs.HOLD.anim<.3?gs.HOLD.from||'push':null;
 const gk=gs.grab?(gs.grab.k==='ground'?'ground':'push'):pull==='ground'?'ground':pull?'push':null;
 if(gk==='ground')Object.assign(t,{tx:-1.05+strain+(pull?.35:0),hy:.62,thL:1.0,knL:-1.5,thR:.8,knR:-1.3,shLx:1.25,shRx:1.25,elL:.25,elR:.25,shLz:-.3,shRz:.3,ty:0});
 if(gk==='push')Object.assign(t,{tx:-.35+strain+(pull?.45:0),hy:.88,thL:-.45,knL:-.25,thR:.55,knR:-.75,shLx:1.5+gs.pitch-(pull?.4:0),shRx:1.5+gs.pitch-(pull?.4:0),elL:.15,elR:.15,shLz:.18,shRz:-.18,ty:0});
 if(P.throwT<.25)Object.assign(t,{shLx:1.6,shRx:1.6,elL:0,elR:0,tx:-.35});
 if(P.charge>0&&!(punching&&pt<.18)){const c=Math.min(1,P.charge*1.6);t.shRx=-.7-.5*c;t.elR=1.2+.6*c;t.shRz=.25;t.ty=-.5;t.tx=-.35*c;t.hy=.95-.3*c;t.thL=.3+.95*c;t.knL=-.3-1.45*c;t.thR=-.1+.5*c;t.knR=-.2-1.2*c;t.shLx=.7;t.elL=1.5;t.legW=.18*c}
 const k=16,H=hero,fast=n=>punching&&n===arm||P.throwT<.25?45:k;
 H.legs[0].th.rotation.x=J('thL',t.thL,k,dt);H.legs[0].kn.rotation.x=J('knL',t.knL,k,dt);
 H.legs[1].th.rotation.x=J('thR',t.thR,k,dt);H.legs[1].kn.rotation.x=J('knR',t.knR,k,dt);const lw=J('lw',t.legW||0,10,dt);H.legs[0].th.rotation.z=-lw;H.legs[1].th.rotation.z=lw;
 H.arms[0].sh.rotation.x=J('shLx',t.shLx,fast('L'),dt);H.arms[0].sh.rotation.z=J('shLz',t.shLz,fast('L'),dt);H.arms[0].el.rotation.x=J('elL',t.elL,fast('L'),dt);
 H.arms[1].sh.rotation.x=J('shRx',t.shRx,fast('R'),dt);H.arms[1].sh.rotation.z=J('shRz',t.shRz,fast('R'),dt);H.arms[1].el.rotation.x=J('elR',t.elR,fast('R'),dt);
 H.arms[0].tw.rotation.y=J('twL',t.twL||0,14,dt);H.arms[1].tw.rotation.y=J('twR',t.twR||0,14,dt);
 H.arms[0].sh.rotation.y=J('shLy',t.shLy!==undefined?t.shLy:punching&&arm==='L'?-t.ty:0,30,dt);H.arms[1].sh.rotation.y=J('shRy',t.shRy!==undefined?t.shRy:punching&&arm==='R'?-t.ty:0,30,dt);
 H.hips.position.x=gs.grab?Math.sin(gs.T*70)*.025*(.4+P.gcharge):0;
 H.torso.rotation.x=J('tx',t.tx,gs.grab?20:10,dt);H.torso.rotation.y=J('ty',t.ty,punching?(cb===3?22:30):10,dt);H.hips.position.y=J('hy',t.hy,14,dt);
 const hxv=J('hx',t.hx||0,P.dashT>0?14:6,dt);H.hips.rotation.x=!P.fly&&P.flipT<.42?-Math.PI*2*(P.flipT/.42):hxv;
 H.arms.forEach((a,i)=>a.fist.scale.setScalar(i===1&&P.charge>0?.22+.16*P.charge:i===P.side&&pt>.03&&pt<(cb===3?.32:.18)?(P.heavyT<.3&&P.heavyT>=0?.42:cb===3?.36:.3):.2));
 P.land=Math.max(0,P.land-dt);const sq=P.land>0?Math.sin(P.land/.2*Math.PI)*.18:0;H.root.scale.set(1+sq*.5,1-sq,1+sq*.5)}

// ---------- cape: verlet cloth pinned to the shoulders
const CW=5,CHn=8,CN=CW*CHn,cp=[],co=[],crest=[];
for(let r=0;r<CHn;r++)for(let c=0;c<CW;c++){crest.push(new V3((-.38+.76*c/(CW-1))*(1+r*.08),1.02-r*.2,.27));cp.push(new V3());co.push(new V3())}
const capeGeo=new THREE.BufferGeometry(),capePos=new Float32Array(CN*3);capeGeo.setAttribute('position',new THREE.BufferAttribute(capePos,3));
{const ix=[];for(let r=0;r<CHn-1;r++)for(let c=0;c<CW-1;c++){const a=r*CW+c;ix.push(a,a+CW,a+1,a+1,a+CW,a+CW+1)}capeGeo.setIndex(ix)}
const cape=new THREE.Mesh(capeGeo,TOON({color:0xe8457a,side:THREE.DoubleSide,roughness:.7}));cape.frustumCulled=false;scene.add(cape);
gs.capeReady=false;const _inv=new THREE.Matrix4();
function sat(a,b,rest,pinA){const p1=cp[a],p2=cp[b];_w.subVectors(p2,p1);const d=_w.length()||1e-6,f=(d-rest)/d;
 if(pinA)p2.addScaledVector(_w,-f);else{p1.addScaledVector(_w,f*.5);p2.addScaledVector(_w,-f*.5)}}
function updCape(dt){
 hero.root.updateMatrixWorld(true);const M=hero.torso.matrixWorld;
 if(!gs.capeReady||cp[0].distanceTo(_v.copy(crest[0]).applyMatrix4(M))>4){for(let i=0;i<CN;i++){cp[i].copy(crest[i]).applyMatrix4(M);co[i].copy(cp[i])}gs.capeReady=true}
 const up=gs.state==='start'?_v2.copy(MENU.cu):_v2.copy(P.pos).normalize(),g=-16*dt*dt*(gs.state==='start'?.3:1),fl=Math.min(1,P.vel.length()/12)*.006;
 const wind=gs.state==='start'?new V3().addScaledVector(MENU.hf,-(2.2+Math.sin(gs.T*.8)*1.3)).addScaledVector(MENU.rt,Math.sin(gs.T*.55)*2.6+Math.sin(gs.T*1.7)*.8).addScaledVector(MENU.cu,Math.sin(gs.T*.9)*1.2).multiplyScalar(dt*dt):null;
 for(let i=CW;i<CN;i++){const p=cp[i],o=co[i],vx=(p.x-o.x)*.975,vy=(p.y-o.y)*.975,vz=(p.z-o.z)*.975;o.copy(p);
  p.x+=vx+up.x*g+rnd(-fl,fl);p.y+=vy+up.y*g+rnd(-fl,fl);p.z+=vz+up.z*g+rnd(-fl,fl);if(wind){const k=(i/CW|0)/(CN/CW)*(1+.4*Math.sin(gs.T*2.1+i*.7));p.addScaledVector(wind,k)}}
 for(let c=0;c<CW;c++){cp[c].copy(crest[c]).applyMatrix4(M);co[c].copy(cp[c])}
 _inv.copy(M).invert();
 for(let it=0;it<4;it++){
  for(let r=0;r<CHn;r++)for(let c=0;c<CW;c++){const a=r*CW+c;if(c<CW-1&&r>0)sat(a,a+1,.68/(CW-1)*(1+r*.07),false);if(r<CHn-1)sat(a,a+CW,.2,r===0)}
  for(let i=CW;i<CN;i++){_v.copy(cp[i]).applyMatrix4(_inv);if(_v.z<.28&&_v.y>-1.1&&_v.y<1.2&&Math.abs(_v.x)<.7){_v.z=.28;cp[i].copy(_v.applyMatrix4(M))}}}
 for(let i=0;i<CN;i++){const gq=GR(cp[i])+.04;if(cp[i].length()<gq)cp[i].setLength(gq);capePos[i*3]=cp[i].x;capePos[i*3+1]=cp[i].y;capePos[i*3+2]=cp[i].z}
 capeGeo.attributes.position.needsUpdate=true;capeGeo.computeVertexNormals()}

// dash afterimages
const heroNodes=[];hero.root.traverse(o=>heroNodes.push(o));
const ghosts=[...Array(5)].map(()=>{const m=new THREE.MeshBasicMaterial({color:0xff6f9f,transparent:true,opacity:0,depthWrite:false}),g=hero.root.clone(),nodes=[];g.traverse(o=>{nodes.push(o);if(o.isMesh)o.material=m});g.visible=false;scene.add(g);return{g,m,t:9,nodes}});
let ghI=0;
function spawnGhost(){const gh=ghosts[ghI];ghI=(ghI+1)%ghosts.length;heroNodes.forEach((h,i)=>{const n=gh.nodes[i];n.position.copy(h.position);n.quaternion.copy(h.quaternion);n.scale.copy(h.scale)});gh.t=0;gh.g.visible=true}
function updGhosts(dt){for(const gh of ghosts){gh.t+=dt;gh.m.opacity=Math.max(0,.3*(1-gh.t/.22));gh.g.visible=gh.t<.22}}

// ---------- punch range indicator
const ret=new THREE.Mesh(RINGG,new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.3,depthTest:false,depthWrite:false}));
const retDisc=new THREE.Mesh(DISC,new THREE.MeshBasicMaterial({color:0xffb36b,transparent:true,opacity:.06,depthTest:false,depthWrite:false}));
ret.renderOrder=retDisc.renderOrder=10;scene.add(ret,retDisc);
const runSpeed=()=>9*(1+.15*items.boots),punchRad=()=>2.3*(1+.15*items.knuckles)+1.3*items.core,punchDmg=()=>20*(1+.25*items.knuckles);
const curRad=()=>punchRad()*(1+.9*P.charge);
function camDir(){const up=P.pos.clone().normalize(),r=new V3().crossVectors(P.fwd,up).normalize();return P.fwd.clone().applyAxisAngle(r,gs.pitch)}
const punchPoint=rad=>P.pos.clone().addScaledVector(P.pos.clone().normalize(),1.35).addScaledVector(camDir(),1.3+rad*.6);
function inRange(pp,rad){for(const b of gs.buildings)if(b.mid.distanceToSquared(pp)<(b.br+rad)**2&&carve(b,pp,rad,0,null,true))return true;
 for(const e of gs.enemies)if(!e.ko&&capDist(e,pp)<rad)return true;
 for(const c of gs.cars)if(!c.dead&&c.g.position.distanceTo(pp)<rad+1.4)return true;return false}

// ---------- charge auras: energy gathering at the fist for a charged punch, around the body while straining to grab
function sparkV(p,v,col,life){const s=SPK[gs.spI],id=gs.spI;gs.spI=(gs.spI+1)%SPN;s.p.copy(p);s.v.copy(v);s.max=s.life=life;spMesh.setColorAt(id,_c.set(col));spMesh.instanceColor.needsUpdate=true}
const fAura=new THREE.Mesh(SPH,fxMat(0xffb36b,0)),fCore=new THREE.Mesh(SPH,fxMat(0xffffff,0));
const gCol=new THREE.Mesh(new THREE.CylinderGeometry(1,1,1,28,1,true),fxMat(0x7ff5e9,0)),gRing=new THREE.Mesh(RINGG,fxMat(0x7ff5e9,0));
gCol.material.side=gRing.material.side=THREE.DoubleSide;for(const m of[fAura,fCore,gCol,gRing]){m.visible=false;m.renderOrder=11;scene.add(m)}
let auraT=0,fMax=false,gMax=false;const _fp=new V3();
function updAuras(dt){auraT+=dt;const up=P.pos.clone().normalize(),c=P.charge;
 if(c>0&&gs.state==='play'){const fp=hero.arms[1].fist.getWorldPosition(_fp),pul=c>=1?1+.22*Math.sin(auraT*38):1+.05*Math.sin(auraT*24);
  fAura.visible=fCore.visible=true;fAura.position.copy(fp);fCore.position.copy(fp);fAura.scale.setScalar((.28+.62*c)*pul);fCore.scale.setScalar((.13+.22*c)*pul);
  fAura.material.opacity=(.22+.4*c)*(c>=1?1:.9);fCore.material.opacity=.45+.45*c;fAura.material.color.setHSL(.09-.06*c,1,.55+.2*c+(c>=1?.1*Math.sin(auraT*38):0));
  // energy streaming into the fist, faster and denser as it fills
  for(let i=0;i<1+c*3;i++)if(Math.random()<.6){const q=fp.clone().add(rndDir().multiplyScalar(rnd(.9,1.6)));sparkV(q,fp.clone().sub(q).multiplyScalar(rnd(4,7)),pick([0xfff1a8,0xffb36b,0xffffff]),.18)}
  if(c>.45&&Math.random()<c*.25)fxBeam(fp,fp.clone().add(rndDir().multiplyScalar(rnd(.5,1.3))),0xfff1a8,.05,.06,.9);
  if(c>=1&&!fMax){fMax=true;starFlash(fp,3.2,0xffd6a0,.22);fxRing(fp,camDir(),2.4,0xffb36b,.25,.8);sparks(fp,16,9,[0xffffff,0xfff1a8]);sfx('charged');gs.shake=Math.max(gs.shake,.12)}}
 else{fAura.visible=fCore.visible=false;fMax=false}
 const g=P.gcharge;
 if(gs.grab&&gs.state==='play'){const full=g>=1,pul=full?1+.12*Math.sin(auraT*30):1;
  gCol.visible=gRing.visible=true;gCol.position.copy(P.pos).addScaledVector(up,1.5*(.35+.65*g));orient(gCol,up,P.fwd);gCol.scale.set((1+.45*g)*pul,3*(.35+.65*g),(1+.45*g)*pul);
  gCol.material.opacity=(.06+.2*g)*(full?1.3:1);gRing.position.copy(P.pos).addScaledVector(up,.1);gRing.quaternion.setFromUnitVectors(ZAX,up);gRing.scale.setScalar((1.1+1.9*g)*pul);gRing.material.opacity=.18+.45*g;
  const col=full?0xffd166:0x7ff5e9;gCol.material.color.set(col);gRing.material.color.set(col);
  // motes rising off the ground around him, more as the strain builds
  for(let i=0;i<1+g*3;i++)if(Math.random()<.5){const a=perp(up).applyAxisAngle(up,rnd(0,6.28)),q=P.pos.clone().addScaledVector(a,rnd(.9,1.7)+.6*g).addScaledVector(up,rnd(0,.4));sparkV(q,up.clone().multiplyScalar(rnd(3,6)+3*g).addScaledVector(a,-.6),full?pick([0xffd166,0xffffff]):pick([0x7ff5e9,0xc6fff7]),rnd(.3,.5))}
  if(full&&!gMax){gMax=true;fxRing(P.pos.clone().addScaledVector(up,.2),up,4.5,0xffd166,.35,.8);starFlash(P.pos.clone().addScaledVector(up,1.4),4.5,0xffd166,.22);sfx('charged');gs.shake=Math.max(gs.shake,.15)}}
 else{gCol.visible=gRing.visible=false;gMax=false}}

// ---------- player
const _nA=new V3();
function updPlayer(dt){
 if(P.intro){updIntro(dt);return}
 let up=P.pos.clone().normalize();
 {const alt=P.pos.length()-R;if(alt>190)P.wasSpace=true;const diving=P.wasSpace&&P.dashT>0&&P.fly&&P.dashDir.dot(up)<-.45&&alt<230;
  P.heat=clamp((P.heat||0)+(diving?dt*.7:-dt*1.6),0,1);if(P.heat>.2&&diving){P.stam=Math.min(1,P.stam+dt*.9);P.dashT=Math.max(P.dashT,.1)}
  fireAt(FIRE,P.pos.clone().addScaledVector(up,1),P.vel,P.heat);if(P.heat>.1){heatTrail(P.pos.clone().addScaledVector(up,1),P.vel,P.heat,1.2);if(Math.random()<.1)sfx('rumble',null,.4*P.heat)}if(!P.fly&&P.grounded)P.wasSpace=false}P.fwd.addScaledVector(up,-P.fwd.dot(up)).normalize();
 if(gs.yaw){P.fwd.applyAxisAngle(up,-gs.yaw);gs.yaw=0}
 const right=new V3().crossVectors(P.fwd,up).normalize(),wish=new V3();
 if(keys.KeyW)wish.add(P.fwd);if(keys.KeyS)wish.sub(P.fwd);if(keys.KeyD)wish.add(right);if(keys.KeyA)wish.sub(right);
 if(joy.x||joy.y)wish.addScaledVector(P.fwd,-joy.y).addScaledVector(right,joy.x);
 if(wish.lengthSq()>1)wish.normalize();P.wish.copy(wish);
 P.dashT-=dt;P.dashCd-=dt;P.cd-=dt;P.punchT+=dt;P.comboT=(P.comboT||0)-dt;P.lgT=Math.max(0,(P.lgT||0)-dt);if(P.finT>0){P.finT-=dt;if(P.finT<=0){if(!P.rag&&!gs.grab)strike(0,P.finC===undefined?3:P.finC)}}P.flipT+=dt;P.heavyT+=dt;P.spaceT+=dt;P.throwT+=dt;P.impCd-=dt;
 {const was=P.ccd||0;P.ccd=Math.max(0,was-dt);if(was>0&&P.ccd<=0){hero.arms[1].fist.updateMatrixWorld(true);const fp=hero.arms[1].fist.getWorldPosition(new V3());fxSphere(fp,.9,0xffb36b,.35,.7);sparks(fp,12,5,[0xffd166,0xffb36b,0xfff1a8]);sfx('pickup',null,.35)}
  FISTG.visible=P.ccd<=0&&gs.state==='play';if(FISTG.visible)FISTG.material.opacity=.38+.18*Math.sin(gs.T*5)}if(gs.lmb&&!gs.HOLD&&P.ccd<=0){P.hold+=dt;P.charge=clamp((P.hold-.22)/.8,0,1)}else P.charge=0;
 updGrab(dt);P.jolt=Math.max(0,(P.jolt||0)-dt);
 if(gs.grab){wish.set(0,0,0);P.wish.set(0,0,0)}
 if(!P.fly&&!gs.grab&&!P.rag&&keys.Space&&!P.grounded&&P.spaceT>.22)startFly(up);
 if(P.dashT>0&&P.dashHeld&&P.stam>0){P.dashT=Math.max(P.dashT,.05);P.stam=Math.max(0,P.stam-dt*.42);
  const want=P.fly?(P.wish3.lengthSq()?P.wish3.clone():camDir()):(wish.lengthSq()?wish.clone():P.fwd.clone());P.dashDir.lerp(want.normalize(),1-Math.exp(-4*dt)).normalize()}
 if(P.dashT>0)P.stamCd=.6;else{P.stamCd=(P.stamCd||0)-dt;if(P.stamCd<=0)P.stam=Math.min(1,P.stam+dt*.4)}
 const dashing=P.dashT>0;if(dashing)P.dashTot+=dt;P.knockT-=dt;if(P.rag)updRag(dt);const knocked=P.knockT>0||P.rag>0;
 if(P.fly){P.flyT+=dt;
  const cd=camDir(),w3=new V3();if(keys.KeyW)w3.add(cd);if(keys.KeyS)w3.sub(cd);if(keys.KeyD)w3.add(right);if(keys.KeyA)w3.sub(right);
  if(keys.Space&&P.flyT>.25)w3.add(up);if(keys.KeyC)w3.sub(up);if(joy.x||joy.y)w3.addScaledVector(cd,-joy.y).addScaledVector(right,joy.x);if(gs.grab)w3.set(0,0,0);if(w3.lengthSq()>1)w3.normalize();P.wish3.copy(w3);
  if(dashing)P.vel.copy(P.dashDir).multiplyScalar(46*altMul());else if(!knocked)P.vel.lerp(w3.multiplyScalar(flySpeed()*(P.ab?.15:1)),1-Math.exp(-3.5*dt));else P.vel.multiplyScalar(Math.exp(-1.2*dt));
  if(P.lgT>0&&!dashing&&!knocked){const k=P.lgT/P.lgT0,v=P.lgV*k,cur=P.vel.dot(P.lgD);if(cur<v)P.vel.addScaledVector(P.lgD,v-cur)}
  P.pos.addScaledVector(P.vel,dt);if(P.pos.length()>R+520)P.pos.setLength(R+520);
 }else{
  const vr=P.vel.dot(up),tan=P.vel.clone().addScaledVector(up,-vr);
  if(dashing){P.dashDir.addScaledVector(up,-P.dashDir.dot(up)).normalize();tan.copy(P.dashDir).multiplyScalar(26)}
  else if(!knocked)tan.lerp(wish.clone().multiplyScalar(runSpeed()*(P.ab?.15:1)*(P.wade||1)),1-Math.exp(-(P.grounded?14:5)*dt));
  if(P.lgT>0&&!dashing&&!knocked){const k=P.lgT/P.lgT0,v=P.lgV*k,cur=tan.dot(P.lgD);if(cur<v)tan.addScaledVector(P.lgD,v-cur)}
  P.vel.copy(tan).addScaledVector(up,vr-G*dt);P.pos.addScaledVector(P.vel,dt)}
 up=P.pos.clone().normalize();const was=P.grounded,vIn=P.vel.dot(up);P.grounded=false;
 const wR=waterR(P.pos),wDp=wR?wR-R-hAt(P.pos):0,body=wR?wR-P.pos.length():-9;
 {const inW=body>.2;if(inW&&!P.wet){const vi=-vIn;if(vi>7||P.vel.length()>18)splash(P.pos.clone(),clamp(Math.max(vi,P.vel.length()*.5)/18,.4,2.2))}P.wet=inW;
  P.wade=1-.45*clamp(wDp/1.6,0,1)*(inW?1:0);P.swim=inW&&wDp>1.6&&!P.fly;
  const sp=P.vel.length();if(wR&&P.pos.length()<wR+3.5&&sp>(P.fly?16:3)){P.wkT=(P.wkT||0)-dt;if(P.wkT<=0){P.wkT=P.fly?.03:.09;wake(P.pos.clone(),P.vel.clone(),clamp(sp/22,.4,2))}}}
 const gR=Math.max(GR(P.pos),wR&&!P.fly&&!P.rag?wR-1.35:0);if(P.pos.length()<gR){P.pos.setLength(gR);const v=P.vel.dot(up);if(v<0)P.vel.addScaledVector(up,-v);P.grounded=true;if(P.heat>.35&&P.fly){const k=P.heat;P.heat=0;P.wasSpace=false;FIRE.visible=false;meteorStrike(P.pos.clone(),k,false);P.vel.copy(up).multiplyScalar(10);P.dashT=0;P.dashHeld=false;land(up);hero.root.position.copy(P.pos);return}
 if(dashing&&gs.HOLD&&gs.HOLD.kind==='enemy'&&P.dashDir.dot(up)<-.15){enemySlam(P.pos.clone());hero.root.position.copy(P.pos);return}if(dashing&&bigHeld()&&P.dashDir.dot(up)<-.15){heldBlast(P.pos.clone(),true);P.vel.copy(up).multiplyScalar(8);if(P.fly)land(up);hero.root.position.copy(P.pos);return}if(P.fly&&!keys.Space&&!dashing&&P.flyT>.3)land(up)}
 if(dashing)dashSmash(up);
 else if(P.rag)ragSmash(up,dt);
 else if(knocked)knockSmash(up);
 else for(const h of[.5,1.45]){const c=P.pos.clone().addScaledVector(up,h),b0=c.clone();_nA.set(0,0,0);
  if(collide(c,.48,_nA)){P.pos.add(c.sub(b0));_nA.normalize();const vn=P.vel.dot(_nA);if(vn<0)P.vel.addScaledVector(_nA,-vn);
   if(_nA.dot(up)>.6){P.grounded=true;if(P.fly&&!keys.Space&&P.flyT>.3&&P.vel.dot(up)<.5)land(up)}}}
 if(P.fly)P.grounded=false;
 if(P.rag&&P.grounded)ragGround(up,dt);
 if(P.grounded&&knocked&&!P.rag&&!was&&vIn<-14){hurt(8);P.knockT=0;burst(P.pos.clone(),0x6f6888,10,.5,8);dust(P.pos.clone(),2.5,2);gs.shake=Math.max(gs.shake,.35)}
 if(P.grounded&&!P.rag){if(!was&&vIn<-11){P.land=.2;burst(P.pos.clone().addScaledVector(up,.2),0xbbb4a8,5,.25,4);fxRing(P.pos.clone().addScaledVector(up,.1),up,2.2,0xffffff,.3,.3)}P.jumps=0}
 if(dashing){P.ghostT-=dt;if(P.ghostT<=0){spawnGhost();P.ghostT=P.fly?.04:.06}}
 hero.root.position.copy(P.pos);orient(hero.root,up,P.fwd);if(P.rag)ragPose(up,dt)}
const altMul=()=>1+clamp((P.pos.length()-R-30)/45,0,8);
const flySpeed=()=>16*(1+.15*items.boots)*altMul();
// opening dive: from the hero's spot in space straight down onto the planet, ending in a superhero landing
const INTRO_TO=new V3(0,1,0);
const FIRE=new THREE.Group();{const c=new THREE.Mesh(new THREE.ConeGeometry(1,1,18,1,true),fxMat(0xff7a2e,.55));c.material.side=THREE.DoubleSide;c.rotation.x=-Math.PI/2;c.position.z=1.2;c.scale.set(1.6,3.2,1.6);
 const c2=new THREE.Mesh(new THREE.ConeGeometry(1,1,18,1,true),fxMat(0xffd166,.6));c2.material.side=THREE.DoubleSide;c2.rotation.x=-Math.PI/2;c2.position.z=.8;c2.scale.set(1,2.2,1);const g=new THREE.Mesh(SPH,fxMat(0xff9a3c,.45));g.scale.setScalar(1.7);FIRE.add(c,c2,g);FIRE.visible=false;scene.add(FIRE)}
function fireAt(o,p,v,k){o.visible=k>.02;if(!o.visible)return;o.position.copy(p);o.lookAt(p.clone().sub(v));o.scale.setScalar(.4+1.1*k);o.children.forEach((m,i)=>{m.material.opacity=(i===2?.4:.55)*k*(.8+.2*Math.sin(gs.T*40+i))})}
function heatTrail(p,v,k,sz){for(let i=0;i<1+k*3;i++)sparkV(p.clone().add(rndDir().multiplyScalar(sz*rnd(.4,1))),v.clone().multiplyScalar(-rnd(.1,.3)).add(rndDir().multiplyScalar(4)),pick([0xff7a2e,0xffd166,0xff5a1f]),rnd(.3,.6));if(Math.random()<k*.6)dust(p.clone().addScaledVector(v.clone().normalize(),-sz*1.5),sz*.6,1,0x5a4a48)}
function meteorStrike(p,k,big){const up=p.clone().normalize(),r=(big?12:9)*(.6+.6*k);crater(p,r,r*.45);carveAll(p,r*.8,.8,null,2);carvePieces(p,r*.9,10);knockProps(p,r*2.2,34);
 for(const c of gs.cars)if(!c.dead&&!c.fly&&c.g.position.distanceTo(p)<r*1.8)explodeCar(c);
 for(const o of gs.enemies)if(!o.ko&&!o.thrown&&!o.held&&capDist(o,p)<r*1.6){if(o.type==='rival'){o.hp-=Math.round(180*k);o.flash=.2;if(o.hp<=0)bossDie(o);else if(o.st==='dazed')ragdollEnemy(o,o.pos.clone().sub(p).normalize(),o.pos.clone(),true);else rivalKnock(o,o.pos.clone().sub(p).normalize(),o.pos.clone(),1.4,true)}else{ragdollEnemy(o,o.pos.clone().sub(p).normalize().addScaledVector(up,.3),o.pos.clone(),true);if(o.rg)o.rg.shock=1}}
 const c=p.clone().addScaledVector(up,1.5);impactFrame(c,1);gs.hitstop=.2;gs.shake=1.4;fxRing(p.clone().addScaledVector(up,.4),up,r*3.4,0xffb36b,.8,.7);fxRing(p.clone().addScaledVector(up,.6),up,r*2,0xff7a2e,.6,.6);fxRing(c,up,r*4.5,0xffd166,1,.3);
 fireBlast(c,1.4+k);for(let i=0;i<5;i++)fireBlast(p.clone().add(rndDir().multiplyScalar(r*.7)).setLength(GR(p)+2),.5+.3*k);
 sparks(c,200,40,[0xffd166,0xff7a2e,0xffe0a0]);burst(p.clone().addScaledVector(up,.3),0x6a5a50,50,1,20);dust(p,r*1.2,12,0x5a4a48);
 for(let i=0;i<60;i++)chunk(p.clone().addScaledVector(up,.8),rndDir().multiplyScalar(rnd(8,20)).addScaledVector(up,rnd(10,26)),rnd(.4,1.2),pick([0x6f5f58,0x5a4a68,0x8a7a6a,0x3a3236]));
 sfx('heavy',p);sfx('boom',p);sfx('rumble',p,1)}
function updIntro(dt){const I=P.intro;I.t+=dt;const up=P.pos.clone().normalize(),tgt=INTRO_TO.clone().multiplyScalar(GR(INTRO_TO.clone().multiplyScalar(R)));
 const to=tgt.clone().sub(P.pos),dist=to.length();to.divideScalar(dist||1);I.to=to.clone();
 const turn=Math.min(1,I.t/.45),spd=I.t<.45?4:Math.min(230,30+(I.t-.45)*190);
 P.vel.copy(to).multiplyScalar(spd);P.pos.addScaledVector(P.vel,dt);P.fly=true;
 const tan=to.clone().addScaledVector(up,-to.dot(up));if(tan.lengthSq()>1e-4)P.fwd.lerp(tan.normalize(),1-Math.exp(-6*dt)).normalize();
 const below=Math.atan2(-to.dot(up),Math.max(.001,Math.sqrt(Math.max(0,1-to.dot(up)**2))));I.hx=-(Math.PI/2+below)*turn;
 gs.pitch=damp(gs.pitch,-1.05,3,dt);
 if(I.t>.45){P.ghostT=(P.ghostT||0)-dt;if(P.ghostT<=0){spawnGhost();P.ghostT=.035}if(Math.random()<.5)sparkV(P.pos.clone().add(rndDir().multiplyScalar(2)),P.vel.clone().multiplyScalar(-.25),pick([0xffffff,0x9ff7ff,0xffd9a8]),.3);
  const alt=P.pos.length()-R;if(alt<120&&!I.fire){I.fire=1;fxRing(P.pos.clone(),to,6,0xffffff,.4,.6);sfx('whoosh')}if(alt<120)gs.shake=Math.max(gs.shake,.15)}
 if(I.t<.05&&!I.snd){I.snd=1;sfx('charged',null,.6);fxRing(P.pos.clone(),to,4,0xffffff,.35,.6)}
 hero.root.position.copy(P.pos);orient(hero.root,up,P.fwd);
 if(P.pos.length()<=GR(P.pos)+.2||dist<spd*dt){ // superhero landing
  P.pos.copy(tgt);const u=tgt.clone().normalize();P.intro=null;P.fly=false;P.vel.set(0,0,0);P.land=.25;P.grounded=true;gs.pitch=-.35;
  crater(tgt,6,2);carveAll(tgt,5,.6,null,1.4);knockProps(tgt,16,24);for(const k of gs.cars)if(!k.dead&&!k.fly&&k.g.position.distanceTo(tgt)<14)launchCar(k,k.g.position.clone().sub(tgt).normalize());
  impactFrame(tgt.clone().addScaledVector(u,1),1);gs.hitstop=.12;gs.shake=1;starFlash(tgt.clone().addScaledVector(u,1),14,0xffffff,.25);fxRing(tgt.clone().addScaledVector(u,.3),u,16,0xffffff,.5,.6);fxRing(tgt.clone().addScaledVector(u,.3),u,9,0x9ff7ff,.35,.7);
  burst(tgt.clone().addScaledVector(u,.3),0x8a7a6a,24,.8,14);dust(tgt,6,6);sparks(tgt.clone().addScaledVector(u,.5),60,24);sfx('heavy',tgt);sfx('boom',tgt);
  for(let i=0;i<26;i++)chunk(tgt.clone().addScaledVector(u,.6),rndDir().multiplyScalar(rnd(6,14)).addScaledVector(u,rnd(8,18)),rnd(.3,.9),pick([0x6f5f58,0x5a4a68,0x8a7a6a]));
  hero.root.position.copy(P.pos);orient(hero.root,u,P.fwd);
  if(P.introBoss){P.introBoss=false;setTimeout(()=>{if(!gs.boss&&!gs.bossDone)spawnBoss()},600)}}}
function startFly(up){P.fly=true;P.flyT=0;P.vel.multiplyScalar(.4).addScaledVector(up,5);fxRing(P.pos.clone(),up,3.5,0xffffff,.35,.5);dust(P.pos.clone(),2,2);sfx('whoosh')}
function land(up){P.fly=false;P.flipT=9;fxRing(P.pos.clone().addScaledVector(up,.1),up,2.5,0xffffff,.3,.3)}
function startDash(){if(gs.state!=='play'||P.rag||P.intro||P.stam<.12||P.dashT>0)return;P.stam-=.12;P.dashHeld=true;
 const d=P.fly?(P.wish3.lengthSq()?P.wish3.clone():camDir()):(P.wish.lengthSq()?P.wish.clone():P.fwd.clone());
 P.dashDir.copy(d).normalize();P.dashId=(P.dashId||0)+1;P.dashT=.18;P.dashTot=0;
 fxRing(P.pos.clone().addScaledVector(P.pos.clone().normalize(),1.2),P.dashDir,P.fly?4.5:2.5,0xffffff,.3,.6);sfx('whoosh')}
// dashing carves a tunnel through anything in the way and keeps you going until you are out
function dashSmash(up){
 const r=P.fly?2.9:2.3,c=P.pos.clone().addScaledVector(up,1.2).addScaledVector(P.dashDir,.9);
 const n=carveAll(c,r,.6,P.dashDir,1.5)+carvePieces(c,r+.4,3);knockProps(c,r+3,20,P.dashDir);
 for(const e of gs.enemies)if(!e.ko&&!e.held&&!e.thrown&&e.dashId!==P.dashId&&capDist(e,c)<r){e.dashId=P.dashId;const u2=e.pos.clone().normalize();e.flash=.15;sparks(c.clone(),10,10,null,P.dashDir);
  if(e.type==='rival'){if(!rivalArmored(e)){e.vel.addScaledVector(P.dashDir,14);if(e.st==='hover'){e.st='recover';e.t=0}}}else{const hv=e.type==='tank'||e.type==='armor';e.vel.addScaledVector(P.dashDir,hv?5:13).addScaledVector(u2,hv?1:5);e.stag=hv?.4:.8;e.cd=Math.max(e.cd,.9);if(e.type==='sniper'&&e.charge>0)e.charge=-1}}
 for(const k of gs.cars)if(!k.dead&&!k.fly&&!k.held&&k.g.position.distanceTo(c)<r+1.5)launchCar(k,P.dashDir);
 if(n&&bigHeld()){heldBlast(c.clone().addScaledVector(P.dashDir,1.5),false);return}
 if(n){if(P.dashT<.09&&P.dashTot<3)P.dashT=.09;
  if(P.impCd<=0){P.impCd=.14;impactFrame(c,0);starFlash(c,r*2.2,0xffffff,.14);sparks(c,26,18,null,P.dashDir);dust(c,2.5,2);gs.shake=Math.max(gs.shake,.3);gs.hitstop=Math.max(gs.hitstop,.03);sfx('hit',null,.8)}}}

// ---------- grab and throw
gs.HOLD=null;gs.grab=null;gs.thrown=[];const craters=[];
function grabProbe(){const up=P.pos.clone().normalize(),dir=camDir(),chest=P.pos.clone().addScaledVector(up,1.35),pp=chest.clone().addScaledVector(dir,2.6);
 let best=null,bd=2.8;for(const e of gs.enemies){if(e.ko||e.held||e.thrown||e.type==='boss'||(e.type==='rival'&&e.st!=='dazed'))continue;const er=e.type==='rival'?4.2:e.type==='jet'?5.5:2.8;if(capDist(e,pp)>er)continue;const d=capDist(e,pp);if(d<bd||e.type==='rival'){bd=d;best=e}}
 if(best)return{k:'enemy',e:best};
 for(const c of gs.cars)if(!c.dead&&!c.fly&&!c.held&&c.g.position.distanceTo(pp)<3.4)return{k:'car',c};
 for(let t=1.2;t<=8;t+=.4){const q=chest.clone().addScaledVector(dir,t);if(solidAt(q))return{k:'bld',p:q};const gq=GR(q);if(q.length()<gq+.15)return{k:'ground',p:q.setLength(gq)}}
 return null}
// cracks that spread from the grab point while you strain
const CRACKT=[0,1,2].map(()=>{const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');x.strokeStyle='rgba(28,6,40,.95)';x.lineCap='round';x.lineJoin='round';
 const br=(X,Y,a,len,w,d)=>{x.lineWidth=w;x.beginPath();x.moveTo(X,Y);const n=Math.floor(len/7);
  for(let i=0;i<n;i++){a+=rnd(-.55,.55);X+=Math.cos(a)*7;Y+=Math.sin(a)*7;x.lineTo(X,Y);
   if(d<3&&Math.random()<.13){x.stroke();br(X,Y,a+rnd(-1.3,1.3),len*.45,w*.6,d+1);x.lineWidth=w;x.beginPath();x.moveTo(X,Y)}}x.stroke()};
 for(let i=0;i<10;i++)br(128,128,i/10*6.28+rnd(-.3,.3),rnd(70,122),rnd(3,6),0);
 x.fillStyle='rgba(28,6,40,.9)';x.beginPath();x.arc(128,128,12,0,6.3);x.fill();return new THREE.CanvasTexture(c)});
const crack=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:CRACKT[0],transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4}));
crack.visible=false;crack.renderOrder=3;scene.add(crack);
const GT={bld:1.1,ground:1.1,tank:.9,car:.45};
const grabRad=()=>1.6+P.gcharge*3.2;
const hash=n=>{const s=Math.sin(n*127.1)*43758.5453;return s-Math.floor(s)};
function jitterCells(b,p,rad,prob){toLocal(b,p,_L);const hx=(b.nx-1)/2,hz=(b.nz-1)/2,[a0,a1,c0,c1,d0,d1]=cellRange(b,_L,rad);
 for(let j=c0;j<=c1;j++)for(let k=d0;k<=d1;k++)for(let i=a0;i<=a1;i++){const c=idx(b,i,j,k);if(!b.occ[c])continue;
  const dx=(i-hx)*S-_L.x,dy=j*S+S/2-_L.y,dz=(k-hz)*S-_L.z;if(dx*dx+dy*dy+dz*dz>rad*rad||Math.random()>prob)continue;
  b.dmg[c]=1;const m=b.core[c]?b.coreM:b.shell;lcell(b,c,_o.position);_o.position.x+=rnd(-.15,.15);_o.position.y+=rnd(-.15,.08);_o.position.z+=rnd(-.15,.15);
  _o.rotation.set(rnd(-.3,.3),rnd(-.3,.3),rnd(-.3,.3));_o.scale.set(S*rnd(.75,.97),S*rnd(.75,.97),S*rnd(.75,.97));_o.updateMatrix();m.setMatrixAt(b.iid[c],_o.matrix);
  m.setColorAt(b.iid[c],_c.set(b.col[c]).multiplyScalar(rnd(.6,.8)));m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true}}
function startGrab(){if(gs.state!=='play'||gs.grab||P.rag||P.intro)return;if(gs.HOLD){dropHeld();return}
 const g=grabProbe();if(!g){sfx('whiff');return}
 if(g.k==='enemy'&&g.e.type==='rival'){grabRival(g.e);return}
 if(g.k==='enemy'&&g.e.type!=='tank'&&g.e.type!=='armor'){pickUp(g);P.throwT=.12;return}  // soldiers and snipers: snatched instantly
 const dir=camDir();gs.grab={k:g.k,t:0,stage:0,pt:0,dt:0,cs:.01,ct:0,p:g.p?g.p.clone():null,e:g.e,c:g.c};
 if(g.k==='enemy'){gs.grab.k='tank';g.e.grabbed=true}
 if(g.k==='car')g.c.grabbed=true;
 if(g.k==='bld'){const b=solidAt(g.p);gs.grab.b=b;const ld=dir.clone().applyQuaternion(b.qi),ax=Math.abs(ld.x),az=Math.abs(ld.z),ay=Math.abs(ld.y);
  const n=ax>=az&&ax>=ay?new V3(-Math.sign(ld.x),0,0):az>=ay?new V3(0,0,-Math.sign(ld.z)):new V3(0,-Math.sign(ld.y),0);gs.grab.n=n.applyQuaternion(b.q);
  gs.grab.surf=g.p.clone().addScaledVector(dir,-.3)}
 if(g.k==='ground'){gs.grab.n=g.p.clone().normalize();gs.grab.surf=g.p.clone().setLength(GR(g.p)+.07)}
 if(gs.grab.surf){CRK.cC.value.copy(gs.grab.p);CRK.cR.value=.01;CRK.cSeed.value=rnd(0,50);CRK.cK.value=gs.grab.k==='bld'?1:2;
  if(gs.grab.b){const b=gs.grab.b;CRK.cInv.value.compose(b.O,b.q,new V3(1,1,1)).invert();const e=.35;CRK.cMin.value.set(-b.nx*S/2-e,-e,-b.nz*S/2-e);CRK.cMax.value.set(b.nx*S/2+e,b.ny*S+e,b.nz*S/2+e)}}
 sfx('crumble',null,.5)}
function _unused(){}
function cancelGrab(){if(!gs.grab)return;if(gs.grab.e)gs.grab.e.grabbed=false;if(gs.grab.c)gs.grab.c.grabbed=false;gs.grab=null;P.gcharge=0;CRK.cR.value=0}
function releaseGrab(){if(!gs.grab)return;const g=gs.grab;
 if(g.k==='tank'||g.k==='car'){cancelGrab();return}  // let go before getting a grip
 const r=grabRad();gs.grab=null;P.gcharge=0;CRK.cR.value=0;
 if(g.k==='bld')ripChunk(g.p,r,g.b);else ripGround(g.p,.8+r*.55)}
// straining: the hold builds in stages, each one a crack pop, and you can't move while doing it
function updGrab(dt){if(!gs.grab){P.gcharge=0;return}const g=gs.grab,up=P.pos.clone().normalize();
 g.t+=dt;P.gcharge=clamp(g.t/GT[g.k],0,1);
 if(g.k==='tank'||g.k==='car'){const o=g.k==='tank'?g.e:g.c;
  if((g.k==='tank'&&(o.dead||o.ko))||(g.k==='car'&&o.dead)){cancelGrab();return}
  g.p=(g.k==='tank'?o.pos.clone().addScaledVector(o.pos.clone().normalize(),1.6):o.g.position.clone().addScaledVector(up,.7));
  const obj=g.k==='tank'?o.m.root:o.g;obj.position.copy(g.k==='tank'?o.pos:obj.position).add(rndDir().multiplyScalar(.06+.1*P.gcharge));
  const st=Math.floor(P.gcharge*3);if(st>g.stage){g.stage=st;sparks(g.p,10,8);dust(g.p.clone().setLength(R+.3),1.5,1);gs.shake=Math.max(gs.shake,.12);P.jolt=.12;sfx('hit',null,.4)}
  if(P.gcharge>=1){const k=g.k;gs.grab=null;P.gcharge=0;o.grabbed=false;pickUp(k==='tank'?{k:'enemy',e:o}:{k:'car',c:o});gs.HOLD.anim=0;gs.HOLD.start=obj.position.clone();gs.HOLD.s0=1;impactFrame(g.p,0)}
  return}
 if(P.gcharge>=1){g.full=(g.full||0)+dt;if(g.full>.12){releaseGrab();return}}
 const st=Math.floor(P.gcharge*4),rad=grabRad();
 if(st>g.stage){g.stage=st;g.ct=1.6+3.2*Math.min(1,st/4);
  if(g.k==='bld'&&g.b){jitterCells(g.b,g.p,g.ct*1.1,.45);for(let i=0;i<8;i++){const a=rndDir();a.addScaledVector(g.n,-a.dot(g.n)).normalize();chunk(g.surf.clone().addScaledVector(a,g.ct*rnd(.6,1)),g.n.clone().multiplyScalar(rnd(2,5)).add(rndDir().multiplyScalar(2)),rnd(.2,.5),g.b.col[0])}}
  else{burst(g.p,0x3f9c8c,8,.4,6)}
  dust(g.surf,1.4+g.ct*.35,2);gs.shake=Math.max(gs.shake,.12+.04*st);P.jolt=.14;sfx('crumble',null,.9)}
 g.cs=damp(g.cs,Math.max(g.ct,.9)*1.15,18,dt);CRK.cR.value=g.cs;
 g.pt-=dt;if(g.pt<=0){g.pt=.1;const a=rndDir();a.addScaledVector(g.n,-a.dot(g.n)).normalize();
  chunk(g.surf.clone().addScaledVector(a,rad*rnd(.4,1)),g.n.clone().multiplyScalar(rnd(.5,2)),rnd(.12,.3),g.k==='bld'&&g.b?g.b.col[0]:0x3f9c8c,rnd(1,2))}
 g.dt-=dt;if(g.dt<=0){g.dt=.3;if(g.k==='ground')dust(P.pos.clone().addScaledVector(perp(up).applyAxisAngle(up,rnd(0,6.28)),rnd(.8,2)).setLength(R+.4),1.1,1);
  else dust(g.surf.clone().addScaledVector(rndDir().addScaledVector(g.n,0).normalize(),rad*.8),1,1)}}
function pickUp(g){const up=P.pos.clone().normalize();P.throwT=9;
 if(g.k==='enemy'){const e=g.e;e.held=true;e.vel.set(0,0,0);if(e.laser){gs.world.remove(e.laser);e.laser=null}if(e.b){e.b.sniper=null;e.b=null}
  if(e.type!=='rival')unflash(e);const tank=e.type==='tank'||e.type==='armor'||e.type==='jet';gs.HOLD={kind:'enemy',e,obj:e.m.root,lift:e.type==='jet'?4.6:tank?3.6:2.9,impactR:e.type==='jet'?6:tank?5:2.4,dmg:tank?160:50,col:e.d.armor}}
 else{const c=g.c;c.held=true;gs.HOLD={kind:'car',c,obj:c.g,lift:3.1,impactR:4,dmg:90,col:c.col}}
 sparks(gs.HOLD.obj.position.clone(),10,8);sfx('pickup')}
function ripChunk(p,r,pref){
 let bb=null,bl=null;for(const b of gs.buildings){if(b.mid.distanceToSquared(p)>(b.br+r)**2)continue;toLocal(b,p,_L);const l=[],hx=(b.nx-1)/2,hz=(b.nz-1)/2,[i0,i1,j0,j1,k0,k1]=cellRange(b,_L,r);
  for(let j=j0;j<=j1;j++)for(let k=k0;k<=k1;k++)for(let i=i0;i<=i1;i++){const c=idx(b,i,j,k);if(!b.occ[c])continue;const dx=(i-hx)*S-_L.x,dy=j*S+S/2-_L.y,dz=(k-hz)*S-_L.z,re=r*(.7+.55*hash(c+Math.floor(dx*3)));if(dx*dx+dy*dy+dz*dz<re*re)l.push(c)}
  if(!bl||l.length>bl.length){bb=b;bl=l}}
 if(!bl||bl.length<2){sfx('whiff');return}
 const b=bb,n=bl.length,cL=new V3(),pts=bl.map(c=>{const q=lcell(b,c,new V3());cL.add(q);return q});cL.divideScalar(n);
 const mesh=new THREE.InstancedMesh(CELLG,b.shell.material,n);mesh.frustumCulled=false;mesh.position.copy(cL).negate();
 bl.forEach((c,i)=>{_m.makeScale(S,S,S).setPosition(pts[i]);mesh.setMatrixAt(i,_m);mesh.setColorAt(i,_c.set(b.col[c]))});
 const cols=bl.map(c=>b.col[c]);bl.forEach(c=>removeCell(b,c,0));dirty.add(b);
 const g=new THREE.Group();g.add(mesh);toWorld(b,cL,g.position);g.quaternion.copy(b.q);gs.world.add(g);
 const wp=g.position.clone(),dir=camDir();for(let i=0;i<Math.min(24,n);i++)chunk(wp.clone().add(rndDir().multiplyScalar(r*.6)),rndDir().multiplyScalar(5).addScaledVector(dir,-6),rnd(.3,.7),cols[i%n]);
 dust(wp,r,3);sparks(wp,16,10);gs.shake=Math.max(gs.shake,.25+r*.05);impactFrame(wp,0);sfx('rip');
 jitterCells(b,wp,r*1.35,.55);
 const rad=Math.cbrt(n)*.62;gs.HOLD={kind:'bld',obj:g,pts:pts.map(q=>q.clone().sub(cL)),lift:3+rad*1.6,impactR:1.4+Math.cbrt(n)*.95,dmg:30+n*1.3,cols,n,anim:0,start:wp.clone(),s0:rad,from:'bld'}}
function ripGround(p,s){knockProps(p,s*2.2,8);const up=p.clone().normalize(),m=new THREE.Mesh(new THREE.DodecahedronGeometry(1,1),cmat(pick([0x3f9c8c,0x6f6888,0x2f6f7a])));
 m.scale.set(s*rnd(.85,1.15),s*rnd(.75,1),s*rnd(.85,1.15));m.position.copy(p).addScaledVector(up,-s*.45);gs.world.add(m);
 crater(p.clone().setLength(GR(p)),s*1.3+.5,s*.9);burst(p,0x3f9c8c,14,.6,9);dust(p,s*1.2,3,0x9a8fb0);sparks(p,14,10);gs.shake=Math.max(gs.shake,.3);impactFrame(p,0);sfx('rip');
 gs.HOLD={kind:'rock',obj:m,lift:3+s*1.5,impactR:1.6+s*1.35,dmg:40+s*45,col:0x3f9c8c,s,anim:0,start:m.position.clone(),s0:s,from:'ground'}}
function dropHeld(){const h=gs.HOLD;gs.HOLD=null;h.vel=P.vel.clone();h.spin=rndDir();h.t=0;markThrown(h);gs.thrown.push(h)}
function throwHeld(){if(!gs.HOLD)return;const h=gs.HOLD;gs.HOLD=null;h.fromSpace=P.pos.length()-R>180;const up=P.pos.clone().normalize(),dir=camDir();h.vel=dir.multiplyScalar(46).addScaledVector(up,4).add(P.vel.clone().multiplyScalar(.5));
 h.spin=rndDir();h.t=0;markThrown(h);gs.thrown.push(h);P.throwT=0;sfx('whoosh');fxRing(h.obj.position.clone(),h.vel.clone().normalize(),2.5,0xffffff,.25,.5)}
function grabRival(e){pfxOff(e);e.held=true;e.vel.set(0,0,0);e.close=0;if(e.ball){gs.world.remove(e.ball);e.ball=null}if(e.orbB){gs.world.remove(e.orbB);e.orbB=null}if(e.beam){e.beam.fade=0}e.st='stun';e.t=0;
 gs.HOLD={kind:'rival',e,obj:e.m.root,impactR:5.5,dmg:180,col:0x8a1a3a,t:0,cd:0};sparks(e.pos.clone(),16,10);impactFrame(e.pos.clone(),0);sfx('hit');toast('Got him!','Smash him through buildings or slam him into the ground (dash for a bigger slam)');}
function groundBlast(p,big,ex,eDmg){const up=p.clone().normalize(),k=big?1:0;
 crater(p,big?11:6.5,big?3.8:2.3);carveAll(p,big?8.5:5,.7,null,1.7);carvePieces(p,big?9:5.5,8);knockProps(p,big?26:15,big?32:22);
 for(const c of gs.cars)if(!c.dead&&!c.fly&&c.g.position.distanceTo(p)<(big?22:12))launchCar(c,c.g.position.clone().sub(p).normalize());
 for(const o of gs.enemies)if(o!==ex&&!o.ko&&!o.thrown&&!o.held&&capDist(o,p)<(big?14:9)){if(o.type==='rival'){o.hp-=60;o.flash=.15;if(o.hp<=0)bossDie(o)}else damageEnemy(o,eDmg||250,o.pos.clone().sub(p).normalize())}
 const c=p.clone().addScaledVector(up,1.2);impactFrame(c,1);gs.hitstop=big?.18:.11;gs.shake=big?1.2:.75;starFlash(c,big?22:11,0xffffff,.28);
 fxRing(p.clone().addScaledVector(up,.3),up,big?30:16,0xffffff,big?.7:.5,.7);fxRing(p.clone().addScaledVector(up,.5),up,big?18:9,big?0xff9b5a:0xffd9b8,big?.55:.4,.6);
 fxSphere(c,big?13:6,0xffb36b,big?.5:.35,.55);if(big){fxSphere(c,7,0xffffff,.25,.8);fxRing(c,up,40,0xffd166,.9,.35)}
 sparks(c,big?170:80,big?36:22);burst(p.clone().addScaledVector(up,.3),0x8a7a6a,big?40:22,.9,big?18:12);dust(p,big?10:5.5,big?10:5);
 for(let i=0;i<(big?50:24);i++)chunk(p.clone().addScaledVector(up,.6),rndDir().multiplyScalar(rnd(6,16)*(1+k*.6)).addScaledVector(up,rnd(8,20)*(1+k*.5)),rnd(.3,1.1),pick([0x6f5f58,0x5a4a68,0x8a7a6a]));
 sfx('heavy',p);sfx('boom',p);if(big)sfx('rumble',p,1)}
function rivalSlam(e,p,big){gs.HOLD=null;e.held=false;const up=p.clone().normalize();
 e.hp-=big?320:150;e.flash=.25;e.pos.copy(p);e.vel.set(0,0,0);e.st='stun';e.t=0;groundBlast(p,big,e);P.vel.copy(up).multiplyScalar(9);P.dashT=0;
 if(e.hp<=0)bossDie(e)}
// ram a held soldier or tank into the ground with a dash: shockwave and area damage
function heldBlast(p,ground){const h=gs.HOLD;gs.HOLD=null;const up=p.clone().normalize(),big=h.impactR>=4.5,o=h.obj;
 gs.world.remove(o);h.vel=P.dashDir.clone().multiplyScalar(30);shatterHeld(h,p.clone().addScaledVector(P.dashDir,-2));const cols=h.cols||[h.col];for(let i=0;i<Math.min(16,(h.n||30));i++)chunk(o.position.clone().add(rndDir().multiplyScalar(h.impactR*.4)),rndDir().multiplyScalar(rnd(6,16)).addScaledVector(up,rnd(5,14)),rnd(.4,1.1),cols[i%cols.length]);
 if(ground)groundBlast(p,big,null,big?400:250);
 else{carveAll(p,big?9:6,.8,P.dashDir,1.8);carvePieces(p,big?9.5:6.5,8);const c=p.clone();impactFrame(c,1);gs.hitstop=big?.18:.11;gs.shake=big?1.2:.75;starFlash(c,big?22:12,0xffffff,.28);fxSphere(c,big?13:7,0xffb36b,big?.5:.35,.55);fxRing(c,P.dashDir,big?24:14,0xffffff,.6,.6);
  sparks(c,big?170:80,big?36:22);dust(c,big?9:5,big?8:4);knockProps(c,big?24:14,30);for(const e of gs.enemies)if(!e.ko&&!e.thrown&&!e.held&&capDist(e,c)<(big?13:8)){if(e.type==='rival'){e.hp-=80;e.flash=.15;if(e.hp<=0)bossDie(e)}else damageEnemy(e,big?400:250,e.pos.clone().sub(c).normalize())}
  sfx('heavy',c);sfx('boom',c)}
 P.dashT=Math.min(P.dashT,.05);P.dashHeld=false}
const bigHeld=()=>gs.HOLD&&(gs.HOLD.kind==='bld'||gs.HOLD.kind==='rock')&&gs.HOLD.impactR>=3.2&&(gs.HOLD.anim===undefined||gs.HOLD.anim>=.62);
function enemySlam(p){const h=gs.HOLD;gs.HOLD=null;const e=h.e,up=p.clone().normalize(),tk=e.type==='tank';e.held=false;e.dead=true;gs.world.remove(e.m.root);
 burst(p.clone().addScaledVector(up,.5),e.d.armor,tk?18:10,.6,12);if(tk)burst(p.clone(),0xff8a3c,12,.7,12);
 groundBlast(p,tk,e,tk?400:300);P.vel.copy(up).multiplyScalar(8);P.dashT=0;P.dashHeld=false;if(P.fly)land(up)}
function markThrown(h){if(h.kind==='rival'){h.e.held=false;h.e.thrown=true}if(h.kind==='enemy'){h.e.held=false;h.e.thrown=true}if(h.kind==='car'){h.c.held=false;h.c.thrown=true}}
const HANDS=2.85,_qi=new Q4();
// where the held thing rests: sitting on the hero's raised hands, locked to his facing
function holdRest(o){const up=P.pos.clone().normalize(),top=P.pos.clone().addScaledVector(up,HANDS);
 if(gs.HOLD.kind==='enemy'){const s=gs.HOLD.e.d.s;orient(o,up,P.fwd);o.rotateX(-Math.PI/2);return top.addScaledVector(up,.3*s).addScaledVector(P.fwd,-1.15*s)}
 if(gs.HOLD.kind==='car'){orient(o,up,P.fwd);return top}
 if(!gs.HOLD.qRel){gs.HOLD.qRel=_qi.copy(hero.root.quaternion).invert().multiply(o.quaternion).clone();
  let h=0;if(gs.HOLD.pts){const q=_q.copy(o.quaternion);for(const p of gs.HOLD.pts)h=Math.max(h,-_v.copy(p).applyQuaternion(q).dot(up));gs.HOLD.half=h+.5*S}
  else gs.HOLD.half=Math.max(o.scale.x,o.scale.y,o.scale.z)*.85}
 o.quaternion.copy(hero.root.quaternion).multiply(gs.HOLD.qRel);return top.addScaledVector(up,gs.HOLD.half)}
function updHold(dt){if(!gs.HOLD)return;const o=gs.HOLD.obj;
 if(gs.HOLD.kind==='rival'){const e=gs.HOLD.e,up=P.pos.clone().normalize(),d=camDir(),hp=P.pos.clone().addScaledVector(up,1.3).addScaledVector(d,3.4);
  o.position.copy(hp);e.pos.copy(hp).addScaledVector(up,-1.9);orient(o,up,d.clone().negate().addScaledVector(up,d.dot(up)).normalize());o.position.copy(e.pos);
  const m=e.m;m.arms[0].sh.rotation.x=Math.sin(gs.T*14)*1.2;m.arms[1].sh.rotation.x=-Math.sin(gs.T*14)*1.2;m.legs[0].th.rotation.x=Math.sin(gs.T*12)*.9;m.legs[1].th.rotation.x=-Math.sin(gs.T*12)*.9;
  gs.HOLD.t+=dt;gs.HOLD.cd-=dt;
  // smashing him through buildings: every wall he goes through hurts him a lot
  const n=carveAll(hp,3,.7,P.vel.lengthSq()>1?P.vel.clone().normalize():d,1.5)+carvePieces(hp,3.3,3);
  if(n&&gs.HOLD.cd<=0){gs.HOLD.cd=.22;const dmg=Math.round(70+n*1.4);e.hp-=dmg;e.flash=.15;impactFrame(hp,n>25?1:0);starFlash(hp,5,0xff3355,.18);sparks(hp,30,16);dust(hp,3,2);gs.shake=Math.max(gs.shake,.4);gs.hitstop=Math.max(gs.hitstop,.06);sfx('heavy',hp);
   if(e.hp<=0){gs.HOLD=null;e.held=false;bossDie(e);return}}
  {const gh=GR(hp);if(gs.HOLD.t>.2&&hp.length()<gh+1.6&&(P.dashT>0||P.vel.dot(up)<-4||(P.fly&&P.vel.length()>9))){rivalSlam(e,hp.clone().setLength(gh),P.dashT>0);return}}
  if(gs.HOLD.t>3){gs.HOLD=null;e.held=false;e.st='hover';e.t=0;e.ramT=1.5;knockPlayer(d.clone().multiplyScalar(-26).addScaledVector(up,8),.35);fxRing(hp,d,4,0xff3355,.3,.7);sparks(hp,20,12,[0xff3355,0xffffff]);sfx('whoosh');toast('He broke free','')}
  return}
 if(gs.HOLD.anim!==undefined&&gs.HOLD.anim<.62){gs.HOLD.anim+=dt;const a=gs.HOLD.anim,u0=gs.HOLD.start.clone().normalize();
  if(a<.3){o.position.copy(gs.HOLD.start).addScaledVector(u0,a*1.6*Math.min(1.5,gs.HOLD.s0||1)).add(rndDir().multiplyScalar(.1+.15*a/.3));if(Math.random()<.3)chunk(o.position.clone().addScaledVector(rndDir(),gs.HOLD.s0||1),rndDir().multiplyScalar(2),rnd(.15,.35),gs.HOLD.cols?gs.HOLD.cols[0]:0x3f9c8c,1.5)}
  else{if(!gs.HOLD.popped){gs.HOLD.popped=1;gs.HOLD.mid=o.position.clone();gs.shake=Math.max(gs.shake,.3);dust(gs.HOLD.start,2+(gs.HOLD.s0||1),3);sparks(gs.HOLD.start,16,10);sfx('rip');gs.hitstop=Math.max(gs.hitstop,.05)}
   const k=Math.min(1,(a-.3)/.32)-1,e=1+2.7*k*k*k+1.7*k*k,hp=holdRest(o);o.position.lerpVectors(gs.HOLD.mid,hp,e)}}
 else{const hp=holdRest(o);if(gs.HOLD.settle===undefined)gs.HOLD.settle=0;gs.HOLD.settle+=dt;if(gs.HOLD.settle<.12)o.position.lerp(hp,1-Math.exp(-30*dt));else o.position.copy(hp)}
 if(gs.HOLD.kind==='enemy'){const m=gs.HOLD.e.m;m.legs[0].th.rotation.x=Math.sin(gs.T*16)*.8;m.legs[1].th.rotation.x=-Math.sin(gs.T*16)*.8}}
function updThrown(dt){
 for(const t of gs.thrown){t.t+=dt;const o=o3(t);let hit=null;
  if(t.fromSpace){const alt=o.position.length()-R,dn=-t.vel.dot(o.position.clone().normalize());if(alt<230&&dn>0){t.heat=Math.min(1,(t.heat||0)+dt*.6);t.vel.addScaledVector(o.position.clone().normalize(),-G*.6*dt)}
   if(t.heat>.05){if(!t.fire){t.fire=FIRE.clone(true);t.fire.children.forEach(m=>m.material=m.material.clone());gs.world.add(t.fire)}const sz=Math.max(1.2,t.impactR*.5);fireAt(t.fire,o.position,t.vel,t.heat);t.fire.scale.multiplyScalar(sz*.9);heatTrail(o.position.clone(),t.vel,t.heat,sz)}}
  for(let s=0;s<3&&!hit;s++){const up=_v.copy(o.position).normalize();t.vel.addScaledVector(up,-G*.35*dt/3);o.position.addScaledVector(t.vel,dt/3);const p=o.position;
   const gp=GR(p);if(p.length()<gp+.3)hit=p.clone().setLength(gp+.3);else if(solidAt(p)||pieceAt(p))hit=p.clone();
   else for(const e of gs.enemies)if(!e.ko&&!e.held&&!e.thrown&&capDist(e,p)<t.impactR*.35+.4){hit=p.clone();break}
   if(!hit)for(const sp of thrownPts(t)){if(sp.length()<GR(sp)+.1||solidAt(sp)||pieceAt(sp)){hit=sp;break}let he=false;for(const e of gs.enemies)if(!e.ko&&!e.held&&!e.thrown&&capDist(e,sp)<.4){he=true;break}if(he){hit=sp;break}}}
  o.rotateOnAxis(t.spin,dt*7);
  if(hit||t.t>6){throwImpact(t,hit||o.position.clone());t.gone=true}}
 gs.thrown=gs.thrown.filter(t=>!t.gone)}
const o3=t=>t.obj;
function thrownPts(t){const o=t.obj;if(!t.so){t.so=[];if(t.pts){const st=Math.max(1,Math.floor(t.pts.length/20));for(let i=0;i<t.pts.length;i+=st)t.so.push(t.pts[i].clone())}
  else if(t.kind==='rock')t.so=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1],[.62,.62,.62],[-.62,.62,-.62],[.62,-.62,-.62],[-.62,-.62,.62],[.62,.62,-.62],[-.62,-.62,-.62]].map(a=>new V3(a[0],a[1],a[2]).multiplyScalar(.92))}
 return t.so.map(v=>(t.pts?v.clone():v.clone().multiply(o.scale)).applyQuaternion(o.quaternion).add(o.position))}
function throwImpact(t,p){if(waterDepth(p)>.4&&!(t.heat>.3))splash(p.clone(),clamp(t.impactR/3,.6,2));if(t.fire){gs.world.remove(t.fire);t.fire=null}if(t.heat>.3&&p.length()<GR(p)+3){meteorStrike(p.clone().setLength(GR(p)),t.heat*(.6+Math.min(1,t.impactR/6)),true)}
 const up=p.clone().normalize(),r=t.impactR,dir=t.vel.clone().normalize(),big=r>=4.5;
 if(t.kind==='rival'){const e=t.e;if(p.length()<GR(p)+.6)crater(p.clone().setLength(GR(p)),5,2);e.thrown=false;e.pos.copy(p);e.hp-=t.dmg;e.flash=.2;e.st='stun';e.t=0;e.vel.set(0,0,0);if(e.hp<=0)bossDie(e)}
 else if(t.kind==='enemy'){const e=t.e;e.dead=true;if(e.m.head&&e.type!=='jet')gore(e,p.clone(),t.vel?t.vel.clone():null,2);gs.world.remove(e.m.root);if(e.type==='jet'){fireBlast(p,1.3);ragShock(p,true);crater(p.clone().setLength(GR(p)),6.5,3.2);knockProps(p,13,22)}burst(p,e.d.armor,e.type==='tank'?16:8,.5,9);if(e.type==='tank'){burst(p,0xff8a3c,10,.6,10);if(Math.random()<.4)spawnOrb(p.clone().setLength(R+1.2))}}
 else if(t.kind==='car'){t.c.thrown=false;t.c.g.position.copy(p);explodeCar(t.c)}
 else{gs.world.remove(t.obj);const shat=shatterHeld(t,p.clone().addScaledVector(dir,-1.5));const cols=t.cols||[t.col];for(let i=0;i<Math.min(shat?14:70,(t.n||20));i++)chunk(p.clone().add(rndDir().multiplyScalar(r*.4)),rndDir().multiplyScalar(rnd(4,12)).addScaledVector(up,rnd(4,10)).addScaledVector(dir,6),rnd(.3,.9),cols[i%cols.length])}
 const chunkK=t.kind==='rock'||t.kind==='bld';carveAll(p,r*(chunkK?1.15:.85),.6,dir,chunkK?2:1.6);carvePieces(p,r*(chunkK?1.25:.95),r>=4.5?6:3);
 if(chunkK&&p.length()<GR(p)+1.2){crater(p.clone().setLength(GR(p)),r*.95,r*.5);if(big){fxRing(p.clone().addScaledVector(up,.3),up,r*4,0xffffff,.55,.6);dust(p,r*1.6,6)}}if(t.kind!=='rival')damageArea(p,r*1.25,t.dmg);knockProps(p,r*2,10+r*3,dir);
 sparks(p,20+r*10,12+r*2.5);starFlash(p,r*2.6,0xffc48a,.22);dust(p,r*1.1,2+Math.floor(r/2));fxRing(p,up,r*2.2,0xffd9b8,.45,.5);fxSphere(p,r*1.2,0xffb36b,.25,.45);
 const d=p.distanceTo(P.pos);impactFrame(p,big&&d<120?1:0);gs.hitstop=Math.max(gs.hitstop,big?.1:.04);gs.shake=Math.max(gs.shake,clamp(1-d/90,0,1)*(.25+r*.07)*(t.kind==='enemy'?.3:1));sfx(big?'heavy':'boom',p)}
// ---------- enemy ragdolls: launched by a dashing charged punch, they tumble through buildings and plough the ground
gs.rags=[];
function ragdollEnemy(e,dir,at,quiet){const up=e.pos.clone().normalize(),rv=e.type==='rival',tk=e.type==='tank';
 if(e.laser){gs.world.remove(e.laser);e.laser=null}if(e.b)e.b.sniper=null;if(rv){if(e.ball){gs.world.remove(e.ball);e.ball=null}if(e.orbB){gs.world.remove(e.orbB);e.orbB=null}if(e.beam)e.beam.fade=0;e.st='rag';e.hp-=140;e.flash=.25}
 e.thrown=true;e.grabbed=false;if(!rv)unflash(e);const sp=rv?85:tk?62:78;dir=dir.clone().addScaledVector(up,-dir.dot(up)).normalize();
 e.rg={vel:dir.clone().multiplyScalar(sp).addScaledVector(up,rv?18:tk?12:16),ax:new V3(rnd(-1,1),rnd(-.3,.3),rnd(-1,1)).normalize(),ang:0,t:0,free:9,skid:false,d:0,hd:dir.clone()};gs.rags.push(e);if(!rv&&Math.random()<.55)gore(e,at||null,dir,1);
 const c=(at||e.pos).clone();if(!quiet||rv)impactFrame(c,1);gs.hitstop=Math.max(gs.hitstop,rv?.18:quiet?.06:.12);gs.shake=Math.max(gs.shake,rv?1:.6);starFlash(c,rv?14:8,0xffffff,.24);sparks(c,rv?90:40,24,null,dir);fxRing(c,dir,rv?9:5,0xffffff,.4,.6);sfx('heavy',c);
 if(rv)toast('Launched!','')}
function ragShock(p,big){const up=p.clone().normalize();fxRing(p.clone().addScaledVector(up,.3),up,big?10:7,0xffffff,.45,.6);fxSphere(p,big?4:2.6,0xffb36b,.3,.5);sparks(p,big?40:24,16);dust(p,big?4:2.6,3);knockProps(p,big?9:6,20);
 for(const o of gs.enemies)if(!o.ko&&!o.thrown&&!o.held&&o.type!=='rival'&&capDist(o,p)<(big?7:5))damageEnemy(o,150,o.pos.clone().sub(p).normalize());
 for(const c of gs.cars)if(!c.dead&&!c.fly&&c.g.position.distanceTo(p)<(big?8:5))launchCar(c,c.g.position.clone().sub(p).normalize());sfx('boom',p,.7)}
function updRags(dt){for(const e of gs.rags){const g=e.rg,m=e.m,s=e.d.s,rv=e.type==='rival',tk=e.type==='tank';g.t+=dt;g.free+=dt;let up=e.pos.clone().normalize();
  g.vel.addScaledVector(up,-(G+62)*dt);if(!g.skid)g.ang+=dt*(7+g.vel.length()*.08);
  e.pos.addScaledVector(g.vel,dt);up=e.pos.clone().normalize();const sp=g.vel.length(),d=g.vel.clone().divideScalar(sp||1),c=e.pos.clone().addScaledVector(up,s*.9);
  const n=carveAll(c,rv?3.4:tk?2.6:1.5,.7,d,1.5)+carvePieces(c,rv?3.6:tk?2.8:1.8,2);knockProps(c,rv?6:3.5,20,d);
  for(const k of gs.cars)if(!k.dead&&!k.fly&&!k.held&&k.g.position.distanceTo(c)<(rv?4:2.5))launchCar(k,d);
  for(const o of gs.enemies)if(o!==e&&!o.ko&&!o.thrown&&!o.held&&o.type!=='rival'&&capDist(o,c)<(rv?3:1.6))damageEnemy(o,200,d);
  if(n){g.vel.multiplyScalar(Math.exp(-1.6*dt));if(g.free>.18){g.vel.multiplyScalar(.8);if(rv)impactFrame(c,1);gs.hitstop=Math.max(gs.hitstop,rv?.07:.04);starFlash(c,rv?7:4,0xffffff,.15);sparks(c,rv?34:16,18,null,d);dust(c,rv?3:2,2);if(rv)gs.shake=Math.max(gs.shake,.5);sfx('hit',c,.9);if(rv){e.hp-=100;e.flash=.15}if(g.shock)ragShock(c,tk)}g.free=0}
  const gr=GR(e.pos);if(e.pos.length()<=gr){e.pos.setLength(gr);const vr=g.vel.dot(up);if(vr<0)g.vel.addScaledVector(up,-vr);
   if(!g.skid){g.skid=true;g.d=0;crater(e.pos.clone(),rv?5.5:tk?3.6:2.4,rv?2.4:tk?1.6:1.1);if(rv)impactFrame(c,1);gs.hitstop=Math.max(gs.hitstop,rv?.09:.05);gs.shake=Math.max(gs.shake,rv?.8:.04);
    burst(e.pos.clone().addScaledVector(up,.3),0x6f6888,rv?18:9,.6,10);dust(e.pos.clone(),rv?4:2.5,rv?4:2);fxRing(e.pos.clone().addScaledVector(up,.2),up,rv?9:5,0xffffff,.35,.5);sfx('heavy',e.pos,.8);if(rv){e.hp-=120;e.flash=.15}if(g.shock)ragShock(e.pos.clone(),tk)}
   const tv=g.vel.clone().addScaledVector(up,-g.vel.dot(up)),ts=tv.length(),ns=Math.max(0,ts-dt*(24+ts*.4));if(ts>.01)g.vel.copy(tv).multiplyScalar(ns/ts);
   g.d+=ts*dt;if(Math.random()<.7)dust(e.pos.clone().addScaledVector(up,.2),1+ts*.03,1);if(Math.random()<.4)chunk(e.pos.clone().addScaledVector(up,.4),d.clone().multiplyScalar(-rnd(2,5)).addScaledVector(up,rnd(4,9)),rnd(.2,.5),pick([0x6f5f58,0x5a4a68]));
   if((rv||tk)&&g.d>4&&ts>8){g.d=0;crater(e.pos.clone(),rv?3:2.2,rv?1.4:1)}}
  // pose: tumbling in the air, flat on the back while dragged
  m.root.position.copy(e.pos);const hd=g.hd.clone().addScaledVector(up,-g.hd.dot(up)).normalize();orient(m.root,up,hd.lengthSq()>.5?hd:perp(up));
  if(g.skid){m.root.rotateX(1.45);m.root.position.addScaledVector(up,.35*s)}
  else{m.root.quaternion.multiply(_qr.setFromAxisAngle(g.ax,g.ang));const cc=_rgY.set(0,1,0).applyQuaternion(m.root.quaternion);m.root.position.addScaledVector(up,s).addScaledVector(cc,-s)}
  if(rv&&e.hp<=0){g.done=1;bossDie(e);continue}
  if((g.skid&&sp<6)||g.t>6){g.done=1;e.rg=null;e.thrown=false;
   if(rv){e.st='stun';e.t=0;e.vel.set(0,0,0)}
   else{e.dead=true;if(m.head&&!e.gibbed)gore(e,e.pos.clone(),g.hd,2);gs.world.remove(m.root);maybeHeal(e.pos.clone());burst(e.pos.clone().setLength(Math.max(R+.5,e.pos.length())),e.d.armor,tk?16:7,tk?.6:.35,7);if(tk){burst(e.pos.clone(),0xff8a3c,10,.6,10);sfx('boom',e.pos)}}}}
 gs.rags=gs.rags.filter(e=>!e.rg||!e.rg.done);gs.rags=gs.rags.filter(e=>e.rg)}
// quick punches chain into a 4-hit combo: jab, cross, uppercut, then a heavy lunging finisher
function punch(hc){ // hc 0 = quick jab, >0 = charged smash (0..1)
 if(gs.state!=='play'||(!hc&&(P.cd>0||P.finT>0)))return;hc=hc||0;
 if(hc>0){P.ccd=3;P.cd=.45;P.punchT=0;P.side=1;P.heavyT=0;P.combo=-1;strike(hc,0);return}
 const c=(P.comboT>0&&P.combo>=0&&P.combo<3)?P.combo+1:0;P.combo=c;P.comboT=.75;P.punchT=0;P.side=c%2;
 lunge(c);if(c<3){P.cd=.24;P.finT=.06;P.finC=c}else{P.cd=.62;P.finT=.1;P.finC=3;P.heavyT=-.1;sfx('whoosh',null,.6)}}
// each combo hit steps into the punch; if an enemy is close in front, the step closes the gap to it
function lunge(c){const up=P.pos.clone().normalize(),f=camDir(),fl=P.fly?f.clone():f.clone().addScaledVector(up,-f.dot(up)).normalize();
 let d=[1.6,1.9,1.3,3.2][c],dir=fl,best=null,bd=7.5;
 for(const e of gs.enemies){if(e.ko||e.dead||e.held||e.thrown||e.type==='jet')continue;const to=e.pos.clone().addScaledVector(e.pos.clone().normalize(),1.1*e.d.s).sub(P.pos.clone().addScaledVector(up,1.1)),l=to.length();
  if(l<bd&&to.dot(fl)/l>.6){bd=l;best=to}}
 if(best){if(!P.fly)best.addScaledVector(up,-best.dot(up));const l=best.length();dir=best.divideScalar(l||1);d=clamp(l-1.7,0,c===3?5:4)}
 P.lgD=dir;P.lgT0=P.lgT=c===3?.18:.13;P.lgV=2*d/P.lgT0} // finisher: short wind-up, then the hit
function strike(hc,c){if(gs.state!=='play')return;const fin=c===3,hk=fin?.55:hc;
 const up=P.pos.clone().normalize(),dir=camDir(),rad=punchRad()*(1+.9*hk)*(c===2?1.1:1),pp=punchPoint(rad).addScaledVector(up,c===2?.7:0),dmg=punchDmg()*(fin?3:c===2?1.3:1)*(1+3*hc);let hit=0;hc=hk;
 if(fin){P.heavyT=0}
 const cells=carveAll(pp,rad,hc?.9:.75,dir,1+hc)+carvePieces(pp,rad+.3,2+hc*3);if(cells)hit++;knockProps(pp,rad+1.2+hc*2,14+hc*12,dir);
 const sup=hc>0&&!fin&&P.dashT>0;
 for(const e of gs.enemies)if(!e.ko&&!e.held&&!e.thrown&&capDist(e,pp)<rad+(sup?1.2:0)){if(e.type==='jet')e.lastHit=pp.clone();if(fin&&e.type!=='rival'&&e.type!=='boss'&&e.type!=='jet'&&e.hp>dmg){e.hp-=dmg*.5;ragdollEnemy(e,dir.clone().addScaledVector(up,.35).normalize(),pp,true);hit++;continue}if(hc>0&&!fin&&e.type==='jet'){jetShatter(e,(sup?P.dashDir.clone().lerp(dir,.5):dir.clone()).normalize(),pp)}else if(sup&&(e.type!=='rival'||e.st==='dazed')){ragdollEnemy(e,P.dashDir.clone().lerp(dir,.5).normalize(),pp,true)}else{damageEnemy(e,dmg,dir,pp);if(sup&&e.type==='rival'&&!e.dead)rivalKnock(e,P.dashDir.clone().lerp(dir,.5).normalize(),pp)}hit++}
 for(const c of gs.cars)if(!c.dead&&c.g.position.distanceTo(pp)<rad+1.4){launchCar(c,dir);hit++}
 const sh=P.pos.clone().addScaledVector(up,1.85).addScaledVector(new V3().crossVectors(P.fwd,up).normalize(),P.side?.55:-.55);
 fxBeam(sh,pp,0xffffff,.22+.2*hc,.12,.35);fxSphere(pp,rad,hit?0xffa05a:0xffd9b0,.16+.1*hc,hit?.32:.14);
 if(hc||items.core)fxRing(pp,up,rad*1.5,0xff8f3f,.35,.7);if(fin){fxRing(pp,dir,rad*2.2,0xffb36b,.3,.55);ragShock(pp,false)}if(c===2&&hit)fxRing(pp,dir,rad*1.2,0xffd166,.2,.4);
 if(cells){dust(pp,2+rad*.5,hc?5:2);for(let i=0;i<5+cells/6;i++)chunk(pp.clone().add(rndDir().multiplyScalar(rad*.5)),dir.clone().multiplyScalar(rnd(10,24)*(1+hc*.6)).addScaledVector(up,rnd(3,10)).add(rndDir().multiplyScalar(5)),rnd(.5,1.3),0xa59e92)}
 if(hit){sparks(pp,18+Math.min(40,cells/3)+hc*30,16+hc*10,null,dir);starFlash(pp,rad*(1.6+hc),hc?0xffc48a:0xffffff,hc?.22:.14);impactFrame(pp,hc?1:0);gs.hitstop=fin?.1:hc?.12:c===2?.07:.055;gs.shake=Math.max(gs.shake,fin?.5:hc?.6:c===2?.3:.22);sfx(hc?'heavy':'hit');if(items.leech)P.hp=Math.min(P.max,P.hp+3*items.leech);burst(pp,0xffffff,3,.15,6)}
 else sfx('whiff');if(fin&&!hit&&waterDepth(pp)>.3)splash(pp,.6)}
function hurt(d){if(gs.state!=='play')return;P.hp-=d;sfx('hurt',null,.6);gs.shake=Math.max(gs.shake,.2);$('hurt').style.opacity=.7;setTimeout(()=>$('hurt').style.opacity=0,110);
 if(P.hp<=0){P.hp=0;gs.state='dying';dieT=0;dieAt=performance.now();gs.HOLD&&gs.HOLD.kind!=='rival'&&dropHeld();if(gs.grab)cancelGrab();abCancel();
  if(!P.rag){const pu=P.pos.clone().normalize();let d=P.vel.clone().addScaledVector(pu,-P.vel.dot(pu));if(d.lengthSq()<1)d=P.fwd.clone().negate();d.normalize();ragdoll(d.multiplyScalar(26).addScaledVector(pu,12))}
  $('death').classList.add('on');sfx('heavy',null,1);return}}
let dieT=0,dieAt=0;
function showDeath(){gs.state='dead';if(document.exitPointerLock)document.exitPointerLock();{
  overlay('Run over',`You razed ${gs.destroyed} buildings and picked up ${Object.values(items).reduce((a,b)=>a+b,0)} items.`,'Try again',false)}}

// ---------- camera: over the right shoulder, pulled in when a wall is behind
function updCamera(dt){
 const up=P.pos.clone().normalize(),r=new V3().crossVectors(P.fwd,up).normalize(),dir=P.fwd.clone().applyAxisAngle(r,gs.pitch);
 const head=P.pos.clone().addScaledVector(up,2.5),sh=head.clone().addScaledVector(r,1.7);
 if(!P.rag&&solidAt(sh))sh.copy(head);
 const maxD=(P.fly?(P.dashT>0?13:12):10.5)+(P.ab?6*Math.min(1,P.ab.t/1.2):0)+(gs.PB&&gs.PB.fade<0?5:0);let want=maxD;for(let t=.5;t<=maxD;t+=.5){_v.copy(sh).addScaledVector(dir,-t);if(_v.length()<Math.max(GR(_v),waterR(_v))+.5||(!P.rag&&solidAt(_v))){want=Math.max(P.rag?3:.9,t-.7);break}}
 gs.camDist=gs.snapCam?want:damp(gs.camDist,want,want<gs.camDist?(P.rag?6:30):(P.ab||gs.PB?2.5:5),dt);
 const cpos=sh.clone().addScaledVector(dir,-gs.camDist);
 if(gs.snapCam){camera.position.copy(cpos);gs.snapCam=false}else camera.position.lerp(cpos,1-Math.exp(-Math.max(P.dashT>0?7:22,P.vel.length()/4)*dt));
 const fovT=70+(P.fly?5:0)+(P.dashT>0?(P.fly?28:13):0);camera.fov=damp(camera.fov,fovT,P.dashT>0?14:4,dt);camera.near=.45+3.5*spaceAlt();postU.near.value=camera.near;camera.updateProjectionMatrix();
 if(gs.shake>0){camera.position.add(rndDir().multiplyScalar(gs.shake*.5));gs.shake=Math.max(0,gs.shake-dt)}
 camera.up.copy(up);camera.lookAt(sh.addScaledVector(dir,16));
 sun.position.copy(P.pos).addScaledVector(up,120).addScaledVector(r,70).addScaledVector(P.fwd,-30);sun.target.position.copy(P.pos);sun.target.updateMatrixWorld();
 if(P.intro&&P.intro.to){const I=P.intro,to=I.to,u=P.pos.clone().normalize(),sd=new V3().crossVectors(to,u).normalize(),k=clamp((I.t-.2)/.6,0,1);
  const cp2=P.pos.clone().addScaledVector(to,-(2+1*k)).addScaledVector(u,.5+.3*k).addScaledVector(sd,3.2);camera.position.copy(cp2);const tf=to.clone().addScaledVector(u,-to.dot(u));camera.up.copy(tf.lengthSq()>.01?tf.normalize().lerp(u,.25):P.fwd).normalize();camera.lookAt(P.pos.clone().addScaledVector(to,3+9*k));
  camera.fov=66+10*k;camera.updateProjectionMatrix();gs.snapCam=true}
 if(gs.menuK>0){if(gs.state!=='start')gs.snapCam=true;menuCam(P.intro?camera.fov:fovT)}
 if(gs.spec){camera.position.copy(gs.spec.p);camera.up.copy(gs.spec.u||gs.spec.p).normalize();camera.lookAt(gs.spec.t)}}

const spaceAlt=()=>{const a=clamp((camera.position.length()-R-70)/170,0,1);return a*a*(3-2*a)};
// ---------- title screen: the hero hovers in space, gazing at the planet
gs.menuK=1;const ORIG=new V3(),_mo=new THREE.PerspectiveCamera(),MENU={dist:560,off:128,yaw:0,hx:3.1,hy:-2.1,hz:9,cu:new V3(0,1,0),hf:new V3(),rt:new V3(),ax:.38,az:-.35,tw:1.62,ae:1.75,lx:.16,ly:.64,lz:-.4,turn:1.9};
function menuView(){const D=new V3(.42,.6,.68).normalize().applyAxisAngle(YAX,MENU.yaw+gs.T*.012),toP=D.clone().negate(),right=new V3().crossVectors(toP,YAX).normalize(),cu=new V3().crossVectors(right,toP).normalize();
 const cam=D.clone().multiplyScalar(MENU.dist),look=right.clone().multiplyScalar(-MENU.off),hp=cam.clone().addScaledVector(toP,MENU.hz).addScaledVector(right,MENU.hx).addScaledVector(cu,MENU.hy+Math.sin(gs.T*1.3)*.18);
 const hf=ORIG.clone().sub(hp);hf.addScaledVector(cu,-hf.dot(cu)).normalize().applyAxisAngle(cu,MENU.turn);return{cam,look,cu,right,toP,hp,hf,D}}
function menuPose(){const v=menuView();MENU.cu.copy(v.cu);const dv=v.hp.clone().sub(hero.root.position);if(gs.capeReady&&dv.length()<5)for(let i=0;i<cp.length;i++){cp[i].add(dv);co[i].add(dv)}hero.root.position.copy(v.hp);MENU.hf.copy(v.hf);MENU.rt.copy(v.right);orient(hero.root,v.cu,v.hf);hero.root.rotateY(Math.sin(gs.T*.33)*.14);hero.root.rotateX(-.1+Math.sin(gs.T*.5)*.06);hero.root.rotateZ(Math.sin(gs.T*.7)*.06);
 sun.position.copy(v.D).addScaledVector(v.right,-1.1).addScaledVector(v.cu,.5).normalize().multiplyScalar(900);sun.target.position.set(0,0,0);sun.target.updateMatrixWorld()}
function menuCam(gameFov){const v=menuView(),e=gs.menuK*gs.menuK*(3-2*gs.menuK);
 _mo.position.copy(v.cam);_mo.up.copy(v.cu);_mo.lookAt(v.look);
 if(e>=.999){camera.position.copy(v.cam);camera.quaternion.copy(_mo.quaternion);camera.fov=48}
 else{const gp=camera.position.clone(),gl=gp.clone().add(camera.getWorldDirection(_v).multiplyScalar(16)),gu=camera.up.clone(),pp=P.pos.clone();
  const dir=gp.clone().normalize(),qq=new Q4().setFromUnitVectors(dir,v.D),qa=new Q4().slerp(qq,e),r=gp.length()+(v.cam.length()-gp.length())*Math.pow(e,1.4);
  camera.position.copy(dir.applyQuaternion(qa).multiplyScalar(r));
  const look=e>.5?pp.lerp(v.look,(e-.5)*2):gl.lerp(pp,e*2);camera.up.copy(gu.lerp(v.cu,e).normalize());camera.lookAt(look);camera.fov=gameFov+(48-gameFov)*e}
 camera.near=Math.max(camera.near,.45+3.55*e);postU.near.value=camera.near;camera.updateProjectionMatrix()}

// ---------- enemies
const EN={
 soldier:{s:1.15,hp:20,spd:5.5,r:.5,h:2.25,body:0x2c3140,armor:0xff7a2e,visor:0x9dffcf,wide:1,gun:.8},
 tank:{s:1.5,hp:260,spd:2.6,r:.65,h:2.3,body:0x34343e,armor:0x8a6f4f,visor:0xff9a44,wide:1.4,gun:0},
 sniper:{s:1.15,hp:20,spd:0,r:.5,h:2.25,body:0x24242f,armor:0xd8344f,visor:0xff3355,wide:.9,gun:1.5},
 armor:{s:1,hp:420,spd:3.2,r:1.9,h:2.0,body:0x2c2a26,armor:0x8a7a4a,visor:0xff3355,wide:1,gun:0},
 jet:{s:1,hp:120,spd:0,r:4.4,h:.8,body:0x4a5568,armor:0x8a94a6,visor:0x9ff7ff,wide:1,gun:0},
 boss:{s:3.4,hp:1800,spd:3,r:.75,h:2.3,body:0x241c2c,armor:0x564861,visor:0xff3355,wide:1.45,gun:0},
 rival:{s:1.8,hp:2600,spd:0,r:.6,h:2.3,body:0x2a1238,armor:0x8a1a3a,visor:0xff3355,wide:1,gun:0}};
function makeHumanoid(d,type){
 const root=new THREE.Group(),armorM=TOON({color:d.armor,flatShading:true,roughness:.6}),bodyM=cmat(d.body),visM=new THREE.MeshBasicMaterial({color:d.visor});
 const add=(m,sx,sy,sz,x,y,z,par)=>{const me=new THREE.Mesh(BOXG,m);me.scale.set(sx,sy,sz);me.position.set(x,y,z);par.add(me);return me};
 const hips=new THREE.Group();hips.position.y=.9;root.add(hips);
 const legs=[-1,1].map(s=>{const th=new THREE.Group();th.position.x=s*.2*d.wide;hips.add(th);add(bodyM,.26,.48,.28,0,-.24,0,th);
  const kn=new THREE.Group();kn.position.y=-.48;th.add(kn);add(armorM,.28,.44,.32,0,-.22,0,kn);add(cmat(0x1a1a1a),.3,.12,.42,0,-.42,-.05,kn);return{th,kn}});
 const torso=new THREE.Group();hips.add(torso);
 add(armorM,.72*d.wide,.75,.44,0,.45,0,torso);add(bodyM,.5*d.wide,.22,.36,0,.02,0,torso);
 const head=new THREE.Group();head.position.y=1.03;torso.add(head);add(armorM,.36,.36,.38,0,0,0,head);add(visM,.3,.1,.05,0,.02,-.2,head);
 if(type==='tank'||type==='boss')for(const s of[-1,1])add(armorM,.42,.26,.52,s*.5*d.wide,.82,0,torso);
 const arms=[];for(const s of[-1,1]){const sh=new THREE.Group();sh.position.set(s*.45*d.wide,.74,0);torso.add(sh);arms.push(sh);add(bodyM,.2,.42,.2,0,-.2,0,sh);
  const el=new THREE.Group();el.position.y=-.42;sh.add(el);add(armorM,.2,.38,.22,0,-.18,0,el);
  sh.rotation.x=type==='boss'?.4:1.3;sh.rotation.y=type==='boss'?0:-s*.45;el.rotation.x=.25}
 const muzzles=[],gm=cmat(0x1e1e24);
 const gun=(x,y,len,w)=>{const g=new THREE.Group();g.position.set(x,y,-.3);torso.add(g);add(gm,w,w*1.2,len,0,0,-len/2,g);const mz=new THREE.Object3D();mz.position.z=-len;g.add(mz);muzzles.push(mz)};
 if(type==='soldier'||type==='sniper')gun(.12,.62,d.gun,.1);
 if(type==='tank')gun(.5*d.wide,1.0,1.2,.28);
 if(type==='boss'){gun(-.55*d.wide,1.05,1.1,.3);gun(.55*d.wide,1.05,1.1,.3)}
 inkHulls(root,0x120a18,1.14);root.scale.setScalar(d.s);return{root,hips,torso,head,arms,legs,muzzles,armorM}}
function makeTankModel(){const root=new THREE.Group(),hull=TOON({color:0x8f7f4c}),dark=mat(0x2c2a26),tur=mat(0x9f8e58),red=mat(0xd8344f),part=rigPart(root);
 const body=new THREE.Group();root.add(body);
 part(FBOX,hull,3.0,.9,4.4,0,1.0,0,body);part(FWEDGE,hull,2.9,.6,.9,0,1.05,-2.45,body,Math.PI/2,0,0);part(FBOX,red,3.06,.18,4.46,0,1.15,0,body,0,0,0,1);
 for(const x of[-1.55,1.55]){part(FBOX,dark,.8,.95,4.7,x,.55,0,body);for(let z=-1.8;z<=1.8;z+=.9)part(FCYL6,mat(0x45413a),.62,.86,.62,x,.5,z,body,0,0,Math.PI/2,1)}
 const turret=new THREE.Group();turret.position.set(0,1.5,.3);body.add(turret);part(FCYL6,tur,2.0,.7,2.2,0,.35,0,turret);part(FBOX,tur,1.4,.55,1.2,0,.4,.9,turret);
 const barrel=new THREE.Group();barrel.position.set(0,.4,-1);turret.add(barrel);part(FCYL6,dark,.26,3.2,.26,0,0,-1.6,barrel,Math.PI/2,0,0);part(FCYL6,dark,.4,.5,.4,0,0,-3.1,barrel,Math.PI/2,0,0);
 const mz=new THREE.Object3D();mz.position.z=-3.4;barrel.add(mz);
 const beacon=new THREE.Mesh(SPH,new THREE.MeshBasicMaterial({color:0xff2020,toneMapped:false}));beacon.scale.setScalar(.22);beacon.position.set(.6,.85,.6);turret.add(beacon);beacon.visible=false;
 inkHulls(root,0x120a18,1.06);const dum=()=>new THREE.Object3D(),hips=new THREE.Group(),torso=new THREE.Group();root.add(hips);hips.add(torso);
 return{root,hips,torso,legs:[{th:dum(),kn:dum()},{th:dum(),kn:dum()}],muzzles:[mz],armorM:hull,turret,barrel,beacon}}
function makeJetModel(){const root=new THREE.Group(),body=TOON({color:0x56607a}),dark=mat(0x2a3040),red=mat(0xff5a3c),part=rigPart(root),gl=new THREE.MeshBasicMaterial({color:0x9ff7ff});
 const f=new THREE.Group();root.add(f);
 part(FCYL6,body,.9,4.4,.9,0,0,0,f,Math.PI/2,0,0);part(FCONE,body,.9,1.8,.9,0,0,-3.1,f,-Math.PI/2,0,0);part(FCYL6,dark,.75,.5,.75,0,0,2.4,f,Math.PI/2,0,0);
 part(FICO,gl,.38,.3,.9,0,.42,-1.3,f);
 for(const sx of[-1,1]){part(FWEDGE,body,3.2,.12,2.2,sx*1.9,0,.5,f,0,0,0).rotation.set(0,sx*.35,0);part(FBOX,red,.6,.13,1.4,sx*3.2,0,.9,f,0,sx*.35,0,1);part(FBOX,body,1.4,.1,.9,sx*.9,0,2.1,f)}
 part(FBOX,body,.12,1.3,1.1,0,.7,2,f,-.35,0,0);part(FBOX,red,.14,.4,.5,0,1.1,2.2,f,-.35,0,0,1);
 const flame=new THREE.Mesh(new THREE.ConeGeometry(.35,1.6,8),fxMat(0xffa040,.8));flame.rotation.x=Math.PI/2;flame.position.z=3.4;f.add(flame);
 for(const sx of[-1,1]){const nl=new THREE.Mesh(SPH,fxMat(sx<0?0xff4a4a:0x5aff8a,.95));nl.scale.setScalar(.32);nl.position.set(sx*3.75,0,1.1);f.add(nl)}
 inkHulls(root,0x120a18,1.08);root.scale.setScalar(1.8);const dum=()=>new THREE.Object3D(),hips=new THREE.Group(),torso=new THREE.Group();root.add(hips);hips.add(torso);
 return{root,hips,torso,legs:[{th:dum(),kn:dum()},{th:dum(),kn:dum()}],muzzles:[dum()],armorM:body,flame}}
function spawnJet(){const pu=P.pos.clone().normalize(),ax=perp(pu).applyAxisAngle(pu,rnd(0,6.28)),u=pu.clone().applyAxisAngle(ax,rnd(1.6,2.4)),p=u.multiplyScalar(R+rnd(70,90));
 const e=spawnEnemy('jet',p);e.dir=perp(p.clone().normalize());e.js='return';e.jt=rnd(4,7);e.spd=62;e.bank=0;e.mis=0;return e}
function updJet(e,dt){const up=e.pos.clone().normalize(),m=e.m,alt=e.pos.length()-R,pu=P.pos.clone().normalize(),chest=P.pos.clone().addScaledVector(pu,1.1),to=chest.clone().sub(e.pos),dist=to.length();
 const pAir=P.pos.length()-GR(P.pos)>10&&gs.state==='play';e.jt-=dt;let want,maxR;if(!e.hd)e.hd=e.dir.clone().addScaledVector(up,-e.dir.dot(up)).normalize();const flat=v=>{const w=v.clone().addScaledVector(up,-v.dot(up));return w.lengthSq()<1e-6?e.hd.clone():w.normalize()};
 if(e.js==='attack'){if(!pAir&&e.jt>1)e.jt=1;
  const lead=to.clone().addScaledVector(P.vel,clamp(dist/110,0,1.2));want=lead.normalize();if(dist>150){const tg=to.clone().addScaledVector(up,-to.dot(up));want=tg.normalize()}
  maxR=.55;const face=e.hd.dot(flat(want));if(dist<150&&face>.7)gs.JETW=Math.max(gs.JETW,1);
  if(pAir&&dist<120&&face>.95&&e.mis<2&&(e.mt=(e.mt||0)-dt)<=0){fireMissile(e);e.mis++;e.mt=.45}
  // overshoot: once it has passed the player (or run out of time) it extends straight, then pulls a wide climbing turn
  if(dist<30||(e.mis>=2&&dist<70)||e.jt<0||(face<-.2&&dist<90)){e.js='extend';e.jt=rnd(1.2,1.8)}}
 else if(e.js==='extend'){want=e.hd.clone();maxR=.12;
  if(e.jt<0){e.js='break';e.jt=rnd(3.5,4.5);e.bs=Math.random()<.5?1:-1}}
 else if(e.js==='break'){want=e.hd.clone().applyAxisAngle(up,e.bs*.9);maxR=.5;
  if(e.jt<0){e.js='return';e.jt=rnd(6,9);e.mis=0;e.rt=pu.clone().negate().applyAxisAngle(perp(pu),rnd(-.6,.6)).multiplyScalar(R+80)}}
 else{ // cruise the long way round the planet to "reload", then line up another run
  const goal=e.rt||pu.clone().negate().multiplyScalar(R+80);const tg=goal.clone().sub(e.pos);want=tg.addScaledVector(up,-tg.dot(up)).normalize();if(want.lengthSq()<.5)want=e.dir.clone();maxR=.4;
  if(e.jt<0&&pAir){e.js='attack';e.jt=rnd(9,12);e.mis=0;e.rt=null;sfx('whoosh',e.pos,.8)}}
 const ta=e.js==='attack'?(dist>150?Math.max(50,P.pos.length()-R+25):Math.max(P.pos.length()-R+6,22)):e.js==='return'?80:e.js==='extend'?Math.min(alt+12,55):65;const wt=flat(want),ang=Math.acos(clamp(e.hd.dot(wt),-1,1)),sg=Math.sign(new V3().crossVectors(e.hd,wt).dot(up))||1;
 const tgtR=sg*Math.min(maxR,ang*1.1);e.tr=e.tr||0;e.tr+=clamp(tgtR-e.tr,-.7*dt,.7*dt); // turn rate eases in and out
 e.hd.applyAxisAngle(up,e.tr*dt).normalize();e.pitch=damp(e.pitch||0,clamp((ta-alt)*.012,-.3,.3),1.2,dt);
 e.dir.copy(e.hd).multiplyScalar(Math.cos(e.pitch)).addScaledVector(up,Math.sin(e.pitch)).normalize();e.bank=damp(e.bank,clamp(-e.tr*2.4,-1.25,1.25),2,dt);
 const spd=e.js==='attack'?40:e.js==='extend'||e.js==='break'?44:42;e.pos.addScaledVector(e.dir,spd*dt);if(e.pos.length()<GR(e.pos)+14)e.pos.setLength(GR(e.pos)+14);
 const nu=e.pos.clone().normalize();{const qq=new Q4().setFromUnitVectors(up,nu);e.hd.applyQuaternion(qq);e.hd.addScaledVector(nu,-e.hd.dot(nu)).normalize();e.dir.applyQuaternion(qq).normalize()} // follow the curve of the planet
 const fw=e.dir.clone();const yz=nu.clone().addScaledVector(fw,-nu.dot(fw)).normalize();_m.lookAt(new V3(),fw,yz);m.root.quaternion.setFromRotationMatrix(_m);m.root.rotateZ(e.bank);m.root.position.copy(e.pos);
 m.flame.scale.set(1,1+.3*Math.sin(gs.T*40)+(spd>42?.6:0),1);
 if(!e.trail)e.trail=makeTrail(e);
 e.flash-=dt;m.armorM.emissive.setScalar(e.flash>0?.6:0);
 e.cs=spd;if(e.hp<=0)jetShatter(e,e.dir.clone(),e.lastHit||null)}
// contrails: a tapering ribbon behind each jet so you can read its path and predict where it is heading
const TRAILS=[],TRN=60;
function makeTrail(e){const g=new THREE.BufferGeometry(),pos=new Float32Array(TRN*2*3),idx=[];for(let i=0;i<TRN-1;i++){const a=i*2;idx.push(a,a+1,a+2,a+1,a+3,a+2)}
 g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setIndex(idx);const mt=new THREE.MeshBasicMaterial({color:0xdfe7f2,side:THREE.DoubleSide});
 const mesh=new THREE.Mesh(g,mt);mesh.frustumCulled=false;gs.world.add(mesh);const t={e,mesh,pts:[],acc:0,fade:1};for(let i=0;i<TRN;i++)t.pts.push(e.pos.clone());TRAILS.push(t);return t}
let JA=null;
function updJetAudio(){const a=AC;if(!a||!AU)return;let best=null,bd=1e9;
 for(const e of gs.enemies)if(e.type==='jet'&&!e.dead&&!e.held&&!e.thrown){const d=e.pos.distanceTo(P.pos);if(d<bd){bd=d;best=e}}
 try{if(!JA){const g=a.createGain();g.gain.value=0;const pan=a.createStereoPanner?a.createStereoPanner():null;
   const s1=a.createBufferSource();s1.buffer=AU.pink;s1.loop=true;const bp=a.createBiquadFilter();bp.type='bandpass';bp.Q.value=.9;bp.frequency.value=700;
   const s2=a.createBufferSource();s2.buffer=AU.brown;s2.loop=true;const lp=a.createBiquadFilter();lp.type='lowpass';lp.frequency.value=260;lp.Q.value=2;
   const o=a.createOscillator();o.setPeriodicWave(AU.W.grit);o.frequency.value=72;const ol=a.createBiquadFilter();ol.type='lowpass';ol.frequency.value=380;const og=a.createGain();og.gain.value=.25;
   const b2=a.createGain();b2.gain.value=1.4;s1.connect(bp);bp.connect(g);s2.connect(lp);lp.connect(b2);b2.connect(g);o.connect(ol);ol.connect(og);og.connect(g);
   if(pan){g.connect(pan);pan.connect(AU.master)}else g.connect(AU.master);const sw=a.createGain();sw.gain.value=.15;g.connect(sw);sw.connect(AU.rv);
   s1.start();s2.start();o.start();JA={g,pan,bp,lp,o}}
  const t=a.currentTime;let vol=0,f=1,pn=0;
  if(best&&!gs.muted&&gs.state==='play'){vol=Math.pow(clamp(1-bd/170,0,1),2)*.6;const to=P.pos.clone().sub(best.pos).divideScalar(bd||1);f=clamp(1+best.dir.dot(to)*(best.cs||40)/170,.75,1.3);
   pn=clamp(best.pos.clone().sub(P.pos).normalize().dot(new V3(1,0,0).applyQuaternion(camera.quaternion)),-1,1)*.75}
  JA.g.gain.setTargetAtTime(vol,t,.12);JA.bp.frequency.setTargetAtTime(700*f,t,.1);JA.lp.frequency.setTargetAtTime(260*f,t,.1);JA.o.frequency.setTargetAtTime(72*f,t,.1);if(JA.pan)JA.pan.pan.setTargetAtTime(pn,t,.1)}catch(err){}}
function updTrails(dt){for(let i=TRAILS.length-1;i>=0;i--){const t=TRAILS[i],e=t.e,live=!e.dead&&!e.held&&!e.thrown&&gs.enemies.includes(e);
  t.acc+=dt;if(t.acc>.05){t.acc=0;t.pts.pop();t.pts.unshift(live?e.pos.clone().addScaledVector(e.dir,-6.5):t.pts[0].clone())}
  if(live)t.pts[0].copy(e.pos).addScaledVector(e.dir,-6.5);else{t.fade-=dt*.6;if(t.fade<=0){gs.world.remove(t.mesh);t.mesh.geometry.dispose();TRAILS.splice(i,1);continue}}
  const a=t.mesh.geometry.attributes.position.array,cam=camera.position;
  for(let j=0;j<TRN;j++){const p=t.pts[j],nx=t.pts[Math.min(j+1,TRN-1)],pv=t.pts[Math.max(j-1,0)],d=nx.clone().sub(pv);const vw=p.clone().sub(cam);let sd=new V3().crossVectors(d,vw);if(sd.lengthSq()<1e-6)sd.copy(p).normalize();sd.normalize();
   const w=.75*Math.pow(1-j/TRN,1.3)*t.fade;a[j*6]=p.x+sd.x*w;a[j*6+1]=p.y+sd.y*w;a[j*6+2]=p.z+sd.z*w;a[j*6+3]=p.x-sd.x*w;a[j*6+4]=p.y-sd.y*w;a[j*6+5]=p.z-sd.z*w}
  t.mesh.geometry.attributes.position.needsUpdate=true}}
gs.JETW=0;gs.MISW=0;gs.jetT=70;
// fire: layered fireball, embers rising, dark smoke
function fireBlast(p,k,air){const up=p.clone().normalize();fxSphere(p,6*k,0xff7a2e,.55,.6);fxSphere(p,3.5*k,0xffd166,.35,.75);fxSphere(p.clone().addScaledVector(up,1.5*k),4.5*k,0xff5a1f,.7,.45);
 for(let i=0;i<Math.round(26*k);i++)sparkV(p.clone().add(rndDir().multiplyScalar(rnd(0,3*k))),rndDir().multiplyScalar(rnd(4,12)*k).addScaledVector(up,rnd(4,10)),pick([0xff7a2e,0xffd166,0xff5a1f,0xffa040]),rnd(.4,.8));
 if(!air){dust(p,4*k,6,0x3a3236);dust(p.clone().addScaledVector(up,2*k),3*k,4,0x4a4246)}sfx('boom',p)}
const JETPTS=(()=>{const a=[],c=[],B=0x56607a,Rd=0xff5a3c;const add=(x,y,z,col)=>{a.push(new V3(x,y,z));c.push(col)};for(let z=-6;z<=5;z++)for(let y=0;y<=1;y++)add(0,y,z,z<-4?0x6a7490:B);add(0,2,-3,0x9ff7ff);add(0,2,-2,0x9ff7ff);for(let x=1;x<=6;x++)for(let z=-1;z<=3-Math.floor(x/2);z++){add(x,0,z,x===6?Rd:B);add(-x,0,z,x===6?Rd:B)}for(let y=2;y<=4;y++)for(let z=4;z<=5;z++)add(0,y,z,y===4?Rd:B);for(const x of[1,2,-1,-2])add(x,0,5,B);return{a,c}})();
// a destroyed jet: mid-air fireball, the airframe breaks up around where it was hit (small bits near the hit,
// bigger sections further away), and every burning section that reaches the ground explodes and leaves a crater
function jetShatter(e,dir,hitP){if(e.dead)return;e.dead=true;gs.world.remove(e.m.root);const p=e.pos.clone(),q=e.m.root.quaternion.clone(),inv=q.clone().invert(),up=p.clone().normalize();
 const v=e.dir.clone().multiplyScalar((e.cs||40)*.75).addScaledVector(dir,14),pts=JETPTS.a,cols=JETPTS.c,n=pts.length;
 const li=(hitP||p.clone().addScaledVector(dir,-2)).clone().sub(p).applyQuaternion(inv);let ic=pts[0],bd=1e9;for(const x of pts){const d=x.distanceToSquared(li);if(d<bd){bd=d;ic=x}}
 const keep=[],near=[],far=[];pts.forEach((x,i)=>{const d=x.distanceTo(ic);if(d<1.6){chunk(x.clone().applyQuaternion(q).add(p),rndDir().multiplyScalar(rnd(8,16)).add(v),rnd(.25,.55),cols[i])}else{keep.push(i);(d<4?near:far).push(i)}});
 const seeds=[];for(let j=0;j<2&&near.length;j++)seeds.push(pts[pick(near)]);for(let j=0;j<3&&far.length;j++)seeds.push(pts[pick(far)]);if(!seeds.length)seeds.push(ic);
 const gr=seeds.map(()=>[]);for(const i of keep){let b=0,bb=1e9;seeds.forEach((sd,j)=>{const d=pts[i].distanceToSquared(sd);if(d<bb){bb=d;b=j}});gr[b].push(i)}
 const cW=ic.clone().applyQuaternion(q).add(p);
 for(const g of gr){if(g.length<3){for(const i of g)chunk(pts[i].clone().applyQuaternion(q).add(p),rndDir().multiplyScalar(7).add(v),rnd(.3,.6),cols[i]);continue}
  const cL=new V3();g.forEach(i=>cL.add(pts[i]));cL.divideScalar(g.length);const gp=cL.clone().applyQuaternion(q).add(p),out=gp.clone().sub(cW);if(out.lengthSq()<1e-3)out.copy(rndDir());out.normalize();
  const f=makeFragPiece(g.map(i=>pts[i].clone().sub(cL)),g.map(i=>cols[i]),gp,q,v.clone().addScaledVector(out,rnd(5,11)*(g.length<10?1.4:1)).addScaledVector(up,rnd(2,6)));
  f.jet=1;f.ft=0;f.av.multiplyScalar(1.6);f.fire=FIRE.clone(true);f.fire.visible=true;gs.world.add(f.fire);f.fk=g.length>=8?1:.6}
 // the mid-air explosion: a rolling fireball that lingers, a flash, a shock of sparks and a smoke cloud
 fireBlast(cW,1.6,true);fxSphere(cW,10,0xff7a2e,1.2,.5);fxSphere(cW,6,0xffb347,.8,.65);fxSphere(cW.clone().addScaledVector(up,2),8,0xff5a1f,1.5,.35);
 dust(cW.clone().addScaledVector(up,3),3,3,0x4a4244);sparks(cW,50,24,[0xffd166,0xff7a2e,0xffe8b0]);
 impactFrame(cW,1);gs.hitstop=Math.max(gs.hitstop,.12);gs.shake=Math.max(gs.shake,clamp(1-p.distanceTo(P.pos)/90,0,1)*.8);fxRing(cW,dir,12,0xffb36b,.45,.5);knockProps(cW,9,20);sfx('boom',cW,1);sfx('rumble',cW,.7);maybeHeal(p.clone().setLength(GR(p)+1.2))}
function jetCrash(pc,wp){if(pc.gone)return;const g=wp.clone().setLength(GR(wp)),sz=pc.left,k=Math.cbrt(sz),r=2+k*1.25;
 crater(g,r,r*.5);fireBlast(g,.5+k*.22);fxSphere(g.clone().addScaledVector(g.clone().normalize(),1.5),r*1.6,0xff7a2e,.9,.5);dust(g,r,4,0x2e2a2c);
 carveAll(g,r*.75,.6,null,1);knockProps(g,r*2,22);damageArea(g,r*1.3,45,{player:10});gs.shake=Math.max(gs.shake,clamp(1-g.distanceTo(P.pos)/70,0,1)*.6);
 if(pc.fire){gs.world.remove(pc.fire);pc.fire=null}pieceShatter(pc);pc.gone=true}
function fireMissile(e){const fw=e.dir.clone(),up=e.pos.clone().normalize(),sd=new V3().crossVectors(fw,up).normalize().multiplyScalar(e.mis%2?1.6:-1.6),p=e.pos.clone().add(sd).addScaledVector(up,-.5);
 const g=new THREE.Group(),b=new THREE.Mesh(FCYL6,mat(0xe8e4f0));b.scale.set(.22,1.3,.22);b.rotation.x=Math.PI/2;const fl=new THREE.Mesh(SPH,fxMat(0xffa040,.8));fl.scale.setScalar(.35);fl.position.z=-.8;g.add(b,fl);g.position.copy(p);gs.world.add(g);
 gs.projs.push({m:g,v:fw.clone().multiplyScalar(52),life:6,kind:'missile',t:0});sfx('whoosh',p,.7)}
function missileBlast(p){const up=p.clone().normalize();carveAll(p,2.4,.6,null,1.4);carvePieces(p,2.6,3);knockProps(p,6,20);const ch=P.pos.clone().addScaledVector(P.pos.clone().normalize(),1.1),d=ch.distanceTo(p);
 if(d<6){hurt(Math.round(20*(1-d/6))+6);const aw=ch.clone().sub(p).normalize();P.vel.addScaledVector(aw,18);P.knockT=Math.max(P.knockT,.3)}
 fxSphere(p,3.2,0xff8a3c,.35,.55);sparks(p,40,18,[0xffd166,0xff8a3c]);dust(p,3,3,0x6a6058);impactFrame(p,p.distanceTo(P.pos)<25?1:0);gs.shake=Math.max(gs.shake,clamp(1-p.distanceTo(P.pos)/60,0,1)*.5);sfx('boom',p,.8)}
function spawnEnemy(type,pos){const d=EN[type],m=type==='rival'?makeRivalModel():type==='armor'?makeTankModel():type==='jet'?makeJetModel():makeHumanoid(d,type);gs.world.add(m.root);
 const e={type,d,m,pos:pos.clone(),vel:new V3(),hp:d.hp,max:d.hp,cd:rnd(1.5,3),bn:0,bt:0,ph:rnd(0,6),flash:0,strafe:Math.random()<.5?1:-1,stT:rnd(1,3),st:4,crush:0,ko:null,dead:false,charge:-rnd(0,1.5),aim:new V3(),laser:null};
 m.root.position.copy(pos);orient(m.root,pos.clone().normalize(),perp(pos.clone().normalize()));gs.enemies.push(e);return e}
function capDist(e,p){const up=_v.copy(e.pos).normalize(),s=e.d.s,a=e.pos.clone().addScaledVector(up,.35*s),b=e.pos.clone().addScaledVector(up,(e.d.h-.3)*s);
 const ab=b.sub(a),t=clamp(p.clone().sub(a).dot(ab)/ab.lengthSq(),0,1);return a.addScaledVector(ab,t).distanceTo(p)-e.d.r*s}
function damageEnemy(e,dmg,dir,at){if(e.held||e.thrown)return;
 if(e.ko||e.dead)return;e.hp-=dmg;e.flash=.12;
 if(e.hp>0){if(dir&&e.type!=='boss')e.vel.addScaledVector(dir,e.type==='tank'?2:8);return}
 if(e.type==='boss'||e.type==='rival'){bossDie(e);return}
 const up=e.pos.clone().normalize();e.ko={t:0,axis:rndDir(),w:rnd(6,12)};unflash(e);
 e.vel.copy(dir||rndDir()).multiplyScalar(e.type==='tank'?8:18).addScaledVector(up,e.type==='tank'?6:9);
 if(e.laser){gs.world.remove(e.laser);e.laser=null}if(e.b)e.b.sniper=null;
 if(e.type!=='armor')gore(e,at,dir,dmg>=120?2:1);
 sparks(e.pos.clone().addScaledVector(up,1.2*e.d.s),12,12,[0x9ff7ff,0xffffff,0xff7ab8],dir);
 maybeHeal(e.pos.clone().addScaledVector(up,1.2));
 if(e.type==='tank'||e.type==='armor'){if(gs.impT>.3)impactFrame(e.pos.clone().addScaledVector(up,2),1);if(e.type==='armor'){fxSphere(e.pos.clone().addScaledVector(up,2),7,0xff8a3c,.45,.6);sparks(e.pos.clone().addScaledVector(up,2),60,22);sfx('boom',e.pos)}burst(e.pos.clone().addScaledVector(up,2),0xff8a3c,10,.6,9);fxSphere(e.pos.clone().addScaledVector(up,2),4,0xff8a3c,.35,.6);if(Math.random()<.4)spawnOrb(e.pos.clone().addScaledVector(up,1.2))}
 else if(Math.random()<.04)spawnOrb(e.pos.clone().addScaledVector(up,1.2))}
// ---------- gore: enemies come apart at the joints (head, arms, legs), bleed, and leave splatter on the ground
const GIBS=[],BLEED=[],SPLATS=[],BLOODC=[0x8a0f1c,0xb3122a,0x6a0a14,0xc41e32];
const SPLG=[0,1,2,3].map(()=>{const sh=new THREE.Shape(),n=11;for(let i=0;i<=n;i++){const a=i/n*Math.PI*2,r=i===n?null:rnd(.55,1.15);if(i===0){sh.moveTo(r,0);sh.f=r}else sh.lineTo(Math.cos(a)*(r||sh.f),Math.sin(a)*(r||sh.f))}return new THREE.ShapeGeometry(sh)});
const SPLM=[0x6e0a16,0x8a0f1c,0x5a0812].map(c=>new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:.92,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
function splat(p,sz){if(waterR(p))return;const g=p.clone().setLength(GR(p));const up=g.clone().normalize();
 const m=new THREE.Mesh(pick(SPLG),pick(SPLM));m.position.copy(g).addScaledVector(up,.05);m.quaternion.setFromUnitVectors(ZAX,up);m.rotateZ(rnd(0,6.3));m.scale.setScalar(sz*rnd(.8,1.2));m.renderOrder=1;gs.world.add(m);
 SPLATS.push(m);if(SPLATS.length>160)gs.world.remove(SPLATS.shift())}
function bloodSpray(p,dir,n,k){for(let i=0;i<n;i++){const v=rndDir().multiplyScalar(rnd(2,7)*k);if(dir)v.addScaledVector(dir,rnd(3,9)*k);v.addScaledVector(p.clone().normalize(),rnd(1,5));drop(p.clone(),v,rnd(.06,.16),pick(BLOODC)).blood=1}}
function gib(o,vel,bleed){const up=o.getWorldPosition(new V3()).normalize();GIBS.push({o,vel,av:rndDir().multiplyScalar(rnd(6,14)),life:8,bleed:bleed||0,rest:false});if(GIBS.length>90){const g=GIBS.shift();gs.world.remove(g.o)}}
function unflash(e){e.flash=0;if(e.m&&e.m.armorM&&e.type!=='rival')e.m.armorM.emissive.setScalar(0)}
function gore(e,at,dir,power){unflash(e);if(!e.m||!e.m.head||e.type==='rival'||e.type==='boss')return;const m=e.m,s=e.d.s,up=e.pos.clone().normalize(),c=e.pos.clone().addScaledVector(up,1.2*s);
 at=at||c;dir=(dir||rndDir()).clone().normalize();const hgt=at.clone().sub(e.pos).dot(up)/s,side=at.clone().sub(c).dot(new V3(1,0,0).applyQuaternion(m.root.quaternion));
 const parts=[];const live=x=>x&&x.parent&&!x.userData.off;
 if(power>=2){parts.push(m.head,...m.arms,...m.legs.map(l=>l.th))}
 else{if(hgt>1.75)parts.push(m.head);else if(hgt>.95)parts.push(m.arms[side>0?1:0]);else parts.push(m.legs[Math.random()<.5?0:1].th);
  if(Math.random()<.45)parts.push(pick([m.head,...m.arms,...m.legs.map(l=>l.th)]))}
 const base=(e.ko?e.vel:e.rg?e.rg.vel:new V3()).clone().multiplyScalar(.6);let n=0;
 for(const pt of new Set(parts)){if(!live(pt))continue;pt.userData.off=1;const wp=pt.getWorldPosition(new V3());gs.world.attach(pt);n++;
  const out=wp.clone().sub(c);if(out.lengthSq()<.01)out.copy(rndDir());out.normalize();
  gib(pt,base.clone().addScaledVector(dir,rnd(6,13)*(power>=2?1.4:1)).addScaledVector(out,rnd(4,9)).addScaledVector(up,rnd(5,10)),1.4);bloodSpray(wp,out,14,1)}
 if(!n)return;bloodSpray(c,dir,power>=2?50:24,power>=2?1.4:1);dust(c,power>=2?1.2:.7,power>=2?2:1,0x7a0f1c);splat(e.pos,power>=2?1.8:1.1);
 BLEED.push({o:m.torso,t:1.3});
 if(power>=2){const wp=m.torso.getWorldPosition(new V3());gs.world.attach(m.torso);gib(m.torso,base.clone().addScaledVector(dir,rnd(5,9)).addScaledVector(up,rnd(4,8)),1.6);gs.world.remove(m.root);e.gibbed=1}
 sfx('crumble',c,.5)}
function updGibs(dt){for(let i=GIBS.length-1;i>=0;i--){const g=GIBS[i],o=g.o;g.life-=dt;
  if(g.life<=0){gs.world.remove(o);GIBS.splice(i,1);continue}
  if(!g.rest){const up=o.position.clone().normalize();g.vel.addScaledVector(up,-G*dt);o.position.addScaledVector(g.vel,dt);o.rotateOnWorldAxis(_v.copy(g.av).normalize(),g.av.length()*dt);
   const gr=GR(o.position)+.15;if(o.position.length()<gr||solidAt(o.position)){o.position.setLength(Math.max(gr,o.position.length()));const vn=g.vel.dot(up);
    if(vn<-3){splat(o.position,rnd(.7,1.3));bloodSpray(o.position.clone(),null,4,.5)}
    g.vel.addScaledVector(up,-vn*1.3).multiplyScalar(.45);g.av.multiplyScalar(.5);if(g.vel.length()<1.5){g.rest=true}}}
  if(g.bleed>0){g.bleed-=dt;if(Math.random()<.6)drop(o.getWorldPosition(new V3()),g.vel.clone().multiplyScalar(.3).add(rndDir().multiplyScalar(1.5)),rnd(.05,.1),pick(BLOODC)).blood=1}
  if(g.life<1)o.scale.multiplyScalar(1-dt*2.5)}
 for(let i=BLEED.length-1;i>=0;i--){const b=BLEED[i];b.t-=dt;if(b.t<=0||!b.o.parent){BLEED.splice(i,1);continue}if(Math.random()<.7){const wp=b.o.localToWorld(new V3(0,.9,0));drop(wp,rndDir().multiplyScalar(2).addScaledVector(wp.clone().normalize(),rnd(2,5)),rnd(.05,.12),pick(BLOODC)).blood=1}}}

function damageArea(p,rad,dmg,o){o=o||{};
 for(const e of gs.enemies)if(!e.ko&&capDist(e,p)<rad)damageEnemy(e,e.type==='boss'||e.type==='rival'?dmg*.3:dmg,e.pos.clone().sub(p).normalize());
 for(const c of gs.cars)if(!c.dead&&!c.fly&&c.g.position.distanceTo(p)<rad+1)explodeCar(c);
 if(o.player&&P.pos.clone().addScaledVector(P.pos.clone().normalize(),1).distanceTo(p)<rad*.8)hurt(o.player)}
function spawnPoint(dmin,dmax){const up=P.pos.clone().normalize();
 for(let t=0;t<30;t++){const ax=perp(up).applyAxisAngle(up,rnd(0,6.28)),d=up.clone().applyAxisAngle(ax,rnd(dmin,dmax)/R);
  const g=GR(d);if(!solidAt(d.clone().multiplyScalar(g+1))&&!solidAt(d.clone().multiplyScalar(g+2.5)))return d.multiplyScalar(g)}return null}
function spawnSquad(){const lms=gs.LMS.filter(L=>L.b&&!L.b.dead);let anchor=null,base=null;
 if(lms.length&&Math.random()<.5){anchor=pick(lms);const ax=perp(anchor.q.clone().normalize()).applyAxisAngle(anchor.q.clone().normalize(),rnd(0,6.28)),u=anchor.q.clone().normalize();base=u.applyAxisAngle(ax,(anchor.r+6)/R).multiplyScalar(R)}else base=spawnPoint(38,58);if(!base)return;const up=base.clone().normalize(),n=ri(4,6),pu=P.pos.clone().normalize(),rel=base.clone().sub(P.pos);rel.addScaledVector(pu,-rel.dot(pu));
 const ref=perp(pu),a0=Math.atan2(rel.dot(new V3().crossVectors(pu,ref)),rel.dot(ref)),sq={ang:a0,r:rnd(24,34),w:rnd(.05,.12)*(Math.random()<.5?1:-1),t:-1,anchor,ar:anchor?anchor.r+rnd(3,9):0,aa:rnd(0,6.28)};
 for(let i=0;i<n;i++){const ax=perp(up).applyAxisAngle(up,rnd(0,6.28)),p=up.clone().applyAxisAngle(ax,rnd(0,3.5)/R);p.multiplyScalar(GR(p));if(!solidAt(p.clone().setLength(R+1))){const e=spawnEnemy('soldier',p);e.sq=sq;e.off=new THREE.Vector2(rnd(-3.2,3.2),rnd(-3.2,3.2));e.cd=1+i*.45}}}
function placeSniper(){const cand=gs.buildings.filter(b=>!b.dead&&!b.sniper&&b.ny>=18&&b.mid.distanceTo(P.pos)<100&&b.mid.distanceTo(P.pos)>22);if(!cand.length)return;
 const b=pick(cand),n=ri(2,3),spots=[[.5,.5],[.2,.2],[.8,.8],[.2,.8],[.8,.2]].sort(()=>Math.random()-.5).slice(0,n);let k0=0;
 for(const[fx,fz]of spots){const i=clamp(Math.round(fx*(b.nx-1)),1,b.nx-2),k=clamp(Math.round(fz*(b.nz-1)),1,b.nz-2);let j=b.ny-1;while(j>=0&&!b.occ[idx(b,i,j,k)])j--;if(j<4)continue;
  const e=spawnEnemy('sniper',toWorld(b,new V3((i-(b.nx-1)/2)*S,(j+1)*S,(k-(b.nz-1)/2)*S),new V3()));e.b=b;e.ci=idx(b,i,j,k);b.sniper=e;e.charge=-rnd(.5,1)-k0*1.1;k0++}}
function spawnBoss(){for(const m of terrainMeshes)terrCand(m,P.pos,.01);const p=(spawnPoint(38,50)||P.pos.clone().applyAxisAngle(perp(P.pos.clone().normalize()),.4)).clone();p.setLength(p.length()+8);gs.boss=spawnEnemy('rival',p);
 Object.assign(gs.boss,{st:'hover',t:0,orb:rnd(0,6),ramT:3,ballT:7,beamT:12,punchT:5,close:0,icd:0,A:{},hitP:0});
 $('bossname').textContent='The Rival';$('bossbar').style.display='block';toast('The Rival has arrived','Wear his health down to daze him, then grab him');updateObj()}
function bossDie(e){e.dead=true;gs.world.remove(e.m.root);pfxOff(e);if(e.ball)gs.world.remove(e.ball);if(e.orbB)gs.world.remove(e.orbB);if(e.beam)gs.world.remove(e.beam.outer,e.beam.core,e.beam.head);const up=e.pos.clone().normalize(),c=e.pos.clone().addScaledVector(up,4);
 burst(c,0x564861,40,1.1,16);sparks(c,80,30);starFlash(c,24,0xffc48a,.4);impactFrame(c,1);dust(c,8,6,0x4a4440);sfx('boom');burst(c,0xff8a3c,20,.8,14);fxSphere(c,10,0xff8a3c,.6,.7);gs.shake=.8;gs.boss=null;gs.bossDone=true;
 $('bossbar').style.display='none';grant(pick(ITEMS));gs.clearT=2.5;updateObj()}
// ---------- the Rival: a superpowered being like you. Rams through the city, hurls energy balls, can be grabbed and smashed through buildings
const RIVAL_HP=2600;
function rivalWindup(e,up){e.st='windup';e.t=0;e.ramDir=P.pos.clone().addScaledVector(P.pos.clone().normalize(),1.2).addScaledVector(P.vel,.25).sub(e.pos).normalize();sfx('charged',e.pos)}
function updRival(e,dt){
 const m=e.m,s=e.d.s,up=e.pos.clone().normalize(),pu=P.pos.clone().normalize(),chest=P.pos.clone().addScaledVector(pu,1.2),to=chest.clone().sub(e.pos),dist=to.length();
 e.t+=dt;if(e.dz===undefined)e.dz=0;{const th=[.75,.5,.25];let hit=false;while(e.dz<3&&e.hp/e.max<th[e.dz]){e.dz++;hit=true}if(hit&&e.st!=='dazed')startDaze(e)}
 e.flash-=dt;if(e.st!=='pcharge'&&e.st!=='pdash')m.armorM.emissive.setRGB(e.flash>0?.7:e.st==='windup'?.5+.4*Math.sin(gs.T*40):0,e.flash>0?.7:0,e.flash>0?.7:e.st==='windup'?.1:0);
 let face=to.clone().addScaledVector(up,-to.dot(up));
 if(e.st==='hover'){e.orb+=dt*.5;const side=perp(pu).applyAxisAngle(pu,e.orb),target=P.pos.clone().addScaledVector(side,17).addScaledVector(pu,5);target.setLength(Math.max(target.length(),GR(target)+3));
  e.vel.lerp(target.sub(e.pos).multiplyScalar(1.6).clampLength(0,22),1-Math.exp(-3*dt));e.pos.addScaledVector(e.vel,dt);
  e.ramT-=dt;e.ballT-=dt;e.beamT-=dt;e.punchT=(e.punchT===undefined?6:e.punchT)-dt;
  if(e.punchT<=0&&dist<34){e.st='pcharge';e.t=0;e.punchT=rnd(8,11);e.ramT=Math.max(e.ramT,2.5);sfx('charged',e.pos,.7)}
  else if(e.ramT<=0&&dist<60){rivalWindup(e,up);e.ramT=rnd(4,6)}
  else if(e.beamT<=0&&dist<100){e.st='beamcharge';e.t=0;e.beamT=rnd(11,15);e.ballT=Math.max(e.ballT,4);e.orbB=new THREE.Group();const oc=new THREE.Mesh(SPH,new THREE.MeshBasicMaterial({color:0xeafcff})),og=new THREE.Mesh(SPH,fxMat(0x3fd8ff,.6));og.scale.setScalar(1.7);e.orbB.add(og,oc);gs.world.add(e.orbB);sfx('charged',e.pos)}
  else if(e.ballT<=0&&dist<80){e.st='charge';e.t=0;e.ballT=rnd(6.5,8.5);
   e.ball=new THREE.Group();const tr=new THREE.Mesh(new THREE.TorusGeometry(1.35,.06,6,40),fxMat(0xffffff,.7));const o=new THREE.Mesh(SPH,new THREE.MeshBasicMaterial({color:0xd62fae,transparent:true,opacity:.9})),c=new THREE.Mesh(SPH,new THREE.MeshBasicMaterial({color:0xffe6fb})),gl=new THREE.Mesh(SPH,fxMat(0xff6fe0,.35));c.scale.setScalar(.55);gl.scale.setScalar(1.45);o.add(gl);e.ball.add(tr,o,c);gs.world.add(e.ball);sfx('charged',e.pos)}}
 else if(e.st==='windup'){e.vel.multiplyScalar(Math.exp(-6*dt));e.pos.addScaledVector(e.vel,dt);face=e.ramDir.clone().addScaledVector(up,-e.ramDir.dot(up));
  if(Math.random()<.6)sparkV(e.pos.clone().addScaledVector(up,1.2*s).add(rndDir().multiplyScalar(1.6)),rndDir().multiplyScalar(-3),0xff3355,.25);
  if(e.t>.75){e.st='ram';e.t=0;fxRing(e.pos.clone().addScaledVector(up,1.2*s),e.ramDir,4.5,0xff3355,.3,.7);sfx('whoosh',e.pos)}}
 else if(e.st==='ram'){e.vel.copy(e.ramDir).multiplyScalar(60);e.pos.addScaledVector(e.vel,dt);face=e.ramDir.clone().addScaledVector(up,-e.ramDir.dot(up));
  const c=e.pos.clone().addScaledVector(up,1.2*s);const n=carveAll(c,3.6,.6,e.ramDir,1.5);knockProps(c,5,20,e.ramDir);
  if(n&&e.icd<=0){e.icd=.15;sparks(c,20,16,null,e.ramDir);dust(c,2.5,2);gs.shake=Math.max(gs.shake,clamp(1-dist/60,0,1)*.3);sfx('hit',c,.7)}e.icd-=dt;
  for(const k of gs.cars)if(!k.dead&&!k.fly&&!k.held&&k.g.position.distanceTo(c)<4)launchCar(k,e.ramDir);
  if(c.distanceTo(chest)<3.4&&!e.hitP){e.hitP=1;hurt(22);knockPlayer(e.ramDir.clone().multiplyScalar(52).addScaledVector(pu,12),.75);impactFrame(chest,1);gs.hitstop=.1;starFlash(chest,5,0xff3355,.2)}
  if(e.t>1.1){e.st='recover';e.t=0;e.hitP=0}}
 else if(e.st==='recover'){e.vel.multiplyScalar(Math.exp(-3*dt));e.pos.addScaledVector(e.vel,dt);if(e.t>.7){e.st='hover';e.t=0}}
 else if(e.st==='charge'){e.vel.multiplyScalar(Math.exp(-4*dt));e.pos.addScaledVector(e.vel,dt);const CT=2.4,q=Math.min(1,e.t/CT),sz=.5+4*q;
  {const fd0=face.clone().normalize();e.ball.position.copy(e.pos).addScaledVector(up,1.55*s).addScaledVector(fd0,.75*s+sz*.95)}e.ball.scale.setScalar(sz*(1+.08*Math.sin(gs.T*30)));e.ball.children[0].rotation.z+=dt*(2+6*q);
  gs.atmo=Math.max(gs.atmo,q);rumble(.05+.18*q);
  // energy pulled in from far around him, crackling lightning on the ball
  const bp=e.ball.position;atmoTarget.setRGB(.85,.1,.45);converge(bp,3+Math.round(q*8),12,34,BALLC,.12+q*.075);for(let i=0;i<3+q*6;i++){const src=bp.clone().add(rndDir().multiplyScalar(rnd(10,22)));sparkV(src,bp.clone().sub(src).multiplyScalar(rnd(1.8,2.4)),pick(BALLC),.45)}
  if(Math.random()<.35+q*.5)fxBeam(bp,bp.clone().add(rndDir().multiplyScalar(sz*rnd(1.2,2.2))),pick([0xffffff,0xff9be8]),.08+.06*q,.07,.95);
  if(Math.random()<.08)dust(bp.clone().add(rndDir().multiplyScalar(sz*2.5)),2,1,0xd8a8e8);
  if(e.t>CT){e.st='hover';e.t=0;const lead=chest.clone().addScaledVector(P.vel,.3),v=lead.sub(bp).normalize().multiplyScalar(64);gs.world.remove(e.ball);
   const g=e.ball;g.position.copy(bp);gs.world.add(g);gs.projs.push({m:g,v,life:6,kind:'e',dmg:30,t:0});e.ball=null;sfx('whoosh',bp);sfx('heavy',bp,.5);fxRing(bp,v.clone().normalize(),sz*2.2,0xff9be8,.3,.8)}}
 else if(e.st==='knock'){e.vel.addScaledVector(up,-36*dt).multiplyScalar(Math.exp(-1.1*dt));e.pos.addScaledVector(e.vel,dt);e.icd-=dt;const kd=e.vel.clone().normalize(),c=e.pos.clone().addScaledVector(up,1.2*s);
  const n=carveAll(c,3.2,.7,kd,1.5)+carvePieces(c,3.4,2);knockProps(c,6,20,kd);
  if(n&&e.icd<=0){e.icd=.25;e.hp-=55;e.flash=.15;e.vel.multiplyScalar(.85);impactFrame(c,0);starFlash(c,6,0xffffff,.14);sparks(c,28,16,null,kd);dust(c,3,2);gs.shake=Math.max(gs.shake,.4);gs.hitstop=Math.max(gs.hitstop,.05);sfx('hit',c)}
  if(!e.kg&&e.pos.length()<GR(e.pos)+.4&&e.vel.dot(up)<-2){e.kg=1;e.hp-=45;e.flash=.15;const gp=e.pos.clone().setLength(GR(e.pos));crater(gp,3.6,1.5);impactFrame(c,1);gs.hitstop=Math.max(gs.hitstop,.07);gs.shake=Math.max(gs.shake,.5);burst(gp.clone().addScaledVector(up,.3),0x6f6888,12,.6,9);dust(gp,3,3);fxRing(gp.clone().addScaledVector(up,.2),up,8,0xffffff,.35,.5);sfx('heavy',gp,.7);e.vel.multiplyScalar(.5)}
  if(e.hp<=0){bossDie(e);return}
  if(e.t>.8*Math.max(1,e.vel.length()/70)||e.vel.length()<5){e.st='recover';e.t=.35}}
 else if(e.st==='dazed'){e.vel.multiplyScalar(Math.exp(-5*dt));e.pos.addScaledVector(e.vel,dt).addScaledVector(up,Math.sin(gs.T*2)*.35*dt);
  const hd=e.pos.clone().addScaledVector(up,2.95*s),sd=perp(up);for(let i=0;i<2;i++){const a=gs.T*5+i*Math.PI;const q=hd.clone().addScaledVector(sd.clone().applyAxisAngle(up,a),.9);sparkV(q,sd.clone().applyAxisAngle(up,a+1.57).multiplyScalar(4),pick([0xffe066,0xffffff,0x9ff7ff]),.25)}
  if(Math.random()<.04)starFlash(hd.clone().add(rndDir().multiplyScalar(.8)),1.4,0xffe066,.2);
  if(e.t>6.5){e.st='hover';e.t=0;e.ramT=Math.max(e.ramT,1.5);fxRing(e.pos.clone().addScaledVector(up,1.5*s),up,5,0xff3355,.3,.6);toast('He shook it off','')}}
 else if(e.st==='pcharge'){e.vel.multiplyScalar(Math.exp(-5*dt));e.pos.addScaledVector(e.vel,dt);const PT=1.15,q=Math.min(1,e.t/PT);
  if(!e.pfx){e.pfx=new THREE.Group();const c=new THREE.Mesh(SPH,new THREE.MeshBasicMaterial({color:0xfff0b0})),g=new THREE.Mesh(SPH,fxMat(0xffa020,.6));g.scale.setScalar(1.8);e.pfx.add(g,c);gs.world.add(e.pfx)}
  e.m.root.updateMatrixWorld(true);const fp=m.arms[1].fist.getWorldPosition(new V3());e.pfx.position.copy(fp);e.pfx.scale.setScalar((.35+.7*q)*(1+.15*Math.sin(gs.T*40)));
  m.armorM.emissive.setRGB(.22+.3*q*(Math.sin(gs.T*30)*.5+.5),.1+.12*q,0);if(Math.random()<.5+q*.4)sparkV(fp.clone().add(rndDir().multiplyScalar(rnd(3,7))),rndDir().multiplyScalar(-6),pick([0xffb020,0xffe08a,0xff7a2e]),.3);
  if(Math.random()<.35)converge(fp,1,5,12,[0xffb020,0xffe08a,0xff7a2e],.1+.05*q);if(e.t>PT){e.st='pdash';e.t=0;e.pdir=to.clone().normalize();e.hitP=0;sfx('whoosh',e.pos);fxRing(e.pos.clone().addScaledVector(up,1.5*s),e.pdir,5,0xffb020,.3,.7)}}
 else if(e.st==='pdash'){const want=to.clone().normalize();e.pdir.lerp(want,1-Math.exp(-2.2*dt)).normalize();e.vel.copy(e.pdir).multiplyScalar(56);e.pos.addScaledVector(e.vel,dt);face=e.pdir.clone().addScaledVector(up,-e.pdir.dot(up));
  e.m.root.updateMatrixWorld(true);const fp=m.arms[1].fist.getWorldPosition(new V3());if(e.pfx)e.pfx.position.copy(fp);m.armorM.emissive.setRGB(.5,.24,0);
  const c=e.pos.clone().addScaledVector(up,1.4*s);const n=carveAll(c,3,.6,e.pdir,1.4);knockProps(c,5,18,e.pdir);if(n&&e.icd<=0){e.icd=.15;sparks(c,16,14,[0xffb020,0xffffff],e.pdir);dust(c,2,2)}e.icd-=dt;
  if(Math.random()<.8)sparkV(fp.clone(),e.pdir.clone().multiplyScalar(-14).add(rndDir().multiplyScalar(4)),pick([0xffb020,0xffe08a]),.3);
  if(!e.hitP&&(fp.distanceTo(chest)<3.2||c.distanceTo(chest)<3.4)){e.hitP=1;hurt(30);if(gs.state==='play'&&!P.rag){const kd=e.pdir.clone().addScaledVector(pu,-e.pdir.dot(pu)).normalize();ragdoll(kd.multiplyScalar(85).addScaledVector(pu,18))}
   impactFrame(chest,1);gs.hitstop=Math.max(gs.hitstop,.15);gs.shake=Math.max(gs.shake,.9);starFlash(chest,10,0xffb020,.25);sparks(chest,60,24,[0xffb020,0xffe08a,0xffffff]);sfx('heavy',chest);e.t=Math.max(e.t,1.25)}
  if(e.t>1.45){e.st='recover';e.t=0;pfxOff(e)}}
 else if(e.st==='stun'){e.vel.multiplyScalar(Math.exp(-4*dt));e.pos.addScaledVector(e.vel,dt);if(e.t>1.6){e.st='hover';e.t=0}}
 else if(e.st==='beamcharge'){e.vel.multiplyScalar(Math.exp(-4*dt));e.pos.addScaledVector(e.vel,dt);const CT=2.2,q=Math.min(1,e.t/CT),fd=face.clone().normalize(),rt=new V3().crossVectors(fd,up).normalize();
  const hp=e.pos.clone().addScaledVector(up,1.15*s).addScaledVector(rt,1.05*s).addScaledVector(fd,-.35*s);e.orbB.position.copy(hp);e.orbB.scale.setScalar((.3+1.6*q)*(1+.1*Math.sin(gs.T*40)));
  atmoTarget.setRGB(.15,.5,1);gs.atmo=Math.max(gs.atmo,q);rumble(.05+.2*q);converge(hp,3+Math.round(q*9),12,34,BEAMC,.12+q*.075);for(let i=0;i<3+q*6;i++){const src=hp.clone().add(rndDir().multiplyScalar(rnd(8,20)));sparkV(src,hp.clone().sub(src).multiplyScalar(rnd(1.8,2.4)),pick(BEAMC),.45)}
  if(Math.random()<.3+q*.5)fxBeam(hp,hp.clone().add(rndDir().multiplyScalar(rnd(1.5,3.5))),pick([0xffffff,0x9ff4ff]),.07+.05*q,.07,.95);
  if(e.t>CT)beamFire(e,up,s)}
 else if(e.st==='beam'){e.vel.multiplyScalar(Math.exp(-6*dt));e.pos.addScaledVector(e.vel,dt);if(e.beam)face=e.beam.dir.clone().addScaledVector(up,-e.beam.dir.dot(up));if(e.t>3){e.st='hover';e.t=0}}
 else if(e.st==='repulse'){e.vel.multiplyScalar(Math.exp(-8*dt));e.pos.addScaledVector(e.vel,dt);m.armorM.emissive.setScalar(.4+.4*Math.sin(gs.T*50));
  if(Math.random()<.8)sparkV(e.pos.clone().addScaledVector(up,1.2*s).add(rndDir().multiplyScalar(4)),rndDir().multiplyScalar(-6),0xffffff,.2);
  if(e.t>.4){e.st='hover';e.t=0;const c=e.pos.clone().addScaledVector(up,1.2*s);fxRing(c,pu,16,0xffffff,.45,.8);fxSphere(c,10,0xffd6f4,.3,.5);sparks(c,60,24,[0xffffff,0xff9be8]);knockProps(c,16,26);sfx('heavy',c);gs.shake=Math.max(gs.shake,.5);
   if(chest.distanceTo(c)<13){hurt(10);const away=chest.clone().sub(c).normalize();knockPlayer(away.multiplyScalar(64).addScaledVector(pu,18),1);impactFrame(chest,0)}}}
 if(e.beam)updBeam(e,dt);
 if(dist<8&&(e.st==='hover'||e.st==='recover'||e.st==='charge'))e.close+=dt;else e.close=Math.max(0,e.close-dt*.5);
 if(e.close>1.5&&e.st!=='repulse'){e.close=0;if(e.ball){gs.world.remove(e.ball);e.ball=null}e.st='repulse';e.t=0;sfx('charged',e.pos)}
 const g=GR(e.pos)+.2;if(e.pos.length()<g)e.pos.setLength(g);
 if(e.st!=='ram'&&e.st!=='knock')for(const h of[.6*s,1.7*s]){const c=e.pos.clone().addScaledVector(up,h),c0=c.clone();_nA.set(0,0,0);if(collide(c,.55*s,_nA)){e.pos.add(c.sub(c0));_nA.normalize();const vn=e.vel.dot(_nA);if(vn<0)e.vel.addScaledVector(_nA,-vn)}}
 if(face.lengthSq()<1e-4)face=perp(up);orient(m.root,up,face.normalize());m.root.position.copy(e.pos);
 // pose
 const sp=e.vel.length(),A=e.A,k=12,J2=(n,v,kk)=>(A[n]=damp(A[n]===undefined?v:A[n],v,kk||k,dt));
 const br=Math.sin(gs.T*2.2),q2=Math.min(1,e.t/2.3);
 let t={hx:-.06,ty:0,shL:.12+br*.03,shR:.12+br*.03,szL:-.38,szR:.38,elL:.55,elR:.55,thL:.12,knL:-.28,thR:-.06,knR:-.22,tx:br*.03,hd:0};
 if(e.st==='ram')t={hx:-1.05,ty:.45,shL:1.0,shR:-.9,szL:-.15,szR:.3,elL:1.5,elR:1.1,thL:1.05,knL:-1.3,thR:-.55,knR:-.7,tx:-.25,hd:.5};
 else if(e.st==='windup')t={hx:-.45,ty:-.45,shL:-.8,shR:-1.05,szL:-.45,szR:.35,elL:1.7,elR:1.8,thL:.95,knL:-1.5,thR:-.45,knR:-.9,tx:-.2,hd:.3};
 else if(e.st==='charge')t={hx:.04,ty:0,shL:1.15+q2*.25,shR:1.15+q2*.25,szL:.5,szR:-.5,elL:.75-q2*.25,elR:.75-q2*.25,thL:.75,knL:-1.15,thR:.75,knR:-1.15,tx:-.12,hd:-.1,wide:.32};
 else if(e.st==='beamcharge')t={hx:-.08,ty:-.65,shL:1.05,shR:-.55,szL:.3,szR:.25,elL:1.35,elR:1.75,thL:.6,knL:-.85,thR:-.45,knR:-.45,tx:-.08,hd:.2,wide:.15};
 else if(e.st==='beam')t={hx:-.12,ty:.35,shL:-.35,shR:1.6,szL:-.35,szR:.05,elL:1.5,elR:0,thL:.65,knL:-.9,thR:-.55,knR:-.35,tx:-.15,hd:0,wide:.15};
 else if(e.st==='repulse'){const k=Math.min(1,e.t/.4);t={hx:.15+.75*k,ty:.15,shL:-.6,shR:.55-.9*k,szL:-.9,szR:.15,elL:.9,elR:.2,thL:1.0+.4*k,knL:-1.4-.5*k,thR:-.25,knR:-1.1,tx:.25*k,hd:-.2,wide:.3}}
 else if(e.st==='pcharge')t={hx:-.3,ty:-.75,shL:.95,shR:-.95,szL:.2,szR:.35,elL:1.2,elR:1.95,thL:.85,knL:-1.25,thR:-.5,knR:-.6,tx:-.15,hd:.15,wide:.2};
 else if(e.st==='pdash')t={hx:-.85,ty:.55,shL:-.55,shR:1.6,szL:-.3,szR:.05,elL:1.4,elR:0,thL:.9,knL:-1.1,thR:-.6,knR:-.5,tx:-.2,hd:.35};
 else if(e.st==='knock')t={hx:.4,ty:Math.sin(gs.T*9)*.2,shL:2.1,shR:1.8,szL:-.9,szR:.9,elL:.35,elR:.4,thL:.7,knL:-1,thR:-.25,knR:-.6,tx:.2,hd:-.45};
 else if(e.st==='dazed'){const sw=Math.sin(gs.T*1.6);t={hx:.45,ty:sw*.15,shL:-.05,shR:.1,szL:-.25,szR:.3,elL:.35,elR:.5,thL:.55,knL:-1.2,thR:.15,knR:-.7,tx:.2+sw*.05,hd:.55+Math.sin(gs.T*2.3)*.12}}
 else if(e.st==='stun')t={hx:-.3,ty:Math.sin(gs.T*7)*.3,shL:Math.sin(gs.T*9),shR:-Math.sin(gs.T*9),szL:-1,szR:1,elL:.6,elR:.6,thL:Math.sin(gs.T*8),knL:-.8,thR:-Math.sin(gs.T*8),knR:-.8,tx:0,hd:.3};
 else if(e.held)t={hx:-.2,ty:Math.sin(gs.T*11)*.25,shL:2.2+Math.sin(gs.T*13)*.6,shR:2.0-Math.sin(gs.T*12)*.6,szL:-.6,szR:.6,elL:.8,elR:.8,thL:.6+Math.sin(gs.T*10)*.4,knL:-.9,thR:-.2-Math.sin(gs.T*10)*.4,knR:-.7,tx:0,hd:0};
 else if(sp>9)t={hx:-1.25,ty:0,shL:.7,shR:3.0,szL:-.2,szR:-.05,elL:1.5,elR:0,thL:.15,knL:-.85,thR:-.05,knR:-.15,tx:0,hd:.4};
 const w=t.wide||0;m.hips.rotation.x=J2('hx',t.hx,e.st==='ram'?16:8);m.torso.rotation.y=J2('ty',t.ty);m.torso.rotation.x=J2('tx',t.tx);m.head.rotation.x=J2('hd',t.hd);
 m.arms[0].sh.rotation.x=J2('shL',t.shL);m.arms[1].sh.rotation.x=J2('shR',t.shR);m.arms[0].sh.rotation.z=J2('szL',t.szL);m.arms[1].sh.rotation.z=J2('szR',t.szR);
 m.arms[0].el.rotation.x=J2('elL',t.elL);m.arms[1].el.rotation.x=J2('elR',t.elR);m.legs[0].th.rotation.x=J2('thL',t.thL);m.legs[0].kn.rotation.x=J2('knL',t.knL);m.legs[1].th.rotation.x=J2('thR',t.thR);m.legs[1].kn.rotation.x=J2('knR',t.knR);
 m.legs[0].th.rotation.z=J2('wl',-w);m.legs[1].th.rotation.z=J2('wr',w);m.hips.position.y=J2('hy',t.hy!==undefined?t.hy:.95-w*.45-(e.st==='repulse'?.25:0));
 const cg=1+.25*Math.sin(gs.T*(e.st==='charge'||e.st==='beamcharge'?14:3));m.core.scale.set(.13*cg,.17*cg,.09);m.coreG.scale.setScalar(.15*cg);
 const cl=Math.min(1.25,sp/38);m.cape.rotation.x=J2('cp',.12+cl+Math.sin(gs.T*2.6)*.06+(e.st==='ram'?.3:0),6);m.capeLow.rotation.x=J2('cl',.15+cl*.6+Math.sin(gs.T*3.1+1)*.12,5);
 $('bossb').style.width=Math.max(0,e.hp/e.max*100)+'%'}
const rivalArmored=e=>e.st==='charge'||e.st==='beamcharge'||e.st==='windup'||e.st==='pcharge'||e.st==='pdash';
function rivalKnock(e,dir,at,mul,force){mul=mul||1;if(!force&&rivalArmored(e)){e.flash=.2;const c0=(at||e.pos).clone();impactFrame(c0,0);sparks(c0,30,16,[0xffd166,0xffffff]);fxRing(c0,dir,4,0xffd166,.3,.6);sfx('hit',c0);return}if(e.ball){gs.world.remove(e.ball);e.ball=null}if(e.orbB){gs.world.remove(e.orbB);e.orbB=null}if(e.beam)e.beam.fade=0;pfxOff(e);const up=e.pos.clone().normalize();
 dir=dir.clone().addScaledVector(up,-dir.dot(up)).normalize();e.st='knock';e.t=0;e.kg=0;e.icd=0;e.close=0;e.vel.copy(dir).multiplyScalar(58*mul).addScaledVector(up,9*mul);
 const c=(at||e.pos).clone();impactFrame(c,1);gs.hitstop=Math.max(gs.hitstop,.13);gs.shake=Math.max(gs.shake,.7);starFlash(c,10,0xffffff,.22);fxRing(c,dir,6,0xffffff,.35,.6);sfx('heavy',c)}
function pfxOff(e){if(e.pfx){gs.world.remove(e.pfx);e.pfx=null}}
function startDaze(e){pfxOff(e);if(e.ball){gs.world.remove(e.ball);e.ball=null}if(e.orbB){gs.world.remove(e.orbB);e.orbB=null}if(e.beam)e.beam.fade=0;
 e.st='dazed';e.t=0;e.vel.set(0,0,0);e.close=0;const c=e.pos.clone().addScaledVector(e.pos.clone().normalize(),2.4*e.d.s);starFlash(c,8,0xffe066,.25);sparks(c,40,14,[0xffe066,0xffffff]);sfx('charged',c,.6);
 toast('The Rival is dazed!',TOUCH?'Tap Grab to grab him, or dash + charged punch to launch him':'Right click to grab him, or Shift + charged punch to launch him')}
function knockPlayer(v,t){P.vel.copy(v);P.knockT=t;P.dashT=0}
// the player, thrown by a hit, punches a tunnel through whatever is in the way
function knockSmash(up){const d=P.vel.clone().normalize(),c=P.pos.clone().addScaledVector(up,1.2).addScaledVector(d,.8),n=carveAll(c,2.2,.6,d,1.3)+carvePieces(c,2.4,2);knockProps(c,4.5,16,d);
 if(n&&P.impCd<=0){P.impCd=.14;hurt(6);starFlash(c,4,0xffffff,.14);sparks(c,20,14,null,d);dust(c,2.5,2);gs.shake=Math.max(gs.shake,.3);gs.hitstop=Math.max(gs.hitstop,.03);sfx('hit',null,.8)}}
// ---------- ragdoll: the big attacks send you tumbling, smashing through buildings and ploughing a trench when you land
const _qr=new Q4(),_rgY=new V3(0,1,0);
function ragdoll(v){if(P.ab){const A=P.ab;if(A.t/1.7>=1){const pu=P.pos.clone().normalize(),d=v.clone().normalize(),side=new V3().crossVectors(d,pu).normalize(),ang=(Math.random()<.5?-1:1)*rnd(.35,.7);
  const dd=d.applyAxisAngle(pu,ang).addScaledVector(pu,rnd(.05,.25)).normalize();abRelease(A.kind,dd);toast('Deflected!','')}else abCancel()}if(gs.HOLD&&gs.HOLD.kind!=='rival')dropHeld();if(gs.grab)cancelGrab();gs.lmb=false;P.charge=0;P.hold=0;
 P.vel.copy(v);P.rag=1;P.knockT=0;P.fly=false;P.dashT=0;P.dashHeld=false;P.ragA=0;P.ragSkid=false;P.ragD=0;P.ragT=0;P.ragFree=9;
 P.ragAx.set(rnd(-1,1),rnd(-.25,.25),rnd(-1,1)).normalize();if(P.ragAx.lengthSq()<.1)P.ragAx.set(1,0,0);
 const c=P.pos.clone().addScaledVector(P.pos.clone().normalize(),1.2);impactFrame(c,1);gs.hitstop=Math.max(gs.hitstop,.09);gs.shake=Math.max(gs.shake,.8);starFlash(c,9,0xffffff,.22);sfx('heavy',null,.9)}
function updRag(dt){P.ragT+=dt;P.ragFree+=dt;const up=P.pos.clone().normalize(),vr=P.vel.dot(up),tan=Math.sqrt(Math.max(0,P.vel.lengthSq()-vr*vr));
 if(!P.ragSkid)P.ragA+=dt*(7+P.vel.length()*.09);if(!P.grounded)P.vel.addScaledVector(up,-42*dt);
 if(P.ragSkid&&P.pos.length()<GR(P.pos)+1.6)ragDrag(up,dt);
 // control comes back once you have slowed down enough
 if(gs.state!=='dying'&&((P.vel.length()<11&&(P.grounded||P.ragSkid||P.ragT>.5))||P.ragT>7)){P.rag=0;P.ragSkid=false;P.land=.3;P.vel.multiplyScalar(.3);
  fxRing(P.pos.clone().addScaledVector(up,.1),up,2.5,0xffffff,.3,.4);dust(P.pos.clone(),2,2)}}
function ragSmash(up,dt){const sp=P.vel.length();if(sp<1)return;const d=P.vel.clone().divideScalar(sp),c=P.pos.clone().addScaledVector(up,P.ragSkid?.6:1.1).addScaledVector(d,.9);
 const n=carveAll(c,2.7,.7,d,1.5)+carvePieces(c,2.9,2);knockProps(c,5.5,22,d);
 for(const k of gs.cars)if(!k.dead&&!k.fly&&!k.held&&k.g.position.distanceTo(c)<3.5)launchCar(k,d);
 if(n){P.vel.multiplyScalar(Math.exp(-1.6*dt));
  if(P.ragFree>.18){ // just hit a building: slow down a bit, impact frame
   P.vel.multiplyScalar(.8);hurt(5);impactFrame(c,1);gs.hitstop=Math.max(gs.hitstop,.06);starFlash(c,6,0xffffff,.16);sparks(c,30,20,null,d);dust(c,3,3);gs.shake=Math.max(gs.shake,.5);sfx('hit',null,1);sfx('rip',c,.6)}
  P.ragFree=0}}
function ragGround(up,dt){const vr=P.vel.dot(up);if(vr<0)P.vel.addScaledVector(up,-vr);
 const tanV=P.vel.clone().addScaledVector(up,-P.vel.dot(up)),sp=tanV.length();
 if(!P.ragSkid){ // slam into the ground
  P.ragSkid=true;P.ragD=0;P.ragA=-1.45;const c=P.pos.clone();hurt(8);impactFrame(c,1);gs.hitstop=Math.max(gs.hitstop,.08);gs.shake=Math.max(gs.shake,.7);
  crater(c,4.5,2.4);carveAll(c,3,.6,null,1.2);knockProps(c,9,20);burst(c.clone().addScaledVector(up,.3),0x6f6888,16,.7,10);dust(c,4,4);fxRing(c.clone().addScaledVector(up,.2),up,7,0xffffff,.35,.5);starFlash(c.clone().addScaledVector(up,1),8,0xffffff,.18);sfx('heavy',c);
  for(let i=0;i<16;i++)chunk(c.clone().addScaledVector(up,.5),rndDir().multiplyScalar(rnd(4,10)).addScaledVector(up,rnd(6,14)),rnd(.3,.8),pick([0x6f5f58,0x5a4a68,0x8a7a6a]));
  P.vel.copy(tanV.multiplyScalar(.85));P.ragDir.copy(sp>4?tanV:P.fwd).normalize()}}
// dragged along the ground, ploughing a trench
function ragDrag(up,dt){const tanV=P.vel.clone().addScaledVector(up,-P.vel.dot(up)),sp=tanV.length();
 const ns=Math.max(0,sp-dt*(26+sp*.35));if(sp>.01)P.vel.copy(tanV).multiplyScalar(ns/sp);if(sp>4)P.ragDir.lerp(tanV.clone().normalize(),.2).normalize();
 P.ragD+=sp*dt;const c=P.pos.clone();
 if(Math.random()<.8)dust(c.clone().addScaledVector(up,.2),1.4+sp*.03,1);
 if(Math.random()<.6)chunk(c.clone().addScaledVector(up,.4),tanV.clone().normalize().multiplyScalar(-rnd(2,6)).add(rndDir().multiplyScalar(4)).addScaledVector(up,rnd(4,10)),rnd(.2,.6),pick([0x6f5f58,0x5a4a68,0x8a7a6a]));
 if(Math.random()<.5)sparks(c.clone().addScaledVector(up,.3),3,8,[0xffffff,0xffd9a8]);
 gs.shake=Math.max(gs.shake,.15+Math.min(.25,sp*.006));if(Math.random()<.08)sfx('rumble',null,.5);
 if(P.ragD>3.6&&sp>8){P.ragD=0;crater(c,2.6,1.3);knockProps(c,5,12)}}
function ragPose(up,dt){if(P.ragSkid){orient(hero.root,up,P.ragDir.clone().addScaledVector(up,-P.ragDir.dot(up)).normalize());P.ragA=damp(P.ragA,-1.45,10,dt);hero.root.rotateX(P.ragA+Math.sin(gs.T*25)*.04);hero.root.position.addScaledVector(up,.32);return}
 hero.root.quaternion.multiply(_qr.setFromAxisAngle(P.ragAx,P.ragA));const c=_rgY.set(0,1,0).applyQuaternion(hero.root.quaternion);hero.root.position.addScaledVector(up,1).addScaledVector(c,-1)}
function eballExplode(p){const up=p.clone().normalize(),hd=P.pos.clone().addScaledVector(P.pos.clone().normalize(),1.2),d=hd.distanceTo(p);
 carveAll(p,7,.5,null,1.4);knockProps(p,14,22);damageArea(p,8,120);
 sparks(p,90,22,[0xff4fd0,0xffffff,0xc59bff]);starFlash(p,16,0xff9be8,.3);fxSphere(p,9,0xff4fd0,.45,.6);fxRing(p,up,14,0xff9be8,.5,.6);dust(p,6,6,0x8a6aa0);
 impactFrame(p,d<60?1:0);gs.shake=Math.max(gs.shake,clamp(1-d/90,0,1)*.7);sfx('heavy',p);sfx('boom',p);
 if(d<11){hurt(Math.round(30*(1-d/11))+8);knockPlayer(hd.clone().sub(p).normalize().multiplyScalar(44).addScaledVector(P.pos.clone().normalize(),16),.6)}}

// ---------- the Rival's energy ball: menacing charge, then an anime-style swelling explosion that leaves a crater
gs.atmo=0;gs.atmoT=0;gs.novas=[];const terrainMeshes=[];
function rumble(k){gs.shake=Math.max(gs.shake,k);if(Math.random()<.06)sfx('rumble',null,.4+k)}
function novaStart(p,cy,own){const pal=cy&&cy.c1?cy:null;if(pal)cy=false;const ks=own?own.s:1,up=p.clone().normalize(),C1=pal?pal.c1:cy?0xf0feff:0xfff0fb,C2=pal?pal.c2:cy?0x2fc8ff:0xff4fd0,C3=pal?pal.c3:cy?0x7fe8ff:0xff7fe6;
 const g=new THREE.Group(),core=new THREE.Mesh(SPH,new THREE.MeshBasicMaterial({color:C1,transparent:true,opacity:1})),mid=new THREE.Mesh(SPH,new THREE.MeshBasicMaterial({color:C2,transparent:true,opacity:.75,depthWrite:false})),glow=new THREE.Mesh(SPH,fxMat(C3,.45));
 core.scale.setScalar(.72);glow.scale.setScalar(1.35);g.add(glow,mid,core);g.position.copy(p);gs.world.add(g);
 const nv={p:p.clone(),g,core,mid,glow,t:0,maxR:20*ks,hitP:false,lastR:0,cd:0,hitE:new Set(),own:!!own,ks,sp:pal?pal.sp:null};gs.novas.push(nv);
 // shockwave: two rings of big smoke puffs racing outward, plus a ground ring
 const a=perp(up),b=new V3().crossVectors(up,a);for(let i=0;i<28;i++){const ang=i/28*6.283,dir=a.clone().multiplyScalar(Math.cos(ang)).addScaledVector(b,Math.sin(ang));
  for(const lift of[.5,3]){const d=DUST[gs.duI];gs.duI=(gs.duI+1)%DUST.length;d.m.position.copy(p).addScaledVector(dir,3).addScaledVector(up,lift);d.v.copy(dir).multiplyScalar(rnd(30,40)).addScaledVector(up,lift*1.5);
   d.t=0;d.dur=rnd(1.6,2.2);d.s0=2.5;d.s1=rnd(4,5.5);d.o=1;d.m.material.color.set(lift>1?0x9c97a2:0x7d7884);d.m.visible=true;seedPuff(d)}}
 fxRing(p,up,45*ks,pal?pal.ring:cy?0xc8f6ff:0xffd0f4,.9,.8);fxRing(p.clone().addScaledVector(up,.5),up,30*ks,0xffffff,.5,.9);
 sparks(p,Math.round(180*ks),34*Math.sqrt(ks),pal?pal.sp:cy?BEAMC:[0xff4fd0,0xffffff,0xc59bff,0xffd166]);for(let i=0;i<40;i++)chunk(p.clone().add(rndDir().multiplyScalar(3)),rndDir().multiplyScalar(rnd(10,26)).addScaledVector(up,rnd(8,22)),rnd(.4,1.2),pick([0x5a4a68,0x3f9c8c,0x8a6aa0]));
 crater(p,15*ks,7*ks);impactFrame(p,1);gs.hitstop=.16*Math.max(.5,ks);gs.shake=Math.max(gs.shake,.9*Math.max(.45,ks));gs.atmoT=1.4*ks;if(pal)atmoTarget.setRGB(pal.at[0],pal.at[1],pal.at[2]);sfx('heavy',p);sfx('boom',p);sfx('rumble',p,1)}
function updNovas(dt){
 for(const nv of gs.novas){nv.t+=dt;const k=Math.min(1,nv.t/1.25),r=nv.maxR*(1-(1-k)**3),up=nv.p.clone().normalize();
  nv.g.scale.setScalar(Math.max(.1,r));nv.g.rotation.y+=dt*2;const fade=nv.t>1.25?Math.max(0,1-(nv.t-1.25)/.55):1;
  nv.core.material.opacity=fade;nv.mid.material.opacity=.75*fade;nv.glow.material.opacity=.45*fade*(1+.2*Math.sin(nv.t*40));
  nv.cd-=dt;if(nv.cd<=0&&r>nv.lastR+.8&&nv.t<1.3){nv.cd=.05;carveAll(nv.p,r*.8,.25,null,1.8);carvePieces(nv.p,r*.8,10);knockProps(nv.p,r*1.15,26);nv.lastR=r;
   for(const e of gs.enemies)if(!nv.hitE.has(e)&&!e.ko&&!e.held&&!e.thrown&&(e.type!=='rival'||nv.own)&&capDist(e,nv.p)<r){nv.hitE.add(e);const ad=e.pos.clone().sub(nv.p);if(ad.lengthSq()<.01)ad.copy(rndDir());ad.normalize();if(nv.own){if(e.type==='rival'){e.hp-=Math.round(260*nv.ks);e.flash=.2;if(e.hp<=0)bossDie(e);else if(e.st==='dazed')ragdollEnemy(e,ad,e.pos.clone());else rivalKnock(e,ad,e.pos.clone(),1.5,true)}else{ragdollEnemy(e,ad,e.pos.clone(),true);if(e.rg)e.rg.shock=1}}else damageEnemy(e,e.type==='rival'?Math.round(260*nv.ks):200,ad)}
   for(const c of gs.cars)if(!c.dead&&!c.fly&&c.g.position.distanceTo(nv.p)<r)explodeCar(c);
   const hd=P.pos.clone().addScaledVector(P.pos.clone().normalize(),1.2);if(!nv.own&&!nv.hitP&&hd.distanceTo(nv.p)<r+1){nv.hitP=true;hurt(Math.round(18+20*(1-k)));const pu=P.pos.clone().normalize(),aw=hd.clone().sub(nv.p);aw.addScaledVector(pu,-aw.dot(pu));if(aw.lengthSq()<.01)aw.copy(P.fwd);ragdoll(aw.normalize().multiplyScalar(88).addScaledVector(pu,26))}
   if(Math.random()<.7)sparks(nv.p.clone().add(rndDir().multiplyScalar(r)),6,14,nv.sp||[0xff4fd0,0xffffff])}
  if(nv.t<1.25)rumble((.35*(1-k)+.15)*Math.min(1,nv.ks*1.3));
  if(nv.t>1.8){gs.world.remove(nv.g);nv.gone=true}}
 gs.novas=gs.novas.filter(n=>!n.gone);
 gs.atmoT-=dt;postU.atmoC.value.lerp(atmoTarget,1-Math.exp(-3*dt));postU.atmo.value=damp(postU.atmo.value,Math.max(gs.atmo,gs.atmoT>0?Math.min(1,gs.atmoT):0),4,dt);gs.atmo=0}
// direction buckets over terrain vertices so craters only touch nearby vertices
const BK=.03,NLO=Math.ceil(2*Math.PI/BK);
function terrCand(m,n,a){const pa=m.geometry.attributes.position,arr=pa.array;let bk=m.userData.bk;
 if(!bk){bk=m.userData.bk=new Map();for(let i=0;i<pa.count;i++){const x=arr[i*3],y=arr[i*3+1],z=arr[i*3+2],l=Math.hypot(x,y,z),k=Math.floor((Math.asin(y/l)+1.5708)/BK)*NLO+Math.floor((Math.atan2(z,x)+Math.PI)/BK);let L=bk.get(k);if(!L)bk.set(k,L=[]);L.push(i)}}
 const lat=Math.asin(clamp(n.y,-1,1)),polar=Math.abs(lat)+a>1.4;
 const lon=Math.atan2(n.z,n.x),da=polar?0:a/Math.cos(Math.abs(lat)+a),la0=Math.floor((lat-a+1.5708)/BK),la1=Math.floor((lat+a+1.5708)/BK),lo0=polar?0:Math.floor((lon-da+Math.PI)/BK),lo1=polar?NLO-1:Math.floor((lon+da+Math.PI)/BK),out=[];
 for(let la=la0;la<=la1;la++)for(let lo=lo0;lo<=lo1;lo++){const L=bk.get(la*NLO+((lo%NLO)+NLO)%NLO);if(L)for(const i of L)out.push(i)}return out}
// ---------- water: a depth field on the height-map grid. it flows downhill cell to cell, rivers refill to their level,
// so craters near water flood, blasts throw it out and it rushes back in
const WL=-.85,WAT=new Float32Array(HW*HH),WSRC=new Uint8Array(HW*HH),WACT=new Uint8Array(HW*HH);let walist=[],wAcc=0,WT=[];const WTS=24,WNX=HW/WTS,WNY=Math.ceil(HH/WTS);
function wAt(p){const n=_hn.copy(p).normalize(),fx=(Math.atan2(n.z,n.x)+Math.PI)/(2*Math.PI)*HW,fy=(Math.asin(clamp(n.y,-1,1))+Math.PI/2)/Math.PI*(HH-1);
 const x0=Math.floor(fx),y0=Math.min(HH-2,Math.floor(fy)),tx=fx-x0,ty=fy-y0,xa=((x0%HW)+HW)%HW,xb=(xa+1)%HW;
 return(WAT[y0*HW+xa]*(1-tx)+WAT[y0*HW+xb]*tx)*(1-ty)+(WAT[(y0+1)*HW+xa]*(1-tx)+WAT[(y0+1)*HW+xb]*tx)*ty}
function waterDepth(p){const w=wAt(p);return w>.06?w:0}
function waterR(p){const w=wAt(p);return w>.06?R+hAt(p)+w:0} // radius of the water surface here, 0 if dry
function wWake(i){if(!WACT[i]){WACT[i]=1;walist.push(i)}}
function wDirty(i){const x=i%HW,y=(i/HW)|0,tx=(x/WTS)|0,ty=(y/WTS)|0;wTile(tx,ty);if(x%WTS===0)wTile((tx-1+WNX)%WNX,ty);if(y%WTS===0&&ty>0)wTile(tx,ty-1)}
function wTile(tx,ty){const k=ty*WNX+tx;if(!WT[k])WT[k]={mesh:null,dirty:true};else WT[k].dirty=true}
function initWater(){WAT.fill(0);WSRC.fill(0);WACT.fill(0);walist=[];WT=[];
 for(let i=0;i<HW*HH;i++)if(HMASK[i]===1&&HMAP[i]<WL-.05){WAT[i]=WL-HMAP[i];WSRC[i]=1;wDirty(i)}
 for(let k=0;k<WT.length;k++)if(WT[k])wBuild(k)}
function wStep(){const list=walist;walist=[];for(const i of list)WACT[i]=0;
 for(const i of list){let w=WAT[i];const h=HMAP[i];let moved=0;
  if(WSRC[i]&&h+w<WL){const a=Math.min(WL-h-w,.06);WAT[i]+=a;w+=a;moved+=a}
  if(w>.002){const x=i%HW,y=(i/HW)|0,s0=h+w,nb=[y*HW+(x+1)%HW,y*HW+(x+HW-1)%HW,y<HH-1?i+HW:-1,y>0?i-HW:-1],fl=[0,0,0,0];let tot=0;
   for(let k=0;k<4;k++){const j=nb[k];if(j<0)continue;const dh=s0-HMAP[j]-WAT[j];if(dh>.002){fl[k]=dh*.22;tot+=fl[k]}}
   if(tot>0){const sc=Math.min(1,w*.9/tot);for(let k=0;k<4;k++)if(fl[k]>0){const j=nb[k],a=fl[k]*sc;WAT[j]+=a;WAT[i]-=a;moved+=a;wWake(j);wDirty(j)}}}
  if(!WSRC[i]&&WAT[i]>0&&WAT[i]<.03){WAT[i]*=.92;if(WAT[i]<.002)WAT[i]=0;moved+=.001} // thin films soak away
  if(moved>3e-4){wWake(i);wDirty(i)}}}
function wWakeArea(n,rad){stamp(n,rad/R,i=>{wWake(i);wDirty(i)})}
let WIDX=null;const WMAT=TOON({vertexColors:true,transparent:true,opacity:.9});
function wBuild(k){const T0=WT[k],tx=k%WNX,ty=(k/WNX)|0,N=WTS+1;
 if(!T0.mesh){let any=false;for(let y=0;y<N&&!any;y++)for(let x=0;x<N;x++){const gy=Math.min(HH-1,ty*WTS+y),gx=(tx*WTS+x)%HW;if(WAT[gy*HW+gx]>.06){any=true;break}}
  if(!any){T0.dirty=false;return}
  if(!WIDX){const ix=[];for(let y=0;y<WTS;y++)for(let x=0;x<WTS;x++){const a=y*N+x;ix.push(a,a+N,a+1,a+1,a+N,a+N+1)}WIDX=new THREE.BufferAttribute(new Uint16Array(ix),1)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(N*N*3),3));g.setAttribute('color',new THREE.BufferAttribute(new Float32Array(N*N*3),3));g.setIndex(WIDX);
  T0.mesh=new THREE.Mesh(g,WMAT);T0.mesh.frustumCulled=false;gs.world.add(T0.mesh)}
 const pa=T0.mesh.geometry.attributes.position.array,ca=T0.mesh.geometry.attributes.color.array;
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){const gy=Math.min(HH-1,ty*WTS+y),gx=(tx*WTS+x)%HW,i=gy*HW+gx,w=WAT[i],v=(y*N+x)*3;let r,dp=w;
  if(w>.06)r=R+HMAP[i]+w;else{let ws=-1e9;for(const j of[gy*HW+(gx+1)%HW,gy*HW+(gx+HW-1)%HW,gy<HH-1?i+HW:i,gy>0?i-HW:i])if(WAT[j]>.06)ws=Math.max(ws,HMAP[j]+WAT[j]);
   r=ws>-1e8?R+Math.min(ws,HMAP[i]-.15):R+HMAP[i]-1.4;dp=0}
  pa[v]=GDX[i]*r;pa[v+1]=GDY[i]*r;pa[v+2]=GDZ[i]*r;
  const sh=clamp(dp/1.8,0,1),fo=dp<.35?1-dp/.35:0;ca[v]=.62-.5*sh+.3*fo;ca[v+1]=.86-.36*sh+.1*fo;ca[v+2]=.92-.2*sh+.06*fo}
 T0.mesh.geometry.attributes.position.needsUpdate=true;T0.mesh.geometry.attributes.color.needsUpdate=true;T0.mesh.geometry.computeVertexNormals();T0.dirty=false}
function updWater(dt){wAcc+=dt;let n=0;while(wAcc>1/45&&n<3){wAcc-=1/45;n++;if(walist.length)wStep()}if(wAcc>.2)wAcc=0;
 let b=0;for(let k=0;k<WT.length&&b<10;k++)if(WT[k]&&WT[k].dirty){wBuild(k);b++}}
// water droplets for splashes and spray: little opaque beads with real gravity
const DRN=700,DROPS=[],drMesh=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,0),new THREE.MeshBasicMaterial({color:0xffffff}),DRN);let drI=0;
for(let i=0;i<DRN;i++){DROPS.push({p:new V3(),v:new V3(),life:0,s:.2});drMesh.setMatrixAt(i,ZERO)}drMesh.frustumCulled=false;drMesh.setColorAt(0,new THREE.Color(0xffffff));scene.add(drMesh);
function drop(p,v,s,col){const d=DROPS[drI];d.blood=0;drMesh.setColorAt(drI,_c.set(col||pick([0xe8f8ff,0xbfeaf5,0x8fd8ec])));drI=(drI+1)%DRN;d.p.copy(p);d.v.copy(v);d.life=rnd(.8,1.5);d.s=s;drMesh.instanceColor.needsUpdate=true;return d}
function updDrops(dt){for(let i=0;i<DRN;i++){const d=DROPS[i];if(d.life<=0){if(d.s){d.s=0;drMesh.setMatrixAt(i,ZERO)}continue}
  d.life-=dt;d.v.addScaledVector(_v.copy(d.p).normalize(),-G*.7*dt).multiplyScalar(1-.6*dt);d.p.addScaledVector(d.v,dt);
  const gr=Math.max(GR(d.p),waterR(d.p));if(d.p.length()<gr&&d.v.dot(_v.copy(d.p).normalize())<0){d.life=0;if(d.blood&&Math.random()<.12)splat(d.p,rnd(.18,.4))}
  const k=d.life<=0?0:d.s*Math.min(1,d.life*3);_o.position.copy(d.p);_o.scale.setScalar(k);_o.updateMatrix();drMesh.setMatrixAt(i,_o.matrix)}drMesh.instanceMatrix.needsUpdate=true}
function splash(p,k){const wr=waterR(p)||p.length(),c=p.clone().setLength(wr),up=c.clone().normalize();
 for(let i=0;i<Math.round(60*k+14);i++){const a=rndDir().addScaledVector(up,-rndDir().dot(up)).normalize(),r=rnd(0,1.6*k);drop(c.clone().addScaledVector(a,r),a.multiplyScalar(rnd(2,7)*k).addScaledVector(up,rnd(6,17)*Math.sqrt(k)),rnd(.07,.17)*(.8+k*.3))}
 fxRing(c.clone().addScaledVector(up,.08),up,2.6*k+1,0xdff6ff,.5,.55);fxRing(c.clone().addScaledVector(up,.06),up,1.6*k+.6,0xbfeaf5,.35,.45);
 dust(c.clone().addScaledVector(up,.6*k),1.5*k,Math.round(2+2*k),0xd8eef6);sfx('splash',c,Math.min(1,.35+k*.4))}
function wake(p,v,k){const wr=waterR(p);if(!wr)return;const c=p.clone().setLength(wr),up=c.clone().normalize(),sd=new V3().crossVectors(v,up).normalize();
 for(let i=0;i<Math.round(3*k);i++){const sg=Math.random()<.5?1:-1;drop(c.clone().addScaledVector(sd,sg*rnd(.3,.9)),sd.clone().multiplyScalar(sg*rnd(2,5)*k).addScaledVector(up,rnd(3,7)*k).addScaledVector(v,-.05),rnd(.06,.13))}
 if(Math.random()<.35)fxRing(c.clone().addScaledVector(up,.06),up,1.2+k,0xdff6ff,.4,.7)}
// a blast that digs into water throws it out; the hole then floods back in from around it
function waterBlast(n,rad){let gone=0;stamp(n,(rad*.9)/R,(i,d)=>{if(WAT[i]>0){gone+=WAT[i];WAT[i]=0}});wWakeArea(n,rad+10);
 if(gone>2)splash(n.clone().setLength(R+hAt(n)),clamp(gone/60,.6,2.6))}

// dig a crater into the terrain and drag the ground, roads and water down with it
function crater(p,rad,depth){const n=p.clone().normalize(),chord=2*R*Math.sin(Math.min(1.5,(rad+6)/R)/2),c2=chord*chord,touched=[];
 const aR=(rad+6)/R*1.15;for(const m of terrainMeshes){const pa=m.geometry.attributes.position,arr=pa.array,idx=[];for(const i of terrCand(m,n,aR)){const dx=arr[i*3]-n.x*R,dy=arr[i*3+1]-n.y*R,dz=arr[i*3+2]-n.z*R;if(dx*dx+dy*dy+dz*dz<c2*1.1)idx.push(i)}
  const off=idx.map(i=>{_v.fromBufferAttribute(pa,i);return _v.length()-R-hAt(_v)});touched.push({m,idx,off})}
 if(typeof waterBlast==='function')waterBlast(n,rad);if(typeof addDanger==='function')addDanger(p,rad+30);for(const c of gs.cars)if(!c.dead&&!c.fly&&!c.held&&!c.thrown&&c.g.position.distanceTo(p)<rad+2){const o=c.g.position.clone().sub(p);o.addScaledVector(n,-o.dot(n));launchCar(c,o.lengthSq()>.01?o.normalize():rndDir())}
 stamp(n,(rad+5)/R,(i,d)=>{const f=d<rad?-depth*Math.cos(d/rad*Math.PI/2)**1.5:0,rim=d>rad*.75&&d<rad+5?1.6*Math.sin((d-rad*.75)/(rad*.25+5)*Math.PI):0;HMAP[i]=Math.min(HMAP[i],0)+f+rim;HMASK[i]=4});
 for(const{m,idx,off}of touched){const pa=m.geometry.attributes.position,col=m.geometry.attributes.color,isGround=m.userData.ground;
  idx.forEach((i,j)=>{_v.fromBufferAttribute(pa,i);const l=R+hAt(_v)+off[j];_v.setLength(l);pa.setXYZ(i,_v.x,_v.y,_v.z);
   if(isGround&&col){const d=_v.clone().normalize().angleTo(n)*R;if(d<rad+2){const s=clamp(1-d/(rad+2),0,1)*.75;col.setXYZ(i,col.getX(i)*(1-s)+.18*s,col.getY(i)*(1-s)+.1*s,col.getZ(i)*(1-s)+.2*s)}}});
  pa.needsUpdate=true;if(col)col.needsUpdate=true;
  const nr=m.geometry.attributes.normal,tris=new Set(idx.map(i=>Math.floor(i/3)));const A=new V3(),B=new V3(),Cc=new V3();
  for(const t of tris){A.fromBufferAttribute(pa,t*3);B.fromBufferAttribute(pa,t*3+1);Cc.fromBufferAttribute(pa,t*3+2);const nn=B.sub(A).cross(Cc.sub(A)).normalize();for(let q=0;q<3;q++)nr.setXYZ(t*3+q,nn.x,nn.y,nn.z)}
  nr.needsUpdate=true}}

// ---------- converging energy: glowing motes that spiral in from far away onto a charging attack
const CVN=1400,CVG=new THREE.IcosahedronGeometry(1,1),cvMesh=new THREE.InstancedMesh(CVG,new THREE.MeshBasicMaterial({toneMapped:false}),CVN),cvGlow=new THREE.InstancedMesh(CVG,new THREE.MeshBasicMaterial({transparent:true,opacity:.55,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false}),CVN);
cvMesh.frustumCulled=cvGlow.frustumCulled=false;scene.add(cvMesh,cvGlow);const CV=[];let cvI=0;
for(let i=0;i<CVN;i++){CV.push({a:new V3(),ax:new V3(),tg:null,t:1,dur:1,s:.2});cvMesh.setMatrixAt(i,ZERO);cvMesh.setColorAt(i,_c.set(0xffffff));cvGlow.setMatrixAt(i,ZERO);cvGlow.setColorAt(i,_c)}
function converge(tg,n,r0,r1,cols,size){for(let i=0;i<n;i++){const c=CV[cvI],id=cvI;cvI=(cvI+1)%CVN;c.tg=tg;c.a.copy(tg).add(rndDir().multiplyScalar(rnd(r0,r1)));c.ax.copy(rndDir());c.t=0;c.dur=rnd(.55,1);c.s=size*rnd(.6,1.3);const col=pick(cols);cvMesh.setColorAt(id,_c.set(col));cvGlow.setColorAt(id,_c.set(col===0xffffff?cols[0]:col))}cvMesh.instanceColor.needsUpdate=cvGlow.instanceColor.needsUpdate=true}
function updConverge(dt){for(let i=0;i<CVN;i++){const c=CV[i];if(c.t>=1){if(c.tg){c.tg=null;cvMesh.setMatrixAt(i,ZERO);cvGlow.setMatrixAt(i,ZERO)}continue}
 c.t=Math.min(1,c.t+dt/c.dur);const k=c.t*c.t;_v.copy(c.a).sub(c.tg).applyAxisAngle(c.ax,c.t*3.5).multiplyScalar(1-k);_o.position.copy(c.tg).add(_v);
 _v.copy(c.tg).sub(_o.position);const dl=_v.length();if(dl>.01)_o.quaternion.setFromUnitVectors(ZAX,_v.divideScalar(dl));const ss=c.s*(.55+c.t*.8);_o.scale.set(ss,ss,ss*(1+2.6*(1-c.t)));_o.updateMatrix();cvMesh.setMatrixAt(i,_o.matrix);
 _o.scale.multiplyScalar(1.7);_o.updateMatrix();cvGlow.setMatrixAt(i,_o.matrix)}cvMesh.instanceMatrix.needsUpdate=cvGlow.instanceMatrix.needsUpdate=true}
let atmoTarget=new THREE.Color(.85,.1,.45);
const BALLC=[0xff1fb4,0xff4fd8,0xb53cff,0xffffff,0xff2a6a],BEAMC=[0x00d8ff,0x38f2ff,0x2f6bff,0xffffff,0x7dfcff];
// the Rival's beam: cupped hands, cyan charge, then a ray with a comet head that bores through buildings and detonates on you or the ground
function beamFire(e,up,s){const fd1=P.pos.clone().sub(e.pos);fd1.addScaledVector(up,-fd1.dot(up)).normalize();const hands=e.pos.clone().addScaledVector(up,1.75*s).addScaledVector(new V3().crossVectors(fd1,up).normalize(),.55*s).addScaledVector(fd1,1.5*s),aim=P.pos.clone().addScaledVector(P.pos.clone().normalize(),1.2).addScaledVector(P.vel,.2),dir=aim.sub(hands).normalize();
 const outer=new THREE.Mesh(BEAM,fxMat(0x3fd8ff,.55)),core=new THREE.Mesh(BEAM,new THREE.MeshBasicMaterial({color:0xe8fdff,transparent:true,opacity:.95})),
  head=new THREE.Group(),hc=new THREE.Mesh(SPH,new THREE.MeshBasicMaterial({color:0xf2feff})),hg=new THREE.Mesh(SPH,fxMat(0x5fe8ff,.6)),tail=new THREE.Mesh(new THREE.ConeGeometry(1,1,24,1,true),fxMat(0x8fe8ff,.5));
 hg.scale.setScalar(1.6);tail.rotation.x=Math.PI/2;tail.position.z=-1.6;tail.scale.set(1.5,3.4,1.5);tail.material.side=THREE.DoubleSide;head.add(hg,hc,tail);head.scale.setScalar(2.8);
 gs.world.add(outer,core,head);e.beam={orig:hands,dir,len:0,outer,core,head,fade:-1,icd:0};e.st='beam';e.t=0;if(e.orbB){gs.world.remove(e.orbB);e.orbB=null}
 gs.shake=Math.max(gs.shake,.5);sfx('heavy',hands);sfx('whoosh',hands);fxRing(hands,dir,7,0x9ff4ff,.35,.8);starFlash(hands,10,0x9ff4ff,.25)}
function updBeam(e,dt){const b=e.beam;if(!b)return;
 if(b.fade>=0){b.fade+=dt;const o=Math.max(0,1-b.fade/.4);b.outer.material.opacity=.55*o;b.core.material.opacity=.95*o;b.head.visible=false;if(b.fade>.4){gs.world.remove(b.outer,b.core,b.head);e.beam=null}return}
 const chest=P.pos.clone().addScaledVector(P.pos.clone().normalize(),1.2);b.dir.lerp(chest.clone().sub(b.orig).normalize(),1-Math.exp(-.7*dt)).normalize();
 const step=95*dt;let hit=null;
 for(let k=0;k<4&&!hit;k++){b.len+=step/4;const tip=b.orig.clone().addScaledVector(b.dir,b.len);
  if(tip.distanceTo(chest)<4)hit=tip;else if(tip.length()<GR(tip)+1.2)hit=tip;else if(b.len>170)hit=tip;
  else{const n=carveAll(tip,3.2,.5,b.dir,1.6)+carvePieces(tip,3.4,4);if(n&&b.icd<=0){b.icd=.08;sparks(tip,18,16,BEAMC,b.dir);dust(tip,2.5,1,0x9fd8e8);sfx('hit',tip,.6)}knockProps(tip,6,20,b.dir)}}
 b.icd-=dt;const tip=b.orig.clone().addScaledVector(b.dir,b.len),mid=b.orig.clone().addScaledVector(b.dir,b.len/2),w=1+.12*Math.sin(gs.T*50);
 for(const[m,r]of[[b.outer,4.2*w],[b.core,1.9]]){m.position.copy(mid);m.quaternion.setFromUnitVectors(YAX,b.dir);m.scale.set(r,b.len,r)}
 b.head.position.copy(tip);b.head.quaternion.setFromUnitVectors(ZAX,b.dir);b.head.scale.setScalar(2.8*w);
 if(Math.random()<.9)sparkV(tip.clone().add(rndDir().multiplyScalar(3)),b.dir.clone().multiplyScalar(-rnd(10,25)).add(rndDir().multiplyScalar(6)),pick(BEAMC),.35);
 gs.atmo=Math.max(gs.atmo,.9);rumble(.25);
 if(hit){novaStart(hit,true);b.fade=0;e.st='hover';e.t=0}}

// ---------- the hero's own energy attacks: Q charges a golden energy ball, E an emerald beam
const PBALL={c1:0xfffbe8,c2:0xffb52e,c3:0xffd86b,ring:0xffe6a8,sp:[0xffd166,0xffffff,0xff9b3c,0xfff1a8],at:[1,.62,.12]},PBEAM={c1:0xf0fff4,c2:0x2fe88a,c3:0x8affc0,ring:0xc8ffe0,sp:[0x5affa0,0xffffff,0xb6ff6a,0x2fe88a],at:[.15,.95,.45]};
gs.PB=null;
const ABCD={ball:0,beam:0,laser:0};
function abStart(kind){if(gs.state!=='play'||P.ab||gs.PB||LZ||P.rag||P.intro||gs.grab||gs.HOLD)return;if(ABCD[kind]>0){sfx('whiff');toast(kind==='ball'?'Energy ball recharging':'Beam recharging',ABCD[kind].toFixed(1)+'s');return}
 const o=new THREE.Group(),pal=kind==='ball'?PBALL:PBEAM,cm=new THREE.Mesh(SPH,new THREE.MeshBasicMaterial({color:pal.c1})),mm=new THREE.Mesh(SPH,new THREE.MeshBasicMaterial({color:pal.c2,transparent:true,opacity:.8})),gm=new THREE.Mesh(SPH,fxMat(pal.c3,.45));
 cm.scale.setScalar(.55);gm.scale.setScalar(1.5);o.add(gm,mm,cm);if(kind==='ball'){const tr=new THREE.Mesh(new THREE.TorusGeometry(1.35,.06,6,40),fxMat(0xffffff,.7));o.add(tr);o.userData.tr=tr}
 gs.world.add(o);P.ab={kind,t:0,o,pal};sfx('charged',null,.6)}
function abPoint(kind){const up=P.pos.clone().normalize(),f=camDir(),r=new V3().crossVectors(P.fwd,up).normalize(),q=Math.min(1,P.ab?P.ab.t/1.7:1);
 if(kind==='ball')return P.pos.clone().addScaledVector(up,1.5).addScaledVector(f,1.2+(.25+1.5*q)*.9);
 return P.pos.clone().addScaledVector(up,1.15).addScaledVector(r,.75).addScaledVector(P.fwd,-.35)}
function updAb(dt){ABCD.ball=Math.max(0,ABCD.ball-dt);ABCD.beam=Math.max(0,ABCD.beam-dt);ABCD.laser=Math.max(0,ABCD.laser-dt);updLaser(dt);const A=P.ab;if(A){A.t+=dt;const q=Math.min(1,A.t/1.7),p=abPoint(A.kind);A.o.position.copy(p);
  const sz=A.kind==='ball'?(.25+1.5*q):(.2+.9*q);A.o.scale.setScalar(sz*(1+.08*Math.sin(gs.T*34)));if(A.o.userData.tr)A.o.userData.tr.rotation.z+=dt*(2+6*q);
  if(Math.random()<.55)converge(p,1+Math.round(q*2),7,20,A.pal.sp,.08+q*.05);for(let i=0;i<(Math.random()<.5?1:0)+q*1.5;i++){const src=p.clone().add(rndDir().multiplyScalar(rnd(5,12)));sparkV(src,p.clone().sub(src).multiplyScalar(rnd(1.8,2.4)),pick(A.pal.sp),.4)}
  if(Math.random()<.12+q*.2)fxBeam(p,p.clone().add(rndDir().multiplyScalar(sz*rnd(1.2,2.2))),pick([0xffffff,A.pal.c3]),.05+.04*q,.07,.95);
  atmoTarget.setRGB(A.pal.at[0],A.pal.at[1],A.pal.at[2]);gs.atmo=Math.max(gs.atmo,q*.6);rumble(.03+.08*q);if(q>=1&&!A.full){A.full=1;starFlash(p,4,0xffffff,.2);sfx('charged',p,.4)}}
 if(gs.PB)updPBeam(dt)}
// R: eye lasers. a thin cutting beam for 3s that follows where you look; it slices through buildings, falling pieces,
// the ground, cars and enemies, with no explosion: just molten sparks and a glowing cut
let LZ=null,LZA=null;
function laserStart(){if(gs.state!=='play'||LZ||P.ab||gs.PB||P.rag||P.intro||gs.grab||gs.HOLD)return;if(ABCD.laser>0){sfx('whiff');toast('Laser recharging',ABCD.laser.toFixed(1)+'s');return}
 ABCD.laser=12;const mk=()=>{const o=new THREE.Mesh(BEAM,fxMat(0xff3b5c,.6)),c=new THREE.Mesh(BEAM,new THREE.MeshBasicMaterial({color:0xfff0f2,transparent:true,opacity:.95}));gs.world.add(o,c);return[o,c]};
 const spot=new THREE.Group(),sg=new THREE.Mesh(SPH,fxMat(0xff6a3c,.6)),sc=new THREE.Mesh(SPH,new THREE.MeshBasicMaterial({color:0xfff4d8}));sc.scale.setScalar(.45);spot.add(sg,sc);gs.world.add(spot);
 LZ={t:0,bm:[mk(),mk()],spot,gT:0,sT:0,last:null};sfx('charged',null,.5);starFlash(P.pos.clone().addScaledVector(P.pos.clone().normalize(),2),3,0xff8a9a,.15)}
function laserEnd(){if(!LZ)return;for(const[o,c]of LZ.bm)gs.world.remove(o,c);gs.world.remove(LZ.spot);LZ=null;if(LZA&&AC)LZA.g.gain.setTargetAtTime(0,AC.currentTime,.05)}
function laserHum(v,cut){const a=AC;if(!a||!AU)return;try{if(!LZA){const g=a.createGain();g.gain.value=0;const o1=a.createOscillator(),o2=a.createOscillator();o1.type='sawtooth';o2.type='sawtooth';o1.frequency.value=196;o2.frequency.value=199.5;
  const bp=a.createBiquadFilter();bp.type='bandpass';bp.Q.value=6;bp.frequency.value=1200;const nz=a.createBufferSource();nz.buffer=AU.white;nz.loop=true;const hp=a.createBiquadFilter();hp.type='highpass';hp.frequency.value=3500;const ng=a.createGain();ng.gain.value=0;
  o1.connect(bp);o2.connect(bp);bp.connect(g);nz.connect(hp);hp.connect(ng);ng.connect(g);g.connect(AU.master);o1.start();o2.start();nz.start();LZA={g,bp,ng}}
 const t=a.currentTime;LZA.g.gain.setTargetAtTime(gs.muted?0:v*.22,t,.04);LZA.bp.frequency.setTargetAtTime(1100+400*Math.sin(gs.T*9),t,.03);LZA.ng.gain.setTargetAtTime(cut?.5:.08,t,.03)}catch(err){}}
function updLaser(dt){if(!LZ)return;if(P.rag||gs.state!=='play'){laserEnd();return}LZ.t+=dt;if(LZ.t>=2){laserEnd();return}
 const a=Math.min(1,LZ.t/.12)*Math.min(1,(2-LZ.t)/.25),up=P.pos.clone().normalize(),f=camDir(),o=camera.position.clone();
 // find what the crosshair is on
 let s0=Math.max(0,P.pos.clone().sub(o).dot(f))+1.2,hit=null,kind=null,he=null;
 for(let s=s0;s<260;s+=.7){const q=o.clone().addScaledVector(f,s);
  if(q.length()<GR(q)+.05){hit=q;kind='g';break}const wr=waterR(q);if(wr&&q.length()<wr){hit=q;kind='w';break}
  if(solidAt(q)){hit=q;kind='b';break}if(pieceAt(q)){hit=q;kind='p';break}
  for(const e of gs.enemies)if(!e.ko&&!e.dead&&!e.held&&!e.thrown&&capDist(e,q)<.4){hit=q;kind='e';he=e;break}if(he)break;
  for(const c of gs.cars)if(!c.dead&&!c.held&&!c.thrown&&c.g.position.distanceToSquared(q)<3){hit=q;kind='c';he=c;break}if(he)break}
 if(!hit)hit=o.clone().addScaledVector(f,260);
 // the beams: one from each eye
 const hw=new V3();hero.head.getWorldPosition(hw);const rt=new V3().crossVectors(P.fwd,up).normalize(),fl=1+.25*Math.sin(gs.T*70);
 LZ.bm.forEach(([ob,cb],i)=>{const e0=hw.clone().addScaledVector(P.fwd,.3).addScaledVector(rt,i?.11:-.11).addScaledVector(up,.04),d=hit.clone().sub(e0),l=d.length();d.divideScalar(l||1);
  for(const m of[ob,cb]){m.position.copy(e0).addScaledVector(d,l/2);m.quaternion.setFromUnitVectors(YAX,d)}ob.scale.set(.36*a*fl,l,.36*a*fl);cb.scale.set(.13*a,l,.13*a);ob.material.opacity=.6*a});
 LZ.spot.position.copy(hit);LZ.spot.scale.setScalar((kind?1.4:.01)*a*(1+.25*Math.sin(gs.T*60)));
 // small glowing motes crackling along the beams
 {const e0=hw.clone().addScaledVector(P.fwd,.3),dl=hit.distanceTo(e0);for(let i=0;i<4;i++){const q=e0.clone().lerp(hit,Math.random()*Math.min(1,60/(dl||1)));sparkV(q.add(rndDir().multiplyScalar(rnd(.1,.45))),rndDir().multiplyScalar(rnd(1,3)).addScaledVector(f,rnd(2,6)),pick([0xff3b5c,0xff8a9a,0xffd0d8,0xffb36b]),rnd(.15,.3))}}
 let cut=false;
 if(a>.4&&kind){
  if(kind==='b'||kind==='p'){const n=carveAll(hit,1.05,.06,f,.4)+carvePieces(hit,1.15,1);if(n)cut=true}
  else if(kind==='g'){LZ.gT-=dt;if(LZ.gT<=0&&(!LZ.last||LZ.last.distanceTo(hit)>.9)){LZ.gT=.07;LZ.last=hit.clone();crater(hit.clone().setLength(GR(hit)),1.15,.6);cut=true}}
  else if(kind==='e'){cut=true;if(he.type==='jet'){he.lastHit=hit.clone();jetShatter(he,f.clone(),hit)}else damageEnemy(he,(he.type==='rival'||he.type==='boss'?70:he.type==='armor'?110:200)*dt,null,hit.clone())}
  else if(kind==='c'){explodeCar(he);cut=true}
  knockProps(hit,1.6,6,f);
  if(kind!=='w')for(let i=0;i<(cut?3:1);i++)sparkV(hit.clone(),rndDir().addScaledVector(hit.clone().normalize(),.8).normalize().multiplyScalar(rnd(6,16)),pick([0xffd166,0xff7a2e,0xfff1c0,0xff3b5c]),rnd(.3,.6));
  LZ.sT-=dt;if(LZ.sT<=0){LZ.sT=.09;dust(hit.clone(),kind==='w'?1.4:.7,1,kind==='w'?0xe6f2f6:0x4a4246);if(cut||kind==='w')sfx('laser',hit,.25)}}
 laserHum(a,cut);rumble(.02);atmoTarget.setRGB(.9,.25,.35);gs.atmo=Math.max(gs.atmo,.18*a)}
function abCancel(){const A=P.ab;if(!A)return;P.ab=null;const p=A.o.position.clone();gs.world.remove(A.o);sparks(p,18,9,A.pal.sp);fxSphere(p,1.5,A.pal.c3,.25,.5);sfx('whiff')}
function abRelease(kind,dirO){const A=P.ab;if(!A||A.kind!==kind)return;P.ab=null;const q=Math.min(1,A.t/1.7),p=A.o.position.clone();gs.world.remove(A.o);
 if(q<.18){sparks(p,10,6,A.pal.sp);return}
 const f=dirO?dirO.clone():camDir(),ks=.3+.7*q;P.abT=0;ABCD[kind]=12;
 if(kind==='ball'){const g=new THREE.Group();for(const c of A.o.children)g.add(c);g.scale.copy(A.o.scale);g.position.copy(p);gs.world.add(g);
  gs.projs.push({m:g,v:f.clone().multiplyScalar(62),life:4,kind:'pe',ks,sz:A.o.scale.x,t:0});sfx('whoosh',p);sfx('heavy',p,.4);fxRing(p,f,2.2*A.o.scale.x,0xffe6a8,.3,.8);gs.shake=Math.max(gs.shake,.3)}
 else{const outer=new THREE.Mesh(BEAM,fxMat(0x3fe89a,.55)),core=new THREE.Mesh(BEAM,new THREE.MeshBasicMaterial({color:0xeafff2,transparent:true,opacity:.95})),head=new THREE.Group(),
   hc=new THREE.Mesh(SPH,new THREE.MeshBasicMaterial({color:0xf2fff6})),hg=new THREE.Mesh(SPH,fxMat(0x5affa0,.6)),tail=new THREE.Mesh(new THREE.ConeGeometry(1,1,24,1,true),fxMat(0x9affc8,.5));
  hg.scale.setScalar(1.6);tail.rotation.x=Math.PI/2;tail.position.z=-1.6;tail.scale.set(1.5,3.4,1.5);tail.material.side=THREE.DoubleSide;head.add(hg,hc,tail);gs.world.add(outer,core,head);
  const up=P.pos.clone().normalize(),hand=P.pos.clone().addScaledVector(up,1.55).addScaledVector(new V3().crossVectors(P.fwd,up).normalize(),.45).addScaledVector(f,1.2);
  gs.PB={orig:hand,dir:f.clone(),len:0,outer,core,head,fade:-1,icd:0,ks,w:ks};sfx('heavy',hand);sfx('whoosh',hand);fxRing(hand,f,4*ks,0xb6ffd8,.35,.8);starFlash(hand,6,0xb6ffd8,.25);gs.shake=Math.max(gs.shake,.4)}}
function updPBeam(dt){const b=gs.PB;
 if(b.fade>=0){b.fade+=dt;const o=Math.max(0,1-b.fade/.4);b.outer.material.opacity=.55*o;b.core.material.opacity=.95*o;b.head.visible=false;if(b.fade>.4){gs.world.remove(b.outer,b.core,b.head);gs.PB=null}return}
 const step=110*dt;let hit=null;
 for(let k=0;k<4&&!hit;k++){b.len+=step/4;const tip=b.orig.clone().addScaledVector(b.dir,b.len);
  if(tip.length()<GR(tip)+1)hit=tip;else if(b.len>220)hit=tip;else{for(const e of gs.enemies)if(!e.ko&&!e.held&&!e.thrown&&capDist(e,tip)<2.4*b.w+.6){hit=tip;break}
   if(!hit){const n=carveAll(tip,2.6*b.w+.6,.5,b.dir,1.6)+carvePieces(tip,2.8*b.w+.6,4);if(n&&b.icd<=0){b.icd=.08;sparks(tip,14,16,PBEAM.sp,b.dir);dust(tip,2,1,0x9fe8c0);sfx('hit',tip,.5)}knockProps(tip,5,20,b.dir);
    for(const c of gs.cars)if(!c.dead&&!c.fly&&c.g.position.distanceTo(tip)<3)launchCar(c,b.dir)}}}
 b.icd-=dt;const tip=b.orig.clone().addScaledVector(b.dir,b.len),mid=b.orig.clone().addScaledVector(b.dir,b.len/2),w=1+.12*Math.sin(gs.T*50);
 for(const[m,r]of[[b.outer,3.2*b.w*w],[b.core,1.4*b.w]]){m.position.copy(mid);m.quaternion.setFromUnitVectors(YAX,b.dir);m.scale.set(r,b.len,r)}
 b.head.position.copy(tip);b.head.quaternion.setFromUnitVectors(ZAX,b.dir);b.head.scale.setScalar(2.2*b.w*w);
 if(Math.random()<.9)sparkV(tip.clone().add(rndDir().multiplyScalar(2)),b.dir.clone().multiplyScalar(-rnd(10,25)).add(rndDir().multiplyScalar(6)),pick(PBEAM.sp),.35);
 atmoTarget.setRGB(.15,.95,.45);gs.atmo=Math.max(gs.atmo,.6);rumble(.12);
 if(hit){novaStart(hit,PBEAM,{s:b.ks});b.fade=0}}
function fire(e,mi,target,kind){e.m.root.updateMatrixWorld(true);const mp=e.m.muzzles[mi].getWorldPosition(new V3());
 const dir=target.clone().sub(mp).normalize(),up=mp.clone().normalize();
 if(kind==='b'){dir.add(rndDir().multiplyScalar(.045)).normalize();const m=new THREE.Mesh(TRACER,new THREE.MeshBasicMaterial({color:0xffe08a}));
  m.position.copy(mp);m.quaternion.setFromUnitVectors(ZAX,dir);gs.world.add(m);gs.projs.push({m,v:dir.multiplyScalar(34),life:2.5,kind,dmg:2.5});fxSphere(mp,.35,0xffe08a,.06,.8)}
 else{const spd=19,t=target.distanceTo(mp)/spd,m=new THREE.Mesh(SPH,new THREE.MeshBasicMaterial({color:0xff7a3c}));m.scale.setScalar(.38);m.position.copy(mp);gs.world.add(m);
  gs.projs.push({m,v:dir.multiplyScalar(spd).addScaledVector(up,.5*G*.3*t),life:5,kind,dmg:e.type==='boss'?20:16});fxSphere(mp,1,0xff7a3c,.12,.7)}}
function explode(p,rad,dmg){knockProps(p,rad*1.6,15);sparks(p,20,14,[0xffb36b,0xfff1a8,0xff6a3c]);starFlash(p,rad*1.6,0xffa060,.18);burst(p,0xff8a3c,8,.5,8);burst(p,0x55504a,6,.5,6);fxSphere(p,rad,0xff8a3c,.3,.6);dust(p,3,2,0x6a625a);sfx('boom',p,.7);carveAll(p,2.6,.7,null);
 const hd=P.pos.clone().addScaledVector(P.pos.clone().normalize(),1),d=hd.distanceTo(p);if(d<rad)hurt(Math.round(dmg*(1-d/rad*.5)));
 for(const c of gs.cars)if(!c.dead&&!c.fly&&c.g.position.distanceTo(p)<rad)explodeCar(c);
 gs.shake=Math.max(gs.shake,clamp(1-d/40,0,1)*.35)}
function updProjs(dt){const hd=P.pos.clone().addScaledVector(P.pos.clone().normalize(),1.1);
 for(const pr of gs.projs){pr.life-=dt;const p=pr.m.position,up=_v.copy(p).normalize();if(pr.kind==='s')pr.v.addScaledVector(up,-G*.3*dt);p.addScaledVector(pr.v,dt);
  const dHit=hd.distanceTo(p);
  if(pr.kind==='e'){pr.t+=dt;if(pr.t<.5)pr.v.lerp(hd.clone().sub(p).normalize().multiplyScalar(64),1-Math.exp(-.8*dt));pr.m.rotation.y+=dt*6;gs.atmo=Math.max(gs.atmo,.8);
   if(Math.random()<.8)sparkV(p.clone().add(rndDir().multiplyScalar(4)),pr.v.clone().multiplyScalar(-.3),pick([0xff4fd0,0xffffff]),.3);
   if(dHit<4||p.length()<GR(p)+1.5||solidAt(p)||pr.life<=0){novaStart(p.clone());pr.life=0}}
  else if(pr.kind==='missile'){pr.t+=dt;const want=hd.clone().sub(p).normalize(),cur=pr.v.clone().normalize(),a2=Math.acos(clamp(cur.dot(want),-1,1));
   if(pr.t>.25&&a2>1e-4){const ax=new V3().crossVectors(cur,want).normalize();cur.applyAxisAngle(ax,Math.min(a2,2.1*dt))}pr.v.copy(cur).multiplyScalar(Math.min(58,52+pr.t*4));pr.m.lookAt(p.clone().add(pr.v));gs.MISW=1;
   if(Math.random()<.9)dust(p.clone().addScaledVector(cur,-.8),.5,1,0xe0dcd4);if(dHit<2.2||p.length()<GR(p)+.3||solidAt(p)||pieceAt(p)||pr.life<=0){missileBlast(p.clone());pr.life=0}}
  else if(pr.kind==='shell'){pr.v.addScaledVector(up,-pr.g*dt);if(Math.random()<.6)sparkV(p.clone(),pr.v.clone().multiplyScalar(-.15).add(rndDir().multiplyScalar(2)),pick([0xffa040,0xffd166]),.3);if(Math.random()<.25)dust(p.clone(),.7,1,0x9a9080);
   if(dHit<2.2||p.length()<GR(p)+.3||solidAt(p)||pieceAt(p)||pr.life<=0){shellBlast(p.clone());pr.life=0}}
  else if(pr.kind==='pe'){pr.t+=dt;pr.m.rotation.y+=dt*6;gs.atmo=Math.max(gs.atmo,.5);if(Math.random()<.8)sparkV(p.clone().add(rndDir().multiplyScalar(2*pr.sz)),pr.v.clone().multiplyScalar(-.3),pick(PBALL.sp),.3);
   let hitE=false;for(const e of gs.enemies)if(!e.ko&&!e.held&&!e.thrown&&capDist(e,p)<pr.sz+1){hitE=true;break}
   if(hitE||p.length()<GR(p)+.6*pr.sz||solidAt(p)||pr.life<=0){novaStart(p.clone(),PBALL,{s:pr.ks});pr.life=0}}
  else if(pr.kind==='b'){if(dHit<.75){hurt(pr.dmg);pr.life=0}else if(p.length()<GR(p)||solidAt(p)){pr.life=0;burst(p,0xffe08a,1,.12,3)}}
  else if(dHit<1.3||p.length()<GR(p)+.2||solidAt(p)||pr.life<=0){explode(p,3.8,pr.dmg);pr.life=0}}
 gs.projs=gs.projs.filter(pr=>{if(pr.life>0)return true;gs.world.remove(pr.m);return false})}
let SNIPED=0;
function solidAtEx(p,skip){for(const b of gs.buildings){if(b===skip||b.mid.distanceToSquared(p)>b.br*b.br)continue;toLocal(b,p,_L);const i=Math.round(_L.x/S+(b.nx-1)/2),j=Math.floor(_L.y/S),k=Math.round(_L.z/S+(b.nz-1)/2);if(i>=0&&j>=0&&k>=0&&i<b.nx&&j<b.ny&&k<b.nz&&b.occ[idx(b,i,j,k)])return b}return null}
function sightLine(a,b,skip){const d=b.clone().sub(a),l=d.length();d.divideScalar(l);const q=new V3();for(let t=1.6;t<l-1.2;t+=1.2){q.copy(a).addScaledVector(d,t);if(q.length()<GR(q)+.2||solidAtEx(q,skip))return false}return true}
let SHW=[];gs.armorT=45;gs.lmDown=0;gs.LMS=[];
function fireShell(e,mp,chest,up){const d=chest.distanceTo(mp),Tf=clamp(d/34,1.4,3.4),tgt=chest.clone().addScaledVector(P.vel,Tf*.6),g=G*.8,mu=mp.clone().add(tgt).normalize();
 const v=tgt.clone().sub(mp).divideScalar(Tf).addScaledVector(mu,.5*g*Tf),m=new THREE.Group(),sh=new THREE.Mesh(FICO,mat(0x2c2a26)),gl=new THREE.Mesh(SPH,fxMat(0xffa040,.6));sh.scale.set(.3,.3,.6);gl.scale.setScalar(.55);m.add(sh,gl);m.position.copy(mp);gs.world.add(m);
 gs.projs.push({m,v,life:Tf+2.5,kind:'shell',g,dmg:40});fxSphere(mp,1.6,0xffd08a,.25,.7);sparks(mp,20,14,[0xffd166,0xff8a3c]);dust(mp,2.5,3,0x8a8070);sfx('boom',mp,.7)}
function shellBlast(p){const up=p.clone().normalize(),gr=GR(p);carveAll(p,4.5,.7,null,1.6);carvePieces(p,4.8,4);if(p.length()<gr+2)crater(p.clone().setLength(gr),3.6,1.5);knockProps(p,10,24);
 for(const o of gs.enemies)if(!o.ko&&!o.thrown&&!o.held&&o.type!=='rival'&&capDist(o,p)<6)damageEnemy(o,120,o.pos.clone().sub(p).normalize());for(const c of gs.cars)if(!c.dead&&!c.fly&&c.g.position.distanceTo(p)<7)explodeCar(c);
 const ch=P.pos.clone().addScaledVector(P.pos.clone().normalize(),1.1),d=ch.distanceTo(p);if(d<9){hurt(Math.round(40*(1-d/9))+8);const aw=ch.clone().sub(p);const pu=P.pos.clone().normalize();aw.addScaledVector(pu,-aw.dot(pu));if(aw.lengthSq()<.01)aw.copy(P.fwd);aw.normalize();if(d<6&&!P.rag)ragdoll(aw.multiplyScalar(32).addScaledVector(pu,14));else P.vel.addScaledVector(aw,12).addScaledVector(pu,6)}
 fxSphere(p,6,0xff8a3c,.45,.5);fxSphere(p,3,0xffffff,.3,.7);fxRing(p.clone().addScaledVector(up,.3),up,11,0xffd9b8,.5,.6);sparks(p,70,22,[0xffd166,0xff8a3c,0xffffff]);burst(p,0x3a3530,14,.7,10);dust(p,5,5,0x6a6058);
 impactFrame(p,p.distanceTo(P.pos)<45?1:0);gs.shake=Math.max(gs.shake,clamp(1-p.distanceTo(P.pos)/80,0,1)*.8);sfx('heavy',p);sfx('boom',p)}
function updEnemies(dt){SNIPED=0;SHW=[];gs.JETW=0;gs.MISW=0;
 const pu=P.pos.clone().normalize(),chest=P.pos.clone().addScaledVector(pu,1.2);
 for(const e of gs.enemies){
  const up=e.pos.clone().normalize(),s=e.d.s,m=e.m;
  if(e.held||e.thrown)continue;
  if(e.type==='rival'){updRival(e,dt);continue}
  if(e.type==='jet'){updJet(e,dt);continue}
  if(e.grabbed){m.armorM.emissive.setScalar(.15+.15*Math.sin(gs.T*30));continue}
  if(e.ko){e.ko.t+=dt;e.vel.addScaledVector(up,-G*dt);e.pos.addScaledVector(e.vel,dt);m.root.position.copy(e.pos);m.root.rotateOnAxis(e.ko.axis,e.ko.w*dt);
   if(e.gibbed){e.dead=true;continue}if(e.ko.t>.25&&(e.pos.length()<GR(e.pos)+.3||solidAt(e.pos))||e.ko.t>4){e.dead=true;if(e.type!=='armor'&&e.m.head){gib(m.root,e.vel.clone().multiplyScalar(.3),0);splat(e.pos,rnd(1.2,1.8))}else gs.world.remove(m.root);burst(e.pos.clone().setLength(Math.max(R+.5,e.pos.length())),e.d.armor,e.type==='tank'?14:6,e.type==='tank'?.6:.35,6)}continue}
  const to=chest.clone().sub(e.pos),dist=to.length(),tan=to.clone().addScaledVector(up,-to.dot(up));if(tan.lengthSq()>1e-6)tan.normalize();else tan.copy(perp(up));
  let sp=0;
  if(e.type==='sniper'){
   if(!e.b.occ[e.ci]){e.ko={t:0,axis:rndDir(),w:3};e.vel.copy(up).multiplyScalar(2);if(e.laser){gs.world.remove(e.laser);e.laser=null}e.b.sniper=null;continue}
  }else{
   const want=new V3(),spd=e.d.spd;
   if(e.type==='soldier'&&e.sq){const q=e.sq;if(q.anchor&&(!q.anchor.b||q.anchor.b.dead))q.anchor=null;let tgt;
    if(q.anchor){const cu=q.anchor.q.clone().normalize(),rel=P.pos.clone().normalize().sub(cu);const pd=P.pos.clone().setLength(R).distanceTo(q.anchor.q);
     if(q.t!==gs.T){q.t=gs.T;if(pd<70){const ref=perp(cu),b=Math.atan2(rel.dot(new V3().crossVectors(cu,ref)),rel.dot(ref));let d=b-q.aa;d=Math.atan2(Math.sin(d),Math.cos(d));q.aa+=clamp(d,-.6*dt,.6*dt)}else q.aa+=q.w*dt*.5}
     const ref=perp(cu),sd=ref.clone().applyAxisAngle(cu,q.aa+e.off.x*.06),ax=new V3().crossVectors(cu,sd).normalize();tgt=cu.clone().applyAxisAngle(ax,-(q.ar+e.off.y)/R).multiplyScalar(R)}
    else{if(q.t!==gs.T){q.t=gs.T;q.ang+=q.w*dt;const alt=P.pos.length()-GR(P.pos);if(alt>14){if(!q.hold){let c=new V3(),n=0;for(const o of gs.enemies)if(o.sq===q&&!o.dead){c.add(o.pos);n++}q.hold=n?c.divideScalar(n).setLength(R):e.pos.clone()}}else q.hold=null}
     if(q.hold){const hu=q.hold.clone().normalize(),r2=perp(hu);tgt=q.hold.clone().addScaledVector(r2,e.off.x*1.4).addScaledVector(new V3().crossVectors(hu,r2),e.off.y*1.4)}
     else{const ref=perp(pu),sd=ref.clone().applyAxisAngle(pu,q.ang),sd2=new V3().crossVectors(pu,sd);tgt=P.pos.clone().setLength(R).addScaledVector(sd,q.r+e.off.x).addScaledVector(sd2,e.off.y)}}
    const dv=tgt.sub(e.pos);dv.addScaledVector(up,-dv.dot(up));const dl=dv.length();
    if(dl>1.2)want.copy(dv).multiplyScalar(Math.min(spd,dl*1.2)/dl);e.stT-=dt;if(e.stT<0){e.strafe*=-1;e.stT=rnd(1.5,3.5)}if(dl<3)want.addScaledVector(new V3().crossVectors(tan,up),e.strafe*1.2)}
   else if(e.type==='soldier'){e.stT-=dt;if(e.stT<0){e.strafe*=-1;e.stT=rnd(1.5,3.5)}
    if(dist>24)want.copy(tan).multiplyScalar(spd);else if(dist<10)want.copy(tan).multiplyScalar(-spd*.8);else want.crossVectors(tan,up).multiplyScalar(e.strafe*spd*.6)}
   else if(e.type==='armor'){if(dist>85)want.copy(tan).multiplyScalar(spd);else if(dist<50)want.copy(tan).multiplyScalar(-spd)}
   else if(dist>(e.type==='boss'?13:8))want.copy(tan).multiplyScalar(spd);
   for(const o of gs.enemies)if(o!==e&&!o.ko&&o.type!=='sniper'){const d=e.pos.distanceTo(o.pos),min=(e.d.r*e.d.s+o.d.r*o.d.s)*1.6;if(d<min&&d>1e-4)want.addScaledVector(e.pos.clone().sub(o.pos).normalize(),(min-d)*3)}
   const vr=e.vel.dot(up),tv=e.vel.clone().addScaledVector(up,-vr);e.stag=(e.stag||0)-dt;if(e.stag>0)tv.multiplyScalar(Math.exp(-2*dt));else tv.lerp(want,1-Math.exp(-6*dt));
   e.vel.copy(tv).addScaledVector(up,vr-G*dt);e.pos.addScaledVector(e.vel,dt);
   const ge=GR(e.pos);if(e.pos.length()<ge){e.pos.setLength(ge);const v=e.vel.dot(up);if(v<0)e.vel.addScaledVector(up,-v)}
   if(e.type==='boss'){e.crush-=dt;if(e.crush<=0){e.crush=.25;for(const h of[2,5,8])carveAll(e.pos.clone().addScaledVector(up,h).addScaledVector(tan,1.5),3.2,1,tan)}}
   else{const c=e.pos.clone().addScaledVector(up,e.d.r*s+.1),c0=c.clone();_nA.set(0,0,0);if(collide(c,e.d.r*s,_nA)){e.pos.add(c.sub(c0));_nA.normalize();const vn=e.vel.dot(_nA);if(vn<0)e.vel.addScaledVector(_nA,-vn)}}
   sp=clamp(tv.length()/Math.max(spd,1),0,1.2)}
  orient(m.root,up,tan);m.root.position.copy(e.pos);
  e.ph+=dt*(4+6*sp);const a=Math.sin(e.ph),b=Math.cos(e.ph);
  m.legs[0].th.rotation.x=a*.7*sp;m.legs[1].th.rotation.x=-a*.7*sp;m.legs[0].kn.rotation.x=-Math.max(0,b)*sp;m.legs[1].kn.rotation.x=-Math.max(0,-b)*sp;
  e.flash-=dt;m.armorM.emissive.setScalar(e.flash>0?.6:0);m.torso.rotation.x=damp(m.torso.rotation.x,e.flash>0||e.stag>0?.4:0,12,dt);
  e.cd-=dt;
  if(e.type==='soldier'){if(e.cd<=0&&dist<48){e.bn=3;e.cd=rnd(2.2,2.8)}if(e.bn>0){e.bt-=dt;if(e.bt<=0){fire(e,0,chest,'b');sfx('shot',e.pos);e.bn--;e.bt=.12}}}
  else if(e.type==='armor'){const tl=chest.clone().sub(e.pos),fwdL=tan.clone(),hgt=tl.dot(up),hz=Math.sqrt(Math.max(1,tl.lengthSq()-hgt*hgt));m.barrel.rotation.x=clamp(Math.atan2(hgt,hz)+.12,-.15,.6);
   e.m.root.updateMatrixWorld(true);const mp=m.muzzles[0].getWorldPosition(new V3());
   if(!e.sh){m.beacon.visible=false;if(e.cd<=0&&dist<140){{{const j=perp(up).applyAxisAngle(up,rnd(0,6.28)).multiplyScalar(rnd(12,26));e.sh={t:0,fake:e.pos.clone().add(j)};sfx('charged',e.pos,.5)}}}}
   else{e.sh.t+=dt;SHW.push(e.sh.fake);m.beacon.visible=Math.sin(gs.T*(e.sh.t>2?40:14))>0;if(Math.random()<.3)dust(mp.clone(),.8,1,0x9a9080);
    if(e.sh.t>2.8){fireShell(e,mp,chest,up);e.sh=null;e.cd=rnd(6,9)}}}
  else if(e.type==='tank'){if(e.cd<=0&&dist<55){fire(e,0,chest,'s');e.cd=rnd(3,4)}
   e.st-=dt;if(e.st<=0&&dist<3.6){e.st=2;hurt(20);P.vel.addScaledVector(tan,14).addScaledVector(pu,8);fxRing(e.pos.clone().addScaledVector(up,.2),up,4,0xffffff,.3,.4)}}
  else if(e.type==='boss'){if(e.cd<=0&&dist<70){for(let i=0;i<4;i++)fire(e,i%2,chest.clone().add(rndDir().multiplyScalar(i?3.5:0)),'s');e.cd=3}
   e.st-=dt;if(e.st<=0&&dist<16){e.st=rnd(5,7);const fp=e.pos.clone().addScaledVector(up,.3);fxRing(fp,up,13,0xff3355,.5,.6);carveAll(fp,5,1,null);knockProps(fp,14,16);gs.shake=.5;
    if(P.grounded&&P.pos.distanceTo(e.pos)<13){hurt(22);P.vel.addScaledVector(tan,14).addScaledVector(pu,10)}}
   $('bossb').style.width=Math.max(0,e.hp/e.max*100)+'%'}
  else if(e.type==='sniper'){
   if(!e.laser){e.laser=new THREE.Mesh(BEAM,new THREE.MeshBasicMaterial({color:0xff1030,transparent:true,opacity:0,depthWrite:false,toneMapped:false}));gs.world.add(e.laser)}
   e.m.root.updateMatrixWorld(true);const mp=m.muzzles[0].getWorldPosition(new V3());
   if(dist>120){e.charge=Math.min(e.charge,0);e.laser.visible=false;continue}
   e.charge+=dt;
   if(e.charge<0){e.laser.visible=false;e.aim.copy(chest);continue}
   if(P.dashT>0||P.intro){e.charge=-rnd(1.4,2.4);e.laser.visible=false;if(P.dashT>0)sparks(mp,6,5,[0xff3355]);continue}
   e.losT=(e.losT||0)-dt;if(e.losT<=0){e.losT=.12;e.los=sightLine(mp,chest,e.b)}
   if(!e.los){if(e.charge>0)e.charge=-rnd(.3,.8);e.laser.visible=false;e.beep=0;continue}
   SNIPED=Math.max(SNIPED,Math.min(1,e.charge/2.3));if(e.charge<2.3)e.aim.lerp(chest,1-Math.exp(-9*dt));
   const d=e.aim.clone().sub(mp).normalize(),end=mp.clone().addScaledVector(d,mp.distanceTo(e.aim)+6),l=mp.distanceTo(end);
   e.laser.visible=true;e.laser.position.copy(mp).add(end).multiplyScalar(.5);e.laser.quaternion.setFromUnitVectors(YAX,d);
   const lock=e.charge>=1.8,w=lock?.1:.05;e.laser.scale.set(w,l,w);e.laser.material.opacity=lock?(Math.sin(gs.T*40)>0?.95:.45):.25+.4*e.charge/1.8;if(lock&&!e.beep){e.beep=1;sfx('charged',mp,.35)}
   if(e.charge>=2.45){e.beep=0;const ap=chest.clone().sub(mp),tt=Math.max(0,ap.dot(d));if(mp.clone().addScaledVector(d,tt).distanceTo(chest)<1.8){hurt(14);if(!P.rag&&gs.state==='play'){const pu2=P.pos.clone().normalize(),kd=d.clone().addScaledVector(pu2,-d.dot(pu2)).normalize();ragdoll(kd.multiplyScalar(42).addScaledVector(pu2,14))}}
    fxBeam(mp,end,0xff6a80,.3,.2,.9);sfx('laser',mp);e.charge=-rnd(2.5,4)}}}
 gs.enemies=gs.enemies.filter(e=>{if(!e.dead)return true;if(e.laser)gs.world.remove(e.laser);return false})}
function updSpawns(dt){
 if(gs.clearT>0||gs.bossDone)return;
 const cnt=t=>gs.enemies.filter(e=>e.type===t&&!e.ko).length;
 gs.squadT-=dt;gs.tankT-=dt;gs.sniperT-=dt;gs.armorT-=dt;
 gs.jetT-=dt;if(gs.jetT<=0){if(cnt('jet')<2)spawnJet();gs.jetT=rnd(40,60)}
 if(gs.armorT<=0){if(cnt('armor')<2){const p=spawnPoint(70,100);if(p)spawnEnemy('armor',p)}gs.armorT=rnd(35,50)}
 if(gs.squadT<=0){if(cnt('soldier')<32){spawnSquad();if(Math.random()<.35)setTimeout(()=>{if(gs.state==='play')spawnSquad()},2500)}gs.squadT=rnd(7,11)}
 if(gs.tankT<=0){if(cnt('tank')<2){const p=spawnPoint(30,45);if(p)spawnEnemy('tank',p)}gs.tankT=rnd(22,32)}
 if(gs.sniperT<=0){if(cnt('sniper')<6)placeSniper();gs.sniperT=rnd(12,18)}}

// ---------- items
function spawnOrb(pos){const it=pick(ITEMS),m=new THREE.Mesh(ORBG,TOON({color:it.col,emissive:it.col,emissiveIntensity:.7,flatShading:true}));
 m.position.copy(pos);gs.world.add(m);gs.orbs.push({m,it,base:pos.clone(),up:pos.clone().normalize()})}
function spawnHeal(pos){const g=new THREE.Group(),m=TOON({color:0xff4d6d,emissive:0xff2050,emissiveIntensity:.8});for(const[sx,sy]of[[.9,.3],[.3,.9]]){const b=new THREE.Mesh(BOXG,m);b.scale.set(sx,sy,.3);g.add(b)}
 const gl=new THREE.Mesh(SPH,fxMat(0xff6a88,.35));gl.scale.setScalar(.8);g.add(gl);g.position.copy(pos);gs.world.add(g);gs.orbs.push({m:g,heal:true,base:pos.clone(),up:pos.clone().normalize()})}
function maybeHeal(pos){if(Math.random()<.05)spawnHeal(pos.clone().setLength(Math.max(GR(pos)+1.2,pos.length())))}
function grant(it){items[it.k]++;sfx('pickup');if(it.k==='hide'){P.max+=25;P.hp+=25}renderItems();toast(it.name,it.desc)}
function updOrbs(dt){const hd=P.pos.clone().addScaledVector(P.pos.clone().normalize(),1.1);
 for(const o of gs.orbs){o.m.position.copy(o.base).addScaledVector(o.up,Math.sin(gs.T*3)*.3);o.m.rotation.y+=dt*2;if(o.m.position.distanceTo(hd)<2.4){o.got=true;gs.world.remove(o.m);if(o.heal){P.hp=Math.min(P.max,P.hp+25);sfx('pickup');toast('+25 health','')}else grant(o.it)}}
 gs.orbs=gs.orbs.filter(o=>!o.got)}

// ---------- world
const CNAMES=['Metro','Coralton','Vesper Reach','Lumen Bay'];let cities=[],rivers=[],forests=[];
function useCity(k){C.copy(k.C);E1.copy(k.E1);E2.copy(k.E2);gs.NB=k.nb;gs.BP=k.bp;gs.HC=gs.NB*gs.BP/2;gs.RING=k.ring;gs.OUTR=k.outr;gs.ringPh=k.ph;gs.segs=k.segs}
const angTo=(a,b)=>Math.acos(clamp(a.clone().normalize().dot(b.clone().normalize()),-1,1))*R;
function buildWorld(){
 if(gs.world)scene.remove(gs.world);gs.world=new THREE.Group();scene.add(gs.world);
 gs.HOLD=null;gs.grab=null;if(typeof gs.PB!=='undefined'){gs.PB=null;P.ab=null}CRK.cR.value=0;gs.thrown=[];TRAILS.length=0;DANGER.length=0;GIBS.length=0;BLEED.length=0;SPLATS.length=0;terrainMeshes.length=0;gs.novas=[];gs.atmo=0;gs.atmoT=0;craters.length=0;P.fly=false;gs.buildings=[];gs.pieces=[];gs.enemies=[];gs.cars=[];gs.orbs=[];gs.projs=[];gs.fx=[];gs.props=[];dirty.clear();gs.destroyed=0;gs.boss=null;gs.bossDone=false;gs.squadT=6;gs.tankT=40;gs.sniperT=15;gs.armorT=45;gs.lmDown=0;gs.jetT=60;gs.clearT=0;
 gs.nodes=[];gs.edges=[];gs.bridges=[];rivers=[];forests=[];
 for(const c of CH)c.life=0;for(const d of DUST)d.m.visible=false;
 // --- cities: the big Metro next to where you start, three towns spread over the far side of the planet
 const sa=(150+24)/R,C0=new V3(0,Math.cos(sa),Math.sin(sa)),A=C0.clone().negate(),U=perp(A),W=new V3().crossVectors(A,U),az=rnd(0,6.28);
 const mk=(c,big,name)=>{const e1=perp(c);return{name,C:c.clone(),E1:e1,E2:new V3().crossVectors(c,e1),nb:big?3:2,bp:big?40:38,ring:big?108:76,outr:big?150:98,side:big?8:5,mid:big?36:18,houses:big?80:36,big,ph:[rnd(0,6),rnd(0,6)],segs:[],exits:[]}};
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
 for(let r=0;r<4;r++){let p=null;for(let t=0;t<200&&!p;t++){const q=rndDir().multiplyScalar(R);if(!inCity(q,30))p=q}if(!p)continue;
  let h=perp(p.clone().normalize()).applyAxisAngle(p.clone().normalize(),rnd(0,6.28)),wpr=[p.clone()],w=rnd(9,13);
  for(let s=0;s<140;s++){const up=p.clone().normalize();h.addScaledVector(up,-h.dot(up)).normalize();let turn=rnd(-.12,.12);
   for(const k of cities){const d=angTo(p,k.C);if(d<k.rad+40){const away=p.clone().normalize().sub(k.C).normalize();turn+=Math.sign(h.clone().cross(up).dot(away))*-.18}}
   h.applyAxisAngle(up,turn);const np=p.clone().addScaledVector(h,3).setLength(R);if(inCity(np,12))break;p=np;wpr.push(p.clone())}
  if(wpr.length>25)rivers.push({wp:wpr,w})}
 // --- height map
 HMAP.fill(0);HMASK.fill(0);
 for(let i=0;i<HW*HH;i++){const x=GDX[i],y=GDY[i],z=GDZ[i];HMAP[i]=(Math.sin(x*5.1+y*2)*Math.sin(z*4.3+1)+Math.sin(x*11+z*9)*.35)*.9}
 const peaks=[];
 for(let m=0;m<16;m++){let p=null;for(let t=0;t<300&&!p;t++){const q=rndDir().multiplyScalar(R);if(!inCity(q,40)&&!nearHw(q,34)&&q.distanceTo(new V3(0,R,0))>45&&rivers.every(rv=>rv.wp.every(w=>w.distanceToSquared(q)>26*26)))p=q}if(!p)continue;
  let h=perp(p.clone().normalize()).applyAxisAngle(p.clone().normalize(),rnd(0,6.28));const np=ri(3,7);
  for(let k=0;k<np;k++){const up=p.clone().normalize();h.addScaledVector(up,-h.dot(up)).normalize().applyAxisAngle(up,rnd(-.5,.5));
   const pk=p.clone();if(!inCity(pk,30)&&!nearHw(pk,26))peaks.push({p:pk,h:rnd(9,24),r:rnd(15,25)});p=p.clone().addScaledVector(h,rnd(9,14)).setLength(R)}}
 for(const pk of peaks)stamp(pk.p,pk.r*1.9/R,(i,d)=>{const f=Math.exp(-((d/pk.r)**2)*1.6)*pk.h*(1+.18*Math.sin(GDX[i]*90+GDZ[i]*70));if(f>HMAP[i])HMAP[i]=f;if(f>5)HMASK[i]=3});
 for(const k of cities)stamp(k.C,(k.rad+30)/R,(i,d)=>{const f=clamp((d-k.rad)/30,0,1);HMAP[i]*=f*f;if(HMASK[i]===3&&f<.5)HMASK[i]=0});
 for(const p of hwPts)stamp(p,14/R,(i,d)=>{const f=clamp((d-RW/2-2)/8,0,1);HMAP[i]*=f});
 lmSites(inCity,nearHw);
 // --- forests (marked before rivers so banks win)
 for(let f=0;f<24;f++){let c=null;for(let t=0;t<200&&!c;t++){const q=rndDir().multiplyScalar(R);if(!inCity(q,12)&&!nearHw(q,14)&&hAt(q)<3)c=q}if(c){const fr=rnd(14,24);forests.push({c,r:fr});stamp(c,fr/R,(i,d)=>{if(!HMASK[i])HMASK[i]=2})}}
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
  const big=k.big,plazas=[],alleys=[];
  for(let bi=0;bi<gs.NB;bi++)for(let bj=0;bj<gs.NB;bj++){
   const a0=-gs.HC+bi*gs.BP+RW/2+2.2,a1=-gs.HC+(bi+1)*gs.BP-RW/2-2.2,b0=-gs.HC+bj*gs.BP+RW/2+2.2,b1=-gs.HC+(bj+1)*gs.BP-RW/2-2.2,dc0=Math.hypot((a0+a1)/2,(b0+b1)/2)/(gs.HC*1.2),r=Math.random();
   if(r<.14){plazas.push([a0,b0,a1,b1]);quadGrid(dp,dc,a0,b0,a1,b1,.04,0xb7a9cc,3);continue}
   const m=(a0+a1)/2+rnd(-2,2),n=(b0+b1)/2+rnd(-2,2),G2=1.4;let lots=[[a0,b0,a1,b1]];
   if(r>=.38&&r<.72){if(Math.random()<.5){lots=[[a0,b0,m-G2,b1],[m+G2,b0,a1,b1]];alleys.push([[m,b0],[m,b1]])}else{lots=[[a0,b0,a1,n-G2],[a0,n+G2,a1,b1]];alleys.push([[a0,n],[a1,n]])}}
   else if(r>=.72){lots=[[a0,b0,m-G2,n-G2],[m+G2,b0,a1,n-G2],[a0,n+G2,m-G2,b1],[m+G2,n+G2,a1,b1]];alleys.push([[m,b0],[m,b1]],[[a0,n],[a1,n]])}
   for(const[x0,y0,x1,y1]of lots){let nx=Math.min(22,Math.floor((x1-x0)/S)),nz=Math.min(22,Math.floor((y1-y0)/S));nx-=ri(0,2);nz-=ri(0,2);if(nx<5||nz<5)continue;
    let ny=big?Math.round(rnd(22,30)+(1-Math.min(dc0,1))*rnd(10,36)):Math.round(rnd(14,24)+(1-Math.min(dc0,1))*rnd(4,16));while(cellCount(nx,ny,nz)>(big?5600:3600))ny--;
    makeBuilding((x0+x1)/2+rnd(-.6,.6),(y0+y1)/2+rnd(-.6,.6),nx,ny,nz)}}
  const placed=[],free=(u,v,r,gap)=>roadDist(u,v)>r+RW/2+(gap||2)&&placed.every(o=>Math.hypot(o[0]-u,o[1]-v)>o[2]+r+2)&&!(Math.abs(u)<gs.HC+RW/2+r+1&&Math.abs(v)<gs.HC+RW/2+r+1);
  for(let t=0,q=0;t<900&&q<k.mid;t++){const a=rnd(0,6.283),d=rnd(gs.HC,ringR(a)-RW),u=d*Math.cos(a),v=d*Math.sin(a),nx=ri(8,big?16:13),nz=ri(8,big?16:13),r=.5*Math.hypot(nx,nz);
   if(Math.hypot(u,v)+r>ringR(a)-RW/2-2||!free(u,v,r))continue;placed.push([u,v,r]);q++;
   let ny=ri(11,big?32:22);while(cellCount(nx,ny,nz)>3600)ny--;makeBuilding(u,v,nx,ny,nz,Math.atan2(u,v)+rnd(-.35,.35))}
  const houses=[];
  for(let t=0,q=0;t<2500&&q<k.houses;t++){const a=rnd(0,6.283),d=rnd(gs.RING+8,gs.OUTR+12),u=d*Math.cos(a),v=d*Math.sin(a),nx=ri(6,9),nz=ri(6,9),r=.5*Math.hypot(nx,nz);
   const rd=roadDist(u,v);if(rd>r+RW/2+7||!free(u,v,r,1.5))continue;placed.push([u,v,r]);q++;
   const sg=nearestSeg(u,v),yaw=Math.atan2(sg[2]-sg[0],sg[3]-sg[1]);makeBuilding(u,v,nx,ri(6,10),nz,yaw,true);houses.push([u,v,r,yaw])}
  const GL=[];for(let i=0;i<=gs.NB;i++)GL.push(-gs.HC+i*gs.BP);
  for(const e of gs.edges){if(!e.pts||angTo(e.wp[0],k.C)>k.rad+30)continue;const pts=subdiv(e.pts,3),gr=e.kind==='grid',off=RW/2+(gr?1:1.1);
   for(const o of along(pts,gr?6.5:9)){const nx=o.tv,ny=-o.tu;
    for(const sd of[-1,1]){if(gr&&GL.some(L=>Math.abs(o.u-L)<RW)&&GL.some(M=>Math.abs(o.v-M)<RW))continue;
     const r=Math.random(),ty=r<.3?'lamp':r<.55?pick(['treeA','treeB']):r<.66?'bench':r<.74?'hydrant':r<.8?'mailbox':r<.86?'busstop':r<.94?'planter':'cone';
     const u=o.u+nx*off*sd,v=o.v+ny*off*sd;if(!gr&&Math.abs(u)<gs.HC+5&&Math.abs(v)<gs.HC+5)continue;
     addProp(ty,u,v,Math.atan2(o.tu,o.tv)+(sd>0?Math.PI:0)+(ty==='bench'||ty==='busstop'?0:rnd(-.3,.3)))}}}
  for(const[a,b]of alleys)for(const o of along(line(a,b,2),4)){if(Math.random()<.55)addProp(pick(['dumpster','crates','crates','cone']),o.u+o.tv*rnd(-.6,.6),o.v-o.tu*rnd(-.6,.6),Math.atan2(o.tu,o.tv))}
  for(const[a0,b0,a1,b1]of plazas){for(let i=0;i<3;i++)addProp('kiosk',rnd(a0+2,a1-2),rnd(b0+2,b1-2));for(let i=0;i<5;i++)addProp(pick(['bench','planter','treeA','treeB','lamp']),rnd(a0+1,a1-1),rnd(b0+1,b1-1))}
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
 for(let i=0;i<420;i++){const d=rndDir().multiplyScalar(R);if(!wild(d)||d.distanceTo(new V3(0,R,0))<8)continue;const h=hAt(d);if(h>6){if(Math.random()<.35)makeRock(d.clone().normalize())}else if(Math.random()<.7)addPropW(pick(['treeA','treeB']),d)}
 for(const e of hw)for(const q of along3(e.wp,14)){if(inCity(q,2))continue;const up=q.clone().normalize(),s=perp(up);addPropW('lamp',q.clone().addScaledVector(s,RW/2+1.2))}
 initProps();
 const dg2=new THREE.BufferGeometry();dg2.setAttribute('position',new THREE.Float32BufferAttribute(dp.slice(dg.attributes.position.array.length),3));
 if(dp.length>dg.attributes.position.array.length){dg2.setAttribute('color',new THREE.Float32BufferAttribute(dc.slice(dg.attributes.color.array.length),3));dg2.computeVertexNormals();{const m2=new THREE.Mesh(dg2,addCracks(TOON({vertexColors:true,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2}),2));gs.world.add(m2);terrainMeshes.push(m2)}}
 for(let i=0;i<56;i++)makeCar();
 P.pos.set(0,GR(new V3(0,R,0)),0);P.vel.set(0,0,0);P.fwd.set(0,0,1);gs.pitch=-.2;gs.snapCam=true;gs.capeReady=false;P.dashT=0;P.punchT=9;
 $('bossbar').style.display='none';updateObj()}
// ---------- landmarks: ten high-value structure types; five random ones are placed on each new planet
const PLAINM=TOON({color:0xffffff});
const hyp=Math.hypot,LMDEFS=[
 {name:'Command Center',nx:34,ny:30,nz:34,mat:'plain',f(x,y,z){const ax=Math.abs(x),az=Math.abs(z),m=Math.max(ax,az),r=hyp(x,z);
   if(y<6&&m<=16-Math.max(0,y-3))return y>=4&&y<5?0xd8344f:0x5d6b52;
   if(y<14&&m<=9)return y>=12?0x4c5844:0x6f7d62;
   if(y<24&&m<=3)return y>=19&&y<22?0x9ff7ff:0x7d8a70;
   if(y>=24&&y<28){const t=(y-24)*1.5;if(r<=2.2+t&&r>=t-.2)return 0xd9d9e0}
   if(ax>=2.5&&ax<3.5&&az>=2.5&&az<3.5&&y<30)return 0xd8344f;return 0}},
 {name:'Airbase',nx:52,ny:16,nz:30,mat:'plain',runway:true,f(x,y,z){
   for(const cx of[-17,0,17]){const dx=x-cx,r=hyp(dx,y);if(z>=-14&&z<=2&&Math.abs(dx)<=7.5){if(z<-13&&r<7)return 0x9aa0b0;if(r<=7.2&&r>=6)return (Math.round(z)%3===0)?0x7f8798:0xb8bcc8}}
   if(Math.abs(x-20)<=2&&Math.abs(z-9)<=2&&y<12)return 0xe8e2d0;if(Math.abs(x-20)<=3&&Math.abs(z-9)<=3&&y>=12&&y<15)return y>=14?0xd8344f:0x9ff7ff;return 0}},
 {name:'Iron Spire',nx:30,ny:80,nz:30,mat:'plain',hollow:false,f(x,y,z){const w=13.5*Math.pow(Math.max(0,1-y/80),1.7)+1.2,ax=Math.abs(x),az=Math.abs(z);
   if(y>72)return ax<=1&&az<=1?0xffd166:0;if(ax>w+.5||az>w+.5)return 0;
   if(ax>=w-2.2&&az>=w-2.2)return 0xa0703f;
   if((y>=16&&y<17.6)||(y>=40&&y<41)||(y>=60&&y<60.8))return Math.max(ax,az)>=w-3?0x7a4f2c:0;
   const fy=Math.floor(y);if(ax>=w-1){const o=Math.floor(az);if((fy+o)%6===0||(fy-o+60)%6===0)return 0x8a5c30}
   if(az>=w-1){const o=Math.floor(ax);if((fy+o)%6===0||(fy-o+60)%6===0)return 0x8a5c30}return 0}},
 {name:'Colossus',nx:26,ny:66,nz:22,mat:'plain',f(x,y,z){const ax=Math.abs(x),az=Math.abs(z),G=0x5fb39a;
   if(y<2&&ax<=12&&az<=10)return 0xb8ae98;if(y<10&&ax<=11&&az<=9)return y>=8?0xa89e88:0xcfc6b0;
   const cap=(a,b,r)=>{const abx=b[0]-a[0],aby=b[1]-a[1],abz=b[2]-a[2],t=clamp(((x-a[0])*abx+(y-a[1])*aby+(z-a[2])*abz)/(abx*abx+aby*aby+abz*abz),0,1);return hyp(x-a[0]-abx*t,y-a[1]-aby*t,z-a[2]-abz*t)<=r};
   if(y<30&&(Math.abs(x-3)<=2||Math.abs(x+3)<=2)&&az<=2.5)return G;
   if(((x/7.2)**2+((y-38)/10.5)**2+(z/4.6)**2)<=1)return G;
   if(hyp(x,y-52,z)<=3.7)return 0x6cc2a8;if(y>=54&&y<57&&hyp(x,z)<=4.4&&hyp(x,z)>=2.6&&(Math.floor(Math.atan2(z,x)*3)%2===0))return G;
   if(cap([-6,45,0],[-8,32,1],1.9))return G;if(cap([6,46,0],[8,59,0],1.9))return G;
   if(y>=59&&y<62&&hyp(x-8,z)<=1.6)return 0xc8a050;if(((x-8)/1.9)**2+((y-64.5)/2.6)**2+(z/1.9)**2<=1)return 0xffc040;return 0}},
 {name:'Sky Needle',nx:16,ny:84,nz:16,mat:'win',hollow:false,f(x,y,z){const ax=Math.abs(x),az=Math.abs(z),ins=y>72?4:y>56?2:0,h=7.5-ins;
   if(y>=80)return ax<=.5&&az<=.5?0xffd166:0;if(ax>h||az>h)return 0;const edge=ax>h-1||az>h-1,sl=Math.floor(y)%10===0||Math.floor(y)===79;
   if(!edge&&!sl)return 0;if((y>=56&&y<57)||(y>=72&&y<73)||y>=79)return 0xffd166;return 0x8fb8ff}},
 {name:'Grand Pyramid',nx:37,ny:19,nz:37,mat:'plain',f(x,y,z){const m=Math.max(Math.abs(x),Math.abs(z)),fy=Math.floor(y);if(m>18-fy)return 0;if(fy>=17)return 0xffd166;return fy%2?0xf0d9a8:0xe2c48a}},
 {name:'Observatory',nx:26,ny:24,nz:26,mat:'plain',f(x,y,z){const r=hyp(x,z);
   const ln=(()=>{const a=[0,12,0],b=[0,21,9],abx=0,aby=9,abz=9,t=clamp(((y-12)*aby+z*abz)/(aby*aby+abz*abz),0,1);return hyp(x,y-12-aby*t,z-abz*t)})();if(ln<=1.3)return 0x3a3f4a;
   if(y<10&&r<=12)return y>=8?0x6f5aa8:0xe8e4f0;if(y>=10&&hyp(x,y-10,z)<=11.5){if(Math.abs(x)<=1.3&&z>0)return 0;return 0xf4f6fb}return 0}},
 {name:'Power Plant',nx:44,ny:40,nz:26,mat:'plain',f(x,y,z){
   for(const cx of[-11,11]){const r=hyp(x-cx,z),rr=6+3.4*((y-25)/25)**2;if(y<34&&r<=rr&&r>=rr-1.3)return y>=30&&y<31.5?0xd8344f:0xc9c4bc}
   if(hyp(x,z-10)<=1.7&&y<40)return Math.floor(y/4)%2?0xffffff:0xd8344f;if(Math.abs(x)<=6&&z>=4&&z<=12&&y<8)return y>=7?0x6f6c78:0x8c8a94;return 0}},
 {name:'Grand Palace',nx:40,ny:32,nz:30,mat:'plain',f(x,y,z){const ax=Math.abs(x),az=Math.abs(z);
   for(const[cx,cz]of[[-16,-12],[16,-12],[-16,12],[16,12]]){const r=hyp(x-cx,z-cz);if(y<22&&r<=2.6)return y>=20?0xc9a46a:0xf3e6c8;if(hyp(x-cx,y-24.5,z-cz)<=3.3)return 0x3fb6a8;if(y>=27&&y<30&&r<=.7)return 0xffd166}
   if(y<14&&ax<=14&&az<=10){if(az>9&&y>=3&&y<9&&Math.round(x)%4===0)return 0x6a5a8a;return y>=12?0xc9a46a:0xf3e6c8}
   if(y>=14&&hyp(x,y-14,z)<=9)return 0x3fb6a8;if(y>=23&&y<29&&ax<=.7&&az<=.7)return 0xffd166;return 0}},
 {name:'Crystal Spire',nx:22,ny:64,nz:22,mat:'plain',f(x,y,z){const a=y*.06,u=x*Math.cos(a)-z*Math.sin(a),v=x*Math.sin(a)+z*Math.cos(a),s=7*(1-y/64)+1;
   if(Math.max(Math.abs(u),Math.abs(v))<=s){const t=y/64;return new THREE.Color(0x6fe8ff).lerp(new THREE.Color(0xc79bff),t).getHex()}
   if(y<6){for(const[cx,cz]of[[-8,-8],[8,-8],[-8,8],[8,8]])if(hyp(x-cx,z-cz)<=2.2-y*.33)return 0x9ff7ff}return 0}},
 {name:'Grand Stadium',nx:48,ny:18,nz:36,mat:'plain',hollow:false,f(x,y,z){const t=Math.sqrt((x/22.5)**2+(z/16.5)**2),fy=Math.floor(y);
   for(const[cx,cz]of[[-20,-14],[20,-14],[-20,14],[20,14]])if(Math.abs(x-cx)<=.6&&Math.abs(z-cz)<=.6)return y>=16?0xfff6c0:0x8c8a94;
   if(fy>=11||t>1)return 0;if(t>=.94)return 0xe8e4f0;const tin=.5+fy*.042;if(t>=tin&&t<=tin+.12)return [0xd8344f,0x3f8f8a,0xffd166,0x6f5aa8][fy%4];if(fy===0&&t<tin)return 0x4fae6a;return 0}}];
function makeStruct(def,up,fw){const{nx,ny,nz}=def,n=nx*ny*nz;
 const b={nx,ny,nz,n,occ:new Uint8Array(n),occ0:null,core:new Uint8Array(n),dmg:new Uint8Array(n),iid:new Int32Array(n),col:new Uint32Array(n),slab:new Uint8Array(ny),band0:[],
  O:up.clone().multiplyScalar(R-SINK-.6),q:new Q4(),qi:new Q4(),up,alive:0,total:0,dead:false,sniper:null,g:new THREE.Group(),lm:{name:def.name}};
 basis(up,fw,b.q);b.qi.copy(b.q).invert();b.g.position.copy(b.O);b.g.quaternion.copy(b.q);for(let i=0;i<Math.ceil(ny/FLOOR);i++)b.band0[i]=0;
 const ca=new Uint32Array(n),hx=(nx-1)/2,hz=(nz-1)/2;
 for(let j=0;j<ny;j++)for(let k=0;k<nz;k++)for(let i=0;i<nx;i++){const c=def.f(i-hx,j+.5,k-hz);if(c)ca[idx(b,i,j,k)]=c}
 const em=(i,j,k)=>i<0||k<0||i>=nx||k>=nz||j>=ny||(j>=0&&!ca[idx(b,i,j,k)]);let ns=0,nc=0;const em2=(i,j,k)=>em(i-2,j,k)||em(i+2,j,k)||em(i,j,k-2)||em(i,j,k+2)||em(i,j+2,k)||(j>1&&em(i,j-2,k));
 for(let j=0;j<ny;j++)for(let k=0;k<nz;k++)for(let i=0;i<nx;i++){const c=idx(b,i,j,k);if(!ca[c])continue;
  const surf=em(i-1,j,k)||em(i+1,j,k)||em(i,j,k-1)||em(i,j,k+1)||em(i,j+1,k)||(j>0&&em(i,j-1,k));if(!surf&&def.hollow!==false&&!em2(i,j,k))continue;
  b.occ[c]=1;b.alive++;b.core[c]=surf?0:1;b.band0[Math.floor(j/FLOOR)]++;_c.set(ca[c]);if(!surf)_c.multiplyScalar(.5);b.col[c]=_c.getHex();b.iid[c]=surf?ns++:nc++}
 b.total=b.alive;b.occ0=b.occ.slice();
 b.shell=new THREE.InstancedMesh(CELLG,def.mat==='win'?SHELL[2]:PLAINM,Math.max(ns,1));b.coreM=new THREE.InstancedMesh(CELLG,COREM,Math.max(nc,1));
 for(const m of[b.shell,b.coreM]){m.frustumCulled=false;m.setMatrixAt(0,ZERO);m.setColorAt(0,_c.set(0xffffff))}
 for(let c=0;c<n;c++){if(!b.occ[c])continue;const m=b.core[c]?b.coreM:b.shell;lcell(b,c,_v);_m.makeScale(S,S,S).setPosition(_v);m.setMatrixAt(b.iid[c],_m);m.setColorAt(b.iid[c],_c.set(b.col[c]))}
 b.g.add(b.shell,b.coreM);gs.world.add(b.g);b.mid=toWorld(b,new V3(0,ny*S/2,0),new V3());b.br=.5*S*Math.hypot(nx,ny,nz)+.6;gs.buildings.push(b);
 if(def.runway){const rw=new THREE.Group();rw.position.copy(b.O);rw.quaternion.copy(b.q);const a=new THREE.Mesh(BOXG,TOON({color:0x3a3646}));a.scale.set(66,.2,9);a.position.set(0,.45,21);b.rx=34;b.rz=26;rw.add(a);
  for(let x=-30;x<=30;x+=6){const d=new THREE.Mesh(BOXG,new THREE.MeshBasicMaterial({color:0xf4f0e0}));d.scale.set(3,.22,.5);d.position.set(x,.48,21);rw.add(d)}gs.world.add(rw)}
 return b}
// the planet is round but building bases are flat: raise the ground under and around each footprint so no edge hangs over empty space
function footRelief(){const ax=new V3(),az=new V3(),rel=new V3();
 for(const b of gs.buildings){ax.set(1,0,0).applyQuaternion(b.q);az.set(0,0,1).applyQuaternion(b.q);const hx=b.rx||b.nx*S/2+.5,hz=b.rz||b.nz*S/2+.5,base=b.O.length();
  stamp(b.up,(Math.hypot(hx,hz)+(b.lm?7:2.5))/R,(i)=>{rel.set(GDX[i]*R,GDY[i]*R,GDZ[i]*R).sub(b.O);const lx=rel.dot(ax),lz=rel.dot(az),e=Math.hypot(Math.max(0,Math.abs(lx)-hx),Math.max(0,Math.abs(lz)-hz));const fo=b.lm?6:1.8;if(e>fo)return;
   const du=GDX[i]*b.up.x+GDY[i]*b.up.y+GDZ[i]*b.up.z,need=base/du-R+.3,k=1-e/fo,w=e<=0?1:k*k*(3-2*k);if(need>HMAP[i])HMAP[i]=Math.max(HMAP[i],HMAP[i]+(need-HMAP[i])*Math.min(1,w))})}}
function lmRadius(d){return .5*Math.hypot(d.nx,d.nz)+(d.runway?18:3)}
function lmSites(inCity,nearHw){gs.LMS=[];const pool=LMDEFS.slice().sort(()=>Math.random()-.5);
 for(const d of pool){if(gs.LMS.length>=5)break;const r=lmRadius(d);let q=null;
  for(let t=0;t<1600&&!q;t++){const relax=t>1200?.6:t>800?.75:t>400?.88:1,c=rndDir().multiplyScalar(R);
   if(inCity(c,(r+8)*relax)||nearHw(c,(r+10)*relax)||c.distanceTo(new V3(0,R,0))<(r+50)*relax)continue;
   if(rivers.some(rv=>rv.wp.some(w=>w.distanceToSquared(c)<((r+10)*relax)**2)))continue;
   if(gs.LMS.some(s=>s.q.distanceTo(c)<(s.r+r+80)*(t>1200?.55:t>800?.7:t>400?.85:1)))continue;q=c}
  if(q){gs.LMS.push({q,r,def:d});stamp(q,(r+14)/R,(i,dd)=>{const f=clamp((dd-r)/14,0,1);HMAP[i]*=f*f;if(dd<r+4)HMASK[i]=0})}}}
function lmBuild(){for(const s of gs.LMS){const up=s.q.clone().normalize(),fw=perp(up).applyAxisAngle(up,rnd(0,6.28));s.b=makeStruct(s.def,up,fw)}}

function addPropW(type,q){const t=PT[type],up=q.clone().normalize(),p=up.clone().multiplyScalar(GR(q)+t.h/2);if(solidAt(up.clone().multiplyScalar(GR(q)+1)))return;
 const qq=new Q4();basis(up,perp(up),qq);qq.multiply(_q.setFromAxisAngle(YAX,rnd(0,6.28)));gs.props.push({type,t,p,q:qq,vel:new V3(),w:new V3(),ws:0,st:0,id:-1,hit:0})}
function cityName(){let best=null,bd=-2;const n=P.pos.clone().normalize();for(const k of cities){const d=n.dot(k.C);if(d>bd){bd=d;best=k}}return best&&angTo(P.pos,best.C)<best.rad+20?best.name:'Wilds'}

// ---------- HUD and flow
function updateObj(){$('lv').textContent='Planet 1 · '+(cities.length?cityName():'Metro');$('obj').textContent=gs.bossDone?'City razed. Free play':gs.boss?'Defeat the Rival':`Buildings ${Math.min(gs.destroyed,GOAL)} / ${GOAL}  ·  Landmarks ${gs.lmDown} / ${Math.min(LMGOAL,gs.LMS.length)}`}
function renderItems(){$('items').innerHTML=ITEMS.filter(i=>items[i.k]).map(i=>`<span class="chip" style="--c:#${i.col.toString(16).padStart(6,'0')}"><b></b>${i.name}<em>×${items[i.k]}</em></span>`).join('')}
function toast(t,d){const el=$('toast');el.innerHTML='';const s=document.createElement('strong');s.textContent=t;el.append(s,d);el.classList.add('on');gs.toastT=2.4}
const OVP0=document.getElementById('ovP').textContent;
function overlay(t,p,b,alt){$('ovB4').hidden=t!=='Paused'&&t!=='Run over'&&t!=='City razed';document.body.classList.remove('playing');gs.lmb=false;joy.x=joy.y=0;$('ovT').textContent=t;$('ovP').textContent=p;$('ovB').textContent=b;$('ovB2').hidden=!alt;$('ovB3').hidden=t!=='Planet breaker'&&t!=='Run over'&&t!=='City razed';$('keys').hidden=$('note').hidden=t!=='Planet breaker';$('ov').style.display='flex'}
function lock(){if(gs.noLock)return;try{const r=renderer.domElement.requestPointerLock();if(r&&r.catch)r.catch(()=>{gs.noLock=true})}catch(e){gs.noLock=true}}
function resetRun(){for(const k in items)items[k]=0;P.max=150;P.hp=150;renderItems();buildWorld()}
function toMenu(){$('death').classList.remove('on');if(document.exitPointerLock)document.exitPointerLock();resetRun();gs.rags=[];P.rag=0;P.intro=null;P.knockT=0;P.dashT=0;P.vel.set(0,0,0);gs.capeReady=false;gs.menuK=1;gs.state='start';
 overlay('Planet breaker',OVP0,'Play',false);$('ov').classList.add('menu')}
function play(){ac();$('death').classList.remove('on');if(gs.state==='start'){const v=menuView();P.pos.copy(v.hp);P.fly=true;P.vel.set(0,0,0);P.fwd.copy(v.hf);P.intro={t:0,hx:0};gs.pitch=-.4}gs.state='play';$('ov').classList.remove('menu');$('ov').style.display='none';document.body.classList.add('playing');lock()}
$('ovB').onclick=()=>{if(gs.state==='dead')resetRun();play()};
$('ovB2').onclick=()=>{resetRun();play()};
$('ovB4').onclick=()=>toMenu();
$('ovB3').onclick=()=>{const fromMenu=gs.state==='start';if(!fromMenu)resetRun();play();if(fromMenu)P.introBoss=true;else setTimeout(()=>{if(!gs.boss&&!gs.bossDone)spawnBoss()},50)};
document.addEventListener('pointerlockerror',()=>{gs.noLock=true});
document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement&&gs.state==='play'&&!gs.noLock){gs.state='pause';overlay('Paused','Take a breather.','Resume',true)}});
renderer.domElement.addEventListener('mousedown',e=>{if(gs.state!=='play')return;if(e.button===1){gs.rmb=true;e.preventDefault();return}
 if(!document.pointerLockElement&&!gs.noLock)lock();
 if(e.button===2){startGrab();return}
 if(e.button===0){if(gs.grab)return;if(gs.HOLD){if(gs.HOLD.anim!==undefined&&gs.HOLD.anim<.62)return;throwHeld();return}gs.lmb=true;P.hold=0;punch(0)}});
addEventListener('mouseup',e=>{if(e.button===1)gs.rmb=false;if(e.button===2)releaseGrab();if(e.button===0){if(gs.lmb&&P.charge>.05)punch(P.charge);gs.lmb=false;P.hold=0;P.charge=0}});
renderer.domElement.addEventListener('contextmenu',e=>e.preventDefault());
addEventListener('mousemove',e=>{if(gs.state!=='play')return;if(document.pointerLockElement||gs.rmb){gs.yaw+=e.movementX*.0025;gs.pitch=clamp(gs.pitch-e.movementY*.0022,-1.1,.75)}});
addEventListener('keydown',e=>{keys[e.code]=true;if(['Space','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.code))e.preventDefault();
 if(gs.state==='play'&&e.code==='ArrowUp')gs.pitch=clamp(gs.pitch+.06,-1.1,.75);if(gs.state==='play'&&e.code==='ArrowDown')gs.pitch=clamp(gs.pitch-.06,-1.1,.75);
 if(gs.state!=='play')return;
 if(e.code==='Space'&&!e.repeat)spaceDown();
 if(e.code==='KeyQ'&&!e.repeat)abStart('ball');if(e.code==='KeyE'&&!e.repeat)abStart('beam');if(e.code==='KeyR'&&!e.repeat)laserStart();
 if(e.code.startsWith('Shift')&&!e.repeat&&!gs.grab)startDash();
 if(e.code==='KeyM'){gs.muted=!gs.muted;toast(gs.muted?'Sound off':'Sound on','Press M to toggle')}
 if(e.code==='Escape'&&gs.noLock){gs.state='pause';overlay('Paused','Take a breather.','Resume',true)}});
addEventListener('keyup',e=>{keys[e.code]=false;if(e.code==='KeyQ')abRelease('ball');if(e.code==='KeyE')abRelease('beam');if(e.code==='Space')spaceUp();if(e.code.startsWith('Shift'))P.dashHeld=false});
addEventListener('blur',()=>{for(const k in keys)keys[k]=false;gs.rmb=gs.lmb=false;P.dashHeld=false;if(gs.grab)releaseGrab()});

function step(dt){
 gs.T+=dt;autoCamStep(dt);gs.yaw+=((keys.ArrowRight?1:0)-(keys.ArrowLeft?1:0))*2.2*dt;
 updPlayer(dt);updAb(dt);updHold(dt);updThrown(dt);updEnemies(dt);updTrails(dt);updWater(dt);updRags(dt);updGibs(dt);updProjs(dt);updPieces(dt);
 for(const b of dirty)structural(b);dirty.clear();
 updCars(dt);updProps(dt);updNovas(dt);updConverge(dt);updOrbs(dt);updSpawns(dt);
 if(gs.clearT>0){gs.clearT-=dt;if(gs.clearT<=0){gs.state='clear';if(document.exitPointerLock)document.exitPointerLock();
  overlay('City razed','The Warden is down and stage one is cleared. Keep smashing what is left, or start a fresh run with a new city.','Keep smashing',true)}}
 if(Math.floor(gs.T*2)!==Math.floor((gs.T-dt)*2))$('lv').textContent='Planet 1 · '+cityName();
 if(gs.toastT>0){gs.toastT-=dt;if(gs.toastT<=0)$('toast').classList.remove('on')}}
function hud(){{const jw=$('jetw');const show=(gs.JETW||gs.MISW)&&gs.state==='play';jw.style.display=show?'block':'none';if(show){jw.textContent=gs.MISW?'INCOMING MISSILE · DASH':'JET LOCKING ON';jw.style.opacity=.6+.4*Math.sin(gs.T*(gs.MISW?30:10))}}{const lr=P.hp/P.max,lo=$('lowhp');lo.style.opacity=(gs.state==='play'||gs.state==='dying')&&lr<.3?(.35+.65*(1-lr/.3))*(.65+.35*Math.sin(gs.T*(lr<.15?9:5))):0}{const box=$('lms');if(box){while(box.children.length<gs.LMS.length){const d=document.createElement('div');d.className='lm';box.appendChild(d)}
  gs.LMS.forEach((L,i)=>{const el=box.children[i];if(!L.b||L.b.dead||gs.state!=='play'||gs.boss||gs.bossDone){el.style.display='none';return}const tp=L.b.mid.clone().addScaledVector(L.b.up,L.b.ny*.5+3),v=tp.clone().project(camera),beh=v.z>1;let x=v.x,y=v.y;if(beh){x=-x;y=-y}
   if(!L.seen){el.style.display='none';L.chk=(L.chk||0)-1;if(L.chk<=0){L.chk=12;if(!beh&&Math.abs(v.x)<.95&&Math.abs(v.y)<.95&&camera.position.distanceTo(L.b.mid)<300&&(sightLine(camera.position,L.b.mid,L.b)||sightLine(camera.position,tp,L.b))){L.seen=true;toast('Landmark discovered',L.def.name)}}if(!L.seen)return}
   const off=beh||Math.abs(x)>.94||Math.abs(y)>.9;if(off){x=clamp(x/Math.max(.2,Math.abs(y)+Math.abs(x))*1.4,-.9,.9);y=.8-i*.07}el.style.display='block';el.style.transform=`translate(${(x+1)/2*innerWidth}px,${(1-y)/2*innerHeight}px)`;
   const t=`◆ ${L.def.name} · ${Math.round(tp.distanceTo(P.pos))}m`;if(el._t!==t){el._t=t;el.textContent=t}el.classList.toggle('edge',off)})}}{const sm=$('shellmark'),sw=$('shellw');if(SHW.length&&gs.state==='play'){const v=SHW[0].clone().project(camera),beh=v.z>1;let x=v.x,y=v.y;if(beh){x=-x;y=-y}const off=beh||Math.abs(x)>.9||Math.abs(y)>.85;if(off){const m=Math.max(Math.abs(x)/.9,Math.abs(y)/.83);x/=m;y/=m}
  sm.style.display='block';sm.style.transform=`translate(${(x+1)/2*innerWidth}px,${(1-y)/2*innerHeight}px) scale(${1+.15*Math.sin(gs.T*14)})`;sw.style.display='block'}else{sm.style.display='none';sw.style.display='none'}}if(TOUCH)for(const k of['ball','beam','laser']){const b=document.querySelector('#touch [data-a='+k+']');if(!b)continue;const c=ABCD[k]||0,f=c/12;b.style.setProperty('--cd',f.toFixed(3));b.classList.toggle('cd',c>0);const tx=c>0?Math.ceil(c)+'s':{ball:'Ball',beam:'Beam',laser:'Laser'}[k];if(b.textContent!==tx)b.textContent=tx}
 {const ac=$('abcd');if(ac){const f=(k,n,l)=>`<span class="ab${ABCD[k]>0?' cd':''}"><b>${n}</b>${ABCD[k]>0?ABCD[k].toFixed(1)+'s':l}</span>`;const h=f('ball','Q','Ball')+f('beam','E','Beam')+f('laser','R','Laser')+`<span class="ab${P.ccd>0?' cd':''}"><b>Hold LMB</b>${P.ccd>0?P.ccd.toFixed(1)+'s':'Smash'}</span>`;if(ac._h!==h){ac._h=h;ac.innerHTML=h}}}{const tg=$('target');tg.style.display=SNIPED>0&&gs.state==='play'?'block':'none';if(SNIPED>0)tg.style.opacity=.55+.45*Math.sin(gs.T*(SNIPED>.78?40:12))}{const pe=$('prompt');const show=gs.boss&&!gs.boss.dead&&gs.boss.st==='dazed'&&!gs.HOLD&&gs.state==='play';pe.style.display=show?'block':'none';if(show)pe.textContent=TOUCH?'Rival dazed! Tap GRAB to grab him · Dash + charged punch to launch him':'Rival dazed! RIGHT CLICK to grab him · SHIFT + charged punch to launch him'}
 $('hpb').style.width=P.hp/P.max*100+'%';$('stb').style.width=P.stam*100+'%';$('stw').classList.toggle('low',P.stam<.12);$('hpt').textContent=`${Math.ceil(P.hp)} / ${P.max}`;
 let rad=curRad(),pp=punchPoint(rad),hot=false,ch=P.charge>0,cy=false;
 if(gs.grab&&gs.grab.p){rad=gs.grab.k==="tank"||gs.grab.k==="car"?2.2:grabRad();pp=gs.grab.p.clone();cy=true}else if(gs.HOLD){rad=.9;pp=P.pos.clone().addScaledVector(P.pos.clone().normalize(),1.35).addScaledVector(camDir(),8);cy=true}else hot=gs.state==='play'&&inRange(pp,rad);
 ret.position.copy(pp);retDisc.position.copy(pp);ret.quaternion.copy(camera.quaternion);retDisc.quaternion.copy(camera.quaternion);
 ret.scale.setScalar(rad);retDisc.scale.setScalar(rad);ret.material.color.set(cy?0x7ff5e9:ch?0xff5c3a:hot?0xffb36b:0xffffff);ret.material.opacity=cy||ch?.9:hot?.8:.28;retDisc.material.opacity=cy?.08+.15*P.gcharge:ch?.1+.15*P.charge:hot?.16:.05;retDisc.material.color.set(cy?0x7ff5e9:0xffb36b);
 ret.visible=retDisc.visible=false;
 {const bm=$('bossmark');if(gs.boss&&gs.state==='play'){const bp=gs.boss.pos.clone().addScaledVector(gs.boss.pos.clone().normalize(),2.2*gs.boss.d.s),v=bp.clone().project(camera),beh=v.z>1;let x=v.x,y=v.y;if(beh){x=-x;y=-y}
  const off=beh||Math.abs(x)>.92||Math.abs(y)>.88;if(off){const m=Math.max(Math.abs(x)/.92,Math.abs(y)/.86);x/=m;y/=m}
  bm.style.display='block';bm.style.transform=`translate(${(x+1)/2*innerWidth}px,${(1-y)/2*innerHeight}px) rotate(${off?Math.atan2(-y,x)*180/Math.PI+90:0}deg)`;bm.classList.toggle('edge',off)}else bm.style.display='none'}
 const s=pp.project(camera);$('cross').style.transform=`translate(${(s.x+1)/2*innerWidth}px,${(1-s.y)/2*innerHeight}px)`}

// ---------- touch controls (phones and tablets): joystick to move, drag to look, buttons for everything else
const joy={x:0,y:0};let autoCam=true,lastLook=-9;
// auto camera (touch): steering sideways swings the view round to follow, and the view levels out when you stop dragging
function autoCamStep(dt){if(!TOUCH||!autoCam||gs.state!=='play'||gs.grab)return;const idle=gs.T-lastLook;if(idle<.7)return;
 const k=Math.min(1,(idle-.7)*2);gs.yaw+=joy.x*Math.min(1,Math.abs(joy.x)*1.4)*1.7*dt*k;if(!P.fly&&!gs.lmb)gs.pitch=damp(gs.pitch,-.2,1.6*k,dt)}
function spaceDown(){if(gs.grab||P.rag||P.intro)return;P.spaceT=0;if(!P.fly&&(P.grounded||P.jumps<2)){const up=P.pos.clone().normalize();P.vel.addScaledVector(up,14-P.vel.dot(up));if(!P.grounded)P.flipT=0;P.jumps=P.grounded?1:P.jumps+1;P.grounded=false}}
function spaceUp(){if(P.fly&&P.spaceT<.2&&P.flyT>.35&&gs.state==='play')P.fly=false}
function punchDown(){if(gs.state!=='play'||gs.grab||P.rag||P.intro)return;if(gs.HOLD){if(gs.HOLD.anim!==undefined&&gs.HOLD.anim<.62)return;throwHeld();return}gs.lmb=true;P.hold=0;punch(0)}
function punchUp(){if(gs.lmb&&P.charge>.05){punch(P.charge)}gs.lmb=false;P.hold=0;P.charge=0}
if(TOUCH){document.body.classList.add('touch');gs.noLock=true;
 $('keys').innerHTML='<kbd>Left stick</kbd><span>Move (or fly where you look)</span><kbd>Drag right side</kbd><span>Look around</span><kbd>Punch</kbd><span>Tap to punch, hold to charge a smash. Throws what you are holding</span><kbd>Grab</kbd><span>Tap a soldier, hold on tanks, cars, walls or the ground to rip them up. Tap again to drop</span><kbd>Ball / Beam</kbd><span>Hold to charge a special, release to fire it (12s cooldown)</span><kbd>Laser</kbd><span>Tap for 2 seconds of cutting eye lasers where you look (12s cooldown)</span><kbd>Jump</kbd><span>Tap twice to double jump, hold after jumping to fly</span><kbd>Dash</kbd><span>Smash straight through buildings</span><kbd>Down</kbd><span>Sink while flying</span>';
 $('note').textContent='Plays best with the phone turned sideways.';
 // floating joystick: touching anywhere on the left side puts the stick under your thumb
 const zone=$('joyzone'),base=$('joy'),knob=$('knob');let jid=null,cx=0,cy=0;
 zone.addEventListener('pointerdown',e=>{if(jid!==null)return;jid=e.pointerId;try{zone.setPointerCapture(jid)}catch(_){};cx=e.clientX;cy=e.clientY;
  base.style.left=(cx-62)+'px';base.style.top=(cy-62)+'px';base.style.bottom='auto';base.classList.add('live');mv(e)});
 const mv=e=>{if(e.pointerId!==jid)return;let dx=e.clientX-cx,dy=e.clientY-cy;const l=Math.hypot(dx,dy),m=52;if(l>m){dx*=m/l;dy*=m/l}joy.x=dx/m;joy.y=dy/m;knob.style.transform=`translate(${dx}px,${dy}px)`};
 zone.addEventListener('pointermove',mv);
 const jend=e=>{if(e.pointerId!==jid)return;jid=null;joy.x=joy.y=0;knob.style.transform='';base.classList.remove('live');base.style.left=base.style.top=base.style.bottom=''};
 zone.addEventListener('pointerup',jend);zone.addEventListener('pointercancel',jend);
 const pad=$('lookpad');let lid=null,lx=0,ly=0;
 pad.addEventListener('pointerdown',e=>{lid=e.pointerId;try{pad.setPointerCapture(lid)}catch(_){};lx=e.clientX;ly=e.clientY});
 pad.addEventListener('pointermove',e=>{if(e.pointerId!==lid||gs.state!=='play')return;lastLook=gs.T;gs.yaw+=(e.clientX-lx)*.0058;gs.pitch=clamp(gs.pitch-(e.clientY-ly)*.0048,-1.1,.75);lx=e.clientX;ly=e.clientY});
 const lend=e=>{if(e.pointerId===lid)lid=null};pad.addEventListener('pointerup',lend);pad.addEventListener('pointercancel',lend);
 const acts={punch:[punchDown,punchUp],grab:[()=>startGrab(),()=>releaseGrab()],jump:[()=>{keys.Space=true;spaceDown()},()=>{keys.Space=false;spaceUp()}],
  dash:[()=>{if(!gs.grab)startDash()},()=>{P.dashHeld=false}],cam:[()=>{autoCam=!autoCam;document.querySelector('[data-a=cam]').textContent=autoCam?'Auto':'Free';toast(autoCam?'Auto camera':'Free camera',autoCam?'The view follows where you steer':'Drag to look around')},()=>{}],down:[()=>{keys.KeyC=true},()=>{keys.KeyC=false}],ball:[()=>abStart('ball'),()=>abRelease('ball')],beam:[()=>abStart('beam'),()=>abRelease('beam')],laser:[()=>laserStart(),()=>{}],pause:[()=>{if(gs.state==='play'){gs.state='pause';overlay('Paused','Take a breather.','Resume',true)}},()=>{}]};
 document.querySelectorAll('#touch [data-a]').forEach(b=>{const[d,u]=acts[b.dataset.a];
  b.addEventListener('pointerdown',e=>{e.preventDefault();try{b.setPointerCapture(e.pointerId)}catch(_){};b.classList.add('on');d()});
  const up=e=>{b.classList.remove('on');u()};b.addEventListener('pointerup',up);b.addEventListener('pointercancel',up)});
 document.addEventListener('contextmenu',e=>e.preventDefault())}

buildWorld();renderItems();
let last=performance.now();
function loop(now){requestAnimationFrame(loop);const rdt=Math.min(.033,(now-last)/1000);last=now;let dt=rdt;if(gs.hitstop>0){gs.hitstop-=rdt;dt=rdt*.06}
 if(gs.frozen){}else if(gs.state==='play'||gs.state==='dying'){step(dt);if(gs.state==='dying'&&performance.now()-dieAt>2600)showDeath()}else if(gs.state==='start'){gs.T+=dt;P.fly=true;P.vel.set(0,0,0);menuPose()}
 if(gs.state!=='start'&&gs.menuK>0)gs.menuK=Math.max(0,gs.menuK-rdt/1.8);
 if(!gs.frozen&&(gs.state==='play'||gs.state==='start'||gs.state==='dying')){animHero(dt);updCape(dt);updAuras(dt);updGhosts(dt);updFx(dt);updChunks(dt);updDust(dt);updSparks(dt);updDrops(dt);updJetAudio();updStars(dt);updMotes(dt)}
 updCamera(rdt);hud();renderFrame(rdt)}
requestAnimationFrame(loop);
window.__pb={gs,P,get buildings(){return gs.buildings},get enemies(){return gs.enemies},get pieces(){return gs.pieces},spawnEnemy,spawnPoint,carveAll,items,get state(){return gs.state},get destroyed(){return gs.destroyed},
 setPitch:v=>{gs.pitch=v},spawnJet,abStart,abRelease,get TRAILS(){return TRAILS},laserStart,get LZ(){return LZ},dust,ABCD,gore,GIBS,SPLATS,damageEnemy,jetShatter,WAT,waterR,waterDepth,animHero,get cars(){return gs.cars},DANGER,get edges(){return gs.edges},get walist(){return walist},splash,strike,updDrops,crater,hAt,ripGround,hurt,throwHeld,get LMS(){return gs.LMS},LMDEFS,makeStruct,carvePieces,novaStart,pieceAt,get PB(){return gs.PB},HIP,setHold:h=>{gs.HOLD=h},ragdollEnemy,rivalSlam,punch,get rags(){return gs.rags},camDbg:()=>[camera.up.toArray().map(x=>x.toFixed(2)).join(","),P.intro&&P.intro.to?1:0,camera.position.distanceTo(P.pos).toFixed(1),hero.root.position.distanceTo(P.pos).toFixed(1),camera.fov.toFixed(0)],MENU,get menuK(){return gs.menuK},setMenuK:v=>{gs.menuK=v},ragdoll,get HOLD(){return gs.HOLD},updDust,updAuras,updSparks,get cities(){return cities},get rivers(){return rivers},get bridges(){return gs.bridges},GR,get props(){return gs.props},perp,hero,ret,crack,get grab(){return gs.grab},grabProbe,get thrown(){return gs.thrown},startGrab,releaseGrab,startDash,spectate:(p,t,u)=>{gs.spec=p?{p,t,u}:null},setImp:(t,h,p)=>{gs.impT=t;gs.impHeavy=h;if(p)impP.copy(p)},freeze:v=>{gs.frozen=v},cape:()=>({cp,M:hero.torso.matrixWorld}),updGhosts,updFx,cmap,cinv,solidAt,spawnBoss,placeSniper,spawnSquad,step,hud,updChunks,updCape};
}
