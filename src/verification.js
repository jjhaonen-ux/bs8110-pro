import * as E from './bs8110Engine.js';
import {beamCase,nmCurve,retainingWall} from './phase8.js';
import {bondLengths} from './detailing.js';
import {concreteMix,excavation} from './quantitiesEngine.js';
import {metrics} from './supervisionEngine.js';

// Frozen reference answers are published values or independent hand checks.
// See BENCHMARKS.md for the exact article, input adaptations and assumptions.
export const benchmarks=()=>{
 const results=[];
 function group(id,title,source,run,rows){
   let values={};try{values=run();}catch{}
   for(const [key,label,unit,expected,tolerance=.01,abs=1e-7] of rows){
    const actual=values[key], finite=Number.isFinite(actual);
    const delta=finite?Math.abs(actual-expected):Infinity;
    const error=expected!==0?delta/Math.abs(expected):delta===0?0:Infinity;
    results.push({id:`${id}.${key}`,title,source,label,unit,expected,actual,tolerance,abs,match:expected===0?(delta<=abs?100:0):Math.max(0,1-error)*100,error,pass:finite&&delta<=Math.max(abs,Math.abs(expected)*tolerance)});
   }
 }
 const el='Elhassan (2018)';
 group('materials','معاملات المواد','BS 8110-1:1997 · Table 2.2 / §3.4.4.4',()=>({gm:E.GAMMA.steel,fy:E.flexure({M:0,b:250,d:550,fcu:30,fy:460}).fyd}),[['gm','γm','',1.05,0],['fy','0.95fy','N/mm²',437,0]]);
 group('singly','كمرة مفردة التسليح',el+' · Ex. 2 / pp. 2–3',()=>{
  const M=E.analyse('simple',E.loads(30,10).ultimate,5).sections[0].M,b=250,d=550,fy=460,fcu=30;
  const f=E.flexure({M,b,d,dc:38,fcu,fy}),t=E.mfTension({M,b,d,fy,AsReq:f.AsReq,AsProv:942.6});
  return {...f,M,Ld:5000/d,allow:E.BASIC_LD.simple*t.mf};
 },[['M','M','kN·m',181.25],['K','K','',.079,.02],['Kprime','K′','',.156,0],['z','z','mm',496.5],['AsReq','As','mm²',836],['Ld','L/d','',9.1]]);
 group('service','ترخيم الكمرة','حساب مستقل · Table 3.10، تصحيح خطأ حساب fs في Ex. 2',()=>{const p={M:181.25,b:250,d:550,fy:460,AsProv:942.6};const f=E.flexure({...p,dc:38,fcu:30});const t=E.mfTension({...p,AsReq:f.AsReq});return {fs:t.fs,allow:E.BASIC_LD.simple*t.mf};},[['fs','fs','N/mm²',271.9853],['allow','حد L/d','',21.3647]]);
 group('vc','قص الكمرة','BS 8110 Table 3.8 · حساب يدوي على مدخلات Ex. 2',()=>({vc:E.vcDesign({As:628.4,b:250,d:550,fcu:30,minLinks:true})}),[['vc','vc','N/mm²',.5173153,.01]]);
 group('doubly','كمرة مزدوجة التسليح',el+' · Ex. 3 / p. 4',()=>E.flexure({M:416,b:250,d:564,dc:36,fcu:30,fy:460}),[['K','K','',.1744],['z','z','mm',438.2],['AsReq','As','mm²',2133.77],['AsCompReq','As′','mm²',190.25]]);
 group('tabbeam','كمرة مستمرة: غلاف المعاملات',el+' · Ex. 4 / pp. 6–7',()=>({m:E.analyse('contEnd',208,6).sections[0].M,n:E.analyse('contEnd',208,6).sections[1].M,mi:E.analyse('contInt',208,6).sections[0].M}),[['m','M+ طرفي','kN·m',673.92],['n','M− أول مسند داخلي','kN·m',-823.68],['mi','M+ داخلي','kN·m',524.16]]);
 group('equil','كمرة مستمرة: حالة تحميل واحدة','حساب مستقل · معادلة العزوم الثلاثة، 3 × 5 m، 20 kN/m',()=>{
  const r=beamCase([5,5,5],[20,20,20]),p=r.pieces[0];return {r0:r.R[0],r1:r.R[1],mneg:r.pieces[1].m,mpos:p.m+p.v*2-p.w*2**2/2,fy:r.fy,mz:r.mz};
 },[['r0','RA','kN',40],['r1','RB','kN',110],['mneg','MB','kN·m',-50],['mpos','M+','kN·m',40],['fy','ΣF','kN',0,0],['mz','ΣM','kN·m',0,0]]);
 const mesh={h:250,cover:25,fcu:30,fy:460,dx:10,dy:10,sx:150,sy:200,x1:true,x2:false,y1:true,y2:false};
 const row=(r,name)=>parseFloat(r.rows.find(x=>x.name===name)?.value);
 group('oneway','بلاطة باتجاه واحد',el+' · Ex. 6 / p. 11',()=>{const r=E.solidSlab({...mesh,lx:6,ly:13,gk:1.5,qk:2.5});return {w:r.w,m:row(r,'msx (+)')};},[['w','w','kN/m²',14.5],['m','M+','kN·m/m',44.9]]);
 group('twoway','بلاطة باتجاهين',el+' · Ex. 7 / pp. 13–14',()=>{const r=E.solidSlab({...mesh,lx:7,ly:7,gk:1.5,qk:5});return {m:row(r,'msx (+)'),n:row(r,'msx (−)')};},[['m','M+ X','kN·m/m',32.6],['n','M− X','kN·m/m',-42.6]]);
 group('flat','القص الثاقب للبلاطة المسطحة',el+' · Ex. 8 / p. 17 · dmean = 260 mm',()=>{const r=E.flatSlab({...mesh,h:300,cover:28,dx:12,dy:12,sx:100,sy:100,lx:7,ly:7,gk:1.5,qk:3,cx:500,cy:500,position:'interior'});return {ve:r.critical.V,u:r.critical.u,v:r.critical.v};},[['ve','Veff','kN',957.95],['u','u عند 1.5d','mm',5120],['v','v عند 1.5d','N/mm²',.72]]);
 const col={b:400,h:400,cover:20,link:8,n:4,dia:25,fcu:30,fy:460,braced:true,top:1,bottom:1,lo:3,sp:200,N:1500,M:150};
 group('short','عمود قصير ونقطة تفاعل',el+' · Ex. 13 / p. 25 للحمل؛ Fig. 3.3 للمقاومة اليدوية',()=>{
  const p={...col,n:4,dia:20,cover:35,b:350,h:450},r=E.rcColumn(col);return {short:r.slender?0:1,M:r.M,MR:nmCurve({...p,fcu:35},'X').capacity(734.2914831411921)};
 },[['short','تصنيف قصير','',1,0],['M','عزم الطلب','kN·m',150,0],['MR','MR عند N = 734.291 kN','kN·m',209.9612844,.01]]);
 group('slender','عمود نحيف: عزم إضافي',el+' · Ex. 15 / p. 27 · K = 1 فقط',()=>{const r=E.rcColumn({...col,b:250,h:500,cover:25,dia:32,top:3,bottom:3,lo:8});return {le:r.le,slender:r.slender?1:0,Madd:r.Madd};},[['le','le','mm',8000],['slender','تصنيف نحيف','',1,0],['Madd','Madd','kN·m',384]]);
 group('pad','قاعدة منفصلة',el+' · Ex. 17 / pp. 30–31 · ضغط صافٍ؛ محيط بمتوسط d',()=>{
  const r=E.padFoundation({...mesh,h:550,cover:50,fcu:35,dx:16,dy:16,L:2.4,B:2.4,cx:500,cy:500,gk:1000,qk:500,qa:300,blind:true});return {qs:r.qs,vy:row(r,'Beam Shear Y · d'),v:row(r,'القص الثاقب · 1.5d')};
 },[['qs','qSLS صافي','kPa',260.4167],['vy','vY عند d','N/mm²',.38],['v','v عند 1.5d','N/mm²',.20]]);
 group('wall','اتزان جدار كابولي','حساب مستقل · Rankine جاف، احتكاك قاعدة 0.55، بلا مفتاح',()=>retainingWall({...mesh,H:3.25,stem:325,toe:.9,heel:1.9,h:450,gamma:18,gsat:20,phi:30,surcharge:0,mu:.55,water:0,cover:75,qa:220,key:false}),[['fosO','FOS الانقلاب','',6.6152817],['fosS','FOS الانزلاق','',2.9550296],['fy','ΣF','kN/m',0,0],['mz','ΣM','kN·m/m',0,0]]);
 group('bond','التثبيت والتشريك','BS 8110 · Table 3.27 · C30 / Type 2 / T16',()=>bondLengths({fcu:30,fy:460,dia:16,type:'type2',top:true,cover:25}),[['anchorT','تثبيت الشد','mm',640,0],['lapT','تشريك الشد 1.4','mm',896,0],['anchorC','تثبيت الضغط','mm',512,0],['lapC','تشريك الضغط','mm',640,0]]);
 group('quantities','حصر كميات','حساب هندسي مستقل · 1 m³، خليط 1:2:4، معامل جاف 1.54',()=>concreteMix(1),[['kg','أسمنت','kg',316.8],['sand','رمل','m³',.44],['gravel','ركام','m³',.88],['water','ماء','L',158.4]]);
 group('earth','حفر وردم','حساب مستقل · حفرتان 3 × 2 × 1.5 m مع خصم 2 × 1 × 1.5 m لكل حفرة',()=>excavation({L:2,B:1,H:1.5,space:.5,depth:1.5,slope:0,neckL:0,neckB:0,neckH:0,lip:0,blind:0,count:2,bulking:1.2}),[['bank','حفر طبيعي','m³',18],['loose','حفر مفكك','m³',21.6],['fill','ردم','m³',12]]);
 group('supervision','تقدم الفحص والملاحظات','جدول حالات مستقل · مطابقان من خمسة، ملاحظتان مفتوحتان',()=>metrics(['PASS','FAIL','PASS','PENDING','REWORK'].map(state=>({state}))),[['pct','PASS فقط','%',40,0],['open','مفتوحة','',2,0],['total','الإجمالي','',5,0]]);
 return results;
};
