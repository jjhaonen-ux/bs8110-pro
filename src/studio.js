// Shared engineering-studio look for the three 3D views: PBR surfaces, key/fill/rim light, soft shadows.
import * as T from 'three';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';

// Deterministic value noise, so the same model renders the same way every time.
function noise(size,base,spread,seed,tint=[1,1,1],cell=4){
 let s=seed;const rnd=()=>(s=(s*16807)%2147483647)/2147483647;
 const coarse=Array.from({length:(size/cell)**2},rnd),data=new Uint8Array(size*size*4),n=size/cell;
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const c=coarse[Math.floor(y/cell)*n+Math.floor(x/cell)],speck=rnd(),v=base+spread*((c-.5)*.8+(speck-.5)*.7)-(speck>.975?spread:0),i=(y*size+x)*4;
  for(let k=0;k<3;k++)data[i+k]=Math.max(0,Math.min(255,v*tint[k]));data[i+3]=255;
 }
 const t=new T.DataTexture(data,size,size);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;
}
const cache={};
const tex=(key,make)=>cache[key]??=make();
const color=t=>{t.colorSpace=T.SRGBColorSpace;return t;};

export const concrete=(opts={})=>new T.MeshStandardMaterial({color:0xc5ccd3,roughness:.9,metalness:0,
 map:tex('cMap',()=>color(noise(128,226,46,11))),bumpMap:tex('cBump',()=>noise(128,128,120,29,[1,1,1],2)),bumpScale:.65,envMapIntensity:.5,...opts});
/** Reinforcement keeps its legend colour but reads as brushed deformed metal. */
export const rebar=(hex,opts={})=>new T.MeshStandardMaterial({color:hex,metalness:.78,roughness:.3,envMapIntensity:1.25,...opts});
export const steel=(hex,opts={})=>new T.MeshStandardMaterial({color:hex,metalness:.85,roughness:.34,roughnessMap:tex('sRough',()=>noise(64,220,60,5)),envMapIntensity:1.1,...opts});
export const soil=(hex=0xffffff)=>{const map=tex('soil',()=>{const t=color(noise(128,128,110,71,[1.12,.84,.60],4));t.repeat.set(3,2);return t;});return new T.MeshStandardMaterial({color:hex,map,bumpMap:map,bumpScale:3,roughness:.98,metalness:0,envMapIntensity:.28});};
export const blinding=()=>new T.MeshStandardMaterial({color:0xc9c2b6,map:tex('blind',()=>color(noise(128,222,70,97,[1,.98,.94],2))),roughness:.95,metalness:0,envMapIntensity:.38});

export function createStudio(renderer,scene){
 renderer.toneMapping=T.NeutralToneMapping;renderer.toneMappingExposure=1.06;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
 // Shadows only change when the model does, so orbiting costs no extra pass.
 renderer.shadowMap.autoUpdate=false;
 const pmrem=new T.PMREMGenerator(renderer),room=new RoomEnvironment(),envRT=pmrem.fromScene(room,.04);
 scene.environment=envRT.texture;scene.environmentIntensity=.62;room.dispose();pmrem.dispose();
 const coarse=matchMedia('(pointer:coarse)').matches;
 const hemi=new T.HemisphereLight(0xe6f0fa,0x333c47,.82);scene.add(hemi);
 const key=new T.DirectionalLight(0xfff4e6,2.4);key.castShadow=true;key.shadow.mapSize.setScalar(coarse?1024:2048);key.shadow.radius=3.5;key.shadow.bias=-.0004;key.shadow.normalBias=.02;
 const fill=new T.DirectionalLight(0xc2dcfa,.72);fill.position.set(-6,3.5,4.5);
 const rim=new T.DirectionalLight(0x9bd2ff,1.3);rim.position.set(-2.5,5.5,-7);
 const catcherGeo=new T.PlaneGeometry(1,1),catcherMat=new T.ShadowMaterial({opacity:.28,depthWrite:false});
 const catcher=new T.Mesh(catcherGeo,catcherMat);catcher.rotation.x=-Math.PI/2;catcher.receiveShadow=true;
 scene.add(key,key.target,fill,rim,catcher);
 const box=new T.Box3(),centre=new T.Vector3(),size=new T.Vector3();
 let unsub=null;
 /** Call after (re)building a model: flags meshes and fits the shadow frustum tightly round it. */
 function dress(root,floorY){
  root.traverse(o=>{if(!o.isMesh||o.material?.isMeshBasicMaterial)return;o.castShadow=!o.isInstancedMesh&&o.geometry.type!=='TubeGeometry';o.receiveShadow=!o.material?.transparent;});
  box.makeEmpty();root.traverse(o=>{if(o.isMesh&&o.visible)box.expandByObject(o);});if(box.isEmpty())return;
  box.getCenter(centre);box.getSize(size);const r=Math.max(1,size.length()/2);
  key.target.position.copy(centre);key.position.copy(centre).add(new T.Vector3(.55,1,.65).normalize().multiplyScalar(r*2.5));
  const c=key.shadow.camera;c.left=c.bottom=-r*1.15;c.right=c.top=r*1.15;c.near=.1;c.far=r*5;c.updateProjectionMatrix();
  catcher.position.set(centre.x,(floorY??box.min.y)+.006,centre.z);catcher.scale.setScalar(r*4);
  renderer.shadowMap.needsUpdate=true;
 }
 function syncGrid(dark){
  scene.traverse(o=>{
   if(o.type!=='GridHelper')return;
   const mats=Array.isArray(o.material)?o.material:[o.material];
   mats.forEach((m,i)=>{
    m.transparent=true;m.opacity=dark?.62:.34;
    if(m.color)m.color.setHex(dark?(i===0?0x36516d:0x1f3042):(i===0?0x8ea3b8:0xc5d3e0));
   });
  });
 }
 function themed(redraw,bridge=false){
  unsub?.();
  const apply=()=>{const dark=document.documentElement.dataset.theme==='dark';
   scene.background=new T.Color(dark?(bridge?0x0d151e:0x0b1218):(bridge?0xe0e8f0:0xe6edf4));
   if(scene.fog)scene.fog.color.copy(scene.background);
   syncGrid(dark);
   catcherMat.opacity=dark?.36:.20;
   scene.environmentIntensity=dark?.58:.78;
   renderer.toneMappingExposure=dark?1.06:1.12;hemi.intensity=dark?.82:1.18;key.intensity=dark?2.4:2.55;fill.intensity=dark?.72:.92;rim.intensity=dark?1.3:.85;
   redraw();
  };
  document.addEventListener('themechange',apply);
  unsub=()=>document.removeEventListener('themechange',apply);
  apply();
 }
 function dispose(){
  unsub?.();unsub=null;
  catcherGeo.dispose();catcherMat.dispose();envRT.dispose();
  scene.environment=null;
 }
 return {dress,themed,syncGrid,dispose,touch(){renderer.shadowMap.needsUpdate=true;}};
}
