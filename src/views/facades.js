import {FLOOR,addCracks} from '../core/constants.js';
import {TOON} from '../core/renderer.js';
import {THREE} from '../lib/three.js';
// ---------- facades: each material is a two-row atlas, the ground floor (storefront, lobby...) under the upper floor.
// A tile is 2 cells wide and one storey (5 cells) tall; its bottom 48px is the edge of the floor slab. The tiles are
// grey-and-white so each building's colour tints them; the glass stays dark whatever the tint.
const TW=96,TH=240,SLAB=192;
const GLASS='#27315a',GLASS2='#4c63a8',LIT='#f4cf7a',TRIM='#cfcce2',DARK='#8f8caa',BAND='#d7d4e8';
function glass(x,px,py,w,h,o){o=o||{};x.fillStyle=o.lit?LIT:o.col||GLASS;x.fillRect(px,py,w,h);
 x.fillStyle=o.lit?'#fbe4a6':GLASS2;x.fillRect(px,py,w,Math.max(2,h*.16)); // sky reflected along the top edge
 x.fillStyle='rgba(255,255,255,.16)';x.beginPath();x.moveTo(px+w*.15,py+h);x.lineTo(px+w*.45,py+h);x.lineTo(px+w*.85,py);x.lineTo(px+w*.55,py);x.fill();
 if(o.cross){x.fillStyle=TRIM;x.fillRect(px+w/2-1,py,2,h);x.fillRect(px,py+h*.45,w,2)}
 if(o.frame){x.strokeStyle=o.frame;x.lineWidth=2;x.strokeRect(px-1,py-1,w+2,h+2)}}
function sill(x,px,py,w){x.fillStyle=TRIM;x.fillRect(px-3,py,w+6,4);x.fillStyle=DARK;x.fillRect(px-3,py+4,w+6,2)}
function lintel(x,px,py,w){x.fillStyle=TRIM;x.fillRect(px-3,py-6,w+6,6);x.fillStyle=DARK;x.fillRect(px-3,py,w+6,1.5)}
function slabBand(x){x.fillStyle=BAND;x.fillRect(0,SLAB,TW,TH-SLAB);x.fillStyle='#fff';x.fillRect(0,SLAB,TW,4);x.fillStyle=DARK;x.fillRect(0,TH-5,TW,5);x.fillStyle='rgba(0,0,0,.08)';x.fillRect(0,SLAB+4,TW,6)}
function lines(x,y0,y1,step,col,w){x.fillStyle=col;for(let y=y0;y<y1;y+=step)x.fillRect(0,y,TW,w||1.5)}
function bricks(x,y0,y1,col){const h=8;x.fillStyle=col||'#d8c8c4';for(let y=y0,r=0;y<y1;y+=h,r++){x.fillRect(0,y,TW,1.5);for(let xx=(r%2)*12;xx<TW;xx+=24)x.fillRect(xx,y,1.5,h)}}
function arch(x,px,py,w,h,o){x.fillStyle=o&&o.lit?LIT:GLASS;x.beginPath();x.moveTo(px,py+h);x.lineTo(px,py+w/2);x.arc(px+w/2,py+w/2,w/2,Math.PI,0);x.lineTo(px+w,py+h);x.fill();
 x.fillStyle=GLASS2;x.beginPath();x.arc(px+w/2,py+w/2,w/2,Math.PI,0);x.lineTo(px+w*.85,py+w*.4);x.arc(px+w/2,py+w/2,w*.36,0,Math.PI,true);x.fill();
 x.strokeStyle=TRIM;x.lineWidth=3;x.beginPath();x.moveTo(px-1,py+h);x.lineTo(px-1,py+w/2);x.arc(px+w/2,py+w/2,w/2+1,Math.PI,0);x.lineTo(px+w+1,py+h);x.stroke();
 x.fillStyle=TRIM;x.fillRect(px+w/2-1,py+w*.5,2,h-w*.5)}
// ---- upper floors
const UP={
 glassGrid(x){for(const px of[9,57]){glass(x,px,30,30,138,{cross:1,lit:px>50&&Math.random()<.5});sill(x,px,168,30)}
  x.fillStyle=TRIM;x.fillRect(0,8,TW,3)},
 curtain(x){glass(x,0,22,TW,156,{});x.fillStyle=TRIM;for(const px of[0,47])x.fillRect(px,22,3,156);x.fillRect(0,94,TW,2.5);x.fillStyle='#fff';x.fillRect(0,0,TW,22);x.fillStyle=DARK;x.fillRect(0,20,TW,2);x.fillStyle='#fff';x.fillRect(0,178,TW,14);x.fillStyle=DARK;x.fillRect(0,178,TW,2)},
 apartments(x){bricks(x,0,SLAB);for(const px of[11,59]){lintel(x,px,34,26);glass(x,px,34,26,112,{cross:1,lit:px>50});sill(x,px,146,26);
   x.fillStyle='#b7c9ca';x.fillRect(px-11,34,8,112);x.fillRect(px+29,34,8,112);x.fillStyle=DARK;for(let y=40;y<142;y+=8){x.fillRect(px-10,y,6,1);x.fillRect(px+30,y,6,1)}}
  x.fillStyle=TRIM;x.fillRect(0,SLAB-6,TW,6)},
 classical(x){lines(x,16,SLAB,24,'#e1deee',1.5);x.fillStyle='#fff';x.fillRect(0,0,TW,16);x.fillStyle=TRIM;x.fillRect(0,12,TW,5);x.fillStyle=DARK;x.fillRect(0,17,TW,2);
  for(const px of[13,61])arch(x,px,40,22,128,{lit:px>50});x.fillStyle=TRIM;for(const px of[0,46])x.fillRect(px,19,4,SLAB-19)},
 ribbon(x){x.fillStyle=TRIM;for(let px=0;px<TW;px+=48)x.fillRect(px,0,1.5,SLAB);glass(x,0,56,TW,78,{});x.fillStyle=TRIM;for(let px=0;px<TW;px+=24)x.fillRect(px,56,2,78);x.fillRect(0,134,TW,5);x.fillStyle=DARK;x.fillRect(0,56,TW,2)},
 deco(x){for(const px of[16,64]){glass(x,px,26,16,142,{});x.fillStyle=TRIM;x.fillRect(px+7,26,2,142)}x.fillStyle='#fff';for(const px of[0,48])x.fillRect(px,0,6,SLAB);x.fillStyle=DARK;for(const px of[6,54])x.fillRect(px,0,1.5,SLAB);
  x.fillStyle=TRIM;x.fillRect(0,6,TW,4);x.fillRect(0,174,TW,5)},
 industrial(x){x.fillStyle='#d6d4e4';for(let px=0;px<TW;px+=6)x.fillRect(px,0,2,SLAB);x.fillStyle=DARK;x.fillRect(0,34,TW,64);for(let px=3;px<TW;px+=24)glass(x,px,40,20,44,{});x.fillStyle=TRIM;x.fillRect(0,100,TW,4)},
 clapboard(x){lines(x,4,SLAB,11,'#cfcbe0',2);for(const px of[11,59]){x.fillStyle='#e5e2f0';x.fillRect(px-6,50,38,92);glass(x,px,56,26,80,{cross:1,lit:px>50&&Math.random()<.6});x.fillStyle='#aab6c9';x.fillRect(px-11,56,6,80);x.fillRect(px+31,56,6,80);sill(x,px,136,26)}},
 warehouse(x){bricks(x,0,SLAB,'#cdb9b3');for(const px of[12,60])arch(x,px,38,24,60,{});x.fillStyle=TRIM;x.fillRect(0,SLAB-10,TW,5);x.fillStyle=DARK;for(const px of[0,47])x.fillRect(px,0,4,SLAB)},
 civic(x){for(const px of[9,57]){glass(x,px,24,30,52,{cross:1});glass(x,px,86,30,86,{cross:1,lit:px>50});sill(x,px,172,30)}x.fillStyle='#bcd2ea';x.fillRect(0,0,TW,10);x.fillStyle=DARK;x.fillRect(0,10,TW,2)},
};
// ---- ground floors
const GR={
 shop(x){x.fillStyle='#fff';x.fillRect(0,0,TW,44);x.fillStyle=TRIM;x.fillRect(0,40,TW,5);x.fillStyle=DARK;x.fillRect(0,45,TW,2); // sign band
  glass(x,4,54,86,116,{lit:1});x.fillStyle='rgba(180,120,60,.25)';x.fillRect(4,100,86,70);x.fillStyle=TRIM;x.fillRect(46,54,3,116);x.fillStyle='#b9b5d2';x.fillRect(0,170,TW,22);x.fillStyle=DARK;x.fillRect(0,170,TW,2)},
 lobby(x){x.fillStyle='#fff';x.fillRect(0,0,TW,30);x.fillStyle=DARK;x.fillRect(0,28,TW,3);glass(x,5,36,86,148,{});x.fillStyle=TRIM;x.fillRect(46,36,4,148);x.fillRect(5,100,86,3);x.fillStyle='#e6e3f2';for(const px of[0,92])x.fillRect(px,0,4,SLAB)},
 stone(x){lines(x,0,SLAB,16,'#cbc8dc',2);x.fillStyle=DARK;for(let y=0,r=0;y<SLAB;y+=16,r++)for(let xx=(r%2)*24;xx<TW;xx+=48)x.fillRect(xx,y,1.5,16);
  arch(x,13,44,22,140,{lit:1});arch(x,61,44,22,140,{lit:1});x.fillStyle='#fff';x.fillRect(0,0,TW,18);x.fillStyle=DARK;x.fillRect(0,18,TW,3)},
 plain(x){x.fillStyle='#e9e6f4';x.fillRect(0,0,TW,SLAB);x.fillStyle=DARK;x.fillRect(0,SLAB-8,TW,8);glass(x,8,54,30,50,{cross:1});glass(x,58,54,30,50,{cross:1});sill(x,8,104,30);sill(x,58,104,30)},
 garage(x){x.fillStyle='#e0ddee';x.fillRect(0,0,TW,SLAB);x.fillStyle='#9d9ab8';x.fillRect(4,36,88,150);lines(x,40,186,14,'#bdbad2',2);x.fillStyle=DARK;x.fillRect(4,36,88,3)},
 house(x){lines(x,4,SLAB,11,'#cfcbe0',2);x.fillStyle='#8f8caa';x.fillRect(0,SLAB-12,TW,12);for(const px of[11,59]){x.fillStyle='#e5e2f0';x.fillRect(px-6,60,38,86);glass(x,px,66,26,74,{cross:1,lit:px<50&&Math.random()<.5});x.fillStyle='#aab6c9';x.fillRect(px-11,66,6,74);x.fillRect(px+31,66,6,74);sill(x,px,140,26)}},
};
const cache=new Map();
function facade(up,gr){const key=up+'|'+gr;let m=cache.get(key);if(m)return m;
 const c=document.createElement('canvas');c.width=TW;c.height=TH*2;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,TW,TH*2);
 x.save();(UP[up]||UP.glassGrid)(x);slabBand(x);x.restore();
 x.save();x.translate(0,TH);(GR[gr]||GR.plain)(x);slabBand(x);x.restore();
 const t=new THREE.CanvasTexture(c);t.wrapS=THREE.RepeatWrapping;t.wrapT=THREE.ClampToEdgeWrapping;t.magFilter=THREE.NearestFilter;t.anisotropy=4;
 m=TOON({map:t,roughness:.7});
 m.onBeforeCompile=sh=>{sh.vertexShader=sh.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>
#ifdef USE_INSTANCING
 vec3 lp=(instanceMatrix*vec4(position,1.0)).xyz;vec3 an=abs(normal);
 float stv=floor(instanceMatrix[3].y/${FLOOR}.0);float vl=clamp((lp.y-stv*${FLOOR}.0)/${FLOOR}.0,0.0,1.0);
 if(an.y>0.5)vMapUv=vec2(0.01,0.995);else vMapUv=vec2((an.x>0.5?lp.z:lp.x)*0.5,(stv<0.5?0.0:0.5)+vl*0.5);
#endif`)};
 addCracks(m,1);const ck=m.customProgramCacheKey();m.customProgramCacheKey=()=>'facade'+ck;cache.set(key,m);return m}
export {GR as GROUND_KINDS,UP as UPPER_KINDS,facade};
