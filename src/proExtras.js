import {sectionDXF,projectSheetDXF} from './dxf.js';
import {saveFile} from './native.js';
import {sectionSVG,exportFlags} from './sections.js';
import {aggregateTakeoff,cleanDetail,takeoffCSV,defaultDetail,preliminary} from './takeoff.js';
import {allowedSources,solveLoadPath} from './loadPath.js';
import {safe as h} from './escape.js';
import {toast,emptyState} from './ux.js';
import {icon} from './icons.js';
import {shapeSVG,inferShape} from './bbsShapes.js';
import {optimizeCuttingStock,cuttingPlanCSV,cuttingPlanSVG} from './cuttingStock.js';
const $=s=>document.querySelector(s), f=(x,n=2)=>Number.isFinite(x)?x.toFixed(n):'غير مكتمل';
const D=(x)=>new Blob([x],{type:'image/svg+xml;charset=utf-8'});
export const saveDownload=saveFile;
const fileName=n=>n.replace(/[\\/:*?"<>|]/g,'_').slice(0,60)||'detail';
const S=(x)=>`<bdi dir="ltr">${h(x)}</bdi>`;
const fields={lapCount:['عدد التراكبات/المسار',0,10,1],lapMm:['طول التراكب (mm)',0,4000,'any'],extraMm:['بدل إجمالي إضافي/المسار (mm)',0,4000,'any'],hookD:['ذيل عكفة الكانة (× قطر)',8,25,'any'],bendD:['نصف قطر الثني المركزي (× قطر)',2,12,'any']};
const opt={barKind:['نوع سطح القضيب',{grade:'حسب الرتبة',plain:'Plain أملس',type2:'Deformed Type 2'}],lapMethod:['طول التراكب',{manual:'إدخال يدوي (يتحقق من الحد)',code:'احسب حسب BS 8110'}],anchorEnds:['أطراف تحتاج امتداد تثبيت خارج الطول الهندسي',{0:'لا توجد',1:'طرف واحد',2:'طرفان'}]};
const tick={compression:'تراكب وتثبيت في الضغط (وإلا الشد)',lapTop:'تراكب أعلى المقطع وقت الصب',lapCorner:'تراكب عند الركن',lapTight:'المسافة بين التراكبات أقل من max(75, 6Ø)'};
const number=(id,label,min,max,step,v)=>`<label for="${id}">${label}</label><input id="${id}" type="number" min="${min}" max="${max}" step="${step}" ${v==null?'':`value="${v}"`} required dir="ltr">`;
const box=(labels,rows)=>`<div class="quantScroll"><table><thead><tr>${labels.map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.map(a=>`<tr>${a.map(x=>`<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
export function initProExtras(api){
 let sectionElement,lastPlan=null,showAllCut=false;
 let drawing='',paper='', zoom=1,panX=0,panY=0, dims=[850,700];
 const view=$('#sectionPreview'), pts=new Map();let drag=null;
 function adjust(){const svg=view.querySelector('svg');if(!svg)return;const [w,z]=dims, a=w/zoom,b=z/zoom;panX=Math.max(0,Math.min(w-a,panX));panY=Math.max(0,Math.min(z-b,panY));svg.setAttribute('viewBox',`${panX} ${panY} ${a} ${b}`);svg.style.aspectRatio=`${w}/${z}`;}
 function zoomTo(k,fx=.5,fy=.5){const [w,z]=dims,newZoom=Math.max(1,Math.min(7,k)),a=w/zoom,b=z/zoom;panX+=fx*(a-w/newZoom);panY+=fy*(b-z/newZoom);zoom=newZoom;adjust();}
 $('#sectionPlus').onclick=()=>zoomTo(zoom*1.35);$('#sectionMinus').onclick=()=>zoomTo(zoom/1.35);$('#sectionFit').onclick=()=>{zoom=1;panX=panY=0;adjust();};
 const xyz=()=>{const a=[...pts.values()],x=(a[0].x+(a[1]?.x??a[0].x))/2,y=(a[0].y+(a[1]?.y??a[0].y))/2;return {x,y,d:a.length>1?Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y):0};};
 view.onpointerdown=e=>{if(pts.size>=2)return;pts.set(e.pointerId,{x:e.clientX,y:e.clientY});view.setPointerCapture(e.pointerId);drag=xyz();};
 view.onpointermove=e=>{if(!pts.has(e.pointerId))return;pts.set(e.pointerId,{x:e.clientX,y:e.clientY});const t=xyz(),r=view.querySelector('svg').getBoundingClientRect();if(t.d&&drag?.d)zoomTo(zoom*t.d/drag.d,(t.x-r.left)/r.width,(t.y-r.top)/r.height);else if(drag){panX-=(t.x-drag.x)*dims[0]/(zoom*r.width);panY-=(t.y-drag.y)*dims[1]/(zoom*r.height);adjust();}drag=t;};
 view.onpointercancel=view.onpointerup=e=>{pts.delete(e.pointerId);drag=pts.size?xyz():null;};
 $('#showSection').onclick=()=>{const el=api.design();drawing=sectionSVG(el);sectionElement=el;if(!drawing)return;paper=fileName(el.name);view.innerHTML=drawing;dims=view.querySelector('svg').getAttribute('viewBox').split(' ').slice(2).map(Number);$('#sectionStatus').textContent='';$('#sectionFit').click();$('#sectionDialog').showModal();};
 $('#saveSectionDXF').onclick=()=>{try{const v=$('#dxfVersion').value;saveDownload(new Blob([sectionDXF(sectionElement,v)],{type:'application/dxf'}),paper+'-sections-'+v+'.dxf');toast(`تم تصدير DXF (${v})`,'good');}catch{$('#sectionStatus').textContent='تعذّر إنشاء DXF. راجع أبعاد المقطع.';toast('تعذّر إنشاء DXF','bad');}};
 $('#saveSectionSVG').onclick=()=>{saveDownload(D(drawing),paper+'-sections.svg');toast('تم حفظ ملف SVG','good');};
 $('#saveSectionPNG').onclick=()=>{const url=URL.createObjectURL(D(drawing)),im=new Image();im.onerror=()=>{URL.revokeObjectURL(url);$('#sectionStatus').textContent='تعذّر إنشاء PNG. استخدم حفظ SVG.';toast('تعذّر إنشاء PNG','bad');};im.onload=()=>{
  const c=document.createElement('canvas');c.width=im.width*2;c.height=im.height*2;c.getContext('2d').drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(url);c.toBlob(b=>{if(b){saveDownload(b,paper+'-sections.png');toast('تم حفظ صورة PNG','good');}else $('#sectionStatus').textContent='تعذّر إنشاء PNG.';});
 };im.src=url;};
 function quantities(){const m=api.solved(),k=$('#quantScope').value;return [...m.values()].filter(e=>!k||e.id===k);}
 function cutOpts(){
  return {
   stockMm:Number($('#cutStockLen')?.value)||12000,
   stockMm2:Number($('#cutStockLen2')?.value)||0,
   kerfMm:Math.max(0,Math.min(6,Number($('#cutKerf')?.value)||0)),
   minReuseMm:Math.max(200,Number($('#cutMinReuse')?.value)||600),
   autoSplit:!!$('#cutAutoSplit')?.checked,
  };
 }
 function renderCutting(q){
  const out=$('#cutPlanOut');if(!out)return;
  if(!q.bars.length){lastPlan=null;out.innerHTML='';return;}
  const opts=cutOpts();
  const plan=optimizeCuttingStock(q.bars,opts);
  lastPlan=plan;
  const stockLbl=plan.stockMm2?`${plan.stockMm/1000}m + ${plan.stockMm2/1000}m`:`${plan.stockMm/1000}m`;
  out.innerHTML=`<div class="cutSummary"><span>أسياخ تجارية: <b dir="ltr">${plan.totalStockBars} (${stockLbl})</b></span><span>نظري: <b dir="ltr">${f(plan.totalTheoKg,1)} kg</b></span><span>مشترى: <b dir="ltr">${f(plan.totalStockKg,1)} kg</b></span><span>هالك: <b dir="ltr">${f(plan.totalWastePct,1)}%</b></span><span>فائض قابل للاستخدام: <b dir="ltr">${f(plan.totalReuseMm/1000,1)} m</b></span>${plan.kerfMm?`<span>المنشار: <b dir="ltr">${plan.kerfMm} mm</b></span>`:''}</div>`
   +(plan.splits?.length?`<p class="hudWarn">${icon('warn')} تم تقطيع ${plan.splits.length} قطع تتجاوز الطول التجاري بوصلات تراكب (Lap 40Ø) — راجع مواقع الوصلات.</p>`:'')
   +(plan.oversized.length?`<p class="hudWarn">${icon('warn')} توجد ${plan.oversized.length} قطع أطول من ${plan.maxStockMm/1000}m — فعّل «تقطيع الأطوال الكبيرة» أو راجع التراكب.</p>`:'')
   +`<div class="quantScroll cutSvgWrap">${cuttingPlanSVG(plan,showAllCut?0:6)}</div>`;
 }
 function quantRender(){
  const els=quantities(),q=aggregateTakeoff(els),one=els.length===1&&els[0].mode!=='bridge'?els[0]:null;
  $('#detailForm').hidden=!one;if(one){const d={...defaultDetail,...one.detail};$('#detailFields').innerHTML=Object.entries(fields).map(([k,a])=>`<div>${number('dt-'+k,...a,d[k])}</div>`).join('')+Object.entries(opt).map(([k,[label,ops]])=>`<label>${label}<select id="dt-${k}">${Object.entries(ops).map(([v,t])=>`<option value="${v}" ${String(d[k])===v?'selected':''}>${t}</option>`).join('')}</select></label>`).join('')+Object.entries(tick).map(([k,t])=>`<label><input type="checkbox" id="dt-${k}" ${d[k]?'checked':''}> ${t}</label>`).join('');}
  const flags=els.flatMap(e=>exportFlags(e).map(s=>`${e.name}: ${s}`)).concat(q.results.flatMap(e=>e.notes.map(s=>`${e.name}: ${s}`)));
  $('#quantTables').innerHTML=!q.bars.length&&!q.grades.length?emptyState(icon('csv'),'لا توجد جداول تفريد بعد','أضف عناصر خرسانية إلى المشروع لعرض جدول تفريد الحديد BBS وحصر الخرسانة.'):`<h3>تفريد الحديد <bdi dir="ltr">BBS · BS 8666</bdi></h3>${box(['الرمز','الكود','الشكل','النوع','العدد','طول القطع mm','الوزن kg','الوصف','العكفات mm','التراكب mm'],q.bars.map(x=>{const sh=inferShape(x.shape,x.label,x.dims);return [S(x.mark),S(sh.code),shapeSVG(sh.code,sh.dims,72,32),S(x.type),S(x.qty),S(f(x.cut,1)),S(f(x.weight,3)),h(x.label),S(f(x.hook,1)),S(f(x.overlap,1))];}))}<p>بدلات العكفات والتراكب الظاهرة لكل مسار، والطول لكل قطعة. أكواد BS 8666 توضيحية: 00 مستقيم، 11 حرف L، 21 حرف U، 51 كانة مغلقة، 99* شكل خاص.</p><h3>الوزن حسب القطر</h3>${box(['Ø mm','kg'],q.diam.map(([d,kg])=>[S(d),S(f(kg,3))]))}<p class="v6Total">الإجمالي ${S(f(q.kg,3)+' kg')} / ${S(f(q.kg/1000,6)+' t')}${q.blocks?` · بلوك هوردي تقديري: ${S(q.blocks)} قطعة`:''}</p><h3>حصر الخرسانة والشدات <bdi dir="ltr">BOQ</bdi></h3>${box(['الرتبة','الخرسانة m³','الشدة m²'],q.grades.map(r=>[S('C'+r.grade),S(f(r.volume,3)),S(f(r.form,3))]))}<p>${h(preliminary)}</p>${flags.length?`<details><summary>تحذيرات الحصر والتصميم (${flags.length})</summary><ul>${flags.map(s=>`<li>${h(s)}</li>`).join('')}</ul></details>`:''}`;
  renderCutting(q);
 }
 $('#projectQuant').onclick=()=>{const p=api.project();if(!p)return;$('#quantScope').replaceChildren(new Option('المشروع بالكامل',''),...p.elements.map(e=>new Option(e.name,e.id)));$('#quantStatus').textContent='';quantRender();$('#quantDialog').showModal();};
 $('#quantScope').onchange=quantRender;
 for(const id of ['#cutStockLen','#cutStockLen2','#cutKerf','#cutMinReuse','#cutAutoSplit'])$(id)?.addEventListener('change',()=>renderCutting(aggregateTakeoff(quantities())));
 $('#cutShowAll')?.addEventListener('click',()=>{showAllCut=!showAllCut;const b=$('#cutShowAll');b.textContent=showAllCut?'إخفاء الزائد':'عرض الكل';b.setAttribute('aria-pressed',String(showAllCut));renderCutting(aggregateTakeoff(quantities()));});
 $('#cutCSV')?.addEventListener('click',()=>{if(!lastPlan)return toast('لا توجد بيانات قص متاحة','warn');saveDownload(new Blob([cuttingPlanCSV(lastPlan)],{type:'text/csv;charset=utf-8'}),fileName(api.project()?.name??'project')+'-cutting-plan.csv');toast('تم تجهيز خطة القص CSV','good');});
 $('#projectDXFBtn')?.addEventListener('click',()=>{
  try{
   const v=$('#projectDxfVersion')?.value||'R2000';
   const els=quantities(),q=aggregateTakeoff(els);
   const plan=optimizeCuttingStock(q.bars,cutOpts());
   const raw=projectSheetDXF(els,q,plan,v,api.project()?.name??'BS8110 Pro Project');
   saveDownload(new Blob([raw],{type:'application/dxf'}),fileName(api.project()?.name??'project')+`-keyplan-BBS-${v}.dxf`);
   toast(`تم تصدير لوحة المشروع الكاملة (${v}) مع جدول BBS`,'good');
  }catch(err){toast(err?.message||'تعذّر تصدير لوحة المشروع DXF','bad');}
 });
 $('#detailForm').onsubmit=e=>{e.preventDefault();const el=quantities()[0];if(!el)return;try{const d=cleanDetail({...Object.fromEntries(Object.keys(fields).map(k=>[k,$('#dt-'+k).valueAsNumber])),...Object.fromEntries(Object.keys(opt).map(k=>[k,k==='anchorEnds'?+$('#dt-'+k).value:$('#dt-'+k).value])),...Object.fromEntries(Object.keys(tick).map(k=>[k,$('#dt-'+k).checked]))});api.update(el.id,{detail:d});$('#quantStatus').textContent='حُفظت البدلات المحلية.';toast('حُفظت بدلات القطع والتراكب','good');quantRender();}catch(err){$('#quantStatus').textContent=err.message;toast(err.message,'bad');}};
 $('#quantCSV').onclick=()=>{const els=quantities(),flags=els.flatMap(e=>exportFlags(e).map(s=>`${e.name}: ${s}`));saveDownload(new Blob([takeoffCSV(aggregateTakeoff(els),flags)],{type:'text/csv;charset=utf-8'}),fileName(els.length===1?els[0].name:api.project().name)+'-BBS-BOQ.csv');toast('تم تجهيز ملف CSV','good');};
 const el=()=>api.project()?.elements.find(e=>e.id===$('#pathDest').value);
 const src=()=>api.project()?.elements.find(e=>e.id===$('#pathSource').value);
 const pathStatus=t=>$('#pathStatus').textContent=t;
 const num=(s)=>$(s)?.valueAsNumber;
 function pathFields(){const e=el(),s=src();$('#pathFields').innerHTML=e?.mode==='beam'?number('lpWidth','عرض التحميل المنسوب للكمرة (m)',.01,100,'any')+number('lpCoverage','نسبة تغطية طول الكمرة (من 0 إلى 1)',.01,1,'any',1):e?.mode==='column'?(s?.mode==='beam'?`<label for="lpEnd">طرف الكمرة</label><select id="lpEnd"><option value="left">يسار / طرف التثبيت للكابولي</option><option value="right">يمين</option></select><label for="lpSign">إشارة عزم الكابولي في محور العمود</label><select id="lpSign"><option value="1">موجب</option><option value="-1">سالب</option></select>`:number('lpArea','مساحة التحميل على العمود (m²)',.01,1000,'any'))+number('lpEcc','لامركزية موقعة حول محور انحناء العمود (mm)',-3000,3000,'any',0):'';}
 function graph(){
  const rows=[...api.solved().values()];
  const lookup=new Map(rows.map(e=>[e.id,e])), parents=new Set(rows.flatMap(e=>(e.links??[]).map(l=>l.from)));
  const ways=(e,depth=0)=>depth>4?[[]]:e.links?.length?e.links.flatMap(l=>{const s=lookup.get(l.from);return s?ways(s,depth+1).map(a=>[...a,e.name]):[[e.name]];}):[[e.name]];
  const paths=rows.filter(e=>e.links?.length&&!parents.has(e.id)).flatMap(e=>ways(e)).slice(0,100);
  $('#pathGraph').innerHTML=`<h3>مسار الحمل</h3>${paths.length?paths.map(p=>`<p class="loadChain" dir="ltr">${p.map(x=>`<bdi dir="auto">${h(x)}</bdi>`).join('<span>→</span>')}</p>`).join(''):emptyState(icon('path'),'لا توجد روابط أحمال بعد','اختر عنصراً مستقبِلاً وأضف رابطاً من عنصر مصدر لبناء سلسلة نقل الأحمال.')}
  ${rows.filter(e=>['slab','flat','ribbed'].includes(e.mode)&&parents.has(e.id)).map(e=>{const sw=e.mode==='ribbed'?((e.p.hf/1000+(e.p.bw/(e.p.bw+e.p.clearDist))*(e.p.hr/1000))*24+(e.p.blockType?.startsWith('permanent')?e.p.blockWeight||0:0)):24*e.p.h/1000;const G=e.p.gk+sw,Q=e.p.qk;return `<article class="loadNode"><h4>${h(e.name)}</h4><p dir="ltr">Gk ${f(G)} | Qk ${f(Q)} | ULS ${f(1.4*G+1.6*Q)} kN/m² (incl. SW)</p></article>`;}).join('')}
  ${rows.filter(e=>e.links?.length||e.service).map(e=>{const line=e.mode==='beam';const G=line?e.p.gk+(e.p.selfWeight?24*e.p.b*e.p.h/1e6:0):e.g,Q=line?e.p.qk:e.q;const u=line?'kN/m':'kN';return `<article class="loadNode"><h4>${h(e.name)} ${e.incomplete?'<span class="loadWarn">غير مكتمل</span>':''}</h4>${e.incomplete?`<p class="loadWarn">${h(e.incomplete)}</p>`:`<p dir="ltr">Gk ${f(G)} | Qk ${f(Q)} | ULS ${f(1.4*G+1.6*Q)} ${u}${Number.isFinite(e.M)?` | M ${f(e.M)} kN·m`:''}</p>${e.trace.map(t=>`<small dir="ltr">${h(t)}</small>`).join('')}${e.warnings.map(w=>`<p class="loadWarn">${h(w)}</p>`).join('')}`}</article>`;}).join('')}`;
 }
 function pathRender(){const e=el(),a=e?api.project().elements.filter(s=>allowedSources[e.mode].includes(s.mode)&&!e.links?.some(x=>x.from===s.id)):[];
  $('#pathSource').replaceChildren(...a.map(s=>new Option(s.name,s.id)));$('#pathAdd').hidden=!e||!a.length||e.mode==='pad'&&!!e.links?.length||e.mode==='combined'&&(e.links?.length??0)>=2;
  $('#pathLinks').innerHTML=e?.links?.length?e.links.map(l=>`<div class="proLine pathLink"><bdi dir="auto">${e.mode==='combined'?`C${e.links.indexOf(l)+1} ← `:''}${h(api.project().elements.find(s=>s.id===l.from)?.name??'؟')}</bdi><button data-unlink="${h(l.from)}">فصل الرابط</button></div>`).join(''):'';
  $('#pathFloors').hidden=e?.mode!=='column';$('#floors').value=e?.floors??1;
  $('#pathService').hidden=e?.mode!=='column'||!!e.links?.length;$('#svcG').value=e?.service?.g??'';$('#svcQ').value=e?.service?.q??'';pathFields();graph();
 }
 $('#projectPath').onclick=()=>{const p=api.project();if(!p)return;const a=p.elements.filter(e=>allowedSources[e.mode]);$('#pathDest').replaceChildren(...a.map(e=>new Option(e.name,e.id)));if(a.some(e=>e.id===api.active()?.id))$('#pathDest').value=api.active().id;pathStatus('');pathRender();$('#pathDialog').showModal();};
 $('#pathDest').onchange=()=>{pathStatus('');pathRender();};$('#pathSource').onchange=pathFields;
 $('#pathAdd').onsubmit=e=>{e.preventDefault();const a=el(),s=src();if(!a||!s)return;const l={from:s.id};if(a.mode==='beam'){l.width=num('#lpWidth');l.coverage=num('#lpCoverage');}if(a.mode==='column'){l.ecc=num('#lpEcc');if(s.mode==='beam'){l.end=$('#lpEnd').value;l.sign=+$('#lpSign').value;}else l.area=num('#lpArea');}api.update(a.id,{links:[...(a.links??[]),l]});pathStatus('حُفظ الرابط. راجع نتيجة المسار أدناه.');toast('تم ربط مسار الحمل','good');pathRender();};
 $('#pathLinks').onclick=e=>{const k=e.target.closest('button')?.dataset.unlink,a=el();if(k&&a){api.update(a.id,{links:a.links.filter(l=>l.from!==k)});pathStatus('فُصل الرابط وعادت المدخلات اليدوية عند عدم وجود مصادر.');toast('تم فصل الرابط');pathRender();}};
 $('#pathFloors').onsubmit=e=>{e.preventDefault();const a=el();if(a){api.update(a.id,{floors:num('#floors')});pathStatus('حُدّث عدد الأدوار.');toast('حُدّث عدد الأدوار','good');pathRender();}};
 $('#pathService').onsubmit=e=>{e.preventDefault();const a=el();if(a){api.update(a.id,{service:{g:num('#svcG'),q:num('#svcQ')}});pathStatus('حُفظت مركبتا الحمل. يجب أن تطابقا N اليدوي لحساب القاعدة.');toast('حُفظت أحمال الخدمة','good');pathRender();}};
}
