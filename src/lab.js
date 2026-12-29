import {detailHTML,liveDetail} from './phase9UI.js';
import {spacingFails} from './detailing.js';
import {precise,bindPrecise} from './precise.js';
import {solidSlab,flatSlab,stairs,rcColumn,padFoundation,GRADES} from './bs8110Engine.js';
import {labScene} from './labScene.js';
import {phase8Fields,phase8Defaults,phase8Runners,phase8Visible} from './phase8Spec.js';
import {biaxialColumn} from './phase8.js';
import {phase8Charts} from './phase8Viz.js';
import {sectionSVG} from './sections.js';
import {sectionDXF} from './dxf.js';
import {saveFile,dataBlob} from './native.js';
import {PRESETS,validateEdgeCases,fixAdvice,toast} from './ux.js';
import {icon} from './icons.js';
import {group} from './elements.js';
import {bridge} from './bridge.js';
import {ribbedSlab,FIRE_HOURS,solidSlabExt,flatSlabExt,columnExt} from './phase13.js';
import {openAutoDesign,openSectionCompare,syncUndoChip} from './optUI.js';
const $=s=>document.querySelector(s);
const S=(k,l,min,max,step,u)=>[k,l,min,max,step,u], C=(k,l,opts)=>[k,l,opts];
const Y=[[false,'لا'],[true,'نعم']],edge=C, bar=[8,10,12,16,20,25].map(i=>[i,`Ø${i}`]);
const fireChip=C('fireHours','مقاومة الحريق (Table 3.4 / Fig. 3.2)',FIRE_HOURS.map(v=>[v,v===0?'غير مفحوص':`${v}h`]));
const mat=[S('h','السماكة h',100,500,25,'mm'),S('cover','الغطاء cover',20,60,5,'mm'),C('fcu','رتبة الخرسانة fcu',GRADES.filter(x=>x>=30).map(i=>[i,'C'+i])),C('fy','حديد fy',[[460,'460 N/mm²'],[250,'250 N/mm²']])];
const mesh=[C('dx','قطر X / الرئيسي',bar),S('sx','تباعد X / الرئيسي',75,500,25,'mm'),C('dy','قطر Y / الثانوي',bar),S('sy','تباعد Y / الثانوي',75,500,25,'mm')];
const load=[S('gk','حمل ميت إضافي Gk',0,40,.5,'kN/m²'),S('qk','حمل حي Qk',0,60,.5,'kN/m²')];
const dims=[S('lx','البحر lx',2,12,.25,'m'),S('ly','البحر ly',2,14,.25,'m')];
const continuous=[[false,'بسيطة'],[true,'مستمرة']];
const ends=[1,2,3,4].map(i=>[i,`Condition ${i}`]);
const geom={...phase8Fields,
 column:[['الأبعاد',[S('b','العرض b',200,1000,25,'mm'),S('h','عمق الانحناء h',200,1200,25,'mm'),S('lo','الارتفاع الصافي lo',1.5,12,.25,'m'),...mat.slice(1)]],['التثبيت',[C('braced','التثبيت الجانبي',[[true,'Braced مقيّد'],[false,'Unbraced غير مقيّد']]),C('top','النهاية العلوية',ends),C('bottom','النهاية السفلية',ends)]],['التسليح',[C('n','عدد أسياخ العمود',[4,6,8,10,12,16,20].map(i=>[i,String(i)])),C('dia','قطر الحديد الرأسي',bar.filter(([i])=>i>=12)),C('link','قطر الكانات',[[6,'Ø6'],[8,'Ø8'],[10,'Ø10'],[12,'Ø12']]),S('sp','تباعد الكانات',75,450,25,'mm')]],['أحمال ULS والحريق',[C('biax','انحناء ثنائي المحور',Y),S('My','عزم ابتدائي My',-1500,1500,10,'kN·m'),S('N','القوة المحورية N',0,12000,50,'kN'),S('M','عزم ابتدائي Mx',0,1500,10,'kN·m'),fireChip,C('colExposure','التعرض للحريق (Fig. 3.2)',[['fully','كامل الأوجه'],['50','50% exposed'],['one','وجه واحد فقط']])]]],
 pad:[['الأبعاد',[S('L','طول القاعدة L',1,7,.25,'m'),S('B','عرض القاعدة B',1,7,.25,'m'),S('h','سماكة القاعدة h',200,1400,25,'mm'),S('cx','عرض العمود Cx',200,1000,50,'mm'),S('cy','عرض العمود Cy',200,1000,50,'mm'),...mat.slice(2)]],['التربة والغطاء',[S('qa','تحمّل التربة المسموح qa',50,700,25,'kN/m²'),C('blind','تحت القاعدة',[[false,'تربة مباشرة'],[true,'خرسانة نظافة Blinding']]),S('cover','الغطاء cover',25,110,5,'mm')]],['التسليح',mesh],['الأحمال',[S('gk','الحمل الميت Gk',50,5000,50,'kN'),S('qk','الحمل الحي Qk',0,3000,25,'kN')]]],
 slab:[['الأبعاد',[...dims,...mat]],['الحواف',[edge('x1','حافة X₁ (طويلة)',continuous),edge('x2','حافة X₂ (طويلة)',continuous),edge('y1','حافة Y₁ (قصيرة)',continuous),edge('y2','حافة Y₂ (قصيرة)',continuous),C('rest','منع رفع الزوايا مع حواف بسيطة',Y)]],['التسليح',[...mesh,C('tor','قطر حديد الليّ عند الزاوية',[[0,'بلا حديد'],...bar]),S('ts','تباعد حديد الليّ',75,350,25,'mm')]],['الأحمال والحريق',[...load,fireChip]]],
 ribbed:[['الأعصاب',[C('twoWay','نظام البلاطة (Clause 3.6.2)',[[false,'اتجاه واحد (هوردي)'],[true,'اتجاهان (وافل Waffle)']]),S('L','بحر الأعصاب L / lx',2,12,.25,'m'),S('ly','البحر الطويل ly (وافل)',2,14,.25,'m'),S('slabWidth','عرض الشريحة للحصر',1,16,.5,'m'),C('support','الاستمرارية',[['simple','بسيط'],['contEnd','مستمر طرفي'],['contInt','مستمر داخلي']]),S('bw','عرض العصب bw',100,300,25,'mm'),S('hr','عمق العصب (ارتفاع البلوك) hr',150,400,25,'mm'),S('hf','سماكة البلاطة العلوية hf',25,120,5,'mm'),S('clearDist','المسافة الصافية / عرض البلوك',200,1000,50,'mm')]],['البلوك والمواد',[C('blockType','نوع البلوك (Table 3.17)',[['permanentMortar','دائم بمونة ≥ 1:3'],['permanentDry','دائم بدون مونة'],['permanentOther','دائم آخر'],['voided','قالب يُزال / مفرّغ']]),S('wallThick','سمك جدار البلوك',0,50,5,'mm'),C('useBlockShear','احتساب جدار البلوك بالقص (3.6.4.3)',Y),S('blockWeight','وزن البلوك الذاتي',0,5,.1,'kN/m²'),S('cover','الغطاء cover',20,65,5,'mm'),C('fcu','خرسانة fcu',GRADES.filter(x=>x>=30).map(i=>[i,'C'+i])),C('fy','حديد رئيسي fy',[[460,'460 N/mm²'],[250,'250 N/mm²']])]],['التسليح',[C('nBot','عدد أسياخ العصب السفلي',[1,2,3,4].map(i=>[i,String(i)])),C('dBot','قطر أسياخ العصب السفلي',bar.filter(([i])=>i>=10)),C('nTop','حديد علوي للمسند المستمر',[0,1,2,3,4].map(i=>[i,i===0?'تلقائي (عرض فقط)':String(i)])),C('dTop','قطر العلوي للمسند',bar.filter(([i])=>i>=10)),C('linkDia','قطر كانات العصب',[[6,'Ø6'],[8,'Ø8'],[10,'Ø10']]),S('sv','تباعد الكانات sv',75,350,25,'mm'),C('fyv','حديد الكانات fyv',[[250,'250'],[460,'460']]),C('meshDia','قطر شبكة البلاطة العلوية',[[6,'Ø6'],[8,'Ø8'],[10,'Ø10']]),S('meshSp','تباعد الشبكة العلوية',100,300,25,'mm')]],['الأحمال والحريق',[...load,C('exposure','التعرض',[['mild','Mild'],['moderate','Moderate'],['severe','Severe']]),fireChip]]],
 flat:[['الباكية',[...dims,...mat]],['العمود',[C('position','موقع العمود',[['interior','داخلي'],['edge','طرفي'],['corner','ركني']]),S('cx','عرض العمود Cx',200,1250,50,'mm'),S('cy','عرض العمود Cy',200,1250,50,'mm'),C('explicit','أدخل العزم المنقول Mt',Y),S('mx','Mt حول X (للطرفي: عمودي على الحافة)',0,1000,5,'kN·m'),S('my','Mt حول Y (للداخلي)',0,1000,5,'kN·m')]],['التسليح',mesh],['الأحمال والحريق',[...load,C('frames','أدخل عزوم إطار التصميم',Y),S('px','إجمالي عزم X (+)',0,2500,10,'kN·m'),S('nx','مقدار عزم X (−)',0,2500,10,'kN·m'),S('py','إجمالي عزم Y (+)',0,2500,10,'kN·m'),S('ny','مقدار عزم Y (−)',0,2500,10,'kN·m'),fireChip]]],
 stairs:[['الهندسة',[S('R','القائمة Riser',110,260,5,'mm'),S('G','النائمة Going',190,420,10,'mm'),S('steps','عدد درجات القلبة',4,24,1,''),S('land','طول كل بسطة Landing',.5,2,.1,'m'),...mat]],['التسليح',mesh],['الأحمال',load]],
};
const base={h:225,cover:25,fcu:30,fy:460,dx:12,dy:12,sx:150,sy:150,gk:1.5,qk:3,lx:4,ly:5};
const defaults={...phase8Defaults,ribbed:{twoWay:false,L:4.5,ly:5.5,slabWidth:4,support:'simple',blockType:'permanentMortar',bw:125,hr:200,hf:50,clearDist:400,wallThick:20,useBlockShear:false,blockWeight:1.8,nBot:2,dBot:16,nTop:0,dTop:12,linkDia:8,sv:200,meshDia:6,meshSp:200,cover:25,fcu:30,fy:460,fyv:250,gk:1.5,qk:3,exposure:'mild',fireHours:0},column:{...base,biax:false,My:0,b:350,h:350,lo:3,braced:true,top:2,bottom:1,N:800,M:40,n:8,dia:20,link:8,sp:175,cover:35,fireHours:0,colExposure:'fully'},pad:{...base,L:3.5,B:3,h:525,cx:450,cy:450,qa:200,blind:true,cover:50,gk:850,qk:375,dx:16,dy:16,sx:125,sy:125},slab:{...base,x1:false,x2:true,y1:true,y2:false,rest:true,tor:10,ts:150,fireHours:0},flat:{...base,lx:5,ly:5,h:275,cx:450,cy:450,position:'interior',dx:16,dy:16,sx:100,sy:100,explicit:false,mx:0,my:0,frames:false,px:160,nx:160,py:160,ny:160,fireHours:0},stairs:{...base,R:170,G:280,steps:11,land:.8,h:250,dx:16}};
const engines={...phase8Runners,ribbed:ribbedSlab,slab:solidSlabExt,flat:flatSlabExt,stairs,column:columnExt,pad:padFoundation};
const param={};for(const k of Object.keys(defaults))param[k]={...defaults[k]};
const labels={ribbed:'البلاطات الهوردي / الوافل',column:'الأعمدة الخرسانية',pad:'القواعد المنفصلة',slab:'البلاطات المصمتة',flat:'البلاطات المسطحة والقص الثاقب',stairs:'الدرج الخرساني'};
const f=(v,n=1)=>Number.isFinite(v)?v.toFixed(n):'—';
export function initLab(openBeam){
 let mode='beam',index=0,vp='3d',renderer,bridgeView,checked=false,counter=0,res;
 const openAcc=new Map();
 const emit=type=>document.dispatchEvent(new CustomEvent(type,{detail:{mode,p:{...param[mode]},r:res}}));
 const lab=$('#lab'),rs=$('#labSheet'),chart=$('#labChart'),chartToggle=$('#labChartToggle');
 const isLabActive=()=>!lab.hidden&&!document.querySelector('dialog.tabPane[open]');
 function setVp(next){
  vp=next;
  const hasPlots=!!phase8Charts(mode,res);
  if(vp==='charts'&&!hasPlots)vp='3d';
  const show3d=vp==='3d',show2d=vp==='2d',showCh=vp==='charts';
  chart.hidden=!showCh;lab.classList.toggle('chartOpen',showCh);lab.classList.toggle('vp-2d',show2d);
  $('#labView').hidden=!show3d;
  const v2=$('#labInline2d');
  if(v2){
   v2.hidden=!show2d;
   if(show2d){try{v2.innerHTML=`<div class="inlineSvgWrap">${sectionSVG({name:labels[mode]??group[mode]?.[0]??mode,mode,p:param[mode]})}</div><button type="button" id="labExpand2d" class="expandChip">${icon('expand')} تكبير وتصدير</button>`;}catch{v2.innerHTML='<p class="note">راجع أبعاد العنصر لإظهار الرسم.</p>';}}
  }
  chartToggle.setAttribute('aria-pressed',String(showCh));
  for(const b of lab.querySelectorAll('[data-lvp]')){const on=b.dataset.lvp===vp;b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on));b.hidden=b.dataset.lvp==='charts'&&!hasPlots;}
  renderer?.setVisible(show3d&&isLabActive());
 }
 function chartView(show){setVp(show?'charts':'3d');}
 chartToggle.onclick=()=>setVp(vp==='charts'?'3d':'charts');
 const number=(s)=>String(s).replace(/([0-9A-Za-zØαβγ−+-][0-9A-Za-zØαβγ+−. /²ₓ·≥≤%()'′-]*)/g,'<bdi dir="ltr">$1</bdi>');
 function renderPresets(){
  const host=$('#labPresets');if(!host)return;
  const list=PRESETS[mode]??[];
  host.hidden=!list.length;
  host.innerHTML=list.length?`<span class="presetTag">${icon('preset')} قوالب:</span>`+list.map((x,i)=>`<button type="button" data-lpreset="${i}">${x.label}</button>`).join(''):'';
 }
 function getOpenSet(){if(!openAcc.has(mode))openAcc.set(mode,new Set([0]));return openAcc.get(mode);}
 function controls(){
  const p=param[mode],spec=geom[mode];if(!spec)return;
  const set=getOpenSet();
  $('#labTabs').innerHTML=spec.map(([l],i)=>`<button data-ltab="${i}" class="${i===index?'on':''}">${l}</button>`).join('');
  $('#labFields').innerHTML=spec.map(([l,items],i)=>{
   const body=items.filter(([k])=>phase8Visible(mode,p,k)&&!(['mx','my'].includes(k)&&!p.explicit)&&!(['px','nx','py','ny'].includes(k)&&!p.frames)).map(([k,lb,a,b,d,u])=>{
    return Array.isArray(a)?`<div class="field"><label>${number(lb)}</label><div class="chips">${a.map(([v,t])=>`<button class="${v===p[k]?'on':''}" data-lset="${k}" data-lval="${v}">${number(t)}</button>`).join('')}</div></div>`:
     `<div class="field"><label>${number(lb)}</label>${precise(k,lb,p[k],a,b,d,u)}</div>`;
   }).join('');
   return `<details class="accCard" data-lacc="${i}" ${set.has(i)||i===index?'open':''}><summary><span>${l}</span>${icon('chevron','chev')}</summary><div class="accBody">${body}</div></details>`;
  }).join('');
 }
 function renderHud(){
  const host=$('#labHud');if(!host||!res)return;
  const sr=$('#labSmartRow');if(sr)sr.hidden=!['slab','ribbed','column','pad'].includes(mode);
  const p=param[mode],issues=validateEdgeCases(mode,p);
  const rows=res.rows??[],fails=rows.filter(x=>x.ok===false),spFail=spacingFails(mode,p);
  const badCount=fails.length+(spFail?1:0);
  let maxRatio=0;
  for(const x of rows){
   if(x.ok===null||!['flex','sag','shear','punch','corner','mesh'].includes(x.key))continue;
   const val=parseFloat(x.value),lim=String(x.limit??'').match(/^(≥|≤|vc =)\s*([\d.]+)/);
   if(lim&&val>0&&+lim[2]>0){if(lim[1]==='vc ='&&x.ok===true&&val>+lim[2])continue;const rat=lim[1]==='≥'?+lim[2]/val:val/+lim[2];if(Number.isFinite(rat))maxRatio=Math.max(maxRatio,rat);}
  }
  const pct=maxRatio>0?Math.min(999,Math.round(maxRatio*100)):(badCount?100:0);
  const state=issues.length?'warn':badCount?'fail':'pass';
  const badgeTxt=issues.length?'تحذير':badCount?`FAIL (${badCount})`:'PASS';
  const summaryMeta=mode==='ribbed'?`<span><b>sc</b> ${f(res.sc,0)} mm</span><span><b>h</b> ${f(res.hTotal,0)} mm</span><span><b>M</b> ${f(res.M,1)}</span>`:mode==='continuous'?`<span><b>Patterns</b> ${res.cases?.length??'—'}</span><span><b>Mmax</b> ${f(Math.max(...(res.peaks??[]).flatMap(s=>[s.mPlus,s.mMinus])))} kN·m</span>`:mode==='combined'?`<span><b>qSLS</b> ${f(Math.max(...(res.s?.qr??[]).map(q=>q.max)))} kPa</span>`:mode==='wall'?`<span><b>Sliding</b> ${f(res.fosS,2)}</span><span><b>Overturn</b> ${f(res.fosO,2)}</span>`:mode==='column'?`<span><b>le</b> ${f(res.le,0)} mm</span><span><b>Nuz</b> ${f(res.Nuz,0)} kN</span>`:mode==='pad'?`<span><b>qs</b> ${f(res.qs)} kPa</span><span><b>qu</b> ${f(res.qu)} kPa</span>`:`<span><b>${res.rows.filter(x=>x.ok===true).length}/${rows.length}</b> فحص</span>`;
  host.innerHTML=`<div class="hudRow"><span class="hudBadge ${state}" dir="ltr">${badgeTxt}</span><div class="hudUtil"><small>الاستغلال</small><span class="meter${badCount||maxRatio>1?' over':''}"><i style="width:${Math.min(100,pct)}%"></i></span><b dir="ltr">${maxRatio>0?pct+'%':badCount?'تعديل':'OK'}</b></div><div class="hudMeta" dir="ltr">${summaryMeta}</div></div>${issues.map(m=>`<p class="hudWarn">${icon('warn')} ${number(m)}</p>`).join('')}`;
 }
 function refresh(reset=false,keep=false){
  counter++;checked=false;rs.hidden=true;$('#labBanner').hidden=true;$('#labResults').disabled=true;
  const p=param[mode];res=engines[mode](p);if(!keep)controls();liveDetail(mode,p);
  const plots=phase8Charts(mode,res);chart.innerHTML=plots;chartToggle.hidden=!plots;
  if(!plots&&vp==='charts')vp='3d';
  renderHud();
  renderPresets();
  $('#labLive').innerHTML=(mode==='ribbed'?[['sc',f(res.sc,0)+' mm'],['h',f(res.hTotal,0)+' mm'],['w',f(res.wArea,1)+' kN/m²']]:mode==='continuous'?[[res.cases?.length??'—','patterns'],['M',f(Math.max(...(res.peaks??[]).flatMap(s=>[s.mPlus,s.mMinus])))+' kN·m']]:mode==='combined'?[['qSLS',f(Math.max(...(res.s?.qr??[]).map(q=>q.max)))+' kPa']]:mode==='wall'?[['Sliding FOS',f(res.fosS)],['Overturn FOS',f(res.fosO)]]:mode==='column'?[[res.slender?'Slender':'Short',res.le?'':' —'],['le',f(res.le,0)+' mm'],...(p.biax&&res.axis?[[`M${res.axis}′`,f(res.M)+' kN·m'],['Util',Number.isFinite(res.util)?f(res.util*100)+' %':'Outside']]:[['Nuz',f(res.Nuz,0)+' kN']])]:mode==='pad'?[['SLS',f(res.qs)+' kN/m²'],['ULS',f(res.qu)+' kN/m²']]:mode==='stairs'?[['Flight',f(res.flight)+' m'],['L',f(res.L)+' m'],['2R+G',2*p.R+p.G+' mm']]:mode==='flat'?[['d',f(res.d,0)+' mm'],['1.5d',f(1.5*res.d,0)+' mm'],['Vt',f(res.vt)+' kN']]:[[res.one?'One-Way':'Two-Way',res.table],['w',f(res.w)+' kN/m²']]).map(([k,v])=>`<span><b>${k}</b> ${v}</span>`).join('');
  $('#labLegend').innerHTML=mode==='ribbed'?'<i class="t"></i>حديد الأعصاب <i class="c"></i>شبكة علوية <i class="l"></i>كانات':phase8Runners[mode]?'<i class="c"></i>علوي / خلفي <i class="t"></i>سفلي / أمامي':mode==='column'?'<i class="t"></i>أسياخ رأسية <i class="l"></i>كانات':mode==='pad'?'<i class="t"></i>حديد X <i class="c"></i>حديد Y <i class="l"></i>Beam Shear · محيط Punching فيروزي':mode==='stairs'?'<i class="t"></i>رئيسي <i class="c"></i>ثانوي <i class="l"></i>تراكب توضيحي':'<i class="t"></i>شبكة سفلية <i class="c"></i>شبكة علوية <i class="l"></i>'+(mode==='flat'?'روابط / محيط فيروزي':'حديد الليّ');
  setVp(vp);
  renderer?.build(mode,p,res,false,reset);emit('designchange');
 }
 function meter(x){
  if(!['flex','sag','shear','punch','corner','mesh'].includes(x.key))return '';
  const value=parseFloat(x.value),limit=String(x.limit),m=limit.match(/^(≥|≤|vc =)\s*([\d.]+)/);if(!m||!(value>0)||!(+m[2]>0))return '';
  const ratio=m[1]==='≥'?+m[2]/value:value/+m[2];
  return `<span class="meter${x.ok===false?' over':''}" title="${Math.round(ratio*100)}%" aria-hidden="true"><i style="width:${Math.min(100,ratio*100).toFixed(1)}%"></i></span>`;
 }
 function report(){
  const failed=res.rows.filter(x=>x.ok===false).concat(spacingFails(mode,param[mode])?[{}]:[]), passed=res.rows.filter(x=>x.ok===true).length;
  $('#labBody').innerHTML=`<div class="verdict ${failed.length?'bad':'good'}">${failed.length?'فحوص تحتاج تعديل: '+failed.length:'اجتاز الفحوص المعروضة: '+passed}</div><p class="note">${labels[mode]??group[mode][0]} · فحص تعليمي، ليس اعتماد تصميم. تشوّه وشروخ العرض رمزية وليست نتائج تحليل.</p>`+
  phase8Charts(mode,res)+res.rows.map(x=>`<div class="labrow"><span class="${x.ok===false?'failtext':x.ok===true?'passtext':''}">${x.ok===false?'✗ ':x.ok===true?'✓ ':''}${number(x.name)}</span><strong><span>${number(x.value)}</span>${meter(x)}${x.limit?`<small class="limit">${/^([≥≤]|\d)/.test(x.limit)?`<bdi dir="ltr">${x.limit}</bdi>`:number(x.limit)}</small>`:''}</strong><small>${number(x.clause)}</small>${x.ok===false?`<span class="fixTip">${fixAdvice(x)}</span>`:''}</div>`).join('')+res.notes.map(x=>`<p class="note">${number(x)}</p>`).join('')+detailHTML(mode,param[mode]);
  rs.hidden=false;rs.scrollTop=0;
 }
 function check(){
  checked=true;$('#labResults').disabled=false;
  const b=$('#labBanner'), bad=res.rows.find(x=>x.ok===false&&x.key==='punch')??res.rows.find(x=>x.ok===false);
  b.className=bad||spacingFails(mode,param[mode])?'bad':'good';b.innerHTML=bad?`${number(bad.name)} <small>${number(bad.clause)}</small>`:spacingFails(mode,param[mode])?'راجع تباعد التسليح':'اجتاز الفحوص المعروضة ✓';b.hidden=false;
  if(vp!=='3d')setVp('3d');
  renderer?.build(mode,param[mode],res,true,false,1);
  report();
 }
 function replay(){
  const tag=++counter;
  if(mode!=='slab'&&mode!=='ribbed'&&!phase8Runners[mode]&&checked){
   const t=performance.now();let prev=-1;
   function tick(now){if(tag!==counter)return;const k=Math.min(1,(now-t)/640),i=Math.floor(k*7);if(i!==prev){prev=i;renderer?.build(mode,param[mode],res,true,false,k);}if(k<1)requestAnimationFrame(tick);}
   requestAnimationFrame(tick);
  }
 }
 function quickPng(){
  try{
   if(vp==='3d'&&renderer){const u=renderer.snapshot();saveFile(dataBlob(u),`${mode}-3d.png`);toast('تم تجهيز صورة 3D','good');return;}
   const svgEl=$(vp==='2d'?'#labInline2d .inlineSvgWrap svg':'#labChart svg');
   if(!svgEl)return toast('لا يوجد رسم متاح للتصدير','warn');
   const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svgEl)],{type:'image/svg+xml;charset=utf-8'})),im=new Image();
   im.onload=()=>{const c=document.createElement('canvas');c.width=(im.width||850)*2;c.height=(im.height||420)*2;c.getContext('2d').drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(url);c.toBlob(b=>{if(b){saveFile(b,`${mode}-${vp}.png`);toast('تم حفظ الصورة','good');}});};
   im.onerror=()=>{URL.revokeObjectURL(url);toast('تعذّر تصدير الصورة','bad');};im.src=url;
  }catch{toast('تعذّر التقاط الصورة','bad');}
 }
 $('#mode').addEventListener('change',e=>{
  mode=e.target.value;vp='3d';index=0;counter++;rs.hidden=true;$('#sheet').hidden=true;$('#main').hidden=mode!=='beam';lab.hidden=['beam','bridge'].includes(mode);$('#bridgePage').hidden=mode!=='bridge';
  if(mode!=='bridge')bridgeView?.show(false);
  if(mode!=='beam')renderer?.setVisible(!['beam','bridge'].includes(mode)&&vp==='3d');
  if(mode==='bridge'){renderer?.setVisible(false);try{bridgeView??=bridge($('#bridgeView'));bridgeView.show(true);if(location.search.includes('qa=1'))window.__bridge=bridgeView;}catch(err){$('#bridgeStatus').textContent='تعذّر عرض WebGL.';console.error(err);}return;}
  if(mode==='beam'){renderer?.setVisible(false);openBeam();return;}
  if(!renderer){try{renderer=labScene($('#labView'));}catch(e){$('#labView').textContent='عرض WebGL غير متاح. يمكن استخدام الحسابات.';}}
  renderer?.setVisible(true);renderer?.view('iso');syncUndoChip(mode,next=>{param[mode]={...defaults[mode],...next};refresh(true);});refresh(true);renderer?.resize();
 });
 lab.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;const d=b.dataset,p=param[mode];
  if(d.lvp)setVp(d.lvp);
  else if(d.lpreset!=null){const pr=PRESETS[mode]?.[+d.lpreset];if(pr){param[mode]={...defaults[mode],...pr.v};refresh(true);toast(`تم تحميل قالب: ${pr.label}`,'good');}}
  else if('ltab' in d){index=+d.ltab;getOpenSet().add(index);controls();$('#labFields .accCard[data-lacc="'+index+'"]')?.scrollIntoView({behavior:'smooth',block:'nearest'});}
  else if(d.lset){const spec=geom[mode][index][1].find(x=>x[0]===d.lset)??geom[mode].flatMap(x=>x[1]).find(x=>x[0]===d.lset);if(spec){p[spec[0]]=spec[2].find(([v])=>String(v)===d.lval)[0];refresh(d.lset==='position');}}
  else if(d.lview){setVp('3d');renderer?.view(d.lview);}
  else if(b.id==='labCamReset'){setVp('3d');renderer?.resetView();toast('أُعيد ضبط الكاميرا');}
  else if(b.id==='labQuickDxf'){try{saveFile(new Blob([sectionDXF({name:labels[mode]??mode,mode,p},'R2000')],{type:'application/dxf'}),`${mode}-R2000.dxf`);toast('تم تجهيز ملف DXF','good');}catch{toast('تعذّر إنشاء DXF','bad');}}
  else if(b.id==='labQuickPng')quickPng();
  else if(b.id==='labExpand2d')$('#showSection')?.click();
  else if(b.id==='labGhost')renderer?.ghost();
  else if(b.id==='labAutoLayers'){p.layerMode='auto';refresh();toast('تم تفعيل التوزيع التلقائي (طبقتان)','good');}
  else if(b.id==='labAutoDesign')openAutoDesign(mode,p,next=>{param[mode]={...defaults[mode],...next};refresh(true);});
  else if(b.id==='labCompare')openSectionCompare(mode,p,next=>{param[mode]={...defaults[mode],...next};refresh(true);});
  else if(b.id==='labCheck')check();
  else if(b.id==='labResults'&&checked)report();
  else if(b.id==='labReset'){param[mode]={...defaults[mode]};refresh(true);toast('أُعيدت القيم الافتراضية');}
 });
 $('#labFields').addEventListener('toggle',e=>{
  const det=e.target;if(!det.matches?.('details.accCard'))return;
  const set=getOpenSet();if(det.open)set.add(+det.dataset.lacc);else set.delete(+det.dataset.lacc);
 },true);
 document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.id==='bridgeCamReset')bridgeView?.resetView();
  if(b.id==='bridgeQuickPng'&&bridgeView){saveFile(dataBlob(bridgeView.snapshot()),'bridge-3d.png');toast('تم حفظ صورة الجسر','good');}
 });
 document.addEventListener('navsync',()=>{
  const active=!document.querySelector('dialog.tabPane[open]');
  renderer?.setVisible(active&&!lab.hidden&&vp==='3d');
  if(!active&&mode==='bridge')bridgeView?.show(false);
  else if(active&&mode==='bridge')bridgeView?.show(true);
 });
 for(const [i,b] of Array.from(rs.querySelectorAll('button')).entries())b.onclick=()=>{rs.hidden=true;if(i===0)replay();};
 if(location.search.includes('qa=1'))window.__lab={set(p){Object.assign(param[mode],p);refresh(true);},check,get result(){return res;}};
 bindPrecise($('#labFields'),(k,n)=>{param[mode][k]=n;refresh(false,true);});
 return {spec:m=>geom[m].flatMap(x=>x[1]),defaults:m=>({...defaults[m]}),load(o){param[mode]={...defaults[mode],...o};refresh(true);},adopt(o){Object.assign(param[mode],o);refresh(false,true);},bridge:()=>bridgeView,state:()=>({p:param[mode],r:res})};
}
