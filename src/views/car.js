import {BOXG,WHEEL,cmat} from '../core/constants.js';
import {gs} from '../core/state.js';
import {THREE} from '../lib/three.js';
// ---------- car view: the mesh for a car. The car itself is data in world/cars.js (c.pos, c.q, c.rot);
// sync() copies that onto the mesh after the car moves.
function makeCarView(col){const g=new THREE.Group(),body=new THREE.Mesh(BOXG,cmat(col)),cab=new THREE.Mesh(BOXG,cmat(0x2a3240));
 body.scale.set(1.8,.7,3.8);body.position.y=.65;cab.scale.set(1.6,.6,2);cab.position.set(0,1.25,.25);g.add(body,cab);
 for(const x of[-.85,.85])for(const z of[-1.2,1.2]){const w=new THREE.Mesh(WHEEL,cmat(0x141414));w.rotation.z=Math.PI/2;w.position.set(x,.36,z);g.add(w)}
 gs.world.add(g);
 return {root:g,
  sync(c){g.position.copy(c.pos);g.quaternion.copy(c.q)},
  // while held or thrown, grab.js still moves the mesh itself; this copies it back into the car's data
  readBack(c){c.pos.copy(g.position);c.q.copy(g.quaternion);c.rot.copy(g.rotation)},
  hide(){g.visible=false}}}
export {makeCarView};
