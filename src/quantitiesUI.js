import {brandHeader,brandFooter,readBrand,localDate} from './branding.js';
import {gsap} from 'gsap';
import {safe as h} from './escape.js';
import {icon} from './icons.js';
import {toast,emptyState} from './ux.js';
import {saveFile,printDocument} from './native.js';
import {cleanQuantities,defaultItem,kinds,groupNames,grades,mixDefaults,foundationOptions,calculateItem,masterQuantities,quantitiesCSV,displayQty,masonry} from './quantitiesEngine.js';
const $=s=>document.querySelector(s), units=v=>`<bdi dir="ltr">${h(v)}</bdi>`, text=v=>`<bdi dir="auto">${h(v)}</bdi>`;
const option=(k,t,s)=>`<option value="${h(k)}" ${String(s)===String(k)?'selected':''}>${h(t)}</option>`;
const number=(name,label,v,{min=0,max=1e6,integer=false}={})=>`<label>${h(label)}<input name="${name}" type="number" value="${h(v)}" min="${min}" max="${max}" step="${integer?'1':'any'}" dir="ltr" required></label>`;
const alternatives={mortar:'مونة ورمل دفان',glue:'غراء بلاط'};
const field=(key,s,v)=>s.options?`<label>${h(s.label)}<select name="${key}">${s.options.map(o=>option(o,alternatives[o]??o,v)).join('')}</select></label>`:number(key,s.label,v,s);
const chunks=(a,n)=>Array.from({length:Math.ceil(a.length/n)},(_,i)=>a.slice(i*n,i*n+n));
const qty=x=>units(x>0&&x<.001?displayQty(x):Number(x.toFixed(3)).toString());
const table=(rows)=>`<table class="mqt"><thead><tr><th>الكمية</th><th>الوحدة</th><th>صافي</th><th>للتوريد</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${text(r.label)}</td><td>${units(r.unit)}</td><td>${qty(r.net)}</td><td>${qty(r.gross)}</td></tr>`).join('')}</tbody></table>`;
const summaryCaption='حصر هندسي أولي. الصافي قبل الهالك؛ التوريد بعد الهالك والتقريب للأعلى للعبوات والقطع. هالك الردم لا يزيد حجم الحفر.';
const scope='خلطات الخرسانة تقديرية وليست تصميم خلطة أو ضمان رتبة. لا يحسب الحصر تقاطعات العناصر أو الحفر المتداخل. راجع بيانات المنتج والقياسات والكميات في الموقع.';
const note=(s)=>`<p class="mqNote">${h(s)}</p>`;
const icons={master:'ledger',structure:'beam',earth:'pad',masonry:'blocks',finishes:'finish',insulation:'layers'};
const presets={'200':[400,200,200],'150':[400,200,150],'100':[400,200,100],brick:[240,115,70]};
function printPages(q){
 const brand=readBrand(),date=localDate();
 const summaries=chunks(q.summary,17).map(a=>({title:'إجماليات المشروع',rows:a}));
 const entries=q.records.flatMap(a=>chunks(a.rows,17).map(rows=>({title:`${groupNames[a.group]} / ${a.name}`,info:[a.location,`هالك البند ${a.waste}%`].filter(Boolean).join(' · '),rows})));
 const blocks=[...summaries,...entries,...chunks(q.warnings,7).map(warnings=>({title:'تنبيهات الحصر',warnings}))];
 // Pack compact groups into pages; each table stays on one page and all pages get a project header.
 const pages=[];let page=[],size=0;
 for(const b of blocks){const w=b.rows?b.rows.length+5:5+b.warnings.length*3;if(size+w>26&&page.length){pages.push(page);page=[];size=0;}page.push(b);size+=w;}
 if(page.length||!pages.length)pages.push(page);
 return pages.map((a,i)=>`<article class="memoPaper mqPrint" dir="rtl"><header><small>مختبر المنشآت · BS8110 Pro</small><h2>دفتر الكميات الموحّد</h2><p>${text(q.name)} · ${units(date)}</p>${brandHeader(brand)}</header><div>${a.map(b=>`<section><h3>${text(b.title)}</h3>${b.info?note(b.info):''}${b.rows?table(b.rows):`<ul>${b.warnings.map(s=>`<li>${h(s)}</li>`).join('')}</ul>`}</section>`).join('')||note('لا توجد كميات محفوظة.')}</div><footer><p>${h(i===0?summaryCaption+' '+scope:summaryCaption)}</p>${brandFooter(brand)} <bdi dir="ltr">${i+1} / ${pages.length}</bdi></footer></article>`).join('');
}
export function initQuantities(api){
 const dlg=$('#masterDialog'),nav=$('#masterNav'),editor=$('#masterEditor'),result=$('#masterResult'),form=$('#masterForm'),status=$('#masterStatus'),preview=$('#masterPreview');
 let tab='master',editId='',draft=null,context,model,config,serial=0;
 const notify=x=>{status.textContent=x;};
 const saved=()=>api.project();
 function refresh(){
  const pr=saved(),els=[...api.solved().values()];config=cleanQuantities(pr.quantities);model=masterQuantities(pr,els);
  context={foundations:foundationOptions(els),walls:new Map(),blindingMix:config.mixes[15]??mixDefaults(15)};
  for(const x of config.items)if(x.kind==='masonry')try{context.walls.set(x.id,masonry(x.p,x.openings).face);}catch{}
  $('#masterName').textContent=pr.name;
 }
 function save(next){const q=cleanQuantities(next);masterQuantities({...saved(),quantities:q},[...api.solved().values()]);api.update(q);refresh();}
 function tabs(){nav.innerHTML=Object.entries({master:'الدفتر الموحّد',...groupNames}).map(([k,v])=>`<button type="button" data-mqt="${k}" aria-pressed="${k===tab}" class="${k===tab?'on':''}">${icon(icons[k])}${h(v)}</button>`).join('');}
 function counters(){
  const a=model.summary;const v=(k,part='gross')=>a.find(r=>r.key===k)?.[part]??0;
  const groups=[['خرسانة للتوريد','m³',a.filter(r=>/^C\d+$/.test(r.key)).reduce((s,r)=>s+r.gross,0)],['حديد للتوريد','t',a.filter(r=>r.key.startsWith('steel-t-')).reduce((s,r)=>s+r.gross,0)],['مساحة الشدّة الصافية','m²',v('form','net')]];
  const id=++serial;
  requestAnimationFrame(()=>{if(id!==serial||matchMedia('(prefers-reduced-motion: reduce)').matches)return;for(const el of result.querySelectorAll('[data-mqcount]')){const x={v:0},end=+el.dataset.mqcount;gsap.to(x,{v:end,duration:.45,ease:'power2.out',onUpdate:()=>{if(el.isConnected)el.textContent=x.v.toFixed(2);},onComplete:()=>{el.textContent=end.toFixed(2);}});}});
  return `<div class="mqCounters">${groups.map(([l,u,n])=>`<div><small>${l}</small><p dir="ltr" aria-label="${h(n.toFixed(2)+' '+u)}"><strong data-mqcount="${n}" aria-hidden="true">${n.toFixed(2)}</strong> <span aria-hidden="true">${u}</span></p></div>`).join('')}</div>`;
 }
 const showRows=(rows)=>`<div class="mqScroll">${table(rows)}</div>`;
 function renderResult(){
  if(tab==='master'){
   result.innerHTML=counters()+note(summaryCaption)+(model.summary.length?showRows(model.summary):emptyState(icon('ledger'),'لا توجد كميات محسوبة بعد','أضف عناصر إنشائية إلى المشروع أو بنداً يدوياً من الأقسام أعلاه ليبدأ الحصر.'))+Object.entries(groupNames).map(([k,label])=>{const rows=model.records.filter(a=>a.group===k);return rows.length?`<details><summary>${label} (${rows.length})</summary>${rows.map(r=>`<h4>${text(r.name)} ${text(r.location)}</h4>${showRows(r.rows)}`).join('')}</details>`:'';}).join('')+note(scope)+(model.warnings.length?`<details><summary>تنبيهات (${model.warnings.length})</summary><ul>${model.warnings.map(w=>`<li>${h(w)}</li>`).join('')}</ul></details>`:'');return;
  }
  if(draft){try{const a=calculateItem(draft,context);result.innerHTML='<h3>معاينة الكميات</h3>'+showRows(a.rows);}catch(e){result.innerHTML=note(e.message);}return;}
  const rows=model.records.filter(x=>x.group===tab);result.innerHTML=rows.length?rows.map(a=>`<details><summary>${text(a.name)} ${text(a.location)}</summary>${showRows(a.rows)}</details>`).join(''):emptyState(icon(icons[tab]||'ledger'),'لا توجد بنود في هذا القسم بعد','اضغط «+ بند» لإضافة بند جديد وحساب كمياته تلقائياً.');
 }
 function edit(x){draft=x;editId=x?.id??'';renderEditor();renderResult();}
 function renderEditor(){
  editor.hidden=tab==='master';form.hidden=!draft||tab==='master';
  if(tab==='master')return;
  const choices=Object.entries(kinds).filter(([,s])=>s.group===tab);
  const list=config.items.filter(x=>kinds[x.kind].group===tab);
  $('#masterList').innerHTML=list.map(x=>`<button type="button" data-mqedit="${h(x.id)}" aria-pressed="${x.id===editId}">${text(x.name)} <small>${text(x.location)}</small></button>`).join('');
  $('#masterNewKind').innerHTML=choices.map(([k,v])=>option(k,v.label,draft?.kind)).join('');
  if(!draft)return;
  const {kind,p}=draft;
  const isSurface=['plaster','paint'].includes(kind), sourceOptions=kind==='earth'?[...context.foundations].map(([k,v])=>[k,`${k} (${v.L} × ${v.B} m)`]):isSurface?config.items.filter(x=>x.kind==='masonry').map(x=>[x.id,`${x.name} ${x.location}`]):[];
  if(draft.source&&!sourceOptions.some(([k])=>k===draft.source))sourceOptions.push([draft.source,'مرجع غير متاح']);
  const sourceControl=kind==='earth'||isSurface?`<label>المصدر<select name="source">${option('','إدخال يدوي',draft.source)}${sourceOptions.map(([k,t])=>option(k,t,draft.source)).join('')}</select></label>`:'';
  const extras=kind==='masonry'?`<label>مقاس شائع<select id="mqPreset">${option('','مخصص',null)}${Object.keys(presets).map(k=>option(k,k==='brick'?'طوب أحمر (عدّل المقاس الفعلي)':`بلوك 40×20×${+k/10} cm`,null)).join('')}</select></label>`:'';
  const visible=k=>!(kind==='earth'&&draft.source&&['L','B','H','count'].includes(k)||isSurface&&(draft.source?k==='area':k==='faces')||kind==='tile'&&(p.method==='glue'?['thick','sand','fill'].includes(k):['glue','bag'].includes(k)));
  const fields=Object.entries(kinds[kind].fields).filter(([k])=>visible(k)).map(([k,s])=>field(k,s,p[k])).join('');
  const openings=kind==='masonry'?`<div class="mqOpening"><h4>فتحات الأبواب والشبابيك</h4>${draft.openings.map((o,i)=>`<div class="mqFields">${number('ol'+i,'العرض m',o.L,{min:.001})}${number('oh'+i,'الارتفاع m',o.H,{min:.001})}${number('on'+i,'العدد',o.count,{min:1,integer:true})}<button type="button" data-mqremove="${i}">حذف الفتحة ${i+1}</button></div>`).join('')}<button type="button" id="mqAddOpening">+ فتحة</button></div>`:'';
  $('#masterFields').innerHTML=`<h3>${h(kinds[kind].label)}</h3><div class="mqFields"><label>اسم البند<input name="name" maxlength="100" value="${h(draft.name)}" required></label><label>الدور / الغرفة<input name="location" maxlength="100" value="${h(draft.location)}"></label>${number('waste','الهالك %',draft.waste,{max:100})}${sourceControl}${extras}${fields}</div>${openings}`;
  $('#mqPreset')?.addEventListener('change',e=>{if(!e.target.value)return;const [l,y,b]=presets[e.target.value];form.elements.blockL.value=l;form.elements.blockH.value=y;form.elements.blockB.value=b;commit(true);});
  $('#masterDelete').hidden=!config.items.some(x=>x.id===draft.id);
  $('#mqAddOpening')?.addEventListener('click',()=>{draft=readDraft();if(draft.openings.length>=40)return notify('الحد 40 فتحة.');draft.openings.push({L:1,H:2,count:1});renderEditor();renderResult();});
 }
 function readDraft(){
  const x={...draft,p:{...draft.p},openings:draft.openings.map(o=>({...o}))},e=form.elements;
  if(e.name)x.name=e.name.value;if(e.location)x.location=e.location.value;if(e.waste)x.waste=e.waste.valueAsNumber;if(e.source)x.source=e.source.value;
  for(const [k,s] of Object.entries(kinds[x.kind].fields))if(e[k])x.p[k]=s.options?(typeof s.d==='number'?+e[k].value:e[k].value):e[k].valueAsNumber;
  for(const [i,o] of x.openings.entries())for(const [k,s] of [['L','ol'],['H','oh'],['count','on']])if(e[s+i])o[k]=e[s+i].valueAsNumber;
  if(x.kind==='concrete'&&x.p.grade!==draft.p.grade)Object.assign(x.p,mixDefaults(x.p.grade));
  return x;
 }
 function commit(rerender=false){
  if(!draft||!form.checkValidity())return false;
  const x=readDraft();try{
   calculateItem(x,context);
   const i=config.items.findIndex(y=>y.id===x.id),next=[...config.items];if(i<0)next.push(x);else next[i]=x;
   if(x.kind==='earth'&&x.source&&next.some(y=>y.id!==x.id&&y.kind==='earth'&&y.source===x.source))throw Error('القاعدة مرتبطة بالفعل ببند حفر آخر.');
   save({...config,items:next});draft=config.items.find(y=>y.id===x.id);editId=x.id;notify('حُفظ البند في المشروع.');toast('حُفظ البند في دفتر الكميات','good');
   if(rerender||i<0)renderEditor();renderResult();return true;
  }catch(e){notify(e.message);toast(e.message,'bad');return false;}
 }
 $('#masterAdd').onclick=()=>{const k=$('#masterNewKind').value,x=defaultItem(k,globalThis.crypto?.randomUUID?.()??Date.now().toString(36));if(k==='concrete')Object.assign(x.p,mixDefaults(x.p.grade));edit(x);notify('بند جديد. راجع المدخلات ثم احفظه.');};
 $('#masterList').onclick=e=>{const b=e.target.closest('[data-mqedit]');if(b){edit(config.items.find(x=>x.id===b.dataset.mqedit));notify('التغييرات الصالحة تُحفظ عند مغادرة الحقل.');}};
 form.onsubmit=e=>{e.preventDefault();commit(true);};
 form.onchange=e=>{if(e.target.id==='mqPreset')return;const k=e.target.name,render=['source','method','grade'].includes(k);if(config.items.some(x=>x.id===editId)){if(commit(render))return;}if(form.checkValidity()){draft=readDraft();if(render)renderEditor();renderResult();}};
 form.onclick=e=>{const b=e.target.closest('[data-mqremove]');if(!b)return;draft=readDraft();draft.openings.splice(+b.dataset.mqremove,1);renderEditor();if(config.items.some(x=>x.id===editId))commit();else renderResult();};
 $('#masterDelete').onclick=()=>{if(!draft||!confirm('حذف هذا البند من المشروع؟'))return;save({...config,items:config.items.filter(x=>x.id!==editId)});edit(null);notify('حُذف البند.');toast('حُذف البند');};
 const settings=$('#masterSettings');
 function settingsForm(){
  const g=+$('#masterGrade').value,w=config.waste;
  $('#masterMixFields').innerHTML=Object.entries(kinds.concrete.fields).filter(([k])=>!['grade','volume'].includes(k)).map(([k,s])=>field(k,s,(config.mixes[g]??mixDefaults(g))[k])).join('')+number('gradeWaste','هالك خرسانة الرتبة %',w['C'+g]??0,{max:100})+number('steelWaste','هالك الحديد %',w.steel??0,{max:100})+number('formWaste','هالك الشدّة %',w.form??0,{max:100});
 }
 $('#masterGrade').innerHTML=grades.map(g=>option(g,'C'+g,30)).join('');
 $('#masterGrade').onchange=settingsForm;
 settings.onsubmit=e=>{e.preventDefault();const g=+$('#masterGrade').value,f=settings.elements,m=Object.fromEntries(Object.keys(mixDefaults(g)).map(k=>[k,f[k].valueAsNumber]));try{save({...config,mixes:{...config.mixes,[g]:m},waste:{...config.waste,['C'+g]:f.gradeWaste.valueAsNumber,steel:f.steelWaste.valueAsNumber,form:f.formWaste.valueAsNumber}});notify('حُفظت إعدادات الكميات.');toast('حُفظت إعدادات الخلطة والهالك','good');renderResult();}catch(x){notify(x.message);toast(x.message,'bad');}};
 function render(){tabs();settings.hidden=tab!=='structure';if(!settings.hidden)settingsForm();renderEditor();renderResult();}
 nav.onclick=e=>{const b=e.target.closest('[data-mqt]');if(!b||tab===b.dataset.mqt)return;tab=b.dataset.mqt;draft=null;editId='';notify('');render();};
 for(const id of ['openMaster','showQuantCalc'])$('#'+id).onclick=()=>{
  if(!saved()){ $('#showProjects').click(); $('#projectStatus').textContent='أنشئ أو استورد مشروعاً أولاً لحفظ الكميات.';return; }
  try{refresh();tab=id==='openMaster'?'master':'structure';editId='';draft=null;notify('');render();dlg.showModal();}catch(e){$('#projectStatus').textContent=e.message;$('#showProjects').click();}
 };
 $('#masterCSV').onclick=()=>{saveFile(new Blob([quantitiesCSV(model)],{type:'text/csv;charset=utf-8'}),model.name.replace(/[\\/:*?"<>|]/g,'_')+'-quantities.csv');toast('تم تجهيز دفتر الكميات CSV','good');};
 $('#masterPDF').onclick=()=>{const html=printPages(model);$('#masterPages').innerHTML=html;$('#printRoot').innerHTML=html;preview.showModal();};
 preview.addEventListener('close',()=>{$('#printRoot').replaceChildren();});
 $('#masterPrint').onclick=async()=>{await document.fonts?.ready;printDocument(model.name+' - Quantities');};
}
