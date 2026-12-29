import {elementBond,beamLayout} from './detailing.js';
import {phase8Bars,phase8Boxes} from './phase8Viz.js';
import {continuousBeam,num} from './phase8.js';
import {phase8Runners} from './phase8Spec.js';
import {stairActions,solidSlab} from './bs8110Engine.js';
import {ribbedSlab} from './phase13.js';
export const WEIGHT=.006165;
export const preliminary='حصر ورسومات أولية فقط، غير معتمدة للتصنيع أو التنفيذ. يجب مراجعة التثبيت والتراكب والانحناءات والتفاصيل الفعلية.';
const m=x=>x/1000;
const valid=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;
export const defaultDetail={lapCount:0,lapMm:0,extraMm:0,hookD:8,bendD:3,barKind:'grade',lapMethod:'manual',anchorEnds:0,lapTop:false,lapCorner:false,lapTight:false,compression:false};
export const lapConditions=D=>({top:D.lapTop,corner:D.lapCorner,lapClear:D.lapTight?0:Infinity});
export function cleanDetail(x={}){
 const z={...defaultDetail,...x};if(!Number.isInteger(z.lapCount)||!valid(z.lapCount,0,10)||!valid(z.lapMm,0,4000)||!valid(z.extraMm,0,4000)||!valid(z.hookD,8,25)||!valid(z.bendD,2,12))throw Error('راجع بدلات طول القطع.');
 if(!['grade','plain','type2'].includes(z.barKind)||!['manual','code'].includes(z.lapMethod)||![0,1,2].includes(z.anchorEnds)||!['lapTop','lapCorner','lapTight','compression'].every(k=>typeof z[k]==='boolean'))throw Error('راجع إعدادات التراكب والتثبيت.');
 if(z.lapCount&&z.lapMethod==='manual'&&z.lapMm<300)throw Error('أدخل طول كل تراكب (300 mm على الأقل؛ تحقق من طول التصميم).');
 return Object.fromEntries(Object.keys(defaultDetail).map(k=>[k,z[k]]));
}
export const barCount=(width,cover,dia,spacing)=>Math.max(0,1+Math.ceil(Math.max(0,width-2*cover-dia)/spacing-1e-10));
export function tieLength(b,h,c,d,{hookD,bendD}){
 const w=b-2*c-d,z=h-2*c-d,r=bendD*d;
 if(Math.min(w,z)<2*r)return null;
 const base=2*(w+z)-8*r+2*Math.PI*r;
 return {base,extra:2*(hookD*d+Math.PI*r/2),dims:{A:Math.round(w),B:Math.round(z),C:Math.round(hookD*d)}}; // BS 8666 code 51 nominal legs + hook tails
}
export function takeoff(el){
 const {mode,p}=el;if(mode==='bridge')return {name:el.name,rows:[],volume:0,form:0,grade:null,notes:['الجسر الفولاذي خارج جدول تفريد حديد الخرسانة.']};
 const D=cleanDetail(el.detail),lines=[],notes=[],cv=p.cover;
 const add=(label,qty,dia,base,{lap=false,hook=0,shape='00',material=p.fy===250?'R':'T',dims=null}={})=>{
  if(!Number.isFinite(base)||base<=0||qty<=0){notes.push(`${label}: هندسة السيخ غير صالحة للحصر.`);return;}
  const bond=lap&&(D.lapCount||D.anchorEnds)?elementBond(mode,p,D,dia,lapConditions(D)):null;
  const req=bond?(D.compression?bond.lapC:bond.lapT):0, specified=D.lapMethod==='code'?req:D.lapMm;
  if(lap&&D.lapCount&&specified<Math.max(300,15*dia)){notes.push(`${label}: أقل من الحد الأدنى 3.12.8.11؛ لم يُحتسب.`);return;}
  if(lap&&D.lapCount&&specified<req)notes.push(`${label}: ${specified} mm أقل من طول التراكب المرجعي ${req} mm؛ طول يدوي تقديري غير مطابق.`);
  if(lap&&D.lapCount&&bond.requiresLinks&&['beam','continuous','column'].includes(mode)&&((p.linkDia??p.link)<dia/4||(p.sv??p.sp)>200)){
   notes.push(`${label}: كانات عند التراكب غير كافية (3.12.8.12)؛ لم يُحتسب.`);return;
  }
  if(lap&&D.lapCount&&!D.compression&&['beam','continuous'].includes(mode)){
   const top=label.includes('علوي'),maxRow=Math.max(...beamLayout(p,top).rows);
   if((maxRow+1)*dia>.4*p.b){notes.push(`${label}: قطرات الصف تتجاوز 40% من العرض حتى مع تراكب سيخ واحد (3.12.8.14)؛ لم يُحتسب.`);return;}
  }
  const anch=lap&&bond?D.anchorEnds*(D.compression?bond.anchorC:bond.anchorT):0;
  const overlap=lap?D.lapCount*specified:0,allow=hook+(lap?D.extraMm+anch:0),pieceQty=qty*(lap?1+D.lapCount:1),cut=Math.ceil((base+overlap+allow)/(lap?1+D.lapCount:1)*100)/100;
  if(lap&&D.lapCount&&cut<=specified){notes.push(`${label}: طول القطعة لا يتجاوز التراكب؛ لم تُحتسب.`);return;}
  const barDims=dims??(shape==='00'?{A:Math.round(cut)}:null);
  lines.push({anch,mark:`${el.name}-${String(lines.length+1).padStart(2,'0')}`,label,type:`${material}${dia}`,diameter:dia,shape,dims:barDims,qty:pieceQty,base,hook,overlap,allow,cut,weight:pieceQty*m(cut)*WEIGHT*dia*dia});
 };
 const grid=(X,Y,layers)=>{for(const layer of layers){add(`شبكة ${layer} X`,barCount(Y,cv,p.dx,p.sx),p.dx,X-2*cv,{lap:true});add(`شبكة ${layer} Y`,barCount(X,cv,p.dy,p.sy),p.dy,Y-2*cv,{lap:true});}};
 let volume,form,extra={};
 if(phase8Runners[mode]){
  const objects=phase8Boxes(mode,p).filter(x=>x.type==='rc'&&x.L>0),catalog=new Map();
  for(const bar of phase8Bars(mode,p)){
   const length=Math.hypot(...bar.a.map((v,i)=>v-bar.b[i]))*1000,k=`${bar.label}|${bar.dia}|${length.toFixed(4)}`;
   const a=catalog.get(k)??{label:bar.label,dia:bar.dia,length,qty:0};a.qty++;catalog.set(k,a);
  }
  for(const x of catalog.values())add(x.label,x.qty,x.dia,x.length,{lap:true});
  if(mode==='continuous'){
   const L=objects[0].L*1000,T=tieLength(p.b,p.h,cv,p.linkDia,D);
   if(T)add('كانات محيطية (BS 8666: 51)',barCount(L,cv,p.linkDia,p.sv),p.linkDia,T.base,{hook:T.extra,shape:'51',dims:T.dims});else notes.push('لا تتسع أبعاد الكانة.');
   const cuts=el.incomplete?[]:continuousBeam(p).cuts??[];
   for(const face of ['top','bottom']){const a=cuts.filter(s=>s.face===face);if(a.length)notes.push(`توقيف نظري ${face==='top'?'علوي':'سفلي'} للمرجع (m): ${a.map(s=>num(s.x,3)).join(' / ')}؛ لا يغير طول القطع.`);}
  }
  volume=objects.reduce((sum,x)=>sum+x.L*x.B*x.D,0);form=mode==='continuous'?(2*p.h+p.b)*objects[0].L/1000:objects.reduce((sum,x)=>sum+2*(x.L+x.B)*x.D,0);
  notes.push('أطوال هندسية مستقيمة أولية؛ لا تُعتمد للتصنيع. لا يخصم الحصر أطوال التوقيف النظرية ولا يشمل أشاير أو تثبيت عند الوصلات.');
  if(el.incomplete)notes.push('أحمال مرتبطة غير مكتملة؛ الحصر الهندسي ليس تصميماً.');
 }else if(mode==='beam'||mode==='column'){
  const col=mode==='column',L=(col?p.lo:p.L)*1000;
  if(col){
   add('حديد رأسي',p.n,p.dia,L-2*cv,{lap:true});
   const stA=Math.min(450,Math.max(250,20*p.dia)),stB=Math.max(600,40*p.dia);
   add('أشاير العمود (BS 8666: 11، تقديرية)',p.n,p.dia,stB,{shape:'11',hook:stA,dims:{A:Math.round(stA),B:Math.round(stB)}});
  }else{add('حديد سفلي',p.nBot,p.dBot,L-2*cv,{lap:true});add('حديد علوي',p.nTop,p.dTop,L-2*cv,{lap:true});}
  const b=p.b,h=p.h,d=col?p.link:p.linkDia,sp=col?p.sp:p.sv,T=tieLength(b,h,cv,d,D),c=barCount(L,cv,d,sp),type={shape:'51',material:col||p.fyv===250?'R':'T'};
  if(T){add('كانة محيطية',c,d,T.base,{...type,hook:T.extra,dims:T.dims});if(!col&&p.legs===4)add('رجل داخلية مع عكفات',2*c,d,h-2*cv-2*d,{shape:'11',material:type.material,hook:T.extra,dims:{A:Math.round(D.hookD*d),B:Math.round(h-2*cv-2*d)}});}
  else notes.push('لا تتسع أبعاد الكانة لنصف قطر الثني المدخل.');
  const hasFlange=!col&&(p.shape==='T'||p.shape==='L')&&p.hf>0&&p.bfActual>b;
  if(hasFlange){
   const flAsReq=0.0015*p.hf*1000,flDia=flAsReq>393?10:8,flSp=Math.min(250,Math.max(100,Math.floor((Math.PI*flDia*flDia/4)*1000/Math.max(1,flAsReq)/25)*25));
   add('تسليح عرضي للشفة (0.15% × hf)',barCount(L,cv,flDia,flSp),flDia,Math.max(200,p.bfActual-2*cv),{shape:'00',material:p.fy===250?'R':'T'});
  }
  volume=(m(b)*m(h)+(hasFlange?m(p.bfActual-b)*m(p.hf):0))*m(L);
  form=col?2*m(b+h)*m(L):(m(2*h+b)+(hasFlange?m(p.bfActual-b)+2*m(p.hf):0))*m(L);
  if(hasFlange)notes.push(`شمل الحصر شفة الكمرة (${p.shape}-Beam) بعرض ${p.bfActual} mm وسماكة ${p.hf} mm والتسليح العرضي للشفة (Table 3.25).`);
  if(col)notes.push('شمل الحصر أشاير تقديرية (BS 8666: 11) بطول ركوب 40Ø وعكفة 20Ø — راجع أطوال التثبيت من الجدول 3.27.');
 }else if(mode==='ribbed'){
  const rr=ribbedSlab(p),W=Math.max(1,Number(p.twoWay?p.ly??p.L:p.slabWidth)||4),Lmm=p.L*1000,Wmm=W*1000;
  const nRibsX=Math.max(1,Math.ceil(Wmm/rr.sc)),nRibsY=p.twoWay?Math.max(1,Math.ceil(Lmm/rr.sc)):0;
  add(`${p.twoWay?'أعصاب وافل X':'تسليح الأعصاب السفلي'} (${nRibsX} عصب)`,nRibsX*p.nBot,p.dBot,Lmm-2*cv,{lap:true});
  if(p.twoWay)add(`أعصاب وافل Y (${nRibsY} عصب)`,nRibsY*p.nBot,p.dBot,Wmm-2*cv,{lap:true});
  const isCont=p.support==='contEnd'||p.support==='contInt';
  if(isCont){
   const nT=p.nTop>0?p.nTop:Math.max(2,p.nBot),dT=p.dTop||p.dBot;
   add('تسليح علوي فوق المساند (مستمر)',(nRibsX+nRibsY)*nT,dT,Math.round(0.35*Lmm),{lap:false,shape:'00'});
  }else{
   const crackD=p.dTop||10,crackN=Math.max(1,Math.ceil(rr.supportCrackAs/(Math.PI*crackD*crackD/4)));
   const crackLen=Math.max(600,Math.round(0.15*Lmm+150));
   add('حديد علوي لمنع التشقق بالمسند (3.6.2)',2*nRibsX*crackN,crackD,crackLen,{shape:'00'});
  }
  const T=tieLength(p.bw,rr.hTotal,cv,p.linkDia||8,D);
  if(T&&((!p.twoWay&&p.nBot>=2)||rr.needsShearSteel||rr.fire?.checked))add('كانات الأعصاب',(nRibsX+nRibsY)*barCount(Lmm,cv,p.linkDia||8,p.sv||200),p.linkDia||8,T.base,{shape:'51',material:p.fyv===250?'R':'T',hook:T.extra,dims:T.dims});
  const meshMat=p.fy===250?'R':'T';
  add('شبكة البلاطة العلوية X',barCount(Wmm,20,p.meshDia||6,p.meshSp||200),p.meshDia||6,Lmm-40,{lap:true,material:meshMat});
  add('شبكة البلاطة العلوية Y',barCount(Lmm,20,p.meshDia||6,p.meshSp||200),p.meshDia||6,Wmm-40,{lap:true,material:meshMat});
  volume=rr.concM3PerM2*p.L*W;
  // Voided / removable forms have extra side formwork inside waffle/rib coffers
  const cofferSides=rr.isPerm?0:(p.twoWay?(nRibsX*Lmm+nRibsY*Wmm)*2*m(p.hr):nRibsX*Lmm*2*m(p.hr))/1000;
  form=p.L*W+cofferSides;
  const blocks=Math.ceil(rr.blockCountPerM2*p.L*W);
  if(rr.isPerm){extra.blocks=blocks;notes.push(`عدد ${p.twoWay?'قوالب/بلوك الوافل':'بلوك الهوردي'} التقديري: ${blocks} قطعة.`);}
  notes.push(`تم حساب الحصر لشريحة ${p.L} m × ${W} m (${nRibsX}${nRibsY?` + ${nRibsY}`:''} أعصاب بتباعد ${rr.sc} mm).`);
 }else if(mode==='stairs'){
  const s=stairActions(p),L=1000*(s.flight/s.cos+2*p.land);
  add('رئيسي بطول القلبة والبسطتين',barCount(1000,cv,p.dx,p.sx),p.dx,L-2*cv,{lap:true,shape:'99*',dims:{A:Math.round(L-2*cv)}});
  add('توزيع عرضي',barCount(L,cv,p.dy,p.sy),p.dy,1000-2*cv,{lap:true});
  volume=(s.gFlight*s.flight+s.gLand*2*p.land)/24;form=L/1000+2*volume;
  notes.push('طول ثنيات القلبة يحسب على خط مركزي نظري دون خصم الثني. مساحة الشدة: بطن القلبة والبسطتان والجوانب، بدون قوائم الدرج.');
 }else{
  const pad=mode==='pad',X=(pad?p.L:p.lx)*1000,Y=(pad?p.B:p.ly)*1000;
  if(pad){
   const uLeg=Math.max(150,Math.min(300,Math.round(p.h-2*cv)));
   add('شبكة سفلية X (حرف U)',barCount(Y,cv,p.dx,p.sx),p.dx,X-2*cv,{lap:true,shape:'21',hook:2*uLeg,dims:{A:uLeg,B:Math.round(X-2*cv),C:uLeg}});
   add('شبكة سفلية Y (حرف U)',barCount(X,cv,p.dy,p.sy),p.dy,Y-2*cv,{lap:true,shape:'21',hook:2*uLeg,dims:{A:uLeg,B:Math.round(Y-2*cv),C:uLeg}});
  }else{
   grid(X,Y,['سفلية','علوية']);
  }
  volume=m(X)*m(Y)*m(p.h);form=(pad?0:m(X)*m(Y))+2*m(X+Y)*m(p.h);
  if(pad)notes.push('تسليح القاعدة بنموذج حرف U (BS 8666: 21) بعكفات صاعدة تقديرية = min(300, h−2c)؛ راجع أطوال التثبيت.');
  if(mode==='flat')notes.push('لا يحسب روابط القص الثاقب غير المصممة أو الإضافات المحلية.');
  if(mode==='slab'&&p.tor)for(const r of solidSlab(p).corners){const len=1000*r.extent, d=p.tor;add(`شبكات ليّ / زاوية ${r.ix*2+r.iy+1}`,4*barCount(len,cv,d,p.ts),d,len-2*cv);}
 }
 if(D.lapCount||D.anchorEnds)notes.push('البدلات حسب حالات التراكب المدخلة وامتدادات مستقيمة خارج المسار فقط؛ تحقق من مواقع الوصلات وتبادلها والغطاء والكانات وطول القطع الحقيقي.');
 return {name:el.name,rows:lines,grade:p.fcu,volume,form,notes,...extra};
}
export function aggregateTakeoff(els){
 const results=els.map(takeoff),bars=results.flatMap(x=>x.rows),diam=new Map(),grades=new Map();
 for(const b of bars)diam.set(b.diameter,(diam.get(b.diameter)??0)+b.weight);
 for(const r of results.filter(r=>r.grade!==null)){const s=grades.get(r.grade)??{grade:r.grade,volume:0,form:0};s.volume+=r.volume;s.form+=r.form;grades.set(r.grade,s);}
 const blocks=results.reduce((a,r)=>a+(r.blocks??0),0);
 return {results,bars,diam:[...diam].sort((a,b)=>a[0]-b[0]),grades:[...grades.values()].sort((a,b)=>a.grade-b.grade),kg:bars.reduce((a,b)=>a+b.weight,0),blocks};
}
export function takeoffCSV(q,flags=[]){
 const f=n=>Number(n).toFixed(3), cell=x=>{let s=String(x??'');if(typeof x==='string'&&/^[\s\uFEFF]*[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
 const a=[['NOTICE',preliminary],['SHAPE','BS 8666 indicative: 00=straight, 11=L-bar, 21=U-bar, 51=closed link, 99*=special model geometry (verify bend deductions before fabrication).'],...flags.map(x=>['FLAG',x]),...q.results.flatMap(x=>x.notes.map(y=>['FLAG',x.name,y])),['BBS','Mark','Description','Type/size','Shape','Quantity','Base run (mm)','Hook allowance per run (mm)','Lap allowance per run (mm)','Other allowance per run (mm)','Cut per piece (mm)','Total (kg)'],...q.bars.map(r=>['BBS',r.mark,r.label,r.type,r.shape,r.qty,f(r.base),f(r.hook),f(r.overlap),f(r.allow-r.hook),f(r.cut),f(r.weight)]),['STEEL','Diameter (mm)','Total (kg)'],...q.diam.map(([d,kg])=>['STEEL',d,f(kg)]),['TOTAL','kg',f(q.kg),'tonnes',(q.kg/1000).toFixed(6)],['BOQ','Grade','Concrete (m³)','Formwork (m²)'],...q.grades.map(r=>['BOQ',`C${r.grade}`,f(r.volume),f(r.form)])];
 if(q.blocks>0)a.push(['BLOCKS','Hollow blocks (est. 200 mm modular)',q.blocks]);
 return '\uFEFF'+a.map(r=>r.map(cell).join(',')).join('\r\n');
}
