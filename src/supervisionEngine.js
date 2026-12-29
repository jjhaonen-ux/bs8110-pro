// Field prompts, not inspection tolerances or permission to cover up work.
const stage=(label,items)=>({label,items});
export const stages={
 layout:stage('الخنزيرة والمحاور وتوقيع الأبعاد',[
 'قارن المحاور والإحداثيات مع المخطط المعتمد وحدود الموقع.','راجع مرجع المناسيب وثبّت نقاط الضبط خارج مسار الحفر.','راجع أبعاد المحاور، الأقطار، التعامد وإزاحات الأعمدة.','ثبّت علامات المحاور وسجّل قراءات الرفع قبل البدء.']),
 excavation:stage('الحفر ومنسوب التأسيس',[
 'قِس أبعاد الحفر وخلوص التنفيذ ومنسوب قاع التأسيس.','تحقق من مطابقة طبقة التأسيس لتقرير التربة؛ أبلغ عن الجيوب والردميات غير المتوقعة.','راجع استقرار الحفر والدعم ونزح المياه وفق خطة الموقع.','أزل التربة المفككة والماء والمواد العضوية من القاع قبل الاستلام.']),
 blinding:stage('خرسانة النظافة',[
 'تحقق من استلام قاع الحفر قبل الصب.','راجع رتبة خرسانة النظافة والسماكة والبروز حسب المخططات.','قِس المنسوب والاستواء والأبعاد بعد الصب.','نظّف السطح وحدّد المحاور قبل وضع العزل أو التسليح.']),
 formwork:stage('النجارة والشدّات',[
 'قِس الأبعاد الداخلية والمناسيب والوزنية والرأسية.','افحص الدعامات والروابط والشدّادات حسب تصميم الأعمال المؤقتة.','تحقق من إحكام الفواصل ونظافة القالب ومادة الفك.','راجع الفتحات والأجزاء المدفونة واستقرار الشدة قبل الصب.','للسقوف الهوردي/الوافل: تحقق من استواء وتثبيت القوالب والأعصاب والمخدات المصمتة عند المساند.']),
 rebar:stage('استلام الحدادة قبل الصب',[
 'طابق رتبة الحديد والأقطار والعدد ومواضع الصفوف مع اللوحات المعتمدة.','قِس التباعد الصافي ويسّر مرور الركام حسب BS 8110-1 §3.12.11.1.','قِس الغطاء إلى أقرب تسليح بما فيه الكانات حسب المخطط وBS 8110-1 §3.3.','تحقق من أطوال التثبيت والتراكب ومواقع الوصلات حسب المخطط وBS 8110-1 §3.12.8.','راجع أقطار الكانات وعدد الأرجل والمسافات والخطافات حسب المخطط.','افحص ثبات الكراسي والبسكويت ونظافة التسليح قبل الصب.','للهوردي والوافل: افحص شبكة البلاطة العلوية (≥ 0.12%، تباعد ≤ 0.5sc) وتسليح المساند العلوي.','للكمرات T/L والالتواء: تحقق من التسليح العرضي للشفة (≥ 0.15%) وإغلاق كانات الالتواء (Code 51).']),
 concrete:stage('الصب والدمك والمعالجة',[
 'راجع إذن الصب والخلطة المعتمدة وبطاقات التوريد وترتيب الصب.','نفّذ فحص الهبوط وخذ عينات المكعبات حسب خطة الاختبار وسجّل النتائج.','راجع الدمك بالهزاز دون انفصال حبيبي أو إزاحة التسليح.','راجع الفواصل وتسوية السطح وحمايته مباشرة بعد الصب.','سجّل بدء المعالجة ومدتها وظروفها وأي عيوب أو نتائج عالقة.','للسقوف الهوردي: افحص سلامة وترصيص البلوك، ورطّبه قبل الصب، وتأكد من تحقق سماكة Topping (Table 3.17).']),
 insulation:stage('العزل المائي والحراري',[
 'افحص نظافة وجفاف السطح واستواءه وتحضير الزوايا.','راجع نوع العزل والسماكة والركوب ورفع العزل عند الحواف.','افحص الوصلات والاختراقات والمصارف وحماية العزل.','نفّذ اختبار الغمر حيث ينطبق وفق المواصفة وسجّل المدة والنتيجة.','تحقق من نوع العازل الحراري وسماكته واستمراريته ومعالجة الفواصل.']),
 masonry:stage('المباني والبلك',[
 'طابق تخطيط الجدران والفتحات والأبعاد ونوع الوحدات مع المخطط.','راجع المونة وامتلاء العراميس ورباط المداميك.','تحقق من الوزنية والرأسية والاستقامة ومناسيب الأعتاب.','افحص التشريك والتثبيت عند الأعمدة والفواصل حسب التفاصيل.']),
 plaster:stage('اللياسة والبياض',[
 'حضّر السطح وأزل الأجزاء المفككة ونفّذ الطرطشة والمعالجة حسب المواصفة.','تحقق من البؤج والأوتار والسماكة والوزنية والرأسية.','راجع الشبك عند التقاء المواد والحواف والزوايا.','افحص الاستواء والالتصاق والشروخ والأماكن المجوفة بعد المعالجة.']),
 tiling:stage('البلاط والسيراميك',[
 'افحص جاهزية السطح والنظافة والمناسيب قبل التركيب.','راجع توزيع القطع والفواصل والنعلات ومطابقة نوع البلاط.','تحقق من استواء البلاط وميول المناطق الرطبة نحو المصارف.','افحص الالتصاق والترويبة وفواصل الحركة والحماية بعد التركيب.'])
};
export const states={PASS:'مطابق',FAIL:'غير مطابق',REWORK:'يحتاج تعديل',PENDING:'لم يُفحص'};
export const stageKeys=Object.keys(stages);
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const fail=s=>{throw new RangeError(s);};
const txt=(v,max,required=false)=>{if(typeof v!=='string'||v.length>max||required&&!v.trim())fail('نص الفحص فارغ أو أطول من الحد.');return v.trim();};
const id=v=>{if(typeof v!=='string'||!/^[\w-]{1,80}$/.test(v)||['__proto__','constructor','prototype'].includes(v))fail('معرّف غير صالح.');return v;};
export function dateOK(d){if(typeof d!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(d)||d<'1900-01-01'||d>'9999-12-31')return false;const t=new Date(d+'T00:00:00Z');return Number.isFinite(+t)&&t.toISOString().slice(0,10)===d;}
const date=(v='')=>v===''||dateOK(v)?v:fail('اكتب تاريخاً صالحاً.');
const makeItem=(k,i,title)=>({id:`${k}-${i+1}`,title,state:'PENDING',notes:'',inspector:'',date:''});
export function makeZone(zoneId,name,enabled=stageKeys){return {id:id(zoneId),name:txt(name,70,true),stages:stageKeys.map(k=>({key:k,enabled:enabled.includes(k),items:stages[k].items.map((t,i)=>makeItem(k,i,t))}))};}
export function defaultSupervision(){return {zones:[makeZone('foundation','الأساسات',stageKeys.slice(0,7)),makeZone('ground','الدور الأرضي',stageKeys.filter(k=>!['excavation','blinding'].includes(k))),makeZone('first','الدور الأول',stageKeys.filter(k=>!['excavation','blinding'].includes(k))),makeZone('roof','السطح',stageKeys.filter(k=>!['excavation','blinding','masonry','plaster'].includes(k)))],report:{engineer:'',date:''}};}
export function cleanSupervision(raw){
 if(raw===undefined)return defaultSupervision();
 if(!raw||typeof raw!=='object'||!Array.isArray(raw.zones)||raw.zones.length>24)fail('راجع مناطق الإشراف (الحد 24).');
 const zones=raw.zones.map(z=>{
  if(!z||!Array.isArray(z.stages)||z.stages.length!==stageKeys.length)fail('قوائم مراحل غير صالحة.');
  const seen=new Set(); const zz=z.stages.map(s=>{
   if(!s||!own(stages,s.key)||seen.has(s.key)||typeof s.enabled!=='boolean'||!Array.isArray(s.items)||s.items.length<1||s.items.length>40)fail('راجع المرحلة وبنودها (1 إلى 40).');
   seen.add(s.key);const ids=new Set();const items=s.items.map(i=>{
    if(!i||!own(states,i.state)||ids.has(i.id))fail('حالة أو رقم بند غير صالح.');ids.add(id(i.id));
    return {id:i.id,title:txt(i.title,220,true),state:i.state,notes:txt(i.notes??'',600),inspector:txt(i.inspector??'',100),date:date(i.date)};
   });
   if(!s.enabled&&items.some(isSnag))fail('أغلق الملاحظات المفتوحة قبل استبعاد المرحلة.');
   return {key:s.key,enabled:s.enabled,items};
  });
  return {id:id(z.id),name:txt(z.name,70,true),stages:zz};
 });
 if(new Set(zones.map(z=>z.id)).size!==zones.length||new Set(zones.map(z=>z.name.toLowerCase())).size!==zones.length)fail('لا تكرر أسماء المناطق أو معرّفاتها.');
 return {zones,report:{engineer:txt(raw.report?.engineer??'',100),date:date(raw.report?.date)}};
}
export function metrics(items){const tally={PASS:0,FAIL:0,REWORK:0,PENDING:0};for(const i of items){if(!own(states,i.state))fail('حالة بند غير صالحة.');tally[i.state]++;}const total=items.length;return {...tally,total,pct:total?100*tally.PASS/total:0,open:tally.FAIL+tally.REWORK};}
export const isSnag=i=>i.state==='FAIL'||i.state==='REWORK';
export function scopedRows(data,{zoneId='',stageKey=''}={}){
 if(zoneId&&!data.zones.some(z=>z.id===zoneId))fail('المنطقة غير متاحة.');if(stageKey&&!own(stages,stageKey))fail('المرحلة غير متاحة.');
 return data.zones.filter(z=>!zoneId||z.id===zoneId).flatMap(z=>z.stages.filter(s=>s.enabled&&(!stageKey||s.key===stageKey)).flatMap(s=>s.items.map(i=>({...i,zoneId:z.id,zone:z.name,stageKey:s.key,stage:stages[s.key].label}))));
}
export const openSnags=(data,scope)=>scopedRows(data,scope).filter(isSnag);
export function progressSummary(data){return {total:metrics(scopedRows(data)),zones:data.zones.map(z=>({id:z.id,name:z.name,progress:metrics(scopedRows(data,{zoneId:z.id})),stages:z.stages.map(s=>({key:s.key,enabled:s.enabled,progress:metrics(s.enabled?s.items:[])}))}))};}
export function updateInspection(data,{zoneId,stageKey,itemId},changes){
 const next=cleanSupervision(data),z=next.zones.find(z=>z.id===zoneId),s=z?.stages.find(s=>s.key===stageKey),i=s?.items.find(i=>i.id===itemId);
 if(!i||!s.enabled)fail('بند الفحص غير متاح.');
 for(const key of ['title','state','notes','inspector','date'])if(own(changes,key))i[key]=changes[key];
 return cleanSupervision(next);
}
export function handoverData(project,data,scope={}){
 const x=cleanSupervision(data),rows=scopedRows(x,scope),m=metrics(rows);
 const name=txt(project,100,true),zone=scope.zoneId?x.zones.find(z=>z.id===scope.zoneId).name:'كامل المشروع',stage=scope.stageKey?stages[scope.stageKey].label:'كل المراحل المفعّلة';
 return {project:name,zone,stage,date:x.report.date,engineer:x.report.engineer,metrics:m,rows,snags:rows.filter(isSnag),signatures:['المهندس المشرف','المقاول','المالك']};
}
export function inspectionCSV(report){
 const cell=x=>{let s=String(x??'');if(/^[\s\uFEFF]*[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
 const m=report.metrics;
 return '\uFEFF'+[
 ['المشروع','المنطقة','المرحلة','البند','الحالة','الملاحظات','الفاحص','آخر تحديث','تاريخ المحضر','المهندس المشرف','ملاحظة مفتوحة'],
 [report.project,report.zone,report.stage,'ملخص المحضر',`PASS ${m.PASS} / FAIL ${m.FAIL} / REWORK ${m.REWORK} / PENDING ${m.PENDING}`,`الإنجاز ${m.pct.toFixed(1)}% (${m.PASS} / ${m.total})`,'','',report.date,report.engineer,`${m.open}`],
 ...report.rows.map(r=>[report.project,r.zone,r.stage,r.title,r.state,r.notes,r.inspector,r.date,report.date,report.engineer,isSnag(r)?'نعم':'لا'])
 ].map(r=>r.map(cell).join(',')).join('\r\n')+'\r\n';
}
