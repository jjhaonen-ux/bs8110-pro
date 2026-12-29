import * as T from 'three';
import {createStudio,steel as ironwork,soil} from './studio.js';
import * as C from 'cannon-es';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {starter,trussAnalysis} from './truss.js';
const $=s=>document.querySelector(s);
export function bridge(el){
 let {nodes,members}=starter(), next=11, tool='orbit', selected=null, phase='idle', weight=80, truck=-1, force=null, time=0,last=0,raf=0, accumulator=0, world, bodies=[], impact=0, visible=true, peak=0;
 const state=()=>({p:{nodes:[...nodes],members:[...members],weight:input.valueAsNumber},r:{max:peak}});
 const emit=()=>document.dispatchEvent(new CustomEvent('designchange',{detail:{mode:'bridge',...state()}}));
 const badge=$('#bridgeStatus'), mode=$('#bridgeTool');
 function msg(text,kind=''){badge.textContent=text;badge.dataset.kind=kind;}
 const renderer=new T.WebGLRenderer({antialias:true,alpha:true});renderer.setPixelRatio(Math.min(matchMedia('(pointer:coarse)').matches?1.25:1.6,devicePixelRatio));el.append(renderer.domElement);
 const scene=new T.Scene(); scene.background=new T.Color(0x0d151e);scene.fog=new T.Fog(0x0d151e,20,52);
 const cam=new T.PerspectiveCamera(41,1,.1,80), ctl=new OrbitControls(cam,renderer.domElement);ctl.minDistance=5;ctl.maxDistance=41;ctl.maxPolarAngle=Math.PI*.64;ctl.enablePan=false;
 const studio=createStudio(renderer,scene);
 const env=new T.Group(), model=new T.Group(), rigs=new T.Group();scene.add(env,model,rigs);
 const metal=(color,e={})=>new T.MeshStandardMaterial({color,roughness:.54,metalness:.2,...e});
 const cube=(g,w,h,d,x,y,z,mat)=>{const o=new T.Mesh(new T.BoxGeometry(w,h,d),mat);o.position.set(x,y,z);g.add(o);return o;};
 const floor=metal(0x2a3746), bank=soil(0xc8b3a0), stone=metal(0x47596b), road=metal(0x364454);
 cube(env,26,.3,14,5,-3.85,0,floor);
 for(const sign of [-1,1]){
  const x=sign<0?-2.5:12.5;cube(env,5,3.5,5,x,-1.88,0,bank);cube(env,5,.19,1.78,x,-.105,0,road);
  for(let i=0;i<6;i++){const rock=new T.Mesh(new T.DodecahedronGeometry(.9,0),stone);rock.position.set(x+(i%3-1)*1.1,-2.5+(i%2)*.8,-2.45-(i%3)*.3);rock.scale.set(1.45,1.22,1);rock.rotation.z=i*.79;env.add(rock);}
 }
 const river=metal(0x246d8c,{roughness:.22,metalness:.36});cube(env,6,.065,14,5,-3.63,0,river);
 for(let i=0;i<14;i++)cube(env,.8+(i%4)*.24,.012,.013,3+(i%5)*.93,-3.589,-6+i*.83,metal(0x52a0bd));
 const truckGroup=new T.Group();scene.add(truckGroup);
 cube(truckGroup,.76,.42,.53,-.17,.25,0,metal(0xf1a73c));cube(truckGroup,.4,.56,.54,.31,.28,0,metal(0xe1742f));cube(truckGroup,.037,.17,.49,.521,.39,0,metal(0x93c6e6));
 for(const x of [-.4,.37])for(const z of [-.29,.29]){const o=new T.Mesh(new T.CylinderGeometry(.12,.12,.095,14),metal(0x1f2833));o.rotation.x=Math.PI/2;o.position.set(x,.11,z);truckGroup.add(o);}
 const up=new T.Vector3(0,1,0), zed=.69;
 let display=[],nodePick=[],memberPick=[],panels=[];
 const clear=(g)=>{const gs=new Set(),ms=new Set();g.traverse(o=>{if(o.geometry)gs.add(o.geometry);if(o.material)(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>ms.add(m));});gs.forEach(x=>x.dispose());ms.forEach(x=>x.dispose());g.clear();};
 const draw=()=>{if(visible)renderer.render(scene,cam);};ctl.addEventListener('change',draw);studio.themed(draw,true);
 function frame(){
  const w=el.clientWidth,h=el.clientHeight;if(!w||!h)return;
  cam.aspect=w/h;cam.updateProjectionMatrix();renderer.setSize(w,h);
  ctl.target.set(5,-.35,0);cam.position.copy(ctl.target).addScaledVector(new T.Vector3(4,6.5,12).normalize(),Math.max(14.8,15.8/cam.aspect));ctl.update();draw();
 }
 const ro=new ResizeObserver(frame);ro.observe(el);
 function rod(a,b,z,r,mat){
   const u=new T.Vector3(a.x,a.y,z),v=new T.Vector3(b.x,b.y,z),delta=v.clone().sub(u);
   const o=new T.Mesh(new T.CylinderGeometry(r,r,delta.length(),8),mat);o.position.copy(u).lerp(v,.5);o.quaternion.setFromUnitVectors(up,delta.normalize());model.add(o);return o;
 }
 function rebuild(){
   clear(model);clear(rigs);display=[];nodePick=[];memberPick=[];panels=[];bodies=[];truckGroup.quaternion.identity();
   const by=new Map(nodes.map(n=>[n.id,n]));
   const deck=nodes.filter(x=>x.deck).sort((a,b)=>a.x-b.x);
   for(let i=1;i<deck.length;i++){
    const a=deck[i-1],b=deck[i];
    // A visible roadway segment must have a corresponding bottom chord.
    if(!members.some(e=>e.a===a.id&&e.b===b.id||e.a===b.id&&e.b===a.id))continue;
    const d=cube(model,b.x-a.x-.03,.13,1.34,(a.x+b.x)/2,-.06,0,road);panels.push(d);
    const dash=cube(d,.45,.013,.035,0,.071,0,metal(0xd3c4a5));dash.castShadow=false;
   }
   members.forEach(({a,b},i)=>{
    const A=by.get(a),B=by.get(b);const mat=ironwork(0x5feb87,{metalness:.6});
    const o=rod(A,B,zed,.051,mat), p=rod(A,B,-zed,.051,mat);display.push({parts:[o,p],mat});
    if(tool==='eraseMember')for(const z of [-zed,zed]){const h=rod(A,B,z,.16,new T.MeshBasicMaterial({visible:false}));memberPick.push(h);h.userData.index=i;}
   });
   for(const n of nodes){
    const fill=metal(n.id===selected?0xffdf41:n.support!=='none'?0x65ebed:0xc5dbf1);
    for(const z of [-zed,0,zed])if(z!==0||tool!=='orbit'){
      const o=new T.Mesh(new T.SphereGeometry(z===0?.112:.082,10,8),fill);o.position.set(n.x,n.y,z);model.add(o);
      const proxy=new T.Mesh(new T.SphereGeometry(.235,9,7),new T.MeshBasicMaterial({visible:false}));proxy.position.copy(o.position);model.add(proxy);proxy.userData.id=n.id;nodePick.push(proxy);
    }
    if(n.deck){const cross=new T.Mesh(new T.CylinderGeometry(.04,.04,1.38,6),fill);cross.rotation.x=Math.PI/2;cross.position.set(n.x,n.y,0);model.add(cross);}
    if(n.support!=='none'){
     const o=n.support==='pin'?new T.ConeGeometry(.23,.38,3):new T.CylinderGeometry(.17,.17,.95,14);const m=new T.Mesh(o,fill);m.position.set(n.x,n.y-.24,0);if(n.support==='roller')m.rotation.x=Math.PI/2;rigs.add(m);
    }
   }
   const s=trussAnalysis(nodes,members,0,-1);paint(s);emit();truckGroup.position.set(-1,0,0);studio.dress(model);draw();
 }
 function paint(s,flash=false){
  display.forEach(({mat},i)=>{const f=s?.forces[i];
   const c=flash&&f?.util>=1?0xffed78:!f||Math.abs(f.N)<.01?0x879ab2:f.N>0?0xf55768:0x34df78;
   mat.color.setHex(c);mat.emissive.setHex(c);mat.emissiveIntensity=f?Math.min(.7,.10+f.util*.37):0;
  });
 }
 const ray=new T.Raycaster(), mouse=new T.Vector2();
 let pending=null;
 renderer.domElement.addEventListener('pointerdown',e=>{if(tool==='orbit'||phase!=='idle')return;pending={x:e.clientX,y:e.clientY,id:e.pointerId};renderer.domElement.setPointerCapture(e.pointerId);});
 renderer.domElement.addEventListener('pointercancel',()=>pending=null);renderer.domElement.addEventListener('lostpointercapture',()=>pending=null);
 renderer.domElement.addEventListener('pointerup',e=>{
   const p=pending;pending=null;if(!p||e.pointerId!==p.id||Math.hypot(e.clientX-p.x,e.clientY-p.y)>12)return;
   const r=el.getBoundingClientRect();if(!r.width||!r.height)return;
   mouse.set(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height);ray.setFromCamera(mouse,cam);scene.updateMatrixWorld(true);
   const n=ray.intersectObjects(nodePick,false)[0]?.object.userData.id;
   if(tool==='node'){
     const pt=ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,0,1),0),new T.Vector3());
     if(pt&&nodes.length<30){const x=Math.round(pt.x*2)/2,y=Math.round(pt.y*2)/2;if(x>=0&&x<=10&&y>=0&&y<=4&&!nodes.some(n=>n.x===x&&n.y===y))nodes.push({id:next++,x,y,deck:y===0,support:'none'});}
   }else if(tool==='eraseMember'){
     const i=ray.intersectObjects(memberPick,false)[0]?.object.userData.index;if(i!=null)members.splice(i,1);
   }else if(n!=null){
     if(tool==='member'){
       if(selected==null)selected=n;
       else{if(n!==selected&&members.length<80&&!members.some(x=>x.a===selected&&x.b===n||x.a===n&&x.b===selected))members.push({a:selected,b:n});selected=null;}
     }
     if(tool==='eraseNode'){nodes=nodes.filter(o=>o.id!==n);members=members.filter(m=>m.a!==n&&m.b!==n);}
     if(['pin','roller','none'].includes(tool))nodes.find(o=>o.id===n).support=tool;
   }
   rebuild();msg(selected!=null?'المس العقدة الثانية لربط العنصر.':`العقد ${nodes.length} · العناصر ${members.length}`);
 });
 function setTool(t){tool=t;mode.value=t;selected=null;ctl.enabled=t==='orbit';rebuild();msg(t==='orbit'?'اسحب للتدوير. اختر أداة للتحرير أو ابدأ الاختبار.':t==='node'?'المس عند سطح الجسر أو فوقه في مستوى الشبكة.':t==='eraseMember'?'المس عنصراً لحذفه.':'المس عقدة في المجسم.');}
 mode.onchange=()=>{if(phase!=='idle'){resetRun();}setTool(mode.value);};
 function startPhysics(){
   phase='fall';impact=0;accumulator=0;world=new C.World({gravity:new C.Vec3(0,-9.81,0)});world.broadphase=new C.SAPBroadphase(world);world.solver.iterations=8;
   world.defaultContactMaterial.friction=.38;world.defaultContactMaterial.restitution=.12;
   const ground=(x,y,z,a,b,c)=>{const body=new C.Body({mass:0,shape:new C.Box(new C.Vec3(a,b,c)),position:new C.Vec3(x,y,z)});world.addBody(body);};
   ground(5,-3.86,0,18,.18,8);ground(-2.52,-1.87,0,2.51,1.82,2.5);ground(12.52,-1.87,0,2.51,1.82,2.5);
   const add=(obj,half,mass)=>{
    const o=new C.Body({mass,shape:new C.Box(new C.Vec3(...half)),position:new C.Vec3(...obj.position.toArray()),quaternion:new C.Quaternion(...obj.quaternion.toArray()),linearDamping:.07,angularDamping:.16});world.addBody(o);bodies.push([o,obj]);return o;
   };
   paint(force); // On structural failure display debris, with gravity and contacts, not an FEA collapse curve.
   display.forEach((b,i)=>b.parts.forEach((o,j)=>{const l=o.geometry.parameters.height;const body=add(o,[.049,l*.48,.049],1.8*l);body.velocity.set((i%3-1)*.12,-.14,(j?-.1:.1));body.angularVelocity.set(.14*(j?1:-1),.12*(i%3-1),.05*(i%2));}));
   panels.forEach((p,i)=>{const body=add(p,[p.geometry.parameters.width*.49,.058,.64],7);body.angularVelocity.z=(i%2?.16:-.17);});
   const t=add(truckGroup,[.54,.19,.3],17);t.position.y=.12;t.velocity.x=.65;
   for(const o of nodePick)o.visible=false;
   for(const o of model.children)if(o.geometry?.type==='SphereGeometry'||o.geometry?.parameters?.height===1.38)o.visible=false;
   msg('انهار الجسر بعد تجاوز سعة أحد العناصر.','fail');
 }
 function deckOk(){const d=nodes.filter(n=>n.deck).sort((a,b)=>a.x-b.x);return d.length>=2&&d[0].x===0&&d.at(-1).x===10&&d.slice(1).every((b,i)=>members.some(e=>e.a===b.id&&e.b===d[i].id||e.b===b.id&&e.a===d[i].id));}
 function resetRun(){cancelAnimationFrame(raf);raf=0;phase='idle';world=undefined;last=0;truck=-1;peak=0;if(visible)rebuild();}
 function run(){
  if(phase==='drive'||phase==='warn'||phase==='fall')return;
  resetRun();setTool('orbit');
  if(!deckOk()){msg('سطح الطريق غير متصل. أعد ربط عقد سطح الطريق قبل الاختبار.','fail');return;}
  const s=trussAnalysis(nodes,members,0,-1);
  if(!s){msg('الجسر غير مستقر. تحقّق من التثليث والمساند والعقد الموصولة.','fail');return;}
  weight=Number($('#bridgeWeight').value);phase='drive';time=0;raf=requestAnimationFrame(tick);
 }
 function tick(now){
  if(!visible)return;
  const dt=last?Math.min(.067,(now-last)/1000):0;last=now;
  if(phase==='drive'){
    time+=dt;truck=-.9+time*2.25;force=trussAnalysis(nodes,members,weight,truck);peak=Math.max(peak,force.max);
    truckGroup.position.set(truck,0,0);paint(force);
    msg(`اختبار التحميل · أعلى استغلال ${Math.round(force.max*100)}%`,force.max>=.8?'warn':'');
    if(force.max>=1){phase='warn';time=0;}
    else if(truck>=10.9){phase='done';msg('عبرت الشاحنة دون تجاوز سعة العناصر في هذا النموذج.','pass');}
  }else if(phase==='warn'){
    time+=dt;paint(force,Math.floor(time*10)%2===0);msg('تحذير: عنصر تجاوز سعته.','warn');if(time>.72)startPhysics();
  }else if(phase==='fall'){
    accumulator+=dt;let steps=0;while(accumulator>=1/60&&steps++<5){world.step(1/60);accumulator-=1/60;}if(steps>=5)accumulator=0;
    bodies.forEach(([b,o])=>{o.position.copy(b.position);o.quaternion.copy(b.quaternion);});impact+=dt;if(impact>2.15){phase='done';}
  }
  studio.touch();draw();if(['drive','warn','fall'].includes(phase))raf=requestAnimationFrame(tick);else raf=0;
 }
 const onVis=()=>{last=0;accumulator=0;};
 document.addEventListener('visibilitychange',onVis);
 $('#bridgeRun').onclick=run;$('#bridgeReplay').onclick=()=>{resetRun();setTool('orbit');};
 function loadTemplate(){({nodes,members}=starter());next=11;resetRun();setTool('orbit');}
 $('#bridgeReset').onclick=loadTemplate;
 const input=$('#bridgeWeight'), exact=$('#bridgeExact');
 input.oninput=()=>{ $('#bridgeOut').textContent=input.value+' kN';exact.value=input.value;emit(); };
 exact.onchange=()=>{if(!exact.validity.valid||!Number.isFinite(exact.valueAsNumber)){exact.value=input.value;return;}input.value=exact.value;input.oninput();};
 frame();setTool('orbit');
 return {state,load(p){nodes=p.nodes.map(n=>({...n}));members=p.members.map(m=>({...m}));next=1+Math.max(10,...nodes.map(n=>n.id));input.value=p.weight;input.oninput();resetRun();setTool('orbit');},show(v){visible=v;if(v){input.step='.01';frame();setTool('orbit');}else resetRun();},resetView(){frame();},snapshot(){renderer.render(scene,cam);return renderer.domElement.toDataURL('image/png');},dispose(){resetRun();document.removeEventListener('visibilitychange',onVis);ro.disconnect();clear(model);clear(rigs);clear(env);clear(truckGroup);ctl.dispose();studio.dispose();renderer.dispose();renderer.domElement.remove();},get phase(){return phase;},get nodes(){return nodes;},get members(){return members;},get force(){return force;},get impact(){return impact;},point(x,y,z=0){const v=new T.Vector3(x,y,z).project(cam),r=el.getBoundingClientRect();return [r.left+(v.x+1)*r.width/2,r.top+(1-v.y)*r.height/2];}};
}
