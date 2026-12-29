import {takeoff} from './takeoff.js';
const N=(label,d,min=0,max=1e6,integer=false)=>({label,d,min,max,integer});
const I=(label,d,min=0,max=10000)=>N(label,d,min,max,true);
const S=(label,d,options)=>({label,d,options});
const R=(label,d,min=.001,max=10000)=>N(label,d,min,max);
const mix={dry:R('معامل الحجم الجاف',1.54,1,3),sand:R('أجزاء الرمل',2,.1,20),gravel:R('أجزاء الحصى',3,.1,20),wc:R('نسبة الماء للأسمنت وزناً',.5,.1,1.5),cement:N('محتوى الأسمنت البديل kg/m³ (صفر: نسب حجمية)',0,0,700)};
const dims={area:R('المساحة قبل الخصم m²',20),deduction:N('خصم فتحات m²',0)};
export const grades=[15,20,25,30,35,40,45,50];
export const kinds={
 concrete:{label:'خرسانة إضافية',group:'structure',fields:{grade:S('الرتبة',30,grades),volume:R('الحجم الصافي m³',10),...mix}},
 earth:{label:'حفر وردم ونظافة',group:'earth',fields:{L:R('طول القاعدة m',2),B:R('عرض القاعدة m',2),H:R('سماكة القاعدة m',.45),depth:R('عمق الحفر الكلي m',1.5),space:N('خلوص العمل لكل جهة m',.3),slope:N('ميل أفقي لكل متر رأسي',0,0,5),bulking:R('انتفاش: حجم مفكك / طبيعي',1.25,1,3),reuse:R('ردم مدموك / تربة طبيعية صالحة',1,.1,2),usable:N('التربة الصالحة لإعادة الاستخدام %',100,0,100),neckL:N('طول الرقبة m',.4),neckB:N('عرض الرقبة m',.4),neckH:N('ارتفاع الرقبة ضمن الحفر m',0),blind:N('سماكة النظافة m',.1),lip:N('بروز النظافة لكل جهة m',.1),count:I('عدد الحفر المتطابقة',1,1)}},
 masonry:{label:'مبانٍ ومونة',group:'masonry',fields:{L:R('طول الجدار m',4),H:R('ارتفاع الجدار m',3),blockL:R('طول البلك الفعلي mm',400,10,2000),blockH:R('ارتفاع البلك الفعلي mm',200,10,2000),blockB:R('عرض البلك mm',200,10,2000),joint:N('سمك العرموس mm',12,0,60),sand:R('مونة: أجزاء الرمل لكل جزء أسمنت',4,.1,20)}},
 plaster:{label:'لياسة وطرطشة',group:'finishes',fields:{...dims,faces:I('عدد الأوجه إذا ارتبط بجدار',1,1,2),thick:R('سماكة اللياسة mm',15,.1,100),sand:R('لياسة: أجزاء الرمل',4,.1,20),dash:N('سمك الطرطشة mm',3,0,100),dashSand:R('طرطشة: أجزاء الرمل',2,.1,20)}},
 tile:{label:'بلاط ونعلات',group:'finishes',fields:{...dims,L:R('طول البلاطة mm',600,10),B:R('عرض البلاطة mm',600,10),pack:I('حبات / كرتون',4,1),skirt:N('طول النعلات m',0),skirtH:R('ارتفاع النعلة mm',100,1),method:S('طريقة التركيب','glue',['glue','mortar']),glue:R('استهلاك الغراء kg/m²',4),bag:S('وزن كيس الغراء kg',25,[20,25]),thick:R('سماكة المونة mm',20),sand:R('مونة: أجزاء الرمل',4),fill:N('سماكة رمل الدفان mm',30)}},
 paint:{label:'معجون وأساس ودهان',group:'finishes',fields:{...dims,faces:I('عدد الأوجه إذا ارتبط بجدار',1,1,2),putty:I('أوجه المعجون',1,0,20),puttyRate:R('فرد المعجون m²/L',5),puttyKg:R('كثافة المعجون kg/L',1.7),primer:I('أوجه الأساس',1,0,20),primerRate:R('فرد الأساس m²/L',10),primerKg:R('كثافة الأساس kg/L',1.2),top:I('أوجه الدهان النهائي',2,0,20),topRate:R('فرد الدهان m²/L',10),topKg:R('كثافة الدهان kg/L',1.3)}},
 roll:{label:'لفات العزل المائي',group:'insulation',fields:{L:R('طول السطح m',10),B:R('عرض السطح m',5),rollL:R('طول اللفة m',10),rollB:R('عرض اللفة m',1),end:N('ركوب طولي m',.1),side:N('ركوب جانبي m',.1)}},
 coating:{label:'عزل سائل / بيتومين',group:'insulation',fields:{...dims,rate:R('معدل الفرد m²/L',2),coats:I('عدد الأوجه',2,1,20),pail:R('سعة البرميل أو العبوة L',20)}},
 board:{label:'ألواح عزل حراري',group:'insulation',fields:{...dims,L:R('طول اللوح m',1.2),B:R('عرض اللوح m',.6),pack:I('ألواح / ربطة',6,1)}}
};
export const groupNames={structure:'العظم والخرسانة',earth:'الحفر والردم',masonry:'المباني',finishes:'التشطيبات',insulation:'العزل'};
const fail=t=>{throw new RangeError(t);};
const whole=x=>Math.ceil(x-1e-9), near=(a,b)=>a<=b+1e-8;
const wt=(p)=>1+p/100;
const validName=x=>typeof x==='string'&&x.trim().length>0&&x.trim().length<=100;
const num=(x,s)=>typeof x==='number'&&Number.isFinite(x)&&x>=s.min&&x<=s.max&&(!s.integer||Number.isInteger(x));
const pick=(raw,fields)=>Object.fromEntries(Object.entries(fields).map(([k,s])=>{const v=raw?.[k]??s.d;if(s.options?!s.options.includes(v):!num(v,s))fail(`راجع: ${s.label}`);return [k,v];}));
export const defaultItem=(kind,id='item')=>({kind,id,name:kinds[kind].label,location:'',waste:kind==='tile'?8:0,p:pick({},kinds[kind].fields),openings:[],source:''});
export function cleanItem(x){
 if(!x||!Object.prototype.hasOwnProperty.call(kinds,x.kind)||!validName(x.id)||!validName(x.name)||!num(x.waste,N('',0,0,100)))fail('بيانات بند الكميات غير صالحة.');
 const {kind}=x,p=pick(x.p,kinds[kind].fields),location=x.location??'',source=x.source??'',o=x.openings??[];
 if(typeof location!=='string'||location.length>100||typeof source!=='string'||source.length>100||(source&&!['earth','plaster','paint'].includes(kind))||!Array.isArray(o)||o.length>40||(o.length&&kind!=='masonry'))fail('راجع الموضع والربط والفتحات.');
 return {kind,id:x.id.trim(),name:x.name.trim(),location:location.trim(),source,waste:x.waste,p,openings:o.map(v=>pick(v,{L:R('عرض الفتحة m',1),H:R('ارتفاع الفتحة m',2),count:I('عدد الفتحات',1,1,1000)}))};
}
export const mixDefaults=grade=>({...pick({},mix),sand:grade<=15?3:grade<=25?2:grade<=35?1.5:1.25,gravel:grade<=15?6:grade<=25?4:grade<=35?3:2.5});
export function cleanQuantities(raw={}){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))fail('دفتر الكميات غير صالح.');
 const items=raw.items??[];if(!Array.isArray(items)||items.length>150)fail('الحد 150 بند كميات.');
 const clean=items.map(cleanItem),ids=new Set(clean.map(x=>x.id));if(ids.size!==clean.length)fail('رمز بند مكرر.');
 const map=(src,keys,fn)=>Object.fromEntries(keys.filter(k=>Object.prototype.hasOwnProperty.call(src??{},k)).map(k=>[k,fn(src[k],k)]));
 const w=x=>{if(!num(x,N('',0,0,100)))fail('راجع نسبة الهالك.');return x;};
 return {items:clean,mixes:map(raw.mixes,grades,(v,g)=>{const params=pick({...mixDefaults(g),...v},mix);concreteMix(1,params);return params;}),waste:map(raw.waste,['steel','form',...grades.map(x=>'C'+x)],w)};
}
export function concreteMix(volume,{dry=1.54,sand=2,gravel=4,wc=.5,cement=0}={}){
 const mass=cement?volume*cement:volume*dry/(1+sand+gravel)*1440;
 const remain=volume*dry-mass/1440;if(remain<0)fail('محتوى الأسمنت يتجاوز الحجم الجاف.');
 return {kg:mass,bags:mass/50,sand:remain*sand/(sand+gravel),gravel:remain*gravel/(sand+gravel),water:mass*wc};
}
const mortar=(volume,sand)=>{const dry=volume*1.33;return {bags:dry/(1+sand)*1440/50,sand:dry*sand/(1+sand)};};
export function excavation(p){
 const a=p.L+2*p.space,b=p.B+2*p.space,d=p.depth,k=2*p.slope,base=p.L*p.B*p.H,neck=p.neckL*p.neckB*p.neckH,blind=(p.L+2*p.lip)*(p.B+2*p.lip)*p.blind;
 if(!near(p.H+p.blind+p.neckH,d)||p.blind>0&&p.lip>p.space||p.neckH>0&&(p.neckL<=0||p.neckB<=0||p.neckL>p.L||p.neckB>p.B))fail('راجع عمق الحفر وأبعاد النظافة والرقبة ضمن الحفرة.');
 const bank=a*b*d+k*(a+b)*d*d/2+k*k*d*d*d/3;
 const fill=bank-base-neck-blind;if(!near(0,fill))fail('حجم الإشغالات أكبر من الحفرة.');
 return Object.fromEntries(Object.entries({bank,loose:bank*p.bulking,base,neck,blind,fill}).map(([key,x])=>[key,Math.max(0,x)*p.count]));
}
export function soilBalance(bank,fill,p){const used=Math.min(bank*p.usable/100,fill/p.reuse);return {surplus:(bank-used)*p.bulking,importFill:Math.max(0,fill-used*p.reuse)};}
const netArea=(area,deduction)=>{if(!near(deduction,area))fail('مساحة الخصم أكبر من المساحة الإجمالية.');return Math.max(0,area-deduction);};
export function masonry(p,openings){
 if(openings.some(o=>o.L>p.L||o.H>p.H))fail('أبعاد فتحة أكبر من الجدار.');
 const face=netArea(p.L*p.H,openings.reduce((s,o)=>s+o.L*o.H*o.count,0));
 const count=face*1e6/((p.blockL+p.joint)*(p.blockH+p.joint));
 return {face,count,mortar:(face-count*p.blockL*p.blockH/1e6)*p.blockB/1000};
}
export const row=(key,label,unit,net,gross,pack=false)=>{
 if(!Number.isFinite(net)||!Number.isFinite(gross)||net<0||gross<0)fail('نتيجة كمية غير صالحة.');
 return {key,label,unit,net,gross:pack?whole(gross):gross};
};
const material=(prefix,a,b,include=false)=>[row(prefix+'-cement','أسمنت','50 kg / bag',a.bags,b.bags,true),row(prefix+'-sand','رمل','m³',a.sand,b.sand),...(include?[row(prefix+'-gravel','حصى','m³',a.gravel,b.gravel),row(prefix+'-water','ماء الخلط','L',a.water,b.water)]:[])];
export function calculateItem(item,{walls=new Map(),foundations=new Map(),blindingMix=mixDefaults(15)}={}){
 const x=cleanItem(item),{kind,p,waste,source}=x,f=wt(waste),rows=[];
 const add=(key,label,unit,v,pack=false)=>rows.push(row(key,label,unit,v,v*f,pack));
 const mat=(prefix,volume,sand)=>rows.push(...material(prefix,mortar(volume,sand),mortar(volume*f,sand)));
 const area=()=>{const linked=walls.get(source);if(source&&linked==null)fail('الجدار المرتبط غير متاح.');return netArea(source?linked*p.faces:p.area,p.deduction);};
 if(kind==='concrete'){
  add('C'+p.grade,'خرسانة C'+p.grade,'m³',p.volume);
  rows.push(...material('mix',concreteMix(p.volume,p),concreteMix(p.volume*f,p),true));
 } else if(kind==='earth'){
  const link=foundations.get(source);if(source&&!link)fail('القاعدة المرتبطة غير متاحة.');
  const d={...p,...link,...(source?{count:1}:{})},e=excavation(d),a=soilBalance(e.bank,e.fill,d),b=soilBalance(e.bank,e.fill*f,d);
  for(const [k,label] of [['bank','حفر بالحجم الطبيعي'],['loose','تربة مفككة بعد الحفر'],['base','حجم القاعدة المخصوم'],['neck','حجم الرقبة المخصوم']])rows.push(row(k,label,'m³',e[k],e[k]));
  add('blind','خرسانة النظافة C15','m³',e.blind);add('fill','ردم مدموك مطلوب','m³',e.fill);
  for(const [k,label] of [['surplus','فائض تربة مفككة للترحيل'],['importFill','ردم مدموك إضافي من الخارج']])rows.push(row(k,label,'m³',a[k],b[k]));
  if(e.blind)rows.push(...material('mix',concreteMix(e.blind,blindingMix),concreteMix(e.blind*f,blindingMix),true));
 } else if(kind==='masonry'){
  const q=masonry(p,x.openings);add('wall','صافي وجه الجدار','m²',q.face);add('blocks',`بلك / طوب ${p.blockL}×${p.blockH}×${p.blockB}`,'pcs',q.count,true);add('mortar','مونة المباني الرطبة','m³',q.mortar);mat('mortar',q.mortar,p.sand);
 } else if(kind==='plaster'){
  const a=area();add('plaster','مساحة اللياسة','m²',a);mat('plaster',a*p.thick/1000,p.sand);
  if(p.dash){add('dash','مساحة الطرطشة','m²',a);const rr=material('dash',mortar(a*p.dash/1000,p.dashSand),mortar(a*f*p.dash/1000,p.dashSand));rows.push(...rr.map(r=>({...r,label:r.label+' للطرطشة'})));}
 } else if(kind==='tile'){
  const a=area(),tiles=a*1e6/(p.L*p.B),strips=Math.floor(p.B/p.skirtH),skirt=p.skirt===0?0:whole(p.skirt*1000/p.L)/(strips||fail('ارتفاع النعلة أكبر من عرض البلاطة.'));
  const count=tiles+skirt;add('tile','مساحة البلاط','m²',a);add('skirt','طول النعلات','m',p.skirt);add('tiles','البلاط شاملاً قطع النعلات','pcs',count,true);add('cartons','كراتين البلاط','box',count/p.pack,true);
  const surface=a+p.skirt*p.skirtH/1000;
  if(p.method==='glue'){add('glue','غراء البلاط','kg',surface*p.glue);add('glue-bag',`أكياس الغراء (${p.bag} kg)`,'bag',surface*p.glue/p.bag,true);}
  else {mat('tile',surface*p.thick/1000,p.sand);add('bedding','رمل الدفان','m³',a*p.fill/1000);}
 } else if(kind==='paint'){
  const a=area();add('paint','مساحة الدهان الصافية','m²',a);
  for(const [k,label] of [['putty','معجون'],['primer','أساس'],['top','نهائي']])if(p[k]){
   const l=a*p[k]/p[k+'Rate'];add(k,label,'L',l);add(k+'-gal',label,'US gal',l/3.785411784);add(k+'-kg',label,'kg',l*p[k+'Kg']);
  }
 } else if(kind==='roll'){
  if(p.end>=p.rollL||p.side>=p.rollB)fail('الركوب يجب أن يقل عن بُعد اللفة المقابل.');
  const strips=Math.max(1,whole((p.B-p.side)/(p.rollB-p.side))),pieces=Math.max(1,whole((p.L-p.end)/(p.rollL-p.end)));
  // Count each full-width strip separately, no offcut reuse between strips.
  add('membrane','مساحة السطح','m²',p.L*p.B);add('rolls','لفات العزل (لا يعاد استعمال القصاصات)','roll',strips*pieces,true);
 } else if(kind==='coating'){
  const a=area(),l=a*p.coats/p.rate;add('coating','مساحة العزل السائل','m²',a);add('coating-L','عزل سائل','L',l);add('coating-pail',`عبوات (${p.pail} L)`,'pail',l/p.pail,true);
 } else if(kind==='board'){
  const a=area();add('board','مساحة العزل الحراري','m²',a);add('boards','ألواح العزل','pcs',a/(p.L*p.B),true);add('board-pack','ربطات الألواح','pack',a/(p.L*p.B*p.pack),true);
 }
 return {...x,rows};
}
export function foundationOptions(elements){return new Map(elements.filter(e=>e.mode==='pad'||e.mode==='combined'&&!e.p.strap).map(({name,p})=>[name,{L:p.L,B:p.B,H:p.h/1000,...(p.cx&&p.cy?{neckL:p.cx/1000,neckB:p.cy/1000}:{})}]));}
export function masterQuantities(project,elements){
 const data=cleanQuantities(project.quantities),foundations=foundationOptions(elements),walls=new Map(),warnings=[],records=[],byGrade=new Map(),steel=new Map();let form=0;
 for(const e of elements){
  const t=takeoff(e);if(t.grade==null)continue;if(e.incomplete)warnings.push(`${e.name}: الأحمال غير مكتملة؛ الحصر الهندسي تقديري.`);
  for(const note of t.notes)warnings.push(`${e.name}: ${note}`);
  byGrade.set(t.grade,(byGrade.get(t.grade)??0)+t.volume);form+=t.form;
  for(const b of t.rows)steel.set(b.diameter,(steel.get(b.diameter)??0)+b.weight);
 }
 const sourceName='نموذج المشروع',push=(group,name,location,rows,waste)=>records.push({group,name,location,rows,waste});
 for(const [d,v] of [...steel].sort((a,b)=>a[0]-b[0])){const w=data.waste.steel??0;push('structure',sourceName,'BBS',[row('steel-'+d,`حديد Ø${d}`,'kg',v,v*wt(w)),row('steel-t-'+d,`حديد Ø${d}`,'t',v/1000,v*wt(w)/1000)],w);}
 if(form){const w=data.waste.form??0;push('structure',sourceName,'',[row('form','مساحة الشدّة الخشبية','m²',form,form*wt(w))],w);}
 for(const [g,v] of [...byGrade].sort((a,b)=>a[0]-b[0])){
  const w=data.waste['C'+g]??0,m=data.mixes[g]??mixDefaults(g);
  push('structure',sourceName,'C'+g,[row('C'+g,`خرسانة C${g}`,'m³',v,v*wt(w)),...material('mix',concreteMix(v,m),concreteMix(v*wt(w),m),true)],w);
 }
 for(const x of data.items.filter(x=>x.kind==='masonry'))try{walls.set(x.id,masonry(x.p,x.openings).face);}catch{}
 const used=new Set();
 for(const x of data.items){try{
  if(x.kind==='earth'&&x.source&&used.has(x.source))fail('القاعدة مستخدمة في بند حفر آخر.');
  const a=calculateItem(x,{foundations,walls,blindingMix:data.mixes[15]??mixDefaults(15)});
  push(kinds[x.kind].group,x.name,x.location,a.rows,x.waste);
  if(x.kind==='earth'&&x.source)used.add(x.source);
 }catch(e){warnings.push(`${x.name}: ${e.message}`);}}
 const summary=new Map(), add=(r,k=r.key)=>{const s=summary.get(k);if(s){s.net+=r.net;s.gross+=r.gross;}else summary.set(k,{...r,key:k});};
 for(const rec of records)for(const r of rec.rows){
  if(r.key==='blind'){add({...r,label:'خرسانة C15 (شاملة النظافة)'},'C15');continue;}
  if(['blocks','coating-pail','glue-bag'].includes(r.key)){add(r,r.key+':'+r.label);continue;}
  if(['cartons','board-pack','tiles','boards','rolls'].includes(r.key)){add({...r,label:r.label+' · '+rec.name},r.key+':'+rec.name+':'+rec.location);continue;}
  add(r);
 }
 return {name:project.name,records,summary:[...summary.values()],warnings:[...new Set(warnings)]};
}
export const displayQty=v=>Number(v.toFixed(6)).toString();
export function quantitiesCSV(q){
 const cell=x=>{let s=String(x??'');if(typeof x==='string'&&/^[\s\uFEFF]*[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
 const rows=[['المشروع','القسم','البند','الموقع','الكمية','الوحدة','الصافي','الإجمالي للتوريد','هالك البند %'],...q.summary.map(r=>[q.name,'الإجمالي','','',r.label,r.unit,+displayQty(r.net),+displayQty(r.gross),'']),...q.records.flatMap(a=>a.rows.map(r=>[q.name,groupNames[a.group],a.name,a.location,r.label,r.unit,+displayQty(r.net),+displayQty(r.gross),a.waste])),...q.warnings.map(w=>[q.name,'تنبيه','','',w,'','','',''])];
 return '\uFEFF'+rows.map(r=>r.map(cell).join(',')).join('\r\n')+'\r\n';
}
