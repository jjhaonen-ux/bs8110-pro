import {biaxialColumn} from './phase8.js';
import {ribbedSlab} from './phase13.js';
import {loads,UNIT_WEIGHT,rcColumn} from './bs8110Engine.js';
const slab=new Set(['slab','flat','ribbed']);
export const allowedSources={beam:['slab','flat','ribbed'],column:['beam','slab','flat','ribbed'],pad:['column'],combined:['column']};
const twoKeys=['g1','q1','cx1','cy1','g2','q2','cx2','cy2'];
const n=(x,a,b)=>typeof x==='number'&&Number.isFinite(x)&&x>=a&&x<=b;
const err=s=>{throw Error(s);};
const u=(g,q)=>loads(g,q).ultimate;
const slabDims=a=>a.lx!=null&&a.ly!=null?[a.lx,a.ly]:[a.L??0,a.twoWay?(a.ly??a.L??0):(a.slabWidth??4)];
const line=(s,a)=>({g:(s.p.gk+(s.mode==='ribbed'?ribbedSlab(s.p).sw:UNIT_WEIGHT*s.p.h/1000))*a,q:s.p.qk*a});
export function solveLoadPath(elements,{strict=false}={}){
 const by=new Map(elements.map(e=>[e.id,e])),out=new Map(),visiting=new Set();
 function solve(e){
  try{return resolve(e);}catch(error){visiting.delete(e.id);if(strict)throw error;const z={...e,p:{...e.p},incomplete:error.message,derived:({beam:['gk','qk'],column:['N','M'],pad:['gk','qk','cx','cy'],combined:twoKeys})[e.mode]??[],trace:[],drivers:[],warnings:[error.message]};out.set(e.id,z);return z;}
 }
 function resolve(e){
  if(out.has(e.id))return out.get(e.id);
  const p={...e.p},trace=[],drivers=[],warnings=[];
  if(visiting.has(e.id))err('مسار دائري غير صالح.');visiting.add(e.id);
  let g,q,M,derived=[];
  const links=e.links??[],roots=new Set();
  if(!Array.isArray(links)||links.length>50||new Set(links.map(l=>l.from)).size!==links.length)err('احذف الروابط المكررة.');
  if(links.length&&!allowedSources[e.mode])err('هذا النوع لا يستقبل أحمالاً مرتبطة.');
  if(e.mode==='combined'&&links.length&&links.length!==2)err('اربط عمودين بالترتيب C1 ثم C2، أو افصل الرابطين للإدخال اليدوي.');
  for(const [slot,l] of links.entries()){
   const s=by.get(l.from);if(!s||!allowedSources[e.mode]?.includes(s.mode))err('مصدر الأحمال مفقود أو نوعه غير مناسب.');
   const z=solve(s);if(z.incomplete)err(`المصدر ${s.name}: ${z.incomplete}`);const a=z.p;let add,moment=0;
   if(e.mode==='beam'){
    if(!n(l.width,.01,100)||!n(l.coverage,.01,1))err('حدّد عرض التحميل ونسبة طول التغطية.');
    const [sx,sy]=slabDims(a);
    if(l.width>Math.max(sx,sy)||l.width*l.coverage*p.L>sx*sy+1e-8)err('مساحة التحميل تتجاوز مساحة البلاطة.');
    add=line(z,l.width*l.coverage);roots.add(s.id);trace.push(`${s.name} → ${e.name}: ${l.width} m × ${l.coverage} (Gk/Qk kN/m)`);
   }else if(e.mode==='column'){
    if(!n(l.ecc,-3000,3000))err('أدخل اللامركزية الموقعة بوحدة mm.');
    if(s.mode==='beam'){
     if(!['simple','cantilever'].includes(a.support))err('الكمرات المستمرة تحتاج ردود أفعال من تحليل إطار مستقل.');
     if(!['left','right'].includes(l.end)||a.support==='cantilever'&&l.end!=='left')err('وصّل الكابولي من طرف التثبيت فقط.');
     const g0=a.gk+(a.selfWeight?UNIT_WEIGHT*a.b*a.h/1e6:0),factor=a.support==='simple'?.5:1;
     add={g:g0*a.L*factor,q:a.qk*a.L*factor};
     if(a.support==='cantilever'){if(![-1,1].includes(l.sign))err('حدّد إشارة عزم اتصال الكابولي.');moment=l.sign*u(g0,a.qk)*a.L**2/2;}
     for(const i of z.roots)roots.add(i);
     trace.push(`${s.name} → ${e.name}: ${l.end} | ${l.ecc} mm`);
    }else{
     const [sx,sy]=slabDims(a);
     if(!n(l.area,.01,sx*sy))err('أدخل مساحة تحميل ضمن مساحة البلاطة.');
     add=line(z,l.area);roots.add(s.id);trace.push(`${s.name} → ${e.name}: ${l.area} m² | ${l.ecc} mm`);
    }
    moment+=u(add.g,add.q)*l.ecc/1000;
   }else{
    if(e.mode==='pad'&&links.length!==1)err('هذه القاعدة تستقبل عموداً واحداً مركزياً فقط.');
    if(!Number.isFinite(z.g)||!Number.isFinite(z.q))err('العمود يحتاج مصادر مرتبطة أو مركبتي Gk و Qk معلومتين.');
    const bad=(a.biax?biaxialColumn(a):rcColumn(a)).rows.filter(x=>x.key==='scope'&&x.ok===false);
    if(bad.length)err(`فحص العمود ${s.name} خارج نطاق النموذج (${bad.map(x=>x.name).join('، ')}). لا تُعتمد الأحمال على القاعدة.`);
    add={g:z.g,q:z.q};
    if(e.mode==='combined'){if(Math.abs(z.M??0)>.005||a.biax&&Math.abs(a.My)>.005)err(`عزم منقول من ${s.name}؛ نموذج القاعدة المشتركة يستقبل حملاً محورياً فقط.`);const i=slot+1;derived=twoKeys;p[`cx${i}`]=a.b;p[`cy${i}`]=a.h;p[`g${i}`]=z.g;p[`q${i}`]=z.q;trace.push(`${s.name} → C${i}: ${a.b} × ${a.h} mm | Gk ${z.g.toFixed(2)} / Qk ${z.q.toFixed(2)} kN`);}
    else{derived=['gk','qk','cx','cy'];p.cx=a.b;p.cy=a.h;
    if(Math.abs(z.M)>.005||a.biax&&Math.abs(a.My)>.005)warnings.push('وصل عزم إلى القاعدة. النتائج التالية للحمل المركزي فقط؛ فحص اللامركزية تحت العزم مطلوب خارج النموذج.');
    trace.push(`${s.name} → ${e.name}: ${p.cx} × ${p.cy} mm`);}
   }
   drivers.push({name:s.name,id:s.id,...add,moment});
  }
  if(e.mode==='beam'&&links.length){p.gk+=drivers.reduce((a,b)=>a+b.g,0);p.qk+=drivers.reduce((a,b)=>a+b.q,0);derived=['gk','qk'];if(!p.selfWeight)warnings.push('الوزن الذاتي للكمرة معطّل من إعدادات العنصر.');}
  if(e.mode==='column'){
   if(links.length){
    const direct=new Set(links.filter(l=>slab.has(by.get(l.from)?.mode)).map(l=>l.from));
    for(const l of links.filter(l=>by.get(l.from)?.mode==='beam'))if([...solve(by.get(l.from)).roots].some(k=>direct.has(k)))err('مصدر بلاطة وصل إلى العمود مباشرةً وعبر كمرة. احذف الرابط المكرر أو افصل مناطق التحميل خارج النموذج.');
    const f=e.floors??1;if(!Number.isInteger(f)||!n(f,1,30))err('عدد الأدوار بين 1 و30.');
    const cWeight=UNIT_WEIGHT*p.b*p.h*p.lo/1e6;
    g=f*(drivers.reduce((a,b)=>a+b.g,0)+cWeight);q=f*drivers.reduce((a,b)=>a+b.q,0);
    M=f*drivers.reduce((a,b)=>a+b.moment,0);p.N=u(g,q);p.M=Math.abs(M);derived=['N','M'];
   }else if(e.service){const {g:G,q:Q}=e.service;if(!n(G,0,1e5)||!n(Q,0,1e5)||Math.abs(u(G,Q)-p.N)>.05)err('طابق N اليدوي مع 1.4Gk + 1.6Qk (بما فيه وزن العمود).');g=G;q=Q;M=p.M;}
  }
  if(e.mode==='combined'&&links.length){g=drivers.reduce((a,b)=>a+b.g,0);q=drivers.reduce((a,b)=>a+b.q,0);}
  if(e.mode==='pad'&&links.length){p.gk=g=drivers[0].g;p.qk=q=drivers[0].q;M=solve(by.get(links[0].from)).M;}
  for(const k of derived)if(Number.isFinite(p[k]))p[k]=Math.round(p[k]*1e4)/1e4;
  const z={...e,p,derived,trace,drivers,roots,warnings,g,q,N:g==null?null:u(g,q),M};out.set(e.id,z);visiting.delete(e.id);return z;
 }
 for(const e of elements)solve(e);return out;
}
