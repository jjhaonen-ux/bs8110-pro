import * as T from 'three';
import {createStudio,concrete,rebar,steel as metal,soil,blinding} from './studio.js';
import {phase8Bars,phase8Boxes} from './phase8Viz.js';
import {columnBarPositions} from './bs8110Engine.js';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
const rMat=(color,ex)=>new T.MeshStandardMaterial({color,roughness:.55,...ex});
export function labScene(el){
 const ren=new T.WebGLRenderer({alpha:true,antialias:true});ren.setPixelRatio(Math.min(devicePixelRatio,matchMedia('(pointer:coarse)').matches?1.35:1.65));el.append(ren.domElement);
 const scene=new T.Scene(), cam=new T.PerspectiveCamera(37,1,.04,100), ctl=new OrbitControls(cam,ren.domElement);
 ctl.minDistance=1;ctl.maxDistance=40;ctl.enablePan=false;
 const studio=createStudio(ren,scene);
 const grid=new T.GridHelper(30,30,0x36516d,0x1f3042);scene.add(grid);
 let root=new T.Group(), ghost=true, view='iso', last, queued=false, rafId=0, visible=true, size=5, target=new T.Vector3(), edgeMat=null;scene.add(root);
 function draw(){if(!visible||queued)return;queued=true;rafId=requestAnimationFrame(()=>{queued=false;rafId=0;if(visible&&el.clientWidth&&el.clientHeight)ren.render(scene,cam);});}
 const syncTheme=()=>{const dark=document.documentElement.dataset.theme==='dark';if(edgeMat){edgeMat.color.setHex(dark?0x9dc2db:0x2b4a66);edgeMat.opacity=dark?.55:.45;}draw();};
 ctl.addEventListener('change',draw);studio.themed(syncTheme);
 function frame(){
  const dist=size/(2*Math.tan(cam.fov*Math.PI/360))*Math.max(1.08,1.21/cam.aspect);
  const dir={iso:[1,.94,1.16],front:[.04,.45,1],top:[.001,1,.001]}[view];
  ctl.target.copy(target);cam.position.copy(target).addScaledVector(new T.Vector3(...dir).normalize(),dist);ctl.update();draw();
 }
 function resize(){if(!visible||!el.clientWidth||!el.clientHeight)return;ren.setSize(el.clientWidth,el.clientHeight);cam.aspect=el.clientWidth/el.clientHeight;cam.updateProjectionMatrix();frame();}
 const ro=new ResizeObserver(resize);ro.observe(el);
 function clearRoot(){
  const geos=new Set(),mats=new Set();
  root.traverse(x=>{if(x.geometry)geos.add(x.geometry);if(x.material)(Array.isArray(x.material)?x.material:[x.material]).forEach(m=>mats.add(m));if(x.isInstancedMesh)x.dispose();});
  geos.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());edgeMat=null;root.clear();
 }
 function build(mode,p,result,shown=false,reset=false,phase=1){
  last=[mode,p,result,shown];
  clearRoot();
  if(!p||!result)return;
  const dark=document.documentElement.dataset.theme==='dark';
  const bad=k=>shown&&result.rows.some(x=>x.key===k&&x.ok===false);
  const conc=concrete({transparent:true,opacity:ghost?.27:.96,depthWrite:!ghost,side:T.DoubleSide});
  const supportMat=concrete({color:0x7b8ea3}), edges=new T.LineBasicMaterial({color:dark?0x9dc2db:0x2b4a66,transparent:true,opacity:dark?.55:.45});
  edgeMat=edges;
  const mesh=(g,m,x=0,y=0,z=0)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);root.add(o);return o;};
  function fill(g,x=0,y=0,z=0){
   const o=mesh(g,conc,x,y,z);o.renderOrder=2;const l=new T.LineSegments(new T.EdgesGeometry(g,30),edges);l.position.copy(o.position);root.add(l);
  }
  const steel=[];const rod=(a,b,c,r=.012)=>{steel.push([a,b,c,r]);};
  const paths=(pts,c,r)=>pts.slice(1).forEach((pt,i)=>rod(pts[i],pt,c,r));
  const red=0xf35869, blue=0x378df4, gold=0xffb535, teal=0x25e9cf;
  const mm=.001, thick=p.h*mm,cov=p.cover*mm;
  function positions(a,b,step,fn){const n=Math.min(130,Math.max(0,Math.floor((b-a)/step)));for(let i=0;i<=n&&b>=a;i++)fn(a+i*step);}
  function arrows(x,y,z){rod([x,y+.44,z],[x,y+.14,z],0xa9c4ff,.015);const o=mesh(new T.ConeGeometry(.062,.13,8),rMat(0xa9c4ff),x,y+.065,z);o.rotation.x=Math.PI;}
  function crack(x,y,z,dir=1,L=.7,mode='slab'){
   const pts=Array.from({length:9},(_,i)=>mode==='step'?[x+dir*(i*.075+.05*Math.sin(i*2)),y+L*i/8,z]:[x+i*L/8,y,z+dir*(i*.06+.085*Math.sin(i*2))]);paths(pts,0xff5738,.024);
  }
  if(['continuous','combined','wall'].includes(mode)){
   const boxes=phase8Boxes(mode,p).filter(b=>b.L>0),bounds=new T.Box3();
   for(const b of boxes){const g=new T.BoxGeometry(b.L,b.D,b.B);const pt=[b.x+b.L/2,b.y+b.D/2,b.z+b.B/2];if(b.type==='rc')fill(g,...pt);else mesh(g,supportMat,...pt);
    bounds.expandByPoint(new T.Vector3(b.x,b.y,b.z));bounds.expandByPoint(new T.Vector3(b.x+b.L,b.y+b.D,b.z+b.B));}
   const floor=Math.min(...boxes.map(b=>b.y));
   if(mode==='continuous')for(const x of result.x??[])mesh(new T.BoxGeometry(.28,.52,.55),supportMat,x,-.26,0);
   if(mode==='combined'||mode==='wall')for(const b of boxes.filter(o=>o.y===floor&&o.type==='rc'))mesh(new T.BoxGeometry(b.L+.18,.10,b.B+.18),soil(),b.x+b.L/2,floor-.05,b.z+b.B/2);
   for(const b of phase8Bars(mode,p))rod(b.a,b.b,b.face?red:teal,b.dia*.00066);
   for(const cut of result.cuts??[]){const y=cut.face==='top'?thick-cov:cov;rod([cut.x,y-.07,p.b*.00052],[cut.x,y+.07,p.b*.00052],gold,.014);}
   const s=bounds.getSize(new T.Vector3());bounds.getCenter(target);const old=size;size=Math.max(s.x,s.y,s.z)*1.18;if(Math.abs(old-size)>.02)reset=true;
  }else if(mode==='ribbed'){
   const sc=(result.sc??(p.bw+p.clearDist))*mm,bw=p.bw*mm,hr=p.hr*mm,hf=p.hf*mm,hT=hr+hf,cd=p.clearDist*mm;
   const bays=3,W=bays*sc+bw,X=Math.min(7.5,Math.max(2.5,p.L));
   size=Math.hypot(X,W)*1.04;target.set(0,hT/2,0);
   fill(new T.BoxGeometry(X,hf,W),0,hr+hf/2,0);
   const blkMat=new T.MeshStandardMaterial({color:0xb8a38d,roughness:.92,transparent:true,opacity:ghost?.34:.88,depthWrite:!ghost});
   const linkD=(p.linkDia||8)*mm,c=p.cover*mm;
   for(let i=0;i<=bays;i++){
    const z=-W/2+bw/2+i*sc;
    fill(new T.BoxGeometry(X,hr,bw),0,hr/2,z);
    if(i<bays&&result.isPerm){
     const nb=Math.max(2,Math.floor(X/0.45));const bl=X/nb-.012;
     for(let j=0;j<nb;j++)mesh(new T.BoxGeometry(bl,hr-.008,cd-.008),blkMat,-X/2+(j+.5)*(X/nb),hr/2,z+bw/2+cd/2);
    }
    const nB=Math.max(1,p.nBot),barR=p.dBot*mm*.58,by=c+linkD+barR;
    for(let k=0;k<nB;k++){
     const bz=z+(nB===1?0:(-bw/2+c+linkD+barR)+k*((bw-2*(c+linkD+barR))/Math.max(1,nB-1)));
     rod([-X/2+c,by,bz],[X/2-c,by,bz],red,barR);
    }
    if(nB>=2||result.needsShearSteel){
     positions(-X/2+c,X/2-c,(p.sv||200)*mm,x=>{
      const a=Math.max(.02,bw/2-c-linkD/2);
      paths([[x,c,z-a],[x,c,z+a],[x,hT-c,z+a],[x,hT-c,z-a],[x,c,z-a]],gold,linkD*.52);
     });
    }
   }
   const my=hr+hf/2,mr=(p.meshDia||6)*mm*.65,ms=Math.max(.12,(p.meshSp||200)*mm);
   positions(-W/2+.04,W/2-.04,ms,z=>rod([-X/2+.04,my,z],[X/2-.04,my,z],blue,mr));
   positions(-X/2+.04,X/2-.04,ms,x=>rod([x,my+mr*1.5,-W/2+.04],[x,my+mr*1.5,W/2-.04],blue,mr));
   mesh(new T.BoxGeometry(.2,.55,W+.2),supportMat,-X/2+.08,-.275,0);
   mesh(new T.BoxGeometry(.2,.55,W+.2),supportMat,X/2-.08,-.275,0);
  }else if(mode==='column'){
   const H=p.lo,B=p.b*mm,D=p.h*mm;size=H*1.32;target.set(0,H*.53,0);
   const bend=bad('buckling')&&!bad('crush')?Math.min(.75,H*.22)*phase:0;
   const def=y=>bend*(p.top===4?Math.pow(y/H,1.7):Math.sin(Math.PI*y/H));
   const squish=bad('crush')?.12*phase:0;
   const G=new T.BoxGeometry(B,H,D,1,30,1), P=G.attributes.position;
   for(let i=0;i<P.count;i++){const y=P.getY(i)+H/2;P.setXYZ(i,P.getX(i)+def(y),y*(1-squish),P.getZ(i));}G.computeVertexNormals();fill(G);
   const cover=(p.cover+p.link/2)*mm;
   for(const [x,z] of columnBarPositions(p))paths(Array.from({length:21},(_,i)=>[x*mm+def(H*i/20),H*i/20*(1-squish),z*mm]),red,p.dia*mm*.54);
   positions(cover,H-cover,p.sp*mm,y=>{const cy=y*(1-squish),o=def(y),a=B/2-cover,b=D/2-cover;paths([[o-a,cy,-b],[o+a,cy,-b],[o+a,cy,b],[o-a,cy,b],[o-a,cy,-b]],gold,p.link*mm*.56);});
   mesh(new T.BoxGeometry(B+.65,.25,D+.65),supportMat,0,-.125,0);
   if(p.top!==4)mesh(new T.BoxGeometry(B+.45,.18,D+.4),supportMat,def(H),H*(1-squish)+.09,0);
   if(shown)arrows(def(H),H*(1-squish)+.16,0);
   if(bad('crush'))for(let i=0;i<6;i++){const h=H*(i%2?.6:.23)*(1-squish),x=(i%3-1)*B*.23;paths([[x,h,D/2+.015],[x+.035,h+.11,D/2+.022],[x-.017,h+.2,D/2+.019],[x+.018,h+.29,D/2+.013]],0xff522e,.013);}
   if(bend)paths([[0,0,0],[0,H,0]],teal,.008);
  }else if(mode==='pad'){
   const X=p.L,Z=p.B,CX=p.cx*mm,CZ=p.cy*mm;size=Math.hypot(X,Z)*1.13;target.set(0,.05,0);
   const settle=bad('soil')?.37*phase:0,punch=bad('punch')?.54*phase:0, y=-settle;
   mesh(new T.BoxGeometry(X+.7,.36,Z+.7),soil(bad('soil')?0xd99a85:0xffffff),0,y-thick/2-.22,0);
   if(settle)for(const side of [-1,1])mesh(new T.BoxGeometry(.23,.13,Z+.7),soil(0xd0c0b8),side*(X/2+.23),-thick/2-.10,0);
   if(p.blind)mesh(new T.BoxGeometry(X+.14,.075,Z+.14),blinding(),0,y-thick/2-.044,0);
   const q=result.critical;
   if(punch&&q&&q.X<X&&q.Y<Z){const a=(X-q.X)/2,b=(Z-q.Y)/2;
    for(const sign of [-1,1]){fill(new T.BoxGeometry(a,thick,Z),sign*(q.X/2+a/2),y,0);fill(new T.BoxGeometry(q.X,thick,b),0,y,sign*(q.Y/2+b/2));}
    fill(new T.BoxGeometry(q.X,thick,q.Y),0,y-punch,0);
   }else fill(new T.BoxGeometry(X,thick,Z),0,y,0);
   mesh(new T.BoxGeometry(CX,1.1,CZ),concrete({color:punch?0xc06050:0xa9b4c2}),0,y+thick/2+.55-punch,0);
   const hook=Math.max(.02,Math.min(.16,thick-2*cov-.04));const y1=y-thick/2+cov+p.dx*mm/2,y2=y1+(p.dx+p.dy)*mm/2;
   positions(-Z/2+cov,Z/2-cov,p.sx*mm,z=>paths([[-X/2+cov,y1+hook,z],[-X/2+cov,y1,z],[X/2-cov,y1,z],[X/2-cov,y1+hook,z]],red,p.dx*mm*.56));
   positions(-X/2+cov,X/2-cov,p.sy*mm,x=>paths([[x,y2+hook,-Z/2+cov],[x,y2,-Z/2+cov],[x,y2,Z/2-cov],[x,y2+hook,Z/2-cov]],blue,p.dy*mm*.56));
   if(q&&q.X<=X&&q.Y<=Z){const a=q.X/2,b=q.Y/2,h=y+thick/2+.025;paths([[-a,h,-b],[a,h,-b],[a,h,b],[-a,h,b],[-a,h,-b]],punch?0xff5439:teal,.02);}
   if(result.d&&shown){for(const s of [-1,1]){const a=Math.min(X/2,CX/2+result.d[0]*mm),b=Math.min(Z/2,CZ/2+result.d[1]*mm),h=y+thick/2+.05,col=bad('beamShear')?0xff563a:gold;rod([s*a,h,-Z/2],[s*a,h,Z/2],col,.014);rod([-X/2,h,s*b],[X/2,h,s*b],col,.014);}arrows(0,y+thick/2+1.12-punch,0);}
  }else if(mode==='stairs'){
   const {L,flight}=result, slope=p.R/p.G,H=flight*slope, width=1;
   size=Math.hypot(L,H,width)*1.03;target.set(0,H*.46,0);
   const xL=-L/2,xF=xL+p.land,xE=xF+flight,xR=L/2;
   const run=(x)=>Math.min(flight,Math.max(0,x-xF));
   const sag=(x)=>(shown?(bad('sag')||bad('flex')?.32:.035)*phase*Math.sin(Math.PI*(x-xL)/L):0);
   const high=(x)=>run(x)*slope-sag(x);
   const tv=thick/result.cos;
   const poly=new T.Shape();const P=(x,y)=>poly.lineTo(x,y-sag(x));
   poly.moveTo(xL,0); P(xF,0);
   for(let i=0;i<p.steps;i++){const x=xF+i*p.G*mm;P(x,(i+1)*p.R*mm);P(x+p.G*mm,(i+1)*p.R*mm);}
   P(xR,H);P(xR,H-thick);P(xE,H-thick);P(xE,H-tv);
   for(let i=p.steps-1;i>0;i--){const x=xF+i*p.G*mm;P(x,run(x)*slope-tv);}
   P(xF,-tv);P(xF,-thick);P(xL,-thick);poly.closePath();
   const g=new T.ExtrudeGeometry(poly,{depth:width,bevelEnabled:false});g.translate(0,0,-width/2);fill(g);
   mesh(new T.BoxGeometry(.25,.65,1.12),supportMat,xL+.1,-thick-.325,0);
   mesh(new T.BoxGeometry(.25,.65,1.12),supportMat,xR-.1,H-thick-.325,0);
   const by=x=>high(x)-(x>=xF&&x<=xE?tv:thick)+cov+p.dx*mm/2;
   positions(-width/2+cov,width/2-cov,p.sx*mm,z=>{
    const n=20, pts=Array.from({length:n+1},(_,i)=>{const x=xL+cov+(L-2*cov)*i/n;return [x,by(x),z];});paths(pts,red,p.dx*mm*.55);
    const a=Math.max(xF,xE-.36),b=Math.min(xR-cov,xE+.45);paths([[a,by(a)+.04,z],[xE,by(xE)+.045,z],[Math.min(b,xE+.04),by(Math.min(b,xE+.04))+.045,z],[b,by(b)+.04,z]],gold,.012);
   });
   positions(xL+cov,xR-cov,p.sy*mm,x=>rod([x,by(x)+.027,-width/2+cov],[x,by(x)+.027,width/2-cov],blue,p.dy*mm*.55));
   if(shown)for(let i=1;i<=7;i++){const x=xL+i*L/8;arrows(x,high(x)+p.R*mm,.15);}
   if(bad('flex')||bad('sag')||bad('shear')){const x=bad('shear')?xF+.15:0;crack(x,by(x)-.02,width/2+.008,1,thick*.9,'step');}
  }else{
   const X=p.lx,Z=p.ly, H=thick;size=Math.hypot(X,Z)*.92;target.set(0,-.04,0);
   const flat=mode==='flat', fail=bad('punch'), sag=bad('sag')&&!flat?.16:0;
   const cx=p.cx*mm||.4,cz=p.cy*mm||.4;
   const left=flat&&p.position==='corner', edge=flat&&p.position!=='interior';
   const px=left?-X/2+cx/2:0,pz=edge?-Z/2+cz/2:0;
   function block(a,b,c,d){if(b-a<.002||d-c<.002)return;const g=new T.BoxGeometry(b-a,H,d-c,12,1,7);
    if(sag){const verts=g.attributes.position;for(let i=0;i<verts.count;i++)verts.setY(i,verts.getY(i)-sag*Math.cos((verts.getX(i)+(a+b)/2)/X*Math.PI));g.computeVertexNormals();}
    fill(g,(a+b)/2,0,(c+d)/2);
   }
   const crit=result.critical;
   const bounds=q=>[left?-X/2:px-q.X*mm/2,left?-X/2+q.X*mm:px+q.X*mm/2,edge?-Z/2:pz-q.Y*mm/2,edge?-Z/2+q.Y*mm:pz+q.Y*mm/2];
   const split=fail&&crit&&phase>.3;
   if(split){const [a,b,c,d]=bounds(crit);block(-X/2,a,-Z/2,Z/2);block(b,X/2,-Z/2,Z/2);block(a,b,-Z/2,c);block(a,b,d,Z/2);
    const lift=.78*phase;fill(new T.BoxGeometry(b-a,H,d-c),(a+b)/2,lift,(c+d)/2);
   }else block(-X/2,X/2,-Z/2,Z/2);
   for(const top of [false,true]){
    const y=(top?1:-1)*(H/2-cov-p.dx*mm/2), y2=y+(top?-1:1)*(p.dx+p.dy)*mm/2,col=top?blue:red;
    positions(-Z/2+cov,Z/2-cov,p.sx*mm,z=>{const a=-X/2+cov,b=X/2-cov;paths(Array.from({length:sag?15:2},(_,i)=>{const n=sag?14:1,x=a+(b-a)*i/n;return [x,y-sag*Math.cos(x/X*Math.PI),z];}),col,p.dx*mm*.51);});
    positions(-X/2+cov,X/2-cov,p.sy*mm,x=>rod([x,y2-sag*Math.cos(x/X*Math.PI),-Z/2+cov],[x,y2-sag*Math.cos(x/X*Math.PI),Z/2-cov],col,p.dy*mm*.51));
   }
   if(!flat){
    mesh(new T.BoxGeometry(.14,.35,Z),supportMat,-X/2+.05,-H/2-.17,0);
    mesh(new T.BoxGeometry(.14,.35,Z),supportMat,X/2-.05,-H/2-.17,0);
    if(!result.one)for(const sign of [-1,1])mesh(new T.BoxGeometry(X,.35,.14),supportMat,0,-H/2-.17,sign*(Z/2-.05));
    for(const {ix,iy,ok,extent} of result.corners){const ax=(ix?1:-1)*(X/2-cov),az=(iy?1:-1)*(Z/2-cov),bx=ax+(ix?-1:1)*(extent-cov),bz=az+(iy?-1:1)*(extent-cov);
     const hTop=H/2-.016,hBot=-hTop;
     if(p.tor)for(const y of [hTop,hBot]){
      positions(Math.min(az,bz),Math.max(az,bz),p.ts*mm,z=>rod([ax,y,z],[bx,y,z],gold,p.tor*mm*.6));
      positions(Math.min(ax,bx),Math.max(ax,bx),p.ts*mm,x=>rod([x,y+.014,az],[x,y+.014,bz],gold,p.tor*mm*.6));
     }
     if(shown&&!ok)crack((ax+bx)/2,H/2+.012,(az+bz)/2,iy?-1:1,ix?-.6:.6);
    }
    if(bad('sag')||bad('flex'))for(const dx of [-.3,0,.3])crack(dx,H/2+.015-sag,-.42,1,.32);
   }else{
    const lift=split?.78*phase:0;mesh(new T.BoxGeometry(cx,1.25+lift,cz),concrete({color:fail?0xb8524c:0xa9b4c2}),px,-H/2-.625+lift/2,pz);
    if(crit){
     const [a,b,c,d]=bounds(crit), [f,g,h,i]=bounds(result.face), y=H/2+.03;
     const cross=(rect,Y)=>{const [a,b,c,d]=rect;return [[a,Y,c],[b,Y,c],[b,Y,d],[a,Y,d],[a,Y,c]];};
     const rect=[a,b,c,d],top=cross(rect,y),bot=cross([f,g,h,i],-H/2);
     const col=fail?0xff503e:teal;for(let j=0;j<4;j++){if((edge&&j===0)||(left&&j===3))continue;rod(top[j],top[j+1],col,.023);rod(bot[j],top[j],col,.01);}
     for(const q of result.rings??[]){const ring=cross(bounds(q),y+.025);
      ring.slice(0,4).forEach((a,i)=>{if((edge&&i===0)||(left&&i===3))return;const b=ring[i+1],len=Math.hypot(b[0]-a[0],b[2]-a[2]);positions(0,len*.98,Math.max(.025,1.25*result.d*mm),n=>{const t=n/len,x=a[0]+(b[0]-a[0])*t,z=a[2]+(b[2]-a[2])*t;rod([x,-H/2+cov,z],[x,H/2-cov,z],gold,.015);});});
     }
    }
   }
   if(shown)for(let i=1;i<=3;i++)for(let j=1;j<=3;j++)arrows((i/4-.5)*X,H/2,(j/4-.5)*Z);
  }
  const bins=new Map();for(const s of steel){if(!bins.has(s[2]))bins.set(s[2],[]);bins.get(s[2]).push(s);}
  for(const [col,rods] of bins){const batch=new T.InstancedMesh(new T.CylinderGeometry(1,1,1,9),rebar(col),rods.length);const o=new T.Object3D(),up=new T.Vector3(0,1,0);
   rods.forEach(([a,b,c,r],i)=>{const v=new T.Vector3(...a),l=new T.Vector3(...b).sub(v);o.position.copy(v).addScaledVector(l,.5);o.scale.set(r,l.length(),r);o.quaternion.setFromUnitVectors(up,l.normalize());o.updateMatrix();batch.setMatrixAt(i,o.matrix);});root.add(batch);
  }
  grid.position.y=mode==='stairs'?-.92:-1.5;
  studio.dress(root,mode==='pad'?undefined:grid.position.y);
  studio.syncGrid(dark);
  if(reset)frame();else draw();
 }
 return {build,view(v){view=v;frame();},resetView(){view='iso';frame();},ghost(){ghost=!ghost;if(last)build(...last);},resize,setVisible(v){visible=v;if(!v&&rafId){cancelAnimationFrame(rafId);rafId=0;queued=false;}if(v)resize();},snapshot(){ren.render(scene,cam);return ren.domElement.toDataURL('image/png');},dispose(){if(rafId)cancelAnimationFrame(rafId);ro.disconnect();clearRoot();ctl.dispose();studio.dispose();grid.geometry?.dispose();(Array.isArray(grid.material)?grid.material:[grid.material]).forEach(m=>m?.dispose());ren.dispose();ren.domElement.remove();}};
}
