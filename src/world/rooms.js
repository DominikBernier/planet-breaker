import {pick,rnd} from '../core/util.js';
// ---------- room layouts (pure logic, no rendering). A floor of a building is a rectangle of cells; each building type cuts it
// into rooms the way real ones are laid out (apartments: kitchen/living/bedrooms/bath; banks: lobby, tellers, offices, vault...)
// and furnishes each room against its walls. The result is lists of furniture, partition walls and spots where people stand.
// Coordinates are in "cell index space": the centre of cell (i,k) is (i,k), a room spans x0..x1, z0..z1 (cell edges at .5).
const PI=Math.PI,IN={N:0,S:PI,W:PI/2,E:-PI/2};
// footprint of each piece: [width along the wall, depth out from the wall]
const FP={bed:[1.7,2.3],sofa:[2.1,.9],tv:[1.4,.5],fridge:[.85,.75],stove:[.8,.7],counter:[2.4,.7],sink:[.9,.65],desk:[1.5,.75],shelf:[1.6,.45],toilet:[.5,.7],bath:[1.7,.8],plant:[.7,.7],table:[1.3,.9],chair:[.5,.5],cubicle:[1.8,1],safe:[1.3,1.1],hbed:[.95,2],lockers:[1.86,.5],crate:[.9,.9],barrel:[.7,.7],machine:[1.8,1.2],piano:[1.5,.7],podium:[.9,.6],seats:[2.8,.6],ctable:[.9,.6],screen:[6,.3],stool:[.4,.4],wardrobe:[1.4,.6]};
const ROT={bath:PI/2};
const long=r=>(r.x1-r.x0)>=(r.z1-r.z0)?'x':'z',other=a=>a==='x'?'z':'x';
const dimOf=(r,a)=>a==='x'?r.x1-r.x0:r.z1-r.z0,area=r=>(r.x1-r.x0)*(r.z1-r.z0);
function cut(r,ax,f){const m=ax==='x'?r.x0+(r.x1-r.x0)*f:r.z0+(r.z1-r.z0)*f;return ax==='x'?[{...r,x1:m},{...r,x0:m}]:[{...r,z1:m},{...r,z0:m}]}
function Emit(){return{items:[],walls:[],spots:[],
 put(kit,x,z,yaw,o){this.items.push({kit,x,z,yaw,o:o||{}})},
 spot(x,z){this.spots.push([x,z])},
 // partition wall on the line c from a0 to a1 along axis ax, with a doorway unless gap===false
 wall(ax,c,a0,a1,gap){if(a1-a0<1)return;this.walls.push({ax,c,a0,a1,door:gap===false||a1-a0<2.6?-1:a0+1.2+Math.random()*(a1-a0-2.4)})}}}
// cut a room in two with a wall in between (unless open)
function split(E,r,ax,f,open){const[a,b]=cut(r,ax,f);if(!open){if(ax==='x')E.wall('z',a.x1,r.z0,r.z1);else E.wall('x',a.z1,r.x0,r.x1)}return[a,b]}
// the wall around a whole room (used for rooms that are closed off inside a bigger hall)
function box(E,r){E.wall('x',r.z0,r.x0,r.x1);E.wall('x',r.z1,r.x0,r.x1);E.wall('z',r.x0,r.z0,r.z1);E.wall('z',r.x1,r.z0,r.z1)}
// a piece against a wall: side N/S/W/E, a = centre distance along the wall from its start corner
function at(E,r,side,a,kit,o){const fp=FP[kit]||[1,1],w=(o&&o.w)||fp[0],d=fp[1],horiz=side==='N'||side==='S',len=horiz?r.x1-r.x0:r.z1-r.z0,m=w/2+.1;
 if(len<w+.2)return null;a=Math.max(m,Math.min(len-m,a));let x,z;
 if(side==='N'){x=r.x0+a;z=r.z0+d/2+.08}else if(side==='S'){x=r.x0+a;z=r.z1-d/2-.08}else if(side==='W'){x=r.x0+d/2+.08;z=r.z0+a}else{x=r.x1-d/2-.08;z=r.z0+a}
 E.put(kit,x,z,IN[side]+(ROT[kit]||0),o);return{x,z,w,end:a+w/2}}
const frac=(r,side,t)=>t*((side==='N'||side==='S')?r.x1-r.x0:r.z1-r.z0);
// a row of pieces along a wall starting at distance a0
function line(E,r,side,kits,a0){let a=a0||.2;for(const k of kits){const kit=Array.isArray(k)?k[0]:k,o=Array.isArray(k)?k[1]:null,w=(o&&o.w)||FP[kit][0];const p=at(E,r,side,a+w/2,kit,o);if(!p)break;a+=w+.05}return a}
const sideOf=(r,pref)=>{const s=pref||pick(['N','S','W','E']);return s};
const COLS=[0xd05a80,0x5a8ad0,0xe0b84a,0x5ab090,0x9a6ad0,0xc8884a];
function corner(E,r,k,kit){const x=k&1?r.x1-.55:r.x0+.55,z=k&2?r.z1-.55:r.z0+.55;E.put(kit||'plant',x,z,0,{})}
// local offset to world
const l2w=(x,z,yaw,lx,lz)=>[x+lx*Math.cos(yaw)+lz*Math.sin(yaw),z-lx*Math.sin(yaw)+lz*Math.cos(yaw)];
// a table with chairs on both long sides (and the ends when n>=6)
function dining(E,x,z,yaw,n,col){const w=Math.max(1.3,Math.ceil(n/2)*.75+.35),c=col||pick(COLS);E.put('table',x,z,yaw,{w});
 for(let i=0;i<n;i++){const side=i%2?1:-1,idx=Math.floor(i/2),cnt=Math.ceil(n/2),lx=(idx-(cnt-1)/2)*.75,lz=side*.72,[cx,cz]=l2w(x,z,yaw,lx,lz);E.put('chair',cx,cz,yaw+(side>0?PI:0),{col:c})}}
// ---------- rooms of a home
function kitchen(E,r){const w=dimOf(r,'x'),d=dimOf(r,'z');if(w<2.4||d<2.4)return;const side=w>=d?pick(['N','S']):pick(['W','E']);
 line(E,r,side,['fridge',['counter',{w:1.1}],'sink','stove',['counter',{w:1.1}]],.3);
 const ina=side==='N'?'S':side==='S'?'N':side==='W'?'E':'W';
 if(area(r)>=13&&Math.min(w,d)>=3.7){const horiz=side==='N'||side==='S',cx=(r.x0+r.x1)/2+(side==='W'?.5:side==='E'?-.5:0),cz=(r.z0+r.z1)/2+(side==='N'?.5:side==='S'?-.5:0);dining(E,cx,cz,horiz?(w>=d?0:PI/2):(w>=d?0:PI/2),4)}
 else if(Math.min(w,d)>=3)at(E,r,ina,frac(r,ina,.5),'table',{w:1.1});
 E.spot((r.x0+r.x1)/2,(r.z0+r.z1)/2)}
function living(E,r){const w=dimOf(r,'x'),d=dimOf(r,'z');if(w<2.2||d<2.2)return;
 const sides=[];if(d>=3.8){sides.push('N','S')}if(w>=3.8){sides.push('W','E')}if(!sides.length)sides.push(w>=d?'N':'W');const side=pick(sides);
 const horiz=side==='N'||side==='S',perp=horiz?d:w,len=horiz?w:d;const p=at(E,r,side,len*.5,'tv');if(!p)return;
 if(len>=5.2)at(E,r,side,len*.5+1.9,'shelf');
 const dist=Math.min(2.9,perp-1.3),sx=horiz?p.x:side==='W'?r.x0+dist:r.x1-dist,sz=horiz?(side==='N'?r.z0+dist:r.z1-dist):p.z;
 if(dist>=1.8){E.put('sofa',sx,sz,IN[side]+PI,{col:pick(COLS)});const mx=horiz?p.x:side==='W'?r.x0+dist-1.3:r.x1-dist+1.3,mz=horiz?(side==='N'?r.z0+dist-1.3:r.z1-dist+1.3):p.z;if(dist>=2.6)E.put('ctable',mx,mz,IN[side],{});}
 corner(E,r,Math.floor(rnd(0,4)));E.spot(sx+(horiz?1.4:0),sz+(horiz?0:1.4))}
function bedroom(E,r,kid){const w=dimOf(r,'x'),d=dimOf(r,'z');if(w<2.4||d<2.4)return;const sides=[];if(d>=3.2)sides.push('N','S');if(w>=3.2)sides.push('W','E');if(!sides.length)return;
 const side=pick(sides),len=(side==='N'||side==='S')?w:d,p=at(E,r,side,len*rnd(.35,.65),'bed',{col:pick(COLS)});if(!p)return;
 const rest=['N','S','W','E'].filter(s=>s!==side&&s!==({N:'S',S:'N',W:'E',E:'W'})[side]);
 if(Math.min(w,d)>=2.8&&len>=4.2)at(E,r,pick(rest),frac(r,rest[0],.3),'wardrobe');
 if(area(r)>=14){const s2=pick(rest);at(E,r,s2,frac(r,s2,.7),'desk');}
 corner(E,r,Math.floor(rnd(0,4)));E.spot((r.x0+r.x1)/2,(r.z0+r.z1)/2)}
function bathroom(E,r){const w=dimOf(r,'x'),d=dimOf(r,'z');if(w<1.6||d<1.6)return;const side=w>=d?'N':'W',o2=side==='N'?'S':'E';
 const a=at(E,r,side,.3,'bath');const b=at(E,r,o2,frac(r,o2,.3),'toilet');at(E,r,o2,frac(r,o2,.72),'sink')||at(E,r,side,(a?a.end:0)+.6,'sink')}
// an apartment unit
function homeUnit(E,r){const L=long(r),S=other(L);
 if(area(r)<26){const[a,b]=split(E,r,L,.66,true);living(E,a);bedroom(E,b);return}
 const[A,B]=split(E,r,L,.56),[K,Lv]=split(E,A,L,.38,true);kitchen(E,K);living(E,Lv);
 if(area(B)<16){bedroom(E,B);return}
 const[Bd,Ba]=split(E,B,S,.66);bathroom(E,Ba);
 if(area(Bd)>=40&&dimOf(Bd,L)>=7){const[b1,b2]=split(E,Bd,L,.5);bedroom(E,b1);bedroom(E,b2)}else bedroom(E,Bd)}
function units(E,r,fn,per){const L=long(r),n=Math.max(1,Math.round(dimOf(r,L)/per));let cur=r;for(let i=0;i<n-1;i++){const[a,b]=split(E,cur,L,1/(n-i),false);fn(E,a);cur=b}fn(E,cur)}
function houseDay(E,r){const L=long(r),S=other(L);if(area(r)>50){const[M,Ba]=split(E,r,S,.8);bathroom(E,Ba);r=M}const[K,Lv]=split(E,r,L,.42,true);kitchen(E,K);living(E,Lv)}
function houseNight(E,r){const L=long(r),S=other(L),[Bd,Ba]=split(E,r,S,.7);bathroom(E,Ba);const[b1,b2]=split(E,Bd,L,.55);bedroom(E,b1);bedroom(E,b2)}
// ---------- offices
function workstations(E,r,margin,sx,sz,cubicles){const nx=Math.max(0,Math.floor((dimOf(r,'x')-margin*2)/sx)+1),nz=Math.max(0,Math.floor((dimOf(r,'z')-margin*2)/sz)+1);
 const ox=(r.x0+r.x1)/2-(nx-1)*sx/2,oz=(r.z0+r.z1)/2-(nz-1)*sz/2;
 for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const x=ox+i*sx,z=oz+j*sz,c=pick(COLS);if(cubicles&&(i+j)%2){E.put('cubicle',x,z,PI,{});continue}
  E.put('desk',x,z,0,{});E.put('chair',x,z+.75,PI,{col:c});if(Math.random()<.4)E.spot(x,z+1.1)}}
function meeting(E,r){const w=dimOf(r,'x'),d=dimOf(r,'z');if(Math.min(w,d)<2.6)return;dining(E,(r.x0+r.x1)/2,(r.z0+r.z1)/2,w>=d?0:PI/2,Math.min(8,Math.max(4,Math.floor(Math.max(w,d)-1.5)*1)),0x5a6a8a);
 at(E,r,w>=d?'N':'W',frac(r,w>=d?'N':'W',.5),'tv');corner(E,r,Math.floor(rnd(0,4)))}
function breakRoom(E,r){kitchen(E,r)}
function privOffice(E,r){const w=dimOf(r,'x'),d=dimOf(r,'z');if(Math.min(w,d)<2.4)return;const side=w>=d?'N':'W',p=at(E,r,side,frac(r,side,.5),'desk',{});if(p){const dx=side==='N'?0:1,dz=side==='N'?1:0;E.put('chair',p.x+dx*.8,p.z+dz*.8,IN[side]+PI,{col:pick(COLS)})}
 at(E,r,side==='N'?'S':'E',frac(r,side==='N'?'S':'E',.5),'shelf');corner(E,r,Math.floor(rnd(0,4)));E.spot((r.x0+r.x1)/2,(r.z0+r.z1)/2)}
function office(E,r){const L=long(r),S=other(L);
 if(area(r)<70){const[a,b]=split(E,r,L,.7);workstations(E,a,1,2.4,3.1,false);privOffice(E,b);return}
 const[O,B]=split(E,r,L,.7);workstations(E,O,1.2,2.3,3.1,Math.random()<.5);
 const[m,rest]=split(E,B,S,.45);meeting(E,m);const[br,po]=split(E,rest,S,.5);breakRoom(E,br);privOffice(E,po);
 corner(E,O,0);corner(E,O,3)}
// ---------- corridor buildings (hotel, hospital, school): rooms on both sides of a central hallway
function corridor(E,r,roomW,corrW,roomFn,corrFn){const L=long(r),S=other(L),sd=dimOf(r,S);
 const nside=sd>=roomW*1.6+corrW?2:1,rd=nside===2?(sd-corrW)/2:sd-corrW,cl=dimOf(r,L);
 const n=Math.max(1,Math.round(cl/roomW)),step=cl/n;
 const c0=L==='x'?r.z0:r.x0;
 const R1=nside===2?c0+rd:c0+rd,Cc0=R1,Cc1=R1+corrW,R2a=Cc1;
 const rooms=[];
 for(let side=0;side<nside;side++)for(let i=0;i<n;i++){const a0=(L==='x'?r.x0:r.z0)+i*step,a1=a0+step,p0=side===0?c0:R2a,p1=side===0?c0+rd:R2a+rd;
  rooms.push(L==='x'?{x0:a0,x1:a1,z0:p0,z1:p1,side,i}:{x0:p0,x1:p1,z0:a0,z1:a1,side,i})}
 for(const rm of rooms){const o=rm.side===0?(L==='x'?{...rm}:{...rm}):rm;
  if(L==='x'){E.wall('x',rm.side===0?rm.z1:rm.z0,rm.x0,rm.x1);if(rm.i>0)E.wall('z',rm.x0,rm.z0,rm.z1,false)}
  else{E.wall('z',rm.side===0?rm.x1:rm.x0,rm.z0,rm.z1);if(rm.i>0)E.wall('x',rm.z0,rm.x0,rm.x1,false)}
  roomFn(E,o,rm.side)}
 const corr=L==='x'?{x0:r.x0,x1:r.x1,z0:Cc0,z1:Cc1}:{x0:Cc0,x1:Cc1,z0:r.z0,z1:r.z1};if(corrFn)corrFn(E,corr);
 if(nside===1){}}
function hotelRoom(E,r){const w=dimOf(r,'x'),d=dimOf(r,'z');if(Math.min(w,d)<3)return;const L=long(r),S=other(L);const[a,b]=split(E,r,L,.72);
 // sleeping part (a) with bath in a corner of (b)
 const[bt,rest]=split(E,b,S,.5);bathroom(E,bt);
 const side=pick(['N','S','W','E']),len=(side==='N'||side==='S')?dimOf(a,'x'):dimOf(a,'z'),bd=at(E,a,side,len*.5,'bed',{col:pick(COLS)});
 if(bd){const opp={N:'S',S:'N',W:'E',E:'W'}[side];at(E,a,opp,frac(a,opp,.5),'tv')}
 const s2=side==='N'||side==='S'?'W':'N';at(E,a,s2,frac(a,s2,.8),'desk');corner(E,a,Math.floor(rnd(0,4)));E.spot((a.x0+a.x1)/2,(a.z0+a.z1)/2)}
function lobby(E,r,kind){const w=dimOf(r,'x'),d=dimOf(r,'z'),L=long(r),side=L==='x'?'N':'W';
 at(E,r,side,frac(r,side,.5),'counter',{reg:1,w:3});const opp={N:'S',S:'N',W:'E',E:'W'}[side];
 at(E,r,opp,frac(r,opp,.25),'sofa',{col:pick(COLS)});at(E,r,opp,frac(r,opp,.75),'sofa',{col:pick(COLS)});
 corner(E,r,0);corner(E,r,1);corner(E,r,2);corner(E,r,3);E.spot((r.x0+r.x1)/2,(r.z0+r.z1)/2);E.spot((r.x0+r.x1)/2+2,(r.z0+r.z1)/2)}
function hotel(E,r,s){if(s===0){lobby(E,r);return}corridor(E,r,5,2,hotelRoom,(E,c)=>{const a=(c.x1-c.x0)>(c.z1-c.z0);corner(E,c,0);corner(E,c,3)})}
function ward(E,r){const w=dimOf(r,'x'),d=dimOf(r,'z');if(Math.min(w,d)<3)return;const L=long(r);const side=L==='x'?'N':'W';
 const n=Math.max(1,Math.min(2,Math.floor(dimOf(r,L)/3.4)));for(let i=0;i<n;i++)at(E,r,side,frac(r,side,(i+.5)/n),'hbed');
 const o=side==='N'?'S':'E';at(E,r,o,frac(r,o,.5),'desk');corner(E,r,3);E.spot((r.x0+r.x1)/2,(r.z0+r.z1)/2)}
function hospital(E,r,s){if(s===0){const L=long(r),S=other(L),[rec,rest]=split(E,r,L,.42,true);at(E,rec,L==='x'?'N':'W',frac(rec,L==='x'?'N':'W',.5),'counter',{reg:1,w:3.2});
  const o=L==='x'?'S':'E';for(let i=0;i<3;i++)at(E,rec,o,frac(rec,o,.2+i*.3),'sofa',{col:0x5a8ad0});corner(E,rec,1);corner(E,rec,2);E.spot((rec.x0+rec.x1)/2,(rec.z0+rec.z1)/2);
  corridor(E,rest,5,2,ward);return}
 corridor(E,r,5.5,2,ward,(E,c)=>{corner(E,c,0);corner(E,c,3)})}
function classroom(E,r){const w=dimOf(r,'x'),d=dimOf(r,'z');if(Math.min(w,d)<4)return;const L=long(r);const side=L==='x'?'W':'N';
 at(E,r,side,frac(r,side,.5),'podium');const horiz=side==='N';
 const x0=r.x0+(horiz?1:2.8),x1=r.x1-1,z0=r.z0+(horiz?2.8:1),z1=r.z1-1;
 for(let x=x0;x<=x1;x+=1.9)for(let z=z0;z<=z1;z+=1.7){const yaw=horiz?PI:-PI/2;E.put('desk',x,z,horiz?0:PI/2,{w:1.1});const[cx,cz]=horiz?[x,z+.7]:[x+.7,z];E.put('chair',cx,cz,horiz?PI:-PI/2,{col:pick(COLS)})}
 at(E,r,horiz?'S':'E',frac(r,horiz?'S':'E',.5),'shelf');E.spot((r.x0+r.x1)/2,(r.z0+r.z1)/2)}
function school(E,r,s){corridor(E,r,8,2.4,classroom,(E,c)=>{const horiz=(c.x1-c.x0)>(c.z1-c.z0);line(E,c,horiz?'N':'W',['lockers','lockers','lockers'],.5);E.spot((c.x0+c.x1)/2,(c.z0+c.z1)/2)})}
// ---------- bank
function bank(E,r,s){if(s>0){office(E,r);return}
 const L=long(r),S=other(L),[lob,back]=split(E,r,L,.58,false);
 // customer lobby: teller line across the lobby, seating by the walls, plants
 const ax=L==='x'?r.x0+(lob.x1-lob.x0)*.62:r.z0+(lob.z1-lob.z0)*.62,len=dimOf(r,S),n=Math.max(2,Math.floor((len-2)/3));
 for(let i=0;i<n;i++){const c=(i+.5)*(len/n),x=L==='x'?ax:r.x0+c,z=L==='x'?r.z0+c:ax;E.put('counter',x,z,L==='x'?PI/2:0,{w:2.1,reg:1});const[sx,sz]=L==='x'?[x+1,z]:[x,z+1];E.put('chair',sx,sz,L==='x'?-PI/2:PI,{col:0x5a6a8a});E.spot(L==='x'?x-1.6:x,L==='x'?z:z-1.6)}
 const sa=L==='x'?'N':'W',sb=L==='x'?'S':'E';const lobFront={...lob};if(L==='x')lobFront.x1=ax-1.6;else lobFront.z1=ax-1.6;
 at(E,lobFront,sa,frac(lobFront,sa,.3),'sofa',{col:0x5a8ad0});at(E,lobFront,sb,frac(lobFront,sb,.3),'sofa',{col:0x5a8ad0});at(E,lobFront,sa,frac(lobFront,sa,.8),'plant');at(E,lobFront,sb,frac(lobFront,sb,.8),'plant');
 at(E,lobFront,sa,frac(lobFront,sa,.55),'stool');at(E,lobFront,sb,frac(lobFront,sb,.55),'stool');E.spot((lobFront.x0+lobFront.x1)/2,(lobFront.z0+lobFront.z1)/2);
 // behind the tellers: vault, two private offices, staff area
 const[vault,rest]=split(E,back,S,.3);const sd=L==='x'?'E':'S';
 const vs=L==='x'?'E':'S';at(E,vault,vs,frac(vault,vs,.3),'safe');at(E,vault,vs,frac(vault,vs,.75),'safe');at(E,vault,L==='x'?'N':'W',frac(vault,L==='x'?'N':'W',.5),'lockers');at(E,vault,L==='x'?'S':'E',frac(vault,L==='x'?'S':'E',.5),'crate',{two:1});
 const[o1,rest2]=split(E,rest,S,.34);privOffice(E,o1);const[o2,staff]=split(E,rest2,S,.5);privOffice(E,o2);workstations(E,staff,1,2.4,3,false)}
// ---------- shops, restaurants, supermarkets
function shelfRows(E,r,margin,stepZ,stepX,back){const x0=r.x0+margin,x1=r.x1-margin;let z=r.z0+margin+.6,row=0;
 for(;z<=r.z1-margin-.6;z+=stepZ,row++){for(let x=x0+.8;x<=x1-.8;x+=stepX){E.put('shelf',x,z,0,{});E.put('shelf',x,z+.5,PI,{})}if(Math.random()<.5)E.spot((x0+x1)/2,z+stepZ/2)}}
function retail(E,r,s){const L=long(r);const[shop,back]=split(E,r,L,.8,false);
 // storeroom in the back, cash desks on the street side wall of the shop floor, aisles of shelves between
 const sd=L==='x'?'S':'E';line(E,shop,sd,[['counter',{reg:1,w:2.2}],['counter',{reg:1,w:2.2}]],.5);
 const rows={...shop};if(L==='x'){rows.z1=shop.z1-2.2}else{rows.x1=shop.x1-2.2}
 // aisles run along the long side
 shelfRows(E,rows,.9,3.2,1.7);
 for(let i=0;i<3;i++){const x=back.x0+1.2+i*1.3,z=back.z0+1.2;if(x<back.x1-.8)E.put('crate',x,z,rnd(-.3,.3),{two:Math.random()<.5})}
 at(E,back,L==='x'?'N':'W',frac(back,L==='x'?'N':'W',.5),'shelf');E.spot(shop.x0+2,shop.z0+2)}
function restaurant(E,r,s){const L=long(r),S=other(L),[dine,kit]=split(E,r,L,.7);
 // bar along one wall of the dining room, tables on a grid
 const bar=L==='x'?'N':'W';at(E,dine,bar,frac(dine,bar,.5),'counter',{w:Math.min(5,dimOf(dine,L==='x'?'x':'z')-1)});
 const bx=L==='x'?0:1.1;for(let i=0;i<4;i++){const f=(i+.5)/4,x=L==='x'?dine.x0+(dine.x1-dine.x0)*(.5+(f-.5)*.9):dine.x0+1.9,z=L==='x'?dine.z0+1.9:dine.z0+(dine.z1-dine.z0)*(.5+(f-.5)*.9);E.put('stool',x,z,0,{})}
 const t0x=dine.x0+1.4,t1x=dine.x1-1.4,t0z=dine.z0+(L==='x'?3.6:1.4),t1z=dine.z1-1.4,tx=L==='x'?3.4:3.6,tz=3.4;
 for(let x=t0x+(L==='x'?0:2.6);x<=t1x;x+=tx)for(let z=t0z;z<=t1z;z+=tz){dining(E,x,z,0,4,pick(COLS));if(Math.random()<.5)E.spot(x,z+1)}
 // kitchen: stoves and counters along the walls, island in the middle
 const w=dimOf(kit,'x'),d=dimOf(kit,'z');const k1=L==='x'?'N':'W',k2=L==='x'?'S':'E';line(E,kit,k1,['fridge','stove',['counter',{w:1.4}],'stove','sink'],.3);line(E,kit,k2,['fridge','counter','sink'],.3);
 if(Math.min(w,d)>=4.6)E.put('table',(kit.x0+kit.x1)/2,(kit.z0+kit.z1)/2,L==='x'?0:PI/2,{w:2});E.spot((kit.x0+kit.x1)/2+.8,(kit.z0+kit.z1)/2+1)}
function gas(E,r,s){const L=long(r),w=dimOf(r,'x'),d=dimOf(r,'z');const back=L==='x'?'N':'W',front=L==='x'?'S':'E';
 at(E,r,front,frac(r,front,.3),'counter',{reg:1,w:2.2});line(E,r,back,['fridge','fridge','fridge','fridge'],.2);
 if(w>=4&&d>=4){const side=L==='x'?'E':'S';at(E,r,side,frac(r,side,.5),'shelf')}
 E.put('shelf',(r.x0+r.x1)/2,(r.z0+r.z1)/2,0,{});E.put('shelf',(r.x0+r.x1)/2,(r.z0+r.z1)/2+.5,PI,{});E.spot(r.x0+1.4,r.z0+1.4)}
// ---------- theatres, churches
function theater(E,r,s){if(s>0){office(E,r);return}const L=long(r),S=other(L),[lob,hall]=split(E,r,L,.2);
 lobby(E,lob);
 // stage with the screen or a piano and a lectern at the far end, rows of seats facing it
 const[stage,seatsR]=L==='x'?[{...hall,x0:hall.x1-3},{...hall,x1:hall.x1-3}]:[{...hall,z0:hall.z1-3},{...hall,z1:hall.z1-3}];
 const far=L==='x'?'E':'S';at(E,stage,far,frac(stage,far,.5),'screen');if(Math.random()<.6)at(E,stage,far,frac(stage,far,.18),'piano');at(E,stage,far,frac(stage,far,.86),'podium');
 const yaw=L==='x'?-PI/2:PI,sl=dimOf(seatsR,S),runs=Math.max(1,Math.floor((sl-1.2)/3.4)),stepL=1.35;
 for(let a=(L==='x'?seatsR.x0:seatsR.z0)+1.2;a<(L==='x'?seatsR.x1:seatsR.z1)-1;a+=stepL)for(let j=0;j<runs;j++){const c=(L==='x'?seatsR.z0:seatsR.x0)+(j+.5)*(sl/runs);E.put('seats',L==='x'?a:c,L==='x'?c:a,yaw,{n:4,col:0xb02a4a});if(Math.random()<.12)E.spot(L==='x'?a:c,L==='x'?c:a)}}
function church(E,r,s){const L=long(r),S=other(L),sl=dimOf(r,S),far=L==='x'?'E':'S';
 at(E,r,far,frac(r,far,.5),'podium');at(E,r,far,frac(r,far,.22),'plant');at(E,r,far,frac(r,far,.78),'plant');
 const yaw=L==='x'?-PI/2:PI,runs=sl>=9?2:1,aisle=1.4;
 for(let a=(L==='x'?r.x0:r.z0)+1.2;a<(L==='x'?r.x1:r.z1)-3.2;a+=1.5)for(let side=-1;side<=1;side+=2){const mid=(L==='x'?(r.z0+r.z1):(r.x0+r.x1))/2,c=mid+side*(aisle/2+1.4);E.put('seats',L==='x'?a:c,L==='x'?c:a,yaw,{n:4,col:0x7a4a2a});if(Math.random()<.1)E.spot(L==='x'?a:c,L==='x'?c:a)}}
// ---------- libraries, museums, police
function library(E,r,s){const L=long(r),S=other(L),[desk,rest]=split(E,r,L,.22,true),[read,stacks]=split(E,rest,L,.3,true);
 at(E,desk,L==='x'?'N':'W',frac(desk,L==='x'?'N':'W',.5),'counter',{w:3,reg:1});E.spot((desk.x0+desk.x1)/2,(desk.z0+desk.z1)/2);
 const tw=dimOf(read,S);for(let c=2;c<tw-1.5;c+=3.6){const x=L==='x'?(read.x0+read.x1)/2:read.x0+c,z=L==='x'?read.z0+c:(read.z0+read.z1)/2;dining(E,x,z,L==='x'?PI/2:0,4,pick(COLS));E.spot(x,z)}
 for(let a=(L==='x'?stacks.x0:stacks.z0)+1;a<(L==='x'?stacks.x1:stacks.z1)-.8;a+=2.6)for(let c=(L==='x'?stacks.z0:stacks.x0)+1.2;c<(L==='x'?stacks.z1:stacks.x1)-1.2;c+=1.7){const x=L==='x'?a:c,z=L==='x'?c:a,y=L==='x'?-PI/2:0;E.put('shelf',x,z,L==='x'?-PI/2:PI/2,{});E.put('shelf',x+(L==='x'?.5:0),z+(L==='x'?0:.5),L==='x'?PI/2:-PI/2,{})}
 corner(E,r,0);corner(E,r,3)}
function museum(E,r,s){const L=long(r),n=Math.max(1,Math.round(dimOf(r,L)/9));let cur=r;
 for(let i=0;i<n;i++){let g;if(i<n-1){const[a,b]=split(E,cur,L,1/(n-i));g=a;cur=b}else g=cur;
  const cx=(g.x0+g.x1)/2,cz=(g.z0+g.z1)/2,ring=Math.min(dimOf(g,'x'),dimOf(g,'z'))/2-1.2;
  if(ring>=1.4){const m=Math.max(4,Math.floor(ring*2.4));for(let k=0;k<m;k++){const a=k/m*PI*2;E.put('podium',cx+Math.cos(a)*ring*1.3*(dimOf(g,'x')>dimOf(g,'z')?1.3:1),cz+Math.sin(a)*ring*(dimOf(g,'z')>dimOf(g,'x')?1.3:1),a,{})}}
  E.put('sofa',cx,cz,0,{col:0x5a4a7a});E.spot(cx+1.5,cz+1.5);corner(E,g,i%4)}}
function police(E,r,s){const L=long(r),S=other(L),[lob,rest]=split(E,r,L,.34,false);
 at(E,lob,L==='x'?'N':'W',frac(lob,L==='x'?'N':'W',.5),'counter',{w:3.4,reg:1});at(E,lob,L==='x'?'S':'E',frac(lob,L==='x'?'S':'E',.3),'sofa',{col:0x5a6a8a});at(E,lob,L==='x'?'S':'E',frac(lob,L==='x'?'S':'E',.75),'sofa',{col:0x5a6a8a});corner(E,lob,2);corner(E,lob,3);E.spot((lob.x0+lob.x1)/2,(lob.z0+lob.z1)/2);
 const[room,cells]=split(E,rest,S,.62);workstations(E,room,1,2.5,3.2,false);
 const[i1,i2]=split(E,cells,L,.5);for(const q of[i1,i2]){const w=dimOf(q,'x'),d=dimOf(q,'z');if(Math.min(w,d)>=2.4){dining(E,(q.x0+q.x1)/2,(q.z0+q.z1)/2,w>=d?0:PI/2,2,0x555568)}}}
// ---------- warehouse, factory
function officeCorner(E,r){const w=Math.min(5,dimOf(r,'x')*.3),d=Math.min(5,dimOf(r,'z')*.3);if(w<3||d<3)return;const o={x0:r.x0+.4,x1:r.x0+.4+w,z0:r.z0+.4,z1:r.z0+.4+d};box(E,o);privOffice(E,o);return o}
function warehouse(E,r,s){const o=officeCorner(E,r);const L=long(r),S=other(L);
 for(let a=r.x0+1.2;a<r.x1-1.2;a+=4.4)for(let c=r.z0+1.2;c<r.z1-1.2;c+=4.4){if(o&&a<o.x1+.8&&c<o.z1+.8)continue;
  if(Math.random()<.55){E.put('shelf',a,c,0,{});E.put('shelf',a,c+.5,PI,{});E.put('shelf',a+1.7,c,0,{});E.put('shelf',a+1.7,c+.5,PI,{});E.put('crate',a+.8,c+1.6,rnd(-.3,.3),{two:Math.random()<.4})}
  else{E.put('crate',a,c,rnd(-.3,.3),{two:true});E.put('crate',a+1,c,rnd(-.3,.3),{});E.put('crate',a,c+1,rnd(-.3,.3),{});E.put('barrel',a+2,c+.5,0,{});E.put('barrel',a+2,c+1.3,0,{})}
  if(Math.random()<.25)E.spot(a+2.2,c+2.2)}}
function factory(E,r,s){const o=officeCorner(E,r),L=long(r);
 for(let a=r.x0+2;a<r.x1-2;a+=3.4)for(let c=r.z0+2.2;c<r.z1-2;c+=5.2){if(o&&a<o.x1+1&&c<o.z1+1)continue;E.put('machine',a,c,0,{});if(Math.random()<.5)E.put('barrel',a+1.5,c+1.4,0,{});if(Math.random()<.3)E.spot(a,c+2.4)}
 at(E,r,'S',frac(r,'S',.6),'shelf');at(E,r,'S',frac(r,'S',.8),'shelf')}
const PLAN={home:null,office,hotel,hospital,school,bank,retail,restaurant,gas,theater,church,library,museum,police,warehouse,factory};
// kind: the interior set of the building; ov: building type for house/apartment handling
function planFloor(kind,r,s,ov){const E=Emit();
 if(kind==='home'){if(ov==='house'){s===0?houseDay(E,r):houseNight(E,r)}else units(E,r,homeUnit,10)}
 else{const f=PLAN[kind]||office;f(E,r,s)}
 return E}
export {planFloor};
