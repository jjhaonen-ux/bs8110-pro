/**
 * optUI.js — Interactive modal UI for Auto-Design («اقترح تصميماً آمناً») with
 * Before/After diff + multi-step Undo stack + persistent Undo chip outside modal,
 * and Quick Section Compare (3 alternatives).
 * Zero prices or currencies — pure material efficiency (m³/m, kg/m, utilization %).
 */
import {autoDesign,compareSections} from './phase13.js';
import {safe as h} from './escape.js';
import {toast} from './ux.js';
import {icon} from './icons.js';

const $=s=>document.querySelector(s);
const fmt=(x,d=2)=>(Number.isFinite(x)?x.toFixed(d):'—');
const undoStack=new Map(); // mode -> Array<snapshot>

function getStack(mode){
 if(!undoStack.has(mode))undoStack.set(mode,[]);
 return undoStack.get(mode);
}

/** Shows a persistent floating Undo chip outside the modal so the user can revert in 1 tap. */
export function syncUndoChip(mode,applyFn){
 const slot=document.getElementById('optUndoChip');
 if(!slot)return;
 const stack=getStack(mode);
 slot.hidden=!stack.length;
 if(!stack.length){slot.innerHTML='';return;}
 slot.innerHTML=`<button type="button" id="optQuickUndo" class="undoChipBtn">${icon('reset')} تراجع عن آخر تحسين (${stack.length})</button><button type="button" id="optDismissUndo" aria-label="إخفاء">${icon('close')}</button>`;
 slot.querySelector('#optQuickUndo')?.addEventListener('click',()=>{
  const prev=stack.pop();
  if(prev){applyFn(prev);toast('تم التراجع إلى التصميم السابق');}
  syncUndoChip(mode,applyFn);
 });
 slot.querySelector('#optDismissUndo')?.addEventListener('click',()=>{slot.hidden=true;});
}

function pushUndo(mode,snapshot,applyFn){
 const stack=getStack(mode);
 stack.push(JSON.parse(JSON.stringify(snapshot)));
 if(stack.length>8)stack.shift();
 syncUndoChip(mode,applyFn);
}

/** Opens the Auto-Design optimizer dialog with visual Before/After diff and Apply/Undo. */
export function openAutoDesign(mode,p,applyFn){
 const dlg=$('#optDialog'),title=$('#optTitle'),body=$('#optBody'),actions=$('#optActions');
 if(!dlg||!body)return;
 title.textContent='اقترح تصميماً آمناً (Auto-Design)';
 const res=autoDesign(mode,p);
 if(!res.supported){
  body.innerHTML=`<p class="note">${h(res.message)}</p>`;
  actions.innerHTML=`<button type="button" data-opt-close>إغلاق</button>`;
 }else if(!res.ok){
  body.innerHTML=`<div class="verdict bad">${h(res.message)}</div><p class="note">فشل التصميم الحالي في: ${h((res.before?.fails??[]).slice(0,3).join(' · ')||'بعض الحدود')}</p>`;
  actions.innerHTML=`<button type="button" data-opt-close>إغلاق</button>`;
 }else{
  const b=res.before,a=res.after;
  const pct=(x)=>Number.isFinite(x)?`${Math.round(x*100)}%`:'—';
  const rows=res.changes.length
   ?res.changes.map(c=>`<tr><td>${h(c.label)}</td><td dir="ltr">${h(c.from)}</td><td dir="ltr" class="optNew"><strong>${h(c.to)}</strong></td></tr>`).join('')
   :`<tr><td colspan="3">التصميم الحالي آمن ومحسّن بالفعل — لا توجد تعديلات لازمة.</td></tr>`;
  const stack=getStack(mode);
  body.innerHTML=`
   <div class="verdict good">${h(res.message)}</div>
   <div class="optDiffGrid">
     <div class="optCard before">
       <small>قبل التحسين</small>
       <strong class="${b.ok?'passtext':'failtext'}" dir="ltr">${b.ok?'PASS':'FAIL'}</strong>
       <span>الاستغلال: <b dir="ltr">${pct(b.util)}</b></span>
       <span>خرسانة: <b dir="ltr">${fmt(b.conc,3)} m³/unit</b></span>
       <span>حديد: <b dir="ltr">${fmt(b.steel,1)} kg/unit</b></span>
     </div>
     <div class="optCard after">
       <small>بعد التحسين</small>
       <strong class="passtext" dir="ltr">PASS</strong>
       <span>الاستغلال: <b dir="ltr">${pct(a.util)}</b></span>
       <span>خرسانة: <b dir="ltr">${fmt(a.conc,3)} m³/unit</b></span>
       <span>حديد: <b dir="ltr">${fmt(a.steel,1)} kg/unit</b></span>
     </div>
   </div>
   <div class="quantScroll"><table class="optTable"><thead><tr><th>المعامل</th><th>السابق</th><th>المقترح</th></tr></thead><tbody>${rows}</tbody></table></div>
   <p class="note">تقييم كفاءة مادية (خرسانة + حديد) وفق BS 8110-1:1997 دون أسعار أو تكاليف مالية.</p>`;
  actions.innerHTML=(res.changes.length?`<button type="button" class="proPrimary" id="optApply">${icon('check')} تطبيق التصميم المقترح</button>`:'')
   +(stack.length?`<button type="button" id="optUndo">${icon('reset')} تراجع (${stack.length})</button>`:'')
   +`<button type="button" data-opt-close>إغلاق</button>`;
  $('#optApply')?.addEventListener('click',()=>{
   pushUndo(mode,p,applyFn);
   applyFn(res.best);
   dlg.close();
   toast('تم تطبيق التصميم المقترح — زر التراجع متاح أسفل الشاشة','good');
  });
  $('#optUndo')?.addEventListener('click',()=>{
   const prev=stack.pop();
   if(prev){applyFn(prev);syncUndoChip(mode,applyFn);dlg.close();toast('تم التراجع إلى التصميم السابق');}
  });
 }
 actions.querySelector('[data-opt-close]')?.addEventListener('click',()=>dlg.close());
 if(!dlg.open)dlg.showModal();
}

/** Opens side-by-side comparison of 3 section alternatives with one-tap apply. */
export function openSectionCompare(mode,p,applyFn){
 const dlg=$('#optDialog'),title=$('#optTitle'),body=$('#optBody'),actions=$('#optActions');
 if(!dlg||!body)return;
 title.textContent='مقارنة المقاطع السريعة';
 const vars=compareSections(mode,p);
 if(!vars.length){
  body.innerHTML=`<p class="note">المقارنة السريعة متاحة للكمرات، البلاطات المصمتة، الهوردي، الأعمدة، والقواعد المنفصلة.</p>`;
  actions.innerHTML=`<button type="button" data-opt-close>إغلاق</button>`;
  actions.querySelector('[data-opt-close]')?.addEventListener('click',()=>dlg.close());
  if(!dlg.open)dlg.showModal();
  return;
 }
 body.innerHTML=`<div class="compareGrid">${vars.map((v,i)=>`
  <article class="cmpCard ${v.ok?'good':'bad'}">
    <div class="cmpHead"><b>${h(v.label)}</b><span class="hudBadge ${v.ok?'pass':'fail'}" dir="ltr">${v.ok?'PASS':'FAIL'}</span></div>
    <dl dir="ltr">
      <div><dt>الاستغلال</dt><dd>${v.utilPct}%</dd></div>
      <div><dt>${h(v.keyLabel)}</dt><dd>${h(v.keyVal)}</dd></div>
      <div><dt>الترخيم / النحافة</dt><dd>${h(v.deflText)}</dd></div>
      <div><dt>الخرسانة</dt><dd>${fmt(v.conc,3)} m³/unit</dd></div>
      <div><dt>الحديد</dt><dd>${fmt(v.steel,1)} kg/unit</dd></div>
    </dl>
    ${!v.ok?`<small class="failtext">${h(v.fails[0]??'يتجاوز حدود الكود')}</small>`:''}
    <button type="button" class="${i===1?'':'proPrimary'}" data-cmp-apply="${i}">${i===1?'المقطع الحالي':'اعتماد هذا المقطع'}</button>
  </article>`).join('')}</div>
  <p class="note">المقارنة تعرض الكميات والاستغلال الهندسي فقط (دون أسعار أو عملات).</p>`;
 actions.innerHTML=`<button type="button" data-opt-close>إغلاق</button>`;
 body.querySelectorAll('[data-cmp-apply]').forEach(btn=>btn.addEventListener('click',()=>{
  const chosen=vars[+btn.dataset.cmpApply];
  if(chosen){pushUndo(mode,p,applyFn);applyFn(chosen.p);dlg.close();toast(`تم اعتماد: ${chosen.label}`,'good');}
 }));
 actions.querySelector('[data-opt-close]')?.addEventListener('click',()=>dlg.close());
 if(!dlg.open)dlg.showModal();
}
