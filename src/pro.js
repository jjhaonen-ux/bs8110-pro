import {initSupervision} from './supervisionUI.js';
import {cleanSupervision} from './supervisionEngine.js';
import {initQuantities} from './quantitiesUI.js';
import {cleanQuantities} from './quantitiesEngine.js';
import {detailContext} from './phase9UI.js';
import {saveFile,printDocument,initNative,isNative} from './native.js';
import {solveLoadPath,allowedSources} from './loadPath.js';
import {initProExtras} from './proExtras.js';
import {cleanDetail} from './takeoff.js';
import {safe} from './escape.js';
import {group} from './elements.js';
import {starter} from './truss.js';
import {createMemo} from './report.js';
import {toast,emptyState} from './ux.js';
import {icon} from './icons.js';
const $=s=>document.querySelector(s), key='.structura.projects.v5';
const clone=x=>JSON.parse(JSON.stringify(x));
const known=m=>Object.prototype.hasOwnProperty.call(group,m);
const prefixes={beam:'B',slab:'S',ribbed:'RS',flat:'FS',stairs:'ST',column:'C',pad:'F',bridge:'TR',continuous:'CB',combined:'CF',wall:'RW'};
const validText=(v,max)=>typeof v==='string'&&v.trim().length>0&&v.trim().length<=max;
const bridgeStart=()=>({...starter(),weight:80});
export function cleanDesign(mode,p,spec){
 if(!p||typeof p!=='object'||Array.isArray(p))throw Error('بيانات العنصر غير صالحة.');
 if(mode!=='bridge')return Object.fromEntries(spec.map(([k,l,a,b])=>{
  const fallback=k==='layerMode'?'auto':mode==='column'&&k==='biax'?false:mode==='column'&&k==='My'?0:mode==='column'&&k==='fireHours'?0:mode==='column'&&k==='colExposure'?'fully':mode==='beam'&&k==='shape'?'rect':mode==='beam'&&k==='hf'?150:mode==='beam'&&k==='bfActual'?1200:mode==='beam'&&k==='fireHours'?0:mode==='beam'&&k==='torque'?0:mode==='ribbed'&&k==='slabWidth'?4:mode==='ribbed'&&k==='fireHours'?0:mode==='ribbed'&&k==='twoWay'?false:mode==='ribbed'&&k==='ly'?5.5:mode==='ribbed'&&k==='nTop'?0:mode==='ribbed'&&k==='dTop'?12:['slab','flat','wall'].includes(mode)&&k==='fireHours'?0:undefined;
  const v=p[k]??fallback;if(Array.isArray(a)?!a.some(c=>c[0]===v):!Number.isFinite(v)||v<a||v>b||(['nBot','nTop','steps'].includes(k)&&!Number.isInteger(v)))throw Error(`راجع قيمة ${l}.`);return [k,v];
 }));
 const {nodes,members,weight}=p;if(!Array.isArray(nodes)||!Array.isArray(members)||nodes.length>30||members.length>80||!Number.isFinite(weight)||weight<20||weight>450)throw Error('بيانات الجسر غير صالحة.');
 const ids=new Set(),coords=new Set(),edges=new Set();
 const n=nodes.map(({id,x,y,deck,support})=>{const point=`${x},${y}`;if(!Number.isSafeInteger(id)||id<0||id>1e6||ids.has(id)||!Number.isFinite(x)||!Number.isFinite(y)||x<0||x>10||y<0||y>4||coords.has(point)||deck!==(y===0)||!['pin','roller','none'].includes(support))throw Error('هناك عقدة غير صالحة.');ids.add(id);coords.add(point);return {id,x,y,deck,support};});
 const m=members.map(({a,b})=>{const pair=[a,b].sort((x,y)=>x-y).join(',');const u=n.find(i=>i.id===a),v=n.find(i=>i.id===b);if(!u||!v||a===b||Math.hypot(u.x-v.x,u.y-v.y)<.1||edges.has(pair))throw Error('هناك وصلة غير صالحة.');edges.add(pair);return {a,b};});return {nodes:n,members:m,weight};
}
export function initPro(beam,lab){
 const mode=()=>$('#mode').value;
 const changeMode=m=>{const e=$('#mode');e.value=m;e.dispatchEvent(new Event('change'));};
 const specs=m=>m==='beam'?beam.spec:m==='bridge'?[]:lab.spec(m);
 const defaults=m=>m==='beam'?beam.defaults():m==='bridge'?bridgeStart():lab.defaults(m);
 const clean=(m,p)=>cleanDesign(m,p,specs(m));
 let data={projects:[],drafts:{},active:null,element:null,mode:'beam'},storage=true,loading=false,problem='';
 try{const raw=JSON.parse(localStorage.getItem(key)||'null');if(raw&&Array.isArray(raw.projects)&&raw.drafts){data=raw;}}catch{storage=false;}
 const resetDraft=()=>load(mode(),selected(mode()));
 const current=()=>data.projects.find(p=>p.id===data.active);
 const elem=()=>current()?.elements.find(e=>e.id===data.element);
 detailContext(()=>elem()?.detail);
 const id=()=>`${Date.now().toString(36)}-${Math.random().toString(36).slice(2,10)}`;
 const notify=s=>{problem=s;$('#projectStatus').textContent=s;};
 const store=()=>{if(storage)try{localStorage.setItem(key,JSON.stringify(data));}catch{storage=false;}if(!storage)notify('تعذّر الحفظ المحلي. صدّر نسخة JSON قبل إغلاق المتصفح.');return storage;};
 const badge=()=>{
  const e=elem(),pr=current();
  $('#proCode').textContent=e?.name||'—';
  $('#proTitle').textContent=group[mode()][0];
  $('#proPath').textContent=[e?pr.name:'مسودة غير مضافة إلى مشروع',storage?(e?'محفوظ محلياً':isNative()?'داخل التطبيق':'داخل هذا المتصفح'):'حفظ الجلسة فقط'].join(' · ');
  const hp=$('#headProject');if(hp)hp.textContent=pr?pr.name:'مسودة مستقلة';
 };
 const parameters=m=>m==='beam'?beam.state().p:m==='bridge'?lab.bridge()?.state().p:lab.state().p;
 const solved=()=>solveLoadPath(current()?.elements??[]);
 const activeSolved=()=>elem()?solved().get(elem().id):null;
 const selected=m=>clone(elem()?.mode===m?(activeSolved()?.p??elem().p):data.drafts[m]??defaults(m));
 const design=()=>activeSolved()??{name:prefixes[mode()]+'1',mode:mode(),p:parameters(mode())??selected(mode())};
 let assessed=null;
 function refreshLock(){
  const z=assessed,ks=z?.derived??[],blocked=!!(z?.incomplete||z?.mode==='pad'&&z.warnings?.length);
  $('#showSection').hidden=mode()==='bridge';$('#pathNotice').hidden=!ks.length&&!z?.incomplete;
  $('#pathNotice').classList.toggle('blocked',blocked);
  $('#pathNotice').textContent=z?.incomplete?`الأحمال غير مكتملة: ${z.incomplete}`:blocked?z.warnings.join(' '):ks.length?`أحمال مرتبطة: ${(z.trace??[]).join(' · ')}`:'';
  document.body.classList.toggle('pathBlocked',blocked);
  for(const t of document.querySelectorAll('#fields [data-number],#labFields [data-number]')){
   const is=ks.includes(t.dataset.number);t.disabled=is;t.title=is?(z.incomplete?'القيمة غير معروفة':'محسوبة من مسار الأحمال'):'';
   if(is&&t.type==='number'){t.value=z.incomplete?'':Number(z.p[t.dataset.number].toFixed(4));t.placeholder=z.incomplete?'؟':'';}
  }
 }
 const obs=new MutationObserver(refreshLock);for(const s of ['#fields','#labFields'])obs.observe($(s),{childList:true});

 function render(){
  const pr=current(), D=$('#projectSelect');D.replaceChildren(...data.projects.map(p=>new Option(p.name,p.id)));if(pr){D.value=pr.id;$('#projectName').value=pr.name;}
  $('#projectWork').hidden=!pr;$('#printProject').disabled=!pr?.elements.length;
  $('#newElementType').value=mode();
  $('#savedElements').innerHTML=pr?.elements.length?pr.elements.map(e=>`<article class="projectElement ${data.element===e.id?'selected':''}"><button class="elOpenBtn" data-open-element="${e.id}"><bdi dir="auto">${safe(e.name)}</bdi><span>${group[e.mode][0]}</span></button><div class="projectElActs"><button type="button" data-print-element="${e.id}" aria-label="مذكرة ${safe(e.name)}" dir="ltr">PDF</button><button type="button" data-dup-element="${e.id}" aria-label="نسخ ${safe(e.name)}">نسخ</button><button type="button" class="elDelBtn" data-del-element="${e.id}" aria-label="حذف ${safe(e.name)}">حذف</button></div></article>`).join(''):emptyState(icon('projects'),'لا توجد عناصر محفوظة بعد','أضف أول عنصر إنشائي بالأسفل أو حمّل «مشروع فيلا تجريبي» ليظهر في جدول BBS ودفتر الكميات.');
  $('#projectStatus').textContent=problem;
 }
 function load(m,p){
  assessed=activeSolved();if(assessed?.mode===m)p=assessed.p;
  loading=true;try{
   changeMode(m);
   if(m==='bridge')lab.bridge()?.load(p);else if(m==='beam')beam.load(p);else lab.load(p);
   data.mode=m;
  }finally{loading=false;}
  badge();refreshLock();store();
 }
 function start(){
  let m=elem()?.mode||data.mode;if(!known(m))m='beam';load(m,selected(m));
 }
 // Bottom Navigation tab switcher using non-modal .tabPane dialogs so #bottomNav stays visible & interactive.
 const tabDialogs={quantities:'masterDialog',supervision:'supDialog',tools:'toolboxDialog',project:'projectDialog'};
 const closeAllTabs=()=>{for(const id of Object.values(tabDialogs)){const d=document.getElementById(id);if(d?.classList.contains('tabPane')){d.classList.remove('tabPane');if(d.open)d.close();}}};
 function syncBottomNav(){
  const open=Object.entries(tabDialogs).find(([,id])=>document.getElementById(id)?.classList.contains('tabPane')&&document.getElementById(id)?.open)?.[0]??'design';
  for(const b of document.querySelectorAll('#bottomNav [data-nav]')){
   const on=b.dataset.nav===open;b.classList.toggle('on',on);b.setAttribute('aria-current',on?'page':'false');
  }
  document.body.dataset.tab=open;
  document.dispatchEvent(new CustomEvent('navsync',{detail:open}));
 }
 function openTab(nav){
  closeAllTabs();
  if(nav==='design'){syncBottomNav();return;}
  if((nav==='quantities'||nav==='supervision')&&!current()){
   render();const pd=$('#projectDialog');pd.classList.add('tabPane');if(!pd.open)pd.show();
   notify(nav==='quantities'?'أنشئ أو استورد مشروعاً أولاً لحساب الكميات.':'أنشئ أو استورد مشروعاً أولاً لحفظ سجل الإشراف.');
   toast('أنشئ أو استورد مشروعاً أولاً','warn');
   syncBottomNav();return;
  }
  if(nav==='project'){render();const d=$('#projectDialog');d.classList.add('tabPane');if(!d.open)d.show();syncBottomNav();return;}
  const trigger={quantities:'#openMaster',supervision:'#showSupervision',tools:'#showToolbox'}[nav];
  const target=document.getElementById(tabDialogs[nav]);
  if(target&&trigger){
   $(trigger)?.click();
   // Convert to non-modal tab pane if it was opened modally by the legacy button handler.
   if(target.open){target.close();}
   if(document.getElementById('projectDialog')?.open&&nav!=='project')return syncBottomNav();
   target.classList.add('tabPane');target.show();
  }
  syncBottomNav();
 }
 $('#bottomNav')?.addEventListener('click',e=>{const b=e.target.closest('[data-nav]');if(b)openTab(b.dataset.nav);});
 document.addEventListener('click',e=>{
  const b=e.target.closest('[data-shortcut]');if(!b)return;
  const s=b.dataset.shortcut;
  if(s==='verify')$('#openVerification')?.click();
  else if(s==='settings')$('#showSettings')?.click();
  else if(s==='theme')$('#themeToggle')?.click();
  else if(s==='section')$('#showSection')?.click();
  else if(s==='bbs'){if(!current()){openTab('project');toast('أنشئ أو استورد مشروعاً أولاً','warn');return;}$('#projectQuant')?.click();}
  else if(s==='path'){if(!current()){openTab('project');toast('أنشئ أو استورد مشروعاً أولاً','warn');return;}$('#projectPath')?.click();}
 });
 for(const id of Object.values(tabDialogs)){
  document.getElementById(id)?.addEventListener('close',e=>{if(e.target.open)return;e.target.classList.remove('tabPane');syncBottomNav();});
 }
 $('#headPdf')?.addEventListener('click',()=>$('#printElement')?.click());
 $('#fold').onclick=()=>{const collapsed=document.body.classList.toggle('panels-hidden');const span=$('#fold').lastChild;if(span)span.textContent=collapsed?'إظهار الأدوات':'طيّ الأدوات';$('#fold').setAttribute('aria-expanded',String(!collapsed));};
 // Intercept user changes before the existing renderer listener, suppress its transient state event.
 $('#mode').addEventListener('change',e=>{if(loading)return;e.stopImmediatePropagation();const m=mode();data.element=null;load(m,selected(m));},true);
 document.addEventListener('designchange',({detail:{mode:m,p}})=>{
  if(loading||mode()!==m)return;const e=elem();
  if(e&&e.mode===m){
   const locked=assessed?.derived??[];
   e.p={...e.p,...Object.fromEntries(Object.entries(clone(p)).filter(([k])=>!locked.includes(k)))};
   assessed=activeSolved();const fix=Object.fromEntries((assessed?.derived??[]).filter(k=>p[k]!==assessed.p[k]).map(k=>[k,assessed.p[k]]));
   if(Object.keys(fix).length&&!assessed.incomplete){loading=true;try{(m==='beam'?beam:lab).adopt(fix);}finally{loading=false;}}
  }else{data.drafts[m]=clone(p);assessed=null;}
  store();badge();refreshLock();
 });
 for(const b of document.querySelectorAll('[data-close]'))b.onclick=()=>{$('#'+b.dataset.close).close();syncBottomNav();};
 $('#newElementType').replaceChildren(...Object.entries(group).map(([m,a])=>new Option(a[0],m)));
 $('#showProjects').onclick=()=>{render();if(!$('#projectDialog').open)$('#projectDialog').showModal();};
 $('#newProject').onsubmit=e=>{e.preventDefault();const t=$('#newProjectName');if(!validText(t.value,100))return notify('اكتب اسم المشروع.');const pr={id:id(),name:t.value.trim(),elements:[]};data.projects.push(pr);data.active=pr.id;data.element=null;t.value='';notify('تم إنشاء المشروع.');toast(`تم إنشاء المشروع: ${pr.name}`,'good');resetDraft();render();};
 $('#projectSelect').onchange=e=>{data.active=e.target.value;data.element=null;notify('');resetDraft();render();toast(`المشروع النشط: ${current()?.name??''}`);};
 $('#renameProject').onsubmit=e=>{e.preventDefault();const pr=current(), name=$('#projectName').value.trim();if(!pr||!validText(name,100))return notify('اكتب اسم المشروع.');pr.name=name;notify('تغيّر اسم المشروع.');toast('تم تعديل اسم المشروع','good');store();badge();render();};
 $('#newElement').onsubmit=e=>{e.preventDefault();const pr=current(),m=$('#newElementType').value,t=$('#newElementName');if(!pr||!known(m))return;
  let i=1;const exist=n=>pr.elements.some(x=>x.name.toLowerCase()===n.toLowerCase());while(exist(prefixes[m]+i))i++;
  const name=t.value.trim()||prefixes[m]+i;if(exist(name))return notify('هذا الرمز مستخدم في المشروع.');
  if(pr.elements.length>=100)return notify('الحد 100 عنصر لكل مشروع.');
  let p;try{p=clean(m,m===mode()?(parameters(m)??selected(m)):selected(m));}catch(err){toast(err.message,'bad');return notify(err.message);}
  pr.elements.push({id:id(),name,mode:m,p});data.element=pr.elements.at(-1).id;t.value='';notify('أضيف العنصر. التعديلات تحفظ تلقائياً.');toast(`أضيف العنصر ${name}`,'good');load(m,p);render();};
 $('#savedElements').onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  const pr=current();if(!pr)return;
  const targetId=b.dataset.openElement||b.dataset.printElement||b.dataset.dupElement||b.dataset.delElement;
  const el=pr.elements.find(x=>x.id===targetId);if(!el)return;
  if(b.dataset.printElement){memo(pr.name,[solved().get(el.id)??el]);return;}
  if(b.dataset.dupElement){
   if(pr.elements.length>=100)return notify('الحد 100 عنصر لكل مشروع.');
   let i=2,base=el.name.replace(/\s*\(\d+\)$/,'');
   while(pr.elements.some(x=>x.name.toLowerCase()===`${base} (${i})`.toLowerCase()))i++;
   const copyName=`${base} (${i})`.slice(0,40);
   const copy={id:id(),name:copyName,mode:el.mode,p:clone(el.p),...(el.detail?{detail:clone(el.detail)}:{}),...(el.floors?{floors:el.floors}:{})};
   pr.elements.push(copy);data.element=copy.id;store();render();toast(`تم نسخ العنصر باسم ${copyName}`,'good');return;
  }
  if(b.dataset.delElement){
   if(typeof window.confirm==='function'&&!window.confirm(`هل تريد حذف العنصر "${el.name}"؟`))return;
   pr.elements=pr.elements.filter(x=>x.id!==el.id).map(x=>x.links?.some(l=>l.from===el.id)?{...x,links:x.links.filter(l=>l.from!==el.id)}:x);
   if(data.element===el.id)data.element=null;
   store();render();toast(`حُذف العنصر ${el.name}`);return;
  }
  data.element=el.id;load(el.mode,el.p);$('#projectDialog').close();syncBottomNav();
 };
 $('#sampleVillaBtn')?.addEventListener('click',()=>{
  const baseName='فيلا تجريبية متكاملة';
  let name=baseName,k=2;
  while(data.projects.some(p=>p.name===name)){name=`${baseName} (${k++})`;}
  const s1Id=id(),rs1Id=id(),b1Id=id(),c1Id=id(),f1Id=id();
  const pr={
   id:id(),name,
   elements:[
    {id:s1Id,name:'S1',mode:'slab',p:clean('slab',{...defaults('slab'),lx:4.5,ly:5.5,h:180,cover:25,fcu:30,fy:460,dx:12,sx:150,dy:12,sy:175,gk:2,qk:3,x1:false,x2:true,y1:true,y2:false,rest:true,tor:10,ts:150,fireHours:1})},
    {id:rs1Id,name:'RS1',mode:'ribbed',p:clean('ribbed',{...defaults('ribbed'),twoWay:false,L:5.0,ly:5.5,slabWidth:4.5,support:'contEnd',bw:150,hr:200,hf:60,clearDist:400,wallThick:20,useBlockShear:true,blockWeight:1.8,nBot:2,dBot:16,nTop:2,dTop:16,linkDia:8,sv:175,meshDia:6,meshSp:200,cover:25,fcu:35,fy:460,fyv:250,gk:2,qk:3,exposure:'mild',fireHours:1})},
    {id:b1Id,name:'B1',mode:'beam',p:clean('beam',{...defaults('beam'),shape:'T',b:300,h:600,hf:150,bfActual:1200,fireHours:1,torque:0,cover:30,fcu:35,fy:460,fyv:250,L:6.0,support:'simple',gk:5,qk:0,selfWeight:true,nBot:5,dBot:25,nTop:2,dTop:16,layerMode:'auto',linkDia:10,sv:150,legs:2,exposure:'mild'}),links:[{from:s1Id,width:2.0,coverage:1},{from:rs1Id,width:1.5,coverage:1}]},
    {id:c1Id,name:'C1',mode:'column',p:clean('column',{...defaults('column'),b:350,h:350,lo:3.0,braced:true,top:2,bottom:1,cover:35,fcu:35,fy:460,n:8,dia:20,link:8,sp:175,N:900,M:0,biax:false,My:0,fireHours:1.5,colExposure:'fully'}),floors:2,links:[{from:b1Id,end:'left',ecc:0}]},
    {id:f1Id,name:'F1',mode:'pad',p:clean('pad',{...defaults('pad'),L:2.75,B:2.75,h:500,cx:350,cy:350,qa:200,blind:true,cover:50,fcu:35,fy:460,dx:16,sx:125,dy:16,sy:125,gk:600,qk:200}),links:[{from:c1Id}]},
   ],
  };
  data.projects.push(pr);data.active=pr.id;data.element=b1Id;
  store();load('beam',solved().get(b1Id)?.p??pr.elements[2].p);render();
  notify('تم إنشاء مشروع الفيلا التجريبية المتكامل (S1 + RS1 + B1-T + C1 + F1) بمسار أحمال مرتبط!');
  toast('تم إنشاء المشروع التجريبي المتكامل','good');
 });
 $('#exportProject').onclick=()=>{const pr=current();if(!pr)return;const payload={format:'structura-project',version:5,name:pr.name,supervision:cleanSupervision(pr.supervision),quantities:cleanQuantities(pr.quantities),elements:pr.elements.map(({name,mode,p,detail,links,floors,service})=>({name,mode,p:clean(mode,p),detail,links:links?.map(({from,...l})=>({...l,from:pr.elements.findIndex(e=>e.id===from)})),floors,service}))};saveFile(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}),(pr.name.replace(/[\\/:*?"<>|]/g,'_')||'structura-project')+'.json');toast('تم تجهيز نسخة المشروع v5 (.json)','good');};
 $('#importProject').onclick=()=>$('#importFile').click();
 $('#importFile').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{
  if(f.size>8e6)throw Error('اختر ملف مشروع أقل من 8 MB.');const x=JSON.parse(await f.text());
  if(x?.format!=='structura-project'||![1,2,3,4,5].includes(x.version)||!validText(x.name,100)||!Array.isArray(x.elements)||x.elements.length>100)throw Error('الملف ليس نسخة مشروع Structura مدعومة.');
  const taken=new Set();const elements=x.elements.map(el=>{if(!el||!known(el.mode)||!validText(el.name,40)||taken.has(el.name.trim().toLowerCase()))throw Error('راجع نوع العنصر ورمزه في الملف.');taken.add(el.name.trim().toLowerCase());return {id:id(),name:el.name.trim(),mode:el.mode,p:clean(el.mode,el.mode==='column'?{biax:false,My:0,fireHours:0,colExposure:'fully',...el.p}:el.p)};});
  if(x.version>=2)for(const [i,v] of x.elements.entries()){
   const e=elements[i];if(v.detail)e.detail=cleanDetail(v.detail);
   if(v.floors!==undefined){if(!Number.isInteger(v.floors)||v.floors<1||v.floors>30||e.mode!=='column')throw Error('عدد أدوار غير صالح.');e.floors=v.floors;}
   if(v.service!==undefined){if(e.mode!=='column'||![v.service?.g,v.service?.q].every(x=>Number.isFinite(x)&&x>=0&&x<=1e5))throw Error('حمل عمود غير صالح.');e.service={g:v.service.g,q:v.service.q};}
   if(v.links!==undefined){if(!Array.isArray(v.links)||v.links.length>50)throw Error('روابط غير صالحة.');e.links=v.links.map(l=>{if(!Number.isInteger(l.from)||!allowedSources[e.mode]?.includes(elements[l.from]?.mode))throw Error('مرجع رابط غير صالح.');return Object.fromEntries([['from',elements[l.from].id],...['width','coverage','area','ecc','end','sign'].filter(k=>typeof l[k]==='number'&&Number.isFinite(l[k])||k==='end'&&['left','right'].includes(l[k])).map(k=>[k,l[k]])]);});}
  }
  let name=x.name.trim(), k=2;while(data.projects.some(p=>p.name===name)){const suffix=` (${k++})`;name=x.name.trim().slice(0,100-suffix.length)+suffix;}
  const pr={id:id(),name,elements,quantities:cleanQuantities(x.version>=3?x.quantities:undefined),supervision:x.version>=4?cleanSupervision(x.supervision):undefined};data.projects.push(pr);data.active=pr.id;data.element=null;notify('استُوردت نسخة مستقلة. لم يتغير أي مشروع سابق.');toast(`استُورد المشروع: ${name}`,'good');resetDraft();render();
 }catch(err){const msg=err instanceof SyntaxError?'لم يُقرأ الملف. اختر نسخة JSON صحيحة.':err instanceof TypeError?'بيانات الملف غير صالحة.':err.message;notify(msg);toast(msg,'bad');}};
 const memo=(project,els)=>{try{createMemo(project,els,specs);}catch(e){notify('تعذّر إعداد المذكرة. راجع بيانات العنصر.');toast('تعذّر إعداد المذكرة','bad');if(!$('#projectDialog').open){render();$('#projectDialog').showModal();}}};
 $('#printProject').onclick=()=>{const pr=current();if(pr?.elements.length)memo(pr.name,[...solved().values()].sort((a,b)=>pr.elements.findIndex(x=>x.id===a.id)-pr.elements.findIndex(x=>x.id===b.id)));};
 $('#printElement').onclick=()=>{const e=elem();memo(e?current().name:'مسودة مستقلة',[design()]);};
 $('#printMemo').onclick=()=>printDocument(current()?.name??'BS8110 Pro');
 initProExtras({project:current,active:elem,design,solved,update(id,next){const e=current()?.elements.find(a=>a.id===id);if(e){Object.assign(e,next);store();if(elem()?.id===id)load(e.mode,selected(e.mode));}}});
 initQuantities({project:current,solved,update(q){const pr=current();if(pr){const previous=pr.quantities;pr.quantities=q;if(!store()){pr.quantities=previous;throw Error('تعذّر الحفظ المحلي. لم يتغير الدفتر.');}}}});
 initSupervision({project:current,update(s){const pr=current();if(pr){const previous=pr.supervision;pr.supervision=s;if(!store()){pr.supervision=previous;throw Error('تعذّر الحفظ المحلي. لم يتغير سجل الفحص.');}}}});
 // Saved progress of the removed game is deleted; engineering projects are kept.
 try{for(const k of Object.keys(localStorage))if(k.startsWith('.structura.campaign'))localStorage.removeItem(k);}catch{}
 start();
 syncBottomNav();
 initNative();
}
