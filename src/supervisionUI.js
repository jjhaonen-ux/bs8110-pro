import {brandHeader,brandFooter,readBrand} from './branding.js';
import {gsap} from 'gsap';
import {safe as h} from './escape.js';
import {icon} from './icons.js';
import {toast} from './ux.js';
import {saveFile,printDocument} from './native.js';
import {stages,stageKeys,states,makeZone,cleanSupervision,progressSummary,metrics,scopedRows,openSnags,updateInspection,handoverData,inspectionCSV} from './supervisionEngine.js';
const $=x=>document.querySelector(x),opt=(v,t=v)=>`<option value="${h(v)}">${h(t)}</option>`,bdi=(x,dir='auto')=>`<bdi dir="${dir}">${h(x)}</bdi>`,num=x=>bdi(x,'ltr');
const pct=m=>`${m.pct.toFixed(1)}%`, note='هذه قائمة فحص ميدانية مساعدة. قارن التنفيذ باللوحات والمواصفات المعتمدة. نسبة الإنجاز تخص بنود القوائم المفعّلة وليست نسبة تقدم الأعمال الفعلية.';
const dateToday=()=>{const t=new Date();return [t.getFullYear(),t.getMonth()+1,t.getDate()].map(v=>String(v).padStart(2,'0')).join('-');};
const uid=()=>globalThis.crypto?.randomUUID?.()??Math.random().toString(36).slice(2)+Date.now().toString(36);
const badge=s=>`<span class="supState s${s}">${num(s)} ${h(states[s])}</span>`;
const nums=m=>`<div class="supStats"><span>مطابق <b>${num(m.PASS)}</b></span><span>غير مطابق <b>${num(m.FAIL)}</b></span><span>تعديل <b>${num(m.REWORK)}</b></span><span>لم يُفحص <b>${num(m.PENDING)}</b></span></div>`;
const progress=(m,label,animate=false)=>`<div class="supProgress"><div><strong>${h(label)}</strong><b dir="ltr"${animate?` data-sup-count="${m.pct}"`:''}>${m.total?pct(m):'—'}</b></div><progress max="100" value="${m.pct}" aria-label="${h(label)}"></progress><small>${num(m.PASS)} من ${num(m.total)} · ملاحظات مفتوحة ${num(m.open)}</small></div>`;
const reportTable=rows=>`<table class="supTable"><thead><tr><th>المنطقة / المرحلة</th><th>بند الفحص</th><th>الحالة</th><th>ملاحظات ميدانية</th><th>الفاحص / التحديث</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${bdi(r.zone)}<br>${bdi(r.stage)}</td><td>${bdi(r.title)}</td><td>${badge(r.state)}</td><td>${bdi(r.notes||'—')}</td><td>${bdi(r.inspector||'—')}<br>${num(r.date||'—')}</td></tr>`).join('')}</tbody></table>`;
const reportWeight=r=>Math.max(2,Math.ceil(r.title.length/28),Math.ceil(r.notes.length/30),Math.ceil(r.inspector.length/17)+1)+1;
function chunks(rows,capacity){const c=[];let a=[],w=0;for(const row of rows){const n=reportWeight(row);if(a.length&&n+w>capacity){c.push(a);a=[];w=0;}a.push(row);w+=n;}if(a.length)c.push(a);return c;}
export function reportPages(r){
 const {metrics:m}=r,brand=readBrand();
 const a=[{title:'بيانات المحضر وملخص الفحص',html:`<dl class="supMeta"><dt>النطاق</dt><dd>${bdi(r.zone)}</dd><dt>المرحلة</dt><dd>${bdi(r.stage)}</dd><dt>تاريخ الفحص</dt><dd>${num(r.date||'—')}</dd><dt>المهندس المشرف</dt><dd>${bdi(r.engineer||'—')}</dd></dl>${nums(m)}${progress(m,'إنجاز بنود الفحص')}<p>${h(note)}</p><p>لا يُعد المحضر معتمداً قبل مراجعته وتوقيعه؛ الحالة المسجلة تخص الفحص المدخل.</p>`}];
 // Explicit pages avoid split field notes and make each table repeat its header.
 for(const [title,rows] of [['سجل بنود الاستلام',r.rows],['الملاحظات المفتوحة المطلوب معالجتها',r.snags]])for(const p of chunks(rows,35))a.push({title,html:reportTable(p)});
 if(!r.rows.length)a[0].html+='<p>لا توجد بنود مفعّلة في هذا النطاق.</p>';
 const signatures=`<section class="supSign"><h3>الاعتماد والتوقيع</h3><div>${r.signatures.map(s=>`<p><strong>${h(s)}</strong><span>الاسم: ............................</span><span>التوقيع: ..........................</span><span>التاريخ: ..........................</span></p>`).join('')}</div></section>`;
 const last=a.at(-1);
 if(last.html.length>3200)a.push({title:'اعتماد المحضر',html:signatures});else last.html+=signatures;
 return a.map((v,i)=>`<article class="memoPaper supPaper" dir="rtl"><header><small>مختبر المنشآت · BS8110 Pro</small><h2>محضر استلام الموقع</h2><p>${bdi(r.project)} · ${bdi(r.zone)} · ${num(r.date||'—')}</p>${brandHeader(brand)}</header><div><h3>${h(v.title)}</h3>${v.html}</div><footer><span>سجل ميداني للمراجعة والاعتماد</span>${brandFooter(brand)}${num(`${i+1} / ${a.length}`)}</footer></article>`).join('');
}
export function initSupervision(api){
 const dlg=$('#supDialog'),body=$('#supBody'),status=$('#supStatus'),pv=$('#supPreview'),itemDlg=$('#supItemDialog'),reportDlg=$('#supReportDialog');
 let data,view='overview',zoneId='',stageKey='layout',target=null,reportScope={},serial=0;
 const say=t=>status.textContent=t;
 const zone=()=>data.zones.find(z=>z.id===zoneId), current=()=>zone()?.stages.find(s=>s.key===stageKey);
 const save=next=>{const x=cleanSupervision(next);api.update(x);data=x;return x;};
 const act=fn=>{try{fn();}catch(e){say(e.message);}};
 const mutate=fn=>{const x=cleanSupervision(data);fn(x);save(x);};
 const animate=()=>{const idx=++serial;requestAnimationFrame(()=>{if(idx!==serial||matchMedia('(prefers-reduced-motion: reduce)').matches)return;for(const el of body.querySelectorAll('[data-sup-count]')){if(el.textContent==='—')continue;const x={n:0},v=+el.dataset.supCount;gsap.to(x,{n:v,duration:.35,ease:'power2.out',onUpdate:()=>{if(el.isConnected)el.textContent=x.n.toFixed(1)+'%';},onComplete:()=>{el.textContent=v.toFixed(1)+'%';}});}});};
 const rKey=r=>`data-zone="${h(r.zoneId)}" data-stage="${h(r.stageKey)}" data-item="${h(r.id)}"`;
 function card(r,open=false){return `<article class="supCard ${r.state.toLowerCase()}"><header><h4>${bdi(r.title)}</h4>${badge(r.state)}</header>${open?`<p>${bdi(r.zone)} · ${bdi(r.stage)}</p>`:''}${r.notes?`<p class="supNotes">${bdi(r.notes)}</p>`:''}<p class="supPerson">${bdi(r.inspector||'الفاحص غير مسجل')} · ${num(r.date||'—')}</p><div class="supChoices">${Object.keys(states).map(s=>`<button type="button" ${rKey(r)} data-state="${s}" aria-label="${h(states[s])} (${s})" aria-pressed="${r.state===s}" class="s${s}"><bdi dir="ltr">${s}</bdi><small>${states[s]}</small></button>`).join('')}</div><button type="button" ${rKey(r)} data-sup-edit class="supEdit">${icon('edit')} ملاحظة / تعديل البند</button></article>`;}
 function pos(){if(!zone())zoneId=data.zones[0]?.id??'';if(zone()&&!current())stageKey=zone().stages[0].key;}
 function render(move=false,focus){
  pos();const scrolling=dlg.scrollTop;const s=progressSummary(data);
  $('#supName').textContent=api.project().name;$('#supNav').innerHTML=[['overview','المناطق', 'layers'],['checks','قوائم الفحص','check'],['snags',`الملاحظات (${s.total.open})`,'flag']].map(([k,l,i])=>`<button data-sup-tab="${k}" class="${view===k?'on':''}" aria-pressed="${view===k}">${icon(i)} ${h(l)}</button>`).join('');
  if(view==='overview')body.innerHTML=`${progress(s.total,'إنجاز المشروع',move)}${nums(s.total)}<p class="supHint">${note}</p><form id="supNewZone" class="supRow"><label>اسم دور أو منطقة<input name="zoneName" required maxlength="70" placeholder="الدور الثاني"></label><button class="proPrimary">+ منطقة</button></form>${s.zones.map(z=>`<article class="supZone">${progress(z.progress,z.name,move)}<details class="supStageList"><summary>إنجاز المراحل</summary>${z.stages.map(a=>a.enabled?progress(a.progress,stages[a.key].label):`<p>${h(stages[a.key].label)} · غير مفعّلة</p>`).join('')}</details><div class="supRow"><button data-sup-go="${z.id}" class="proPrimary">قائمة الفحص</button><button data-sup-rename="${z.id}">إعادة تسمية</button><button data-sup-delete="${z.id}">حذف</button></div></article>`).join('')}`;
  else if(view==='snags'){
   const rows=openSnags(data);body.innerHTML=`<h3>الملاحظات المفتوحة · ${num(rows.length)}</h3><p class="supHint">تعرض البنود غير المطابقة والتي تحتاج تعديل من كل المناطق. تُغلق بعد التحقق الميداني بوضع مطابق.</p>${rows.length?rows.map(r=>card(r,true)).join(''):'<p class="supEmpty">لا توجد ملاحظات مفتوحة في القوائم المفعّلة.</p>'}`;
  }else if(!zone())body.innerHTML='<p class="supEmpty">أضف دوراً أو منطقة من تبويب المناطق أولاً.</p>';
  else {
   const c=current(),rows=scopedRows(data,{zoneId,stageKey}),m=metrics(rows);
   const z=s.zones.find(z=>z.id===zoneId);
   body.innerHTML=`<div class="supFields"><label>الدور أو المنطقة<select id="supZone">${data.zones.map(x=>opt(x.id,x.name)).join('')}</select></label><label>المرحلة<select id="supStage">${stageKeys.map(k=>{const a=z.stages.find(y=>y.key===k);return opt(k,stages[k].label+(a.enabled?` · ${pct(a.progress)}`:' · غير مفعلة'));}).join('')}</select></label></div>${progress(m,stages[stageKey].label,move)}${nums(m)}<div class="supRow"><button id="supToggleStage" type="button">${c.enabled?'استبعاد المرحلة من هذا النطاق':'تفعيل المرحلة لهذه المنطقة'}</button>${c.enabled?'<button id="supAddItem" type="button" class="proPrimary">+ بند</button>':''}</div>${c.enabled?rows.map(r=>card(r)).join(''):'<p class="supEmpty">لا تدخل البنود غير المفعّلة في النسبة أو المحضر. تبقى بياناتها محفوظة.</p>'}`;
   $('#supZone').value=zoneId;$('#supStage').value=stageKey;
  }
  if(move)animate();dlg.scrollTop=scrolling;if(focus)body.querySelector(focus)?.focus({preventScroll:true});
 }
 $('#supNav').onclick=e=>{const v=e.target.closest('[data-sup-tab]')?.dataset.supTab;if(v&&v!==view){view=v;say('');render(true);dlg.scrollTop=0;}};
 body.onchange=e=>{if(e.target.id==='supZone'){zoneId=e.target.value;stageKey=zone().stages.find(x=>x.enabled)?.key??'layout';}else if(e.target.id==='supStage')stageKey=e.target.value;else return;say('');render(true);};
 body.onsubmit=e=>{if(e.target.id!=='supNewZone')return;e.preventDefault();act(()=>{const x=makeZone(uid(),e.target.elements.zoneName.value);mutate(d=>d.zones.push(x));zoneId=x.id;say('أضيفت المنطقة.');render(true);});};
 function openItem(a){
  target=a;const r=data.zones.find(z=>z.id===a.zoneId)?.stages.find(s=>s.key===a.stageKey)?.items.find(i=>i.id===a.itemId);
  const f=$('#supItemForm').elements;f.title.value=r?.title??'';f.notes.value=r?.notes??'';f.inspector.value=r?.inspector??$('#supInspector').value.trim();f.date.value=r?.date??dateToday();$('#supItemError').textContent='';itemDlg.showModal();
 }
 body.onclick=e=>{
  const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if(d.supGo){zoneId=d.supGo;stageKey=zone().stages.find(x=>x.enabled)?.key??'layout';view='checks';say('');render(true);dlg.scrollTop=0;return;}
  if(d.supRename){const z=data.zones.find(x=>x.id===d.supRename),v=prompt('اسم المنطقة',z.name);if(v!==null)act(()=>{mutate(x=>{x.zones.find(y=>y.id===z.id).name=v;});say('حُفظ الاسم.');render();});return;}
  if(d.supDelete){const z=data.zones.find(x=>x.id===d.supDelete);if(confirm(`حذف منطقة «${z.name}» وكل بنودها وملاحظاتها؟ لا يمكن التراجع.`))act(()=>{mutate(x=>{x.zones=x.zones.filter(y=>y.id!==z.id);});say('حُذفت المنطقة.');render(true);});return;}
  if(b.id==='supToggleStage'){const c=current();if(c.enabled&&!confirm('استبعاد المرحلة من الإنجاز والمحضر؟ تبقى بنودها وتستعاد عند إعادة التفعيل.'))return;act(()=>{mutate(x=>{x.zones.find(z=>z.id===zoneId).stages.find(y=>y.key===stageKey).enabled=!c.enabled;});say(c.enabled?'استُبعدت المرحلة.':'فُعّلت المرحلة.');render(true);});return;}
  if(b.id==='supAddItem'){openItem({zoneId,stageKey,itemId:''});return;}
  if(!d.item)return;const a={zoneId:d.zone,stageKey:d.stage,itemId:d.item};
  if(b.hasAttribute('data-sup-edit'))openItem(a);
  else if(d.state)act(()=>{
   const old=data.zones.find(z=>z.id===a.zoneId).stages.find(s=>s.key===a.stageKey).items.find(i=>i.id===a.itemId);
   if(old.state===d.state)return;if(['FAIL','REWORK'].includes(old.state)&&d.state==='PENDING'){say('لا تغلق الملاحظة بتحويلها إلى لم يُفحص. أعد الفحص وحدد النتيجة.');return;}
   const inspector=$('#supInspector').value.trim();if(!inspector){say('اكتب اسم الفاحص السريع أولاً لتوثيق النتيجة.');$('#supInspector').focus();return;}
   save(updateInspection(data,a,{state:d.state,inspector,date:dateToday()}));say(`حُفظت الحالة: ${states[d.state]}.`);toast(`${states[d.state]} (${d.state})`,d.state==='PASS'?'good':d.state==='FAIL'?'bad':'warn');
   render(false,`[data-item="${a.itemId}"][data-zone="${a.zoneId}"][data-state="${d.state}"]`);
  });
 };
 $('#supItemForm').onsubmit=e=>{e.preventDefault();const f=e.target.elements,x={title:f.title.value,notes:f.notes.value,inspector:f.inspector.value,date:f.date.value||dateToday()};try{
  if(target.itemId)save(updateInspection(data,target,x));else mutate(d=>{d.zones.find(z=>z.id===target.zoneId).stages.find(s=>s.key===target.stageKey).items.push({id:uid(),state:'PENDING',...x});});
  itemDlg.close();say('حُفظ البند وملاحظاته.');toast('حُفظ بند الفحص','good');render();
 }catch(err){$('#supItemError').textContent=err.message;}};
 $('#supReportOpen').onclick=()=>{
  const f=$('#supReportForm').elements;
  f.scopeZone.innerHTML=opt('','كامل المشروع')+data.zones.map(z=>opt(z.id,z.name)).join('');f.scopeStage.innerHTML=opt('','جميع المراحل المفعّلة')+stageKeys.map(k=>opt(k,stages[k].label)).join('');
  f.scopeZone.value=view==='checks'?zoneId:'';f.scopeStage.value=view==='checks'?stageKey:'';f.engineer.value=data.report.engineer||readBrand().engineer;f.reportDate.value=data.report.date||dateToday();$('#supReportError').textContent='';reportDlg.showModal();
 };
 function generate(){
  const el=$('#supReportForm');if(!el.reportValidity())return null;
  const f=el.elements;reportScope={zoneId:f.scopeZone.value,stageKey:f.scopeStage.value};
  mutate(d=>{d.report={engineer:f.engineer.value,date:f.reportDate.value};});return handoverData(api.project().name,data,reportScope);
 }
 $('#supReportForm').onsubmit=e=>{e.preventDefault();try{const r=generate();if(!r)return;const html=reportPages(r);$('#supPages').innerHTML=html;$('#printRoot').innerHTML=html;pv.showModal();}catch(err){$('#supReportError').textContent=err.message;}};
 $('#supCSV').onclick=()=>{try{const r=generate();if(r){saveFile(new Blob([inspectionCSV(r)],{type:'text/csv;charset=utf-8'}),r.project.replace(/[\\/:*?"<>|]/g,'_')+'-inspection.csv');toast('تم تجهيز ملف CSV','good');}}catch(err){$('#supReportError').textContent=err.message;}};
 $('#supPrint').onclick=async()=>{await document.fonts?.ready;printDocument(api.project().name+' - Site inspection');};
 pv.addEventListener('close',()=>$('#printRoot').replaceChildren());
 for(const k of ['showSupervision','projectSupervision'])$('#'+k).onclick=()=>{
  const p=api.project();if(!p){$('#showProjects').click();$('#projectStatus').textContent='أنشئ أو استورد مشروعاً أولاً لحفظ سجل الإشراف.';return;}
  data=cleanSupervision(p.supervision);view='overview';zoneId='';stageKey='layout';say('');$('#supInspector').value='';render(true);dlg.showModal();dlg.scrollTop=0;
 };
}
