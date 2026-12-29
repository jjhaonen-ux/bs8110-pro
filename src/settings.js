import {benchmarks} from './verification.js';
import {brandFields,readBrand,saveBrand,rasterLogo} from './branding.js';
import {safe as h} from './escape.js';
import {toast} from './ux.js';
const $=s=>document.querySelector(s),mq=matchMedia('(prefers-color-scheme: dark)'),key='bs8110.theme.v1';
let choice='system';try{const x=localStorage.getItem(key);if(['light','dark'].includes(x))choice=x;}catch{}
const current=()=>choice==='system'?(mq.matches?'dark':'light'):choice;
const apply=()=>{const v=current();document.documentElement.dataset.theme=v;$('#themeSelect').value=choice;const tt=$('#themeToggle');tt.setAttribute('aria-pressed',String(v==='dark'));tt.setAttribute('aria-label',v==='dark'?'التبديل للوضع النهاري':'التبديل للوضع الليلي');tt.title=v==='dark'?'نهاري · شمس الموقع':'ليلي · المكتب';document.dispatchEvent(new CustomEvent('themechange',{detail:v}));};
function pick(v){choice=v;apply();try{localStorage.setItem(key,v);}catch{$('#brandStatus').textContent='لم يُحفظ تفضيل العرض خارج الجلسة.';}}
export function initSettings(){
 apply();mq.addEventListener('change',apply);
 $('#themeSelect').onchange=e=>pick(e.target.value);
 $('#themeToggle').onclick=()=>{const next=current()==='dark'?'light':'dark';pick(next);toast(next==='dark'?'تم تفعيل الوضع الليلي':'تم تفعيل الوضع النهاري');};
 const dialog=$('#settingsDialog'),form=$('#brandForm'),status=$('#brandStatus');let logo='',generation=0;
 const image=$('#brandImage'),upload=$('#brandUpload'),submit=$('#brandSave');
 const showLogo=()=>{image.hidden=!logo;if(logo)image.src=logo;else image.removeAttribute('src');$('#brandRemove').disabled=!logo;};
 $('#showSettings').onclick=()=>{generation++;const b=readBrand();for(const k of Object.keys(brandFields))form.elements[k].value=b[k];logo=b.logo;upload.value='';submit.disabled=false;showLogo();status.textContent='';dialog.showModal();};
 upload.onchange=async()=>{const f=upload.files[0];upload.value='';if(!f)return;const id=++generation;submit.disabled=true;status.textContent='جارٍ تحضير الشعار…';try{const next=await rasterLogo(f);if(generation!==id||!dialog.open)return;logo=next;showLogo();status.textContent='الشعار جاهز. احفظ الهوية لاعتماده في التقارير.';}catch(e){if(generation===id)status.textContent=e.message;}finally{if(generation===id)submit.disabled=false;}};
 $('#brandRemove').onclick=()=>{generation++;logo='';submit.disabled=false;showLogo();status.textContent='احفظ الهوية لإزالة الشعار من التقارير.';};
 form.onsubmit=e=>{e.preventDefault();try{saveBrand({...Object.fromEntries(Object.keys(brandFields).map(k=>[k,form.elements[k].value])),logo});status.textContent='حُفظت الهوية على هذا الجهاز.';toast('حُفظت هوية التقارير','good');}catch{status.textContent='تعذّر الحفظ المحلي. جرّب شعاراً أصغر.';toast('تعذّر حفظ الهوية','bad');}};
 const run=()=>{
  const r=benchmarks(),n=r.filter(x=>x.pass).length;
  $('#verifySummary').textContent=`${n} / ${r.length} مطابقة · ${r.every(x=>x.pass)?'PASS':'FAIL'}`;
  const f=n=>Number.isFinite(n)?Number(n.toPrecision(7)).toString():'—';
  let groups=new Map();for(const x of r){if(!groups.has(x.title))groups.set(x.title,[]);groups.get(x.title).push(x);}
  $('#verifyRows').innerHTML=[...groups].map(([title,a])=>`<section><h3>${h(title)}</h3><p dir="auto">${h(a[0].source)}</p><div class="verifyScroll"><table><thead><tr><th>المقياس</th><th>المرجع</th><th>المحرك</th><th>التطابق</th><th>النتيجة</th></tr></thead><tbody>${a.map(x=>`<tr><td><bdi dir="auto">${h(x.label)}</bdi> <small dir="ltr">${h(x.unit)}</small></td><td dir="ltr">${f(x.expected)}</td><td dir="ltr">${f(x.actual)}</td><td dir="ltr">${x.match.toFixed(2)}%</td><td dir="ltr" class="${x.pass?'passtext':'failtext'}">${x.pass?'PASS':'FAIL'}</td></tr>`).join('')}</tbody></table></div></section>`).join('');
 };
 $('#openVerification').onclick=()=>{run();$('#verifyDialog').showModal();};$('#runVerification').onclick=run;
}
