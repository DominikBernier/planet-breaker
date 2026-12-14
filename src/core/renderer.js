import {TOUCH} from './util.js';
import {THREE} from '../lib/three.js';
// ---------- renderer
const renderer=new THREE.WebGLRenderer({antialias:false});renderer.outputColorSpace=THREE.LinearSRGBColorSpace;renderer.setClearColor(0x000000,0); // empty pixels keep alpha 0 so effects drawn against the sky get composited over it
renderer.setPixelRatio(Math.min(devicePixelRatio,TOUCH?1.5:2));renderer.setSize(innerWidth,innerHeight);
document.body.prepend(renderer.domElement);
const scene=new THREE.Scene();
const camera=new THREE.PerspectiveCamera(70,innerWidth/innerHeight,.45,3000);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
scene.add(new THREE.HemisphereLight(0xb8d0ff,0x2a3260,.42*Math.PI));
const sun=new THREE.DirectionalLight(0xfff0d8,.95*Math.PI);scene.add(sun);
const GRAD=(()=>{const v=[70,70,70,135,135,205,205,255,255],d=new Uint8Array(v.length*4);v.forEach((x,i)=>{d[i*4]=d[i*4+1]=d[i*4+2]=x;d[i*4+3]=255});
 const t=new THREE.DataTexture(d,v.length,1,THREE.RGBAFormat);t.minFilter=t.magFilter=THREE.LinearFilter;t.generateMipmaps=false;t.needsUpdate=true;return t})();
const TOON=o=>{o=Object.assign({},o);delete o.roughness;delete o.metalness;delete o.flatShading;o.gradientMap=GRAD;return new THREE.MeshToonMaterial(o)};
export {GRAD,TOON,camera,renderer,scene,sun};
