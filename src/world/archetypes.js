import {FLOOR} from '../core/constants.js';
import {pick,ri,rnd} from '../core/util.js';
// ---------- building types. Each one is data: how big, how tall, what shape, which facade and which details it gets.
// Heights are in storeys; shapes are a height per column of the footprint (0 = nothing there).
const fill=(nx,nz,h)=>new Uint8Array(nx*nz).fill(h);
function rect(a,nx,i0,k0,i1,k1,h){for(let k=k0;k<=k1;k++)for(let i=i0;i<=i1;i++)a[i+nx*k]=h}
const SHAPES={
 box:(nx,nz,h)=>fill(nx,nz,h),
 // a low podium with a tower rising from it
 pod:(nx,nz,h)=>{const a=fill(nx,nz,Math.max(2,Math.round(h*.22))),ti=Math.max(2,Math.floor(nx*rnd(.16,.28))),tk=Math.max(2,Math.floor(nz*rnd(.16,.28)));rect(a,nx,ti,tk,nx-1-ti,nz-1-tk,h);return a},
 // a tower set to one side of its podium
 side:(nx,nz,h)=>{const a=fill(nx,nz,Math.max(2,Math.round(h*.3))),w=Math.max(5,Math.floor(nx*.62)),left=Math.random()<.5;rect(a,nx,left?0:nx-w,0,left?w-1:nx-1,nz-1,h);return a},
 L:(nx,nz,h)=>{const a=fill(nx,nz,Math.max(2,h-Math.ceil(h*.4))),w=Math.max(4,Math.floor(nx*.45));const l=Math.random()<.5;rect(a,nx,l?0:nx-w,0,l?w-1:nx-1,nz-1,h);return a},
 // wedding-cake tiers (art deco)
 step:(nx,nz,h)=>{const a=fill(nx,nz,Math.max(2,h-4)),i1=Math.min(2,Math.floor(nx/4)),k1=Math.min(2,Math.floor(nz/4)),i2=Math.min(5,Math.floor(nx*.32)),k2=Math.min(5,Math.floor(nz*.32));
  rect(a,nx,i1,k1,nx-1-i1,nz-1-k1,Math.max(3,h-2));rect(a,nx,i2,k2,nx-1-i2,nz-1-k2,h);return a},
 twin:(nx,nz,h)=>{const a=fill(nx,nz,Math.max(2,Math.floor(h*.45))),w=Math.max(4,Math.floor(nx*.36));rect(a,nx,0,0,w-1,nz-1,h);rect(a,nx,nx-w,0,nx-1,nz-1,h-Math.floor(rnd(0,3)));return a},
 church:(nx,nz,h)=>{const a=fill(nx,nz,h),w=Math.min(5,nx-2),i0=Math.floor((nx-w)/2);rect(a,nx,i0,nz-w,i0+w-1,nz-1,h+1);return a},
 wing:(nx,nz,h)=>{const a=fill(nx,nz,Math.max(1,h-1)),w=Math.max(4,Math.floor(nz*.4));rect(a,nx,0,0,nx-1,w-1,h);return a}};
const PAL={
 stone:[0xece3d2,0xe0d4bd,0xd6cfe0,0xe6dccb,0xf0e6e0],glass:[0x7fb4e0,0x6cc2cc,0x8a9be0,0x92c0e0,0x7ad0c0],brick:[0xd9805f,0xc96a5e,0xbf7a5a,0xd69070,0xb8665a],
 pastel:[0xf4b6c8,0xf8d98a,0xa9dcc4,0xbcc8f4,0xf4aa90,0xd2b4f0],comic:[0xd9739a,0x8c7ad8,0x45ab9b,0xe0a35a,0x5a8fd6,0xc95b72,0x78b85e,0xdc8556],
 grey:[0xc4c8d6,0xb4b9ca,0xd0d2dc,0xaab0c6],civic:[0xf0e8dc,0xe8e0f0,0xdde8ec],ind:[0xb9b4c8,0xc8b9a8,0xa8b4c0,0xc9a89a],white:[0xfaf6ff,0xf0f4ff]};
const SHOP=['CAFE','BAKERY','BOOKS','TOYS','SHOES','FLORIST','DELI','PHARMACY','GYM','ARCADE','MARKET'],EAT=['PIZZA','DINER','SUSHI','NOODLES','TACOS','PUB','BAR','CAFE'];
// def: size [min,max] (cells, either axis), st storeys [min,max], shape, up/gr facade pools, pal tint pool, sp the details, cells = budget
const ARCH={
 bank:{size:[13,19],st:[3,4],shape:'box',up:['classical'],gr:['stone'],pal:'stone',cells:3600,sp:{label:'BANK',portico:1,porticoW:7,pcol:0xf6f4fb,roof:['vents','roofAC','dish'],roofN:3,crown:['flagpole'],int:'bank',lanterns:0,awning:0}},
 officeTower:{size:[13,20],st:[9,15],shape:['pod','side','box','twin'],up:['curtain','glassGrid','ribbon'],gr:['lobby'],pal:'glass',cells:6200,sp:{roof:['hvac','antenna','roofAC','solar'],roofN:5,int:'office',pipes:0,ac:0,door:{col:0x3a4a7a},awning:0,billboard:'BANK'}},
 deco:{size:[13,18],st:[11,15],shape:'step',up:['deco','classical'],gr:['stone','lobby'],pal:'stone',cells:6400,sp:{roof:['antenna'],roofN:1,crown:[['spire',{h:11,col:0xc8c4e0}]],int:'office',ac:0}},
 officeMid:{size:[13,22],st:[5,9],shape:['box','L','side'],up:['glassGrid','ribbon','curtain','civic'],gr:['lobby','shop'],pal:'grey',cells:5200,sp:{roof:['hvac','roofAC','vents','stairBox','antenna'],roofN:4,int:'office',ac:.08,awning:1}},
 hotel:{size:[13,19],st:[7,12],shape:['box','side','L'],up:['glassGrid','classical'],gr:['lobby'],pal:'comic',cells:5600,sp:{label:'HOTEL',marquee:1,mcol:0x8a2a5a,balcony:.3,ac:.04,flower:.08,roof:['hvac','antenna','roofAC','solar'],roofN:4,int:'hotel',blade:1,signW:5}},
 restaurant:{size:[8,14],st:[1,2],shape:'box',up:['apartments','clapboard'],gr:['shop'],pal:'pastel',cells:1700,sp:{labelPool:EAT,awning:1,blade:1,lanterns:1,flower:.3,ac:.1,roof:['vents','roofAC'],roofN:2,int:'restaurant'}},
 shopsRow:{size:[8,14],st:[2,4],shape:'box',up:['apartments','classical','glassGrid'],gr:['shop'],pal:'pastel',cells:2200,sp:{labelPool:SHOP,awning:1,blade:1,flower:.25,ac:.15,balcony:.2,roof:['vents','roofAC','dish','stairBox'],roofN:2,int:'retail',pipes:1}},
 theater:{size:[14,22],st:[3,5],shape:'box',up:['classical','deco'],gr:['stone'],pal:'stone',cells:4000,sp:{label:'THEATRE',marquee:1,mcol:0x8a1f3a,roof:['vents','roofAC','dish'],roofN:2,crown:[['spire',{h:7,col:0xd9b04a}]],int:'theater',pipes:1}},
 cinema:{size:[15,24],st:[3,4],shape:['box','side'],up:['ribbon','deco'],gr:['lobby'],pal:'comic',cells:4200,sp:{label:'CINEMA',marquee:1,mcol:0x2a2a8a,roof:['billboard','hvac','roofAC'],roofN:3,billboard:'CINEMA',int:'theater'}},
 mall:{size:[22,30],st:[2,3],shape:'box',up:['curtain','ribbon'],gr:['lobby'],pal:'glass',cells:6000,sp:{label:'MARKET',signW:8,roof:['hvac','hvac','roofAC','solar'],roofN:7,int:'retail',marquee:0}},
 supermarket:{size:[16,24],st:[1,1],shape:'box',up:['industrial','ribbon'],gr:['shop'],pal:'comic',cells:2400,sp:{label:'MARKET',signW:7,roof:['hvac','roofAC','solar','vents'],roofN:5,int:'retail',awning:0}},
 apartments:{size:[11,20],st:[4,9],shape:['box','box','L','side'],up:['apartments'],gr:['shop','plain','stone'],pal:'brick',cells:5200,sp:{balcony:.4,ac:.25,flower:.15,fire:1,pipes:1,awning:1,roof:['waterTank','roofAC','dish','stairBox','antenna','solar'],roofN:4,int:'home',blade:0}},
 condo:{size:[12,18],st:[9,14],shape:['pod','box'],up:['ribbon','glassGrid','apartments'],gr:['lobby'],pal:'pastel',cells:6000,sp:{balcony:.45,ac:.1,roof:['hvac','antenna','solar','waterTank'],roofN:3,int:'home',awning:0}},
 cityhall:{size:[20,28],st:[3,5],shape:['box','wing'],up:['classical'],gr:['stone'],pal:'civic',cells:6000,sp:{label:'CITY HALL',portico:1,porticoW:9,pcol:0xf6f4fb,crown:['dome',['flagpole',{}]],roof:['vents','roofAC'],roofN:2,int:'office',single:1}},
 library:{size:[15,22],st:[2,3],shape:'box',up:['classical','civic'],gr:['stone'],pal:'stone',cells:3400,sp:{label:'LIBRARY',portico:1,porticoW:5,pcol:0xf0ece8,roof:['vents','skylight','roofAC'],roofN:3,int:'library',flower:.1}},
 police:{size:[13,19],st:[3,4],shape:'box',up:['civic','glassGrid'],gr:['plain','lobby'],pal:'civic',cells:3600,sp:{label:'POLICE',signW:4.6,roof:['antenna','roofAC','dish'],roofN:3,crown:[['flagpole',{col:0x3a5aa8}]],int:'police',ac:.1,single:1}},
 fire:{size:[15,22],st:[2,2],shape:'box',up:['warehouse'],gr:['garage'],pal:'brick',cells:3000,sp:{label:'FIRE DEPT',signW:5.4,roof:['antenna','vents','roofAC'],roofN:3,int:'warehouse',door:false,single:1,crown:[['antenna',{h:12}]]}},
 hospital:{size:[20,30],st:[5,7],shape:['L','wing','side'],up:['civic'],gr:['lobby'],pal:'white',cells:6400,sp:{label:'HOSPITAL',signW:7,roof:['helipad','hvac','roofAC','stairBox'],roofN:4,int:'hospital',ac:.12,single:1}},
 school:{size:[18,28],st:[2,3],shape:['box','wing','L'],up:['civic','apartments'],gr:['plain','stone'],pal:'pastel',cells:4200,sp:{label:'SCHOOL',signW:5,roof:['roofAC','vents','skylight'],roofN:3,crown:['flagpole'],int:'school',single:1}},
 museum:{size:[17,24],st:[3,4],shape:['box','side'],up:['classical'],gr:['stone'],pal:'stone',cells:4600,sp:{label:'MUSEUM',portico:1,porticoW:7,pcol:0xf6f4fb,crown:[['dome',{r:2.6,col:0xe0b84a}]],roof:['skylight','vents'],roofN:3,int:'museum',single:1}},
 gas:{size:[16,20],st:[1,1],shape:'gas',up:['ribbon'],gr:['shop'],pal:'comic',cells:900,sp:{label:'GAS',signW:4,awning:0,canopy:1,roof:['roofAC','vents'],roofN:1,int:'gas'}},
 warehouse:{size:[18,28],st:[2,2],shape:'box',up:['industrial'],gr:['garage','plain'],pal:'ind',cells:4200,sp:{roof:['vents','roofAC','skylight','skylight','hvac'],roofN:6,int:'warehouse',pipes:1,door:{col:0x6a7a8a},ac:.06}},
 factory:{size:[18,26],st:[2,3],shape:['box','L'],up:['industrial','warehouse'],gr:['plain','garage'],pal:'ind',cells:4600,sp:{roof:['vents','hvac','skylight'],roofN:4,crown:[['chimneyStack',{h:16}]],int:'factory',pipes:1}},
 church:{size:[12,16],st:[2,3],shape:'church',up:['classical'],gr:['stone'],pal:'stone',cells:3000,sp:{crown:['steeple'],roof:['vents'],roofN:1,int:'church',portico:0,door:{col:0x5a3a6a},doorW:1.8,flower:.1,parapet:false}},
 house:{size:[6,9],st:[1,2],shape:'box',up:['clapboard'],gr:['house'],pal:'pastel',cells:900,house:1,sp:{flower:.35,roof:['chimney'],roofN:1,int:'home',awning:0,door:{col:0xb5532a},parapet:false,ac:.12}}};
function pickFrom(a){return Array.isArray(a)?pick(a):a}
// an archetype for a lot of lw x ld cells. dc: 0 (edge) to 1 (the centre of the city) pushes buildings taller. Returns null if it does not fit.
function buildSpec(name,lw,ld,dc){const A=ARCH[name];if(!A)return null;const[mn,mx]=A.size;
 const gap=A.house?0:1;let nx=Math.min(mx,lw-gap),nz=Math.min(mx,ld-gap);if(nx<mn||nz<mn)return null;
 if(!A.house){nx-=ri(0,Math.min(2,nx-mn));nz-=ri(0,Math.min(2,nz-mn))}else{nx=ri(mn,Math.min(mx,nx));nz=ri(mn,Math.min(mx,nz))}
 if(A.shape==='gas'){nx=Math.max(nx,16);nz=Math.max(nz,16)}
 const[s0,s1]=A.st;let h=A.st[0]===A.st[1]?s0:Math.round(s0+(s1-s0)*Math.min(1,Math.max(0,rnd(0,1)*.55+dc*.6)));h=Math.max(s0,Math.min(s1,h));
 const shape=pickFrom(A.shape);let hm;
 const cc=(hm0)=>{let n=0,H=0;for(const v of hm0)H=Math.max(H,v);for(let k=0;k<nz;k++)for(let i=0;i<nx;i++){const v=hm0[i+nx*k];if(!v)continue;
   const edge=!(i>0&&k>0&&i<nx-1&&k<nz-1&&hm0[i-1+nx*k]>=v&&hm0[i+1+nx*k]>=v&&hm0[i+nx*(k-1)]>=v&&hm0[i+nx*(k+1)]>=v);n+=edge?v*FLOOR:v;}return n};
 const mk=hh=>shape==='gas'?(()=>{const a=new Uint8Array(nx*nz),ci=Math.floor(nx/2),ck=Math.floor(nz/2);rect(a,nx,ci-3,ck-3,ci+2,ck+2,1);return a})():SHAPES[shape](nx,nz,hh);
 hm=mk(h);while(h>s0&&cc(hm)*1.15>A.cells){h--;hm=mk(h)}
 const sp=Object.assign({},A.sp);if(sp.labelPool)sp.label=pick(sp.labelPool);
 return{name,nx,nz,hm,house:!!A.house,up:pickFrom(A.up),gr:pickFrom(A.gr),tint:pick(PAL[A.pal]),sp,rc:pick([0xb0507a,0x6f5aa8,0x3f8f8a,0xc0705a,0xd08a4a]),stilts:false,single:!!sp.single}}
// which types belong where
const ZONES={
 downtown:[['officeTower',9],['deco',3],['bank',3],['hotel',3],['officeMid',2],['theater',1.5],['cinema',1],['restaurant',1.2],['shopsRow',.8]],
 midtown:[['officeMid',3],['hotel',2],['theater',1.6],['cinema',1.6],['shopsRow',4],['restaurant',3],['apartments',2.5],['bank',1.2],['officeTower',1.2],['mall',.7],['condo',1]],
 commercial:[['shopsRow',5],['restaurant',4],['officeMid',2],['hotel',1.5],['theater',1.2],['cinema',1.4],['apartments',1.5],['bank',1],['mall',.8]],
 civic:[['cityhall',2],['library',2],['police',2],['museum',2],['fire',1.5],['school',1],['hospital',.8],['church',1]],
 residential:[['apartments',5],['condo',2],['shopsRow',1.5],['restaurant',1],['church',.6],['school',.5]],
 ring:[['apartments',3],['supermarket',2],['school',1.4],['hospital',1.1],['gas',1.4],['church',.8],['condo',1],['library',.4],['police',.4],['fire',.5]],
 industrial:[['warehouse',5],['factory',3],['gas',.5],['supermarket',.8]],
 town:[['shopsRow',4],['restaurant',3],['bank',1.5],['hotel',1.5],['cityhall',1],['theater',.8],['apartments',2],['officeMid',1]],
 townRing:[['apartments',2],['supermarket',2],['school',1],['gas',1.4],['church',1],['warehouse',1.2],['library',.6]]};
export {ARCH,PAL,SHAPES,ZONES,buildSpec};
