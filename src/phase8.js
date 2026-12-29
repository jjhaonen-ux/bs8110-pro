import {beamLayout,spacingChecks} from './detailing.js';
import * as E from './bs8110Engine.js';
const sum=a=>a.reduce((s,v)=>s+v,0), range=n=>Array.from({length:n},(_,i)=>i), abs=Math.abs;
const maxAbs=a=>Math.max(...a.map(abs));
export const num=(x,d=2)=>Number.isFinite(x)?x.toFixed(d):'—';
const row=(name,value,limit,ok,clause,key)=>({name,value,limit,ok,clause,key});
const scope=(name,value,limit,clause)=>row(name,value,limit,false,clause,'scope');
const maxCheck=(name,v,cap,unit,clause,key)=>row(name,`${num(v)} ${unit}`,`≤ ${num(cap)} ${unit}`,Number.isFinite(v)&&v<=cap+1e-8,clause,key);
const minCheck=(name,v,cap,unit,clause,key)=>row(name,`${num(v)} ${unit}`,`≥ ${num(cap)} ${unit}`,v>=cap-1e-8,clause,key);
const info=(name,value,clause)=>row(name,value,'',null,clause);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const failed=(notes,name)=>({notes,rows:[scope('حدود النموذج',name,'راجع المعطيات','Scope')]});
const mm=x=>x*1000;
const qFactor=(g,q)=>E.loads(g,q).ultimate;

// Constant EI, level translation-restrained supports, free rotation at the joints.
// Moment distribution with clockwise fixed-end convention and 1/2 carryover.
export function beamCase(L,w,a=0,b=0,wa=0,wb=0){
 const n=L.length,x=[a];L.forEach(l=>x.push(x.at(-1)+l));const end=x.at(-1)+b;
 const A=L.map((l,i)=>-w[i]*l*l/12),B=A.map(m=>-m),ka=L.map(l=>4/l),ma=wa*a*a/2,mb=-wb*b*b/2;
 for(let it=0;it<120;it++){
  let max=0;
  for(let i=0;i<=n;i++){
   const left=i?ka[i-1]:0,right=i<n?ka[i]:0;
   const u=(i?B[i-1]:ma)+(i<n?A[i]:mb);max=Math.max(max,abs(u));
   if(left){const d=-u*left/(left+right);B[i-1]+=d;A[i-1]+=d/2;}
   if(right){const d=-u*right/(left+right);A[i]+=d;B[i]+=d/2;}
  }
  if(max<1e-10)break;
  if(it===119)throw Error('Moment distribution did not converge');
 }
 const R=range(n+1).map(()=>0);
 const pieces=L.map((l,i)=>{const m=A[i],v=w[i]*l/2+(-B[i]-m)/l;R[i]+=v;R[i+1]+=w[i]*l-v;return {x:x[i],l,w:w[i],m,v};});
 if(a){R[0]+=wa*a;pieces.unshift({x:0,l:a,w:wa,m:0,v:0});}
 if(b){R[n]+=wb*b;pieces.push({x:x[n],l:b,w:wb,m:mb,v:wb*b});}
 const fy=sum(R)-sum(pieces.map(s=>s.w*s.l)),mz=sum(R.map((r,i)=>r*x[i]))-sum(pieces.map(s=>s.w*s.l*(s.x+s.l/2)));
 return {x,end,R,pieces,fy,mz};
}
const mAt=(s,t)=>s.m+s.v*t-s.w*t*t/2,vAt=(s,t)=>s.v-s.w*t;
export function continuousBeam(p){
 const notes=['تحليل توزيع العزوم المرن: EI ثابت، مساند مستوية دون هبوط، حمل موزع منتظم لكل قطعة، لا إعادة توزيع أو تحليل إطار. الغلاف ليس حالة اتزان واحدة.','لا يعتمد النموذج أطوال التثبيت أو قطع الحديد؛ العلامات النظرية ليست نقاط قطع تنفيذية. الحصر يبقي القضبان مستمرة.','الأطوال بين محاور المساند؛ القص عند المحاور محافظ لهذا النموذج. فحوص الخدمة التفصيلية وعروض الشروخ والتثبيت خارج النطاق.'];
 const {count,left,right,b,h,cover,fy,fcu,dBot,dTop,nBot,nTop,linkDia,sv}=p,L=range(count).map(i=>p[`l${i+1}`]);
 if(![1,2,3,4,5].includes(count)||L.some(l=>!(l>0))||left<0||right<0)return failed(notes,'أطوال البحور غير صالحة');
 const G=p.gk+E.UNIT_WEIGHT*b*h/1e6,Q=p.qk,w=qFactor(G,Q),isTable=count>=3&&!left&&!right&&Q<=G&&Math.max(...L)-Math.min(...L)<=.15*Math.max(...L)+1e-9;
 const k=count+Number(left>0)+Number(right>0),cases=range(2**k).map(mask=>{
  let i=0;const value=()=>mask&(1<<i++)?w:G;
  const wa=left?value():0,ls=L.map(value),wb=right?value():0;return {mask,...beamCase(L,ls,left,right,wa,wb)};
 });
 const base=cases.at(-1),env=(i,t,fn)=>cases.map(c=>fn(c.pieces[i],t)),bound=(i,t)=>{
  const M=env(i,t,mAt),V=env(i,t,vAt);return {hi:Math.max(...M),lo:Math.min(...M),vhi:Math.max(...V),vlo:Math.min(...V)};
 };
 const rows=[info('طريقة التحليل',isTable?'Moment Distribution + Table 3.5':'Moment Distribution','3.4.3 / elastic UDL'),info('أنماط التحميل',`${cases.length}: 1.4Gk + 1.6Qk / 1.0Gk`,'Table 2.1')];
 rows.push(maxCheck('اتزان رأسي',Math.max(...cases.map(c=>abs(c.fy))),1e-6,'kN','ΣFy','scope'),maxCheck('اتزان العزوم',Math.max(...cases.map(c=>abs(c.mz))),1e-6,'kN·m','ΣM','scope'));
 base.x.forEach((x,i)=>{
  const rs=cases.map(c=>c.R[i]);rows.push(minCheck(`R${i+1} الأدنى عند x=${num(x)}`,Math.min(...rs),0,'kN','Contact / uplift','scope'),info(`R${i+1} الأعلى`,`${num(Math.max(...rs))} kN`,'Moment Distribution'));
 });
 const bot=beamLayout(p),top=beamLayout(p,true);
 const fit=spacingChecks('continuous',p).every(x=>x.fit)&&h-bot.centroid-top.centroid>=25&&cover>=Math.max(25,dBot-linkDia,dTop-linkDia)&&Math.max(top.area,bot.area)<=.04*b*h;
 if(p.cover>50)notes.push('الغطاء أكبر من 50 mm: يلزم فحص عرض الشروخ مستقلاً.');
 rows.push(row('تركيب الحديد والغطاء',fit?'متوافق هندسياً':'راجع الأبعاد والغطاء','Mild / 20 mm aggregate',fit,'3.3 / 3.12.11','geometry'));
 if(!fit)return {...base,rows,notes,cases,bound};
 const peaks=base.pieces.map((s,i)=>{
  const points=[0,s.l,...cases.map(c=>{const t=c.pieces[i];return t.w?clamp(t.v/t.w,0,s.l):0;})];
  const mx=points.map(t=>({t,...bound(i,t)})).reduce((a,b)=>a.hi>b.hi?a:b);
  const mn=points.map(t=>({t,...bound(i,t)})).reduce((a,b)=>a.lo<b.lo?a:b);
  const V=maxAbs([bound(i,0).vhi,bound(i,0).vlo,bound(i,s.l).vhi,bound(i,s.l).vlo]);
  const sl=i-Number(left>0),tablePos=isTable?(sl===0||sl===count-1?.09:.07)*w*s.l**2:0;
  const negAt=j=>!isTable||j===0||j===count?0:(j===1||j===count-1?.11:.08)*w*Math.max(L[j-1],L[j])**2;
  const mPlus=Math.max(0,mx.hi,tablePos),mMinus=Math.max(0,-mn.lo,negAt(sl),negAt(sl+1)),v=Math.max(V,isTable?.6*w*s.l:0);
  const dMin=h-Math.max(bot.centroid,top.centroid);
  for(const [j,[M,sec,op]] of [[mPlus,bot,top],[mMinus,top,bot]].entries()){
   const f=E.flexure({M,b,d:h-sec.centroid,dc:op.centroid,fy,fcu}),need=Math.max(f.AsReq,b*h*(fy===460?.0013:.0024));
   rows.push(info(`M${j?'−':'+'} · ${i+1}`,`${num(M)} kN·m`,'Envelope'),minCheck(`As ${j?'علوي':'سفلي'} · ${i+1}`,sec.area,need,'mm²','3.4.4.4 / Table 3.25','flex'));
   if(f.doubly)rows.push(scope(`حديد الضغط · ${i+1}`,'K > 0.156','يتطلب تحققاً مفصلاً أو زيادة العمق','3.4.4.4'));
  }
  const sh=E.shear({V:v,Vd:v,As:Math.min(bot.area,top.area),b,d:dMin,fcu,fyv:fy,AsvProv:2*E.area(linkDia),sv});
  if(p.sv>12*Math.min(dBot,dTop))rows.push(scope(`تقييد القضبان · ${i+1}`,'تباعد كبير','تحقق من تقييد قضبان الضغط','3.12.7.1'));
  rows.push(maxCheck(`القص · ${i+1}`,sh.vFace,sh.vmax,'MPa','3.4.5.2','shear'),minCheck(`Asv/sv · ${i+1}`,sh.provided,sh.required,'mm²/mm','Table 3.7','shear'),maxCheck(`تباعد الكانات · ${i+1}`,sv,sh.svMax,'mm','3.4.5.5','shear'));
  // Theoretical points, based on the *remaining* bars; never exported as cut lengths.
  const cuts=[];
  if(!isTable)for(const [face,n,dia,sec] of [['top',nTop,dTop,top],['bottom',nBot,dBot,bot]])if(n>2){
   const d=h-sec.centroid,remaining=(n-1)*E.area(dia),F=.95*fy*remaining,z=Math.min(.95*d,d-F/(.9*fcu*b));
   if(z>0&&remaining>=b*h*(fy===460?.0013:.0024)){
    const mr=Math.min(.156*fcu*b*d*d,F*z)/1e6;
    const demand=t=>face==='top'?-bound(i,t).lo:bound(i,t).hi;
    const sign=face==='top'?-1:1,roots=[];
    for(const c of cases){const z=c.pieces[i],A=-sign*z.w/2,B=sign*z.v,C=sign*z.m-mr;
     if(abs(A)<1e-12){if(abs(B)>1e-12)roots.push(-C/B);continue;}
     const D=B*B-4*A*C;if(D>=0)roots.push((-B-Math.sqrt(D))/(2*A),(-B+Math.sqrt(D))/(2*A));}
    for(const t of roots.filter(v=>v>1e-5&&v<s.l-1e-5).sort((a,b)=>a-b)){
     if((demand(t-1e-6)>mr)===(demand(t+1e-6)>mr))continue;
     if(!cuts.some(c=>c.face===face&&abs(c.x-s.x-t)<1e-5))cuts.push({x:s.x+t,face});
    }
   }
  }
  return {mPlus,mMinus,v,cuts};
 });
 if(isTable)notes.push('تدخل معاملات Table 3.5 في طلبات التصميم كقيم دنيا محافظة. منحنيات الغلاف وردود المساند من التحليل المباشر، وليست منحنيات استيفاء للجدول.');
 const cuts=peaks.flatMap(s=>s.cuts);
 for(const c of cuts)rows.push(info(`توقيف نظري · ${c.face==='top'?'علوي':'سفلي'}`,`x = ${num(c.x,3)} m`,'3.12.9.2 · one bar removed; not a cut length'));
 return {...base,cases,bound,rows,notes,peaks,cuts,isTable};
}

export function beta322(n){const a=[1,.88,.77,.65,.53,.42,.30],x=clamp(n*10,0,6),i=Math.min(5,Math.floor(x));return a[i]+(a[i+1]-a[i])*(x-i);}
// Integrate the concrete stress block, deducting the concrete occupied by the reinforcement
// using a circular segment at the block edge, so N(c) stays continuous.
export function nmCurve(p,axis){
 const D=axis==='X'?p.h:p.b,B=axis==='X'?p.b:p.h,r=p.dia/2,A=E.area(p.dia),S=.45*p.fcu,fyd=.95*p.fy;
 const bars=E.columnBarPositions(p).map(pt=>pt[axis==='X'?1:0]+D/2);
 const pure=(S*(B*D-bars.length*A)+fyd*bars.length*A)/1000;
 const at=c=>{
  const a=Math.min(.9*c,D);let N=S*B*a,M=N*(D-a)/2;
  for(const d of bars){const t=clamp((a-d)/r,-1,1),u=Math.sqrt(1-t*t),over=r*r*(Math.PI/2+Math.asin(t)+t*u),zs=-2/3*(r*u)**3;
   const F=A*clamp(700*(1-d/c),-fyd,fyd)-S*over;N+=F;M+=F*(D/2-d)+S*zs;
  }
  return {N:N/1000,M:Math.max(0,M/1e6)};
 };
 const capacity=N=>{if(N<0||N>=pure)return 0;let a=D/1e6,b=D*20;for(let i=0;i<64;i++){const c=(a+b)/2;if(at(c).N<N)a=c;else b=c;}return at((a+b)/2).M;};
 return {pure,capacity,points:range(81).map(i=>{const N=pure*i/80;return {N,M:capacity(N)};})};
}
export function biaxialColumn(p){
 const old=E.rcColumn(p),notes=['مقطع مستطيل ذو تسليح متناظر حول المحورين: إهمال شد الخرسانة؛ 0.45 fcu و0.95 fy. المنحنى لمقطع مكافئ بمحور واحد وليس سطحاً ثنائي العزم.','Mx وMy عزوم أولية عند المقطع الحرج. النحافة على كل محور مع K = 1؛ لا يغني عن تحليل الإطار أو التحقق من عزوم النهايات والتثبيت.'];
 const rows=old.rows.filter(x=>!['scope','crush'].includes(x.key)&&!x.name.includes('اللامركزية')&&!x.name.includes('العزم الإضافي'));
 if(!old.le||old.rows.some(x=>x.key==='geometry'&&!x.ok)||p.n%4!==0)return {rows:[...rows,scope('تحليل ثنائي المحور','غير متاح لهذه الهندسة','تسليح متناظر وترتيب صالح ونهايات معروفة','3.8.4.5')],notes};
 const N=p.N,lim=p.braced?15:10;
 const demand=(m,d)=>Math.max(abs(m)+(old.le/d>=lim?N*E.slenderBeta(old.le,d)*d/1000:0),N*Math.min(.05*d,20)/1000);
 const Mx=demand(p.M,p.h),My=demand(p.My,p.b),a=p.h-p.cover-p.link-p.dia/2,b=p.b-p.cover-p.link-p.dia/2;
 const beta=beta322(N*1000/(p.b*p.h*p.fcu)),axis=Mx/a>=My/b?'X':'Y',M=axis==='X'?Mx+beta*a/b*My:My+beta*b/a*Mx;
 const curve=nmCurve(p,axis),MR=curve.capacity(N),util=MR>0?M/MR:Infinity;
 rows.push(info('معامل β',num(beta,3),'Table 3.22'),info('Mx / My عند المقطع',`${num(Mx)} / ${num(My)} kN·m`,'3.8.3.6 / Eqs. 32–35'),maxCheck('حد المحور N',N,curve.pure,'kN','Fig. 3.3','crush'),maxCheck(`M${axis}′ المكافئ`,M,MR,'kN·m','3.8.4.5 / Eq. 40–41','crush'),row('نسبة الاستغلال',Number.isFinite(util)?`${num(util*100)} %`:'خارج منحنى المقاومة','≤ 100 %',util<=1,'M′ / MR(N)','crush'));
 return {...old,rows,notes,N,Mx,My,M,MR,beta,axis,util,curve};
}

// Bearing at both edges of a rigid rectangular strip, full contact only (no tensile soil).
export function bearing(W,M,L,B){const q=W/(L*B),d=6*(M-W*L/2)/(B*L*L),q0=q-d,q1=q+d;return {q0,q1,min:Math.min(q0,q1),max:Math.max(q0,q1),W,M,x:W>0?M/W:NaN};}
const qAt=(c,z,L)=>c.q0+(c.q1-c.q0)*z/L;
const cutPressure=(q,x,a,b)=>{
 const l=b-a,qa=q(a),qb=q(b),V=(qa+qb)*l/2;
 return {V,M:V*(x-a)-l*l*(qa+2*qb)/6};
};
const soilChecks=(rows,c,qa,name='')=>rows.push(maxCheck(`ضغط ${name} SLS`,c.max,qa,'kPa','Bearing / qa','soil'),minCheck(`أدنى ضغط ${name} SLS`,c.min,0,'kPa','Full contact','soil'));
function meshCheck(rows,p,name,M,V,depth,{dia=p.dx,spacing=p.sx,offset=0,width=1000,secondary=false}={}){
 const d=depth-p.cover-dia/2-offset,A=E.area(dia)*width/spacing;
 if(!(d>p.cover+10)||spacing-dia<Math.max(25,dia)||spacing>Math.min(3*d,750)){rows.push(scope(name,'هندسة التسليح غير صالحة','تحقق من العمق والتباعد','3.12.11'));return;}
 const f=E.flexure({M,d,b:width,dc:depth-d,fy:p.fy,fcu:p.fcu}),need=Math.max(f.AsReq,(p.fy===460?.0013:.0024)*width*depth);
 rows.push(info(`M · ${name}`,`${num(M)} kN·m`,'ULS'),minCheck(`As · ${name}`,A,need,'mm²','3.4.4.4 / Table 3.25','flex'));
 if(f.doubly)rows.push(scope(name,'K > 0.156','يلزم تحقق حديد الضغط','3.4.4.4'));
 if(V!=null){const v=abs(V)*1000/(width*d),vc=E.vcDesign({As:A,b:width,d,fcu:p.fcu,minLinks:false});rows.push(maxCheck(`قص · ${name}`,v,Math.min(vc,E.vMax(p.fcu)),'MPa','Table 3.8 / 1.0d','shear'));}
 if(secondary)rows.push(minCheck(`انكماش · ${name}`,E.area(p.dy)*1000/p.sy,(p.fy===460?.0013:.0024)*1000*depth,'mm²/m','Table 3.25 · mesh screen','flex'));
 return {d,A};
}
export function twoColumnFooting(p){
 const notes=['ضغط إجمالي: وزن الخرسانة 24 kN/m³، لا ردم أو عزوم أعمدة أو قوى أفقية. القاعدة المشتركة مستطيلة، أعمدة في محور العرض، وتلامس كامل. أحمال العمودين متزامنة في الحالات المحسوبة؛ حالات تحميل غير متزامنة خارج النطاق. نموذج الشدّاد صلب، دون إسناد تربة تحت الشدّاد؛ الضغط منتظم على كل وسادة.','فحص عرضي لشريحة عند العمود؛ يظل توزيع التسليح المحلي، الهبوط والتثبيت وعقد الشدّاد خارج النموذج. لا يعتمد المحيط الثاقب إذا قطع حافة أو تداخل مع العمود أو المحيط الآخر.'];
 const {L,B,h,x1,x2,qa,cover,dx,dy,sx,sy,strap}=p;
 const db=h-cover-dx/2,dt=h-cover-dx-dy/2,dm=(db+dt)/2000;
 const P=[{x:x1,a:p.cx1/2000,b:p.cy1/2000,g:p.g1,q:p.q1},{x:x2,a:p.cx2/2000,b:p.cy2/2000,g:p.g2,q:p.q2}];
 const pads=strap?[[0,p.pad1],[L-p.pad2,L]]:[[0,L]], gap=strap?pads[1][0]-pads[0][1]:0;
 const geom=cover>=75&&dt>cover+10&&x1+P[0].a<x2-P[1].a&&P.every(({x,a,b},i)=>x-a>pads[strap?i:0][0]-1e-9&&x+a<pads[strap?i:0][1]+1e-9&&2*b<B)&&(!strap||gap>0&&p.sb/1000<=B&&p.sh<=h&&p.sb>2*(cover+30));
 if(!geom)return failed(notes,'تحقق من ترتيب العمودين داخل المسقط والأبعاد والغطاء ≥ 75 mm');
 const strips=pads.map(([a,b])=>({a,b,w:E.UNIT_WEIGHT*B*h/1000}));
 if(strap)strips.push({a:pads[0][1],b:pads[1][0],w:E.UNIT_WEIGHT*p.sb*p.sh/1e6});
 function loadCase(gf,qf){
  const forces=P.map(c=>gf*c.g+qf*c.q),weights=strips.map(s=>gf*s.w*(s.b-s.a)),W=sum([...forces,...weights]),M=sum(forces.map((f,i)=>f*P[i].x))+sum(weights.map((w,i)=>w*(strips[i].a+strips[i].b)/2));
  let reactions,qr;
  if(!strap){const c=bearing(W,M,L,B);qr=[{a:0,b:L,f:x=>qAt(c,x,L),...c}];reactions=[W];}
  else{const c=pads.map(([a,b])=>(a+b)/2),r2=(M-W*c[0])/(c[1]-c[0]);reactions=[W-r2,r2];qr=pads.map(([a,b],i)=>{const q=reactions[i]/((b-a)*B);return {a,b,f:()=>q,max:q,min:q};});}
  const R=qr.map(c=>cutPressure(c.f,c.b,c.a,c.b));
  const fy=sum(R.map(r=>r.V*B))-W,mz=sum(R.map((r,i)=>B*(r.V*qr[i].b-r.M)))-M;
  function actions(x,right=false){let M=0,V=0;
   for(const c of qr)if(x>c.a){const r=cutPressure(z=>B*c.f(z),x,c.a,Math.min(x,c.b));V-=r.V;M-=r.M;}
   for(const c of strips)if(x>c.a){const r=cutPressure(()=>c.w*gf,x,c.a,Math.min(x,c.b));V+=r.V;M+=r.M;}
   P.forEach((c,i)=>{if(x>c.x||right&&x===c.x){V+=forces[i];M+=forces[i]*(x-c.x);}});
   return {M:-M,V:-V};
  }
  return {W,M,x:M/W,forces,qr,reactions,fy,mz,actions};
 }
 const s=loadCase(1,1),u=loadCase(1.4,1.6),rows=[info('المحصلة ومركزها SLS',`${num(s.W)} kN · x = ${num(s.x,3)} m`,'ΣP / ΣPx')];
 for(const [i,c] of [s,u].entries()){rows.push(maxCheck(`ΣFy · ${i?'ULS':'SLS'}`,abs(c.fy),1e-6,'kN','Equilibrium','scope'),maxCheck(`ΣM · ${i?'ULS':'SLS'}`,abs(c.mz),1e-6,'kN·m','Equilibrium','scope'));}
 s.qr.forEach((c,i)=>{soilChecks(rows,c,qa,`P${i+1}`);rows.push(info(`ضغط الحافتين · P${i+1}`,`${num(c.f(c.a))} / ${num(c.f(c.b))} kPa`,'q left / q right · SLS'));});
 if([...s.qr,...u.qr].some(c=>c.min<-1e-8)){rows.push(scope('خط ضغط التربة','يوجد شد / رفع','لا تُجرى فحوص المقاومة بعد فقد التلامس','Bearing'));return {rows,notes,s,u,pads};}
 // Extrema of longitudinal actions: at load/bearing breaks and where V crosses zero.
 const breaks=[...new Set([0,L,x1,x2,...pads.flat()])].sort((a,b)=>a-b),coords=[...breaks];
 for(let i=1;i<breaks.length;i++){
  let a=breaks[i-1],b=breaks[i],v=u.actions(a,true).V,w=u.actions(b).V;
  if(v*w<0){for(let j=0;j<48;j++){const m=(a+b)/2;if(u.actions(m).V*v>0)a=m;else b=m;}coords.push((a+b)/2);}
 }
 const flexAt=coords.map(x=>({...u.actions(x),x})),faces=P.flatMap(c=>[c.x-c.a-db/1000,c.x+c.a+db/1000]).filter(x=>x>=0&&x<=L);
 function longCheck(label,a,b,width,depth,sections){const M=flexAt.filter(f=>f.x>=a&&f.x<=b).map(f=>f.M).concat(u.actions(a).M,u.actions(b).M),V=maxAbs(sections.map(x=>u.actions(x).V).concat(0));
  meshCheck(rows,p,`X سفلي · ${label}`,Math.max(0,...M),V,depth,{width});meshCheck(rows,p,`X علوي · ${label}`,-Math.min(0,...M),V,depth,{width});}
 if(strap){pads.forEach(([a,b],i)=>longCheck(`P${i+1}`,a,b,mm(B),h,faces.filter(x=>x>=a&&x<=b)));longCheck('الشدّاد',pads[0][1],pads[1][0],p.sb,p.sh,[pads[0][1],pads[1][0]]);}
 else longCheck('القاعدة',0,L,mm(B),h,faces);
 for(const [i,c] of P.entries()){
  const q=u.qr[strap?i:0],qmax=Math.max(q.f(q.a),q.f(q.b)),cant=B/2-c.b;
  meshCheck(rows,p,`Y سفلي · C${i+1}`,qmax*cant*cant/2,qmax*Math.max(0,cant-dt/1000),h,{dia:dy,spacing:sy,offset:dx});
  for(const j of [0,1]){
   const off=j?1.5*dm:0,a=c.a+off,b=c.b+off,adj=P[1-i];
   if(c.x-a<q.a-1e-10||c.x+a>q.b+1e-10||b>B/2+1e-10||abs(c.x-adj.x)<a+adj.a+off){rows.push(scope(`القص الثاقب · C${i+1} · 1.5d`,'محيط مقطوع / متداخل','يتطلب فحصاً خارج النموذج','3.7.7.8'));continue;}
   const net=cutPressure(q.f,c.x,c.x-a,c.x+a).V*2*b-4*a*b*1.4*E.UNIT_WEIGHT*h/1000;
   const perim=4000*(a+b),V=Math.max(0,u.forces[i]-net),v=V*1000/(perim*mm(dm));
   const As=2*(E.area(dx)*1000/sx*(2*b)+E.area(dy)*1000/sy*(2*a)),vc=E.vcDesign({As,b:perim,d:mm(dm),fcu:p.fcu,minLinks:false});
   rows.push(maxCheck(`القص الثاقب · C${i+1} · ${j?'1.5d':'الوجه'}`,v,j?vc:E.vMax(p.fcu),'MPa','3.11.3.4 / 3.7.7','punch'));
  }
 }
 return {rows,notes,s,u,pads,flexAt};
}

export function retainingWall(p){
 const notes=['شريحة جدار 1 m: ردم أفقي متجانس، Rankine نشط (الجدار قادر على الحركة)، دون تماسك أو زلازل. γsat مدخل مستقل؛ فرق المياه من جهة الردم فقط مع رفع محافظ منتظم تحت كامل القاعدة.','طريقة معاملات الأمان المدخلة للفحص الأولي وليست تحققاً شاملاً من BS 8002. لا يعتمد ضغط سلبي تلقائياً: مقاومة مفتاح القص صافية وموردة من مهندس التربة، ولا تُحتسب في مقاومة الانقلاب.','لا يُفحص الجدار إلا لحزم الأحمال المبينة؛ لا يشمل الاستقرار العام للمنحدر، الهبوط، التصريف، التثبيت، فواصل الصب، أو تغير ضغط المياه. لا تستخدم النتيجة للتنفيذ.'];
 const {H,h,stem,toe,heel,phi,gamma,gsat,water,surcharge,qa,mu,cover,dx}=p;
 const t=h/1000,z=stem/1000,L=toe+z+heel,hw=water,gw=9.81,d=(h-cover-dx/2)/1000,ds=(stem-cover-dx/2)/1000;
 if(hw>H||hw<0||gsat<=gw||cover<75||d<=cover/1000+.02||ds<=cover/1000+.02||L<=0)return failed(notes,'راجع عمق المياه، الأبعاد والغطاء ≥ 75 mm');
 const K=Math.tan(Math.PI/4-phi*Math.PI/360)**2, dry=H-hw;
 // A dry triangle over H corrected below the water table, plus hydrostatic and surcharge.
 const tri=(k,l)=>({f:k*l*l/2,m:k*l*l*l/6}),soilA=tri(K*gamma,H),soilB=tri(K*(gsat-gw-gamma),hw),waterP=tri(gw,hw),Q={f:K*surcharge*H,m:K*surcharge*H*H/2};
 const P={f:soilA.f+soilB.f+waterP.f,m:soilA.m+soilB.m+waterP.m},qSoil=gamma*dry+gsat*hw,up=hw>0?gw*(hw+t):0;
 const key=p.key?p.keyResistance:0;
 const concrete=[{f:24*t*L,x:L/2},{f:24*z*H,x:toe+z/2},...(p.key?[{f:24*p.keyDepth*p.keyWidth/1000,x:toe+z/2}]:[])],back={f:qSoil*heel,x:toe+z+heel/2},lift={f:up*L,x:L/2};
 function actions(vg,ag,vq,aq){
  const down=[...concrete,back],W=vg*sum(down.map(a=>a.f))+vq*surcharge*heel-ag*lift.f;
  const restore=vg*sum(down.map(a=>a.f*a.x))+vq*surcharge*heel*back.x;
  const overturn=ag*(P.m+P.f*t+lift.f*lift.x)+aq*(Q.m+Q.f*t),M=restore-overturn;
  return {...bearing(W,M,L,1),restore,overturn,Hforce:ag*P.f+aq*Q.f,vg,ag,vq,aq};
 }
 const s=actions(1,1,1,1),sl=actions(1,1,0,1),cases=[actions(1.4,1.4,1.6,1.6),actions(1,1.4,0,1.6),actions(1.4,1,1.6,0)],rows=[info('Ka',num(K,3),'Rankine'),info('ضغط الماء / الرفع',`${num(waterP.f)} kN/m / ${num(lift.f)} kN/m`,'Hydrostatic')];
 const fosO=sl.overturn?sl.restore/sl.overturn:Infinity,fosS=sl.Hforce?(Math.max(0,sl.W)*mu+key)/sl.Hforce:Infinity;
 rows.push(row('أمان الانقلاب',Number.isFinite(fosO)?num(fosO):'لا عزم مقلِب','≥ 2.0',fosO>=2,'SLS · project criterion','overturn'),row('أمان الانزلاق',Number.isFinite(fosS)?num(fosS):'لا حمل أفقي','≥ 1.5',fosS>=1.5,'SLS · project criterion','slide'));
 soilChecks(rows,s,qa,'القدم / الكعب');soilChecks(rows,sl,qa,'دون حمل رأسي مفيد');
 rows.push(info('الضغط عند حافة القدم / الكعب',`${num(s.q0)} / ${num(s.q1)} kPa`,'SLS · toe / heel'),info('قوة الدفع / مقاومة المفتاح',`${num(sl.Hforce)} / ${num(key)} kN/m`,'SLS · horizontal'));
 const fy=(s.q0+s.q1)*L/2-s.W,mz=(s.q0+2*s.q1)*L*L/6-s.M;
 rows.push(maxCheck('اتزان رأسي',abs(fy),1e-6,'kN/m','ΣFy','scope'),maxCheck('اتزان العزوم',abs(mz),1e-6,'kN·m/m','ΣM','scope'));
 const Ms=1.4*P.m+1.6*Q.m,at=Math.max(0,H-ds),w=Math.max(0,hw-ds),vs=1.4*(tri(K*gamma,at).f+tri(K*(gsat-gw-gamma)+gw,w).f)+1.6*K*surcharge*at;
 meshCheck(rows,p,'الساق · وجه الردم',Ms,vs,stem,{secondary:true});
 if([s,sl,...cases].some(c=>c.min<-1e-8)){rows.push(scope('تلامس القاعدة','يوجد شد / رفع','تحليل تلامس جزئي غير مدعوم','Bearing'));return {rows,notes,s,sl,L,fosO,fosS,fy,mz};}
 for(const [name,len,start,facing] of [['القدم',toe,toe,-1],['الكعب',heel,toe+z,1]]){
  const demands=cases.map(c=>{
   const pressure=x=>qAt(c,start+facing*x,L)+c.ag*up-c.vg*(24*t+(facing>0?qSoil:0))-(facing>0?c.vq*surcharge:0);
   const m=-cutPressure(pressure,0,0,len).M,v=len>d?cutPressure(pressure,d,d,len).V:0;
   return {m,v};
  });
  for(const sign of [1,-1]){const M=Math.max(0,...demands.map(x=>sign*x.m)),V=maxAbs(demands.map(x=>x.v));meshCheck(rows,p,`${name} · ${sign>0?'سفلي':'علوي'}`,M,V,h,{secondary:sign>0});}
 }
 if(p.key){meshCheck(rows,p,'مفتاح القص · حمل مقاوم',1.6*key*p.keyDepth,1.6*key,p.keyWidth,{secondary:true});if(p.keyWidth>stem||p.keyDepth<=0)rows.push(scope('هندسة مفتاح القص','راجع الأبعاد','المفتاح أسفل الساق','Scope'));}
 return {rows,notes,s,sl,L,fosO,fosS,fy,mz};
}
