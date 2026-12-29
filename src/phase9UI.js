import {area} from './bs8110Engine.js';
import {bondTable,elementBond,detailDiameters,spacingChecks,rebarPicker,units,convertUnits} from './detailing.js';
import {lapConditions,defaultDetail,WEIGHT} from './takeoff.js';
import {safe as H} from './escape.js';
const $=s=>document.querySelector(s), mm=x=>Number.isFinite(x)?x.toFixed(1):'N/A';
const l=x=>`<bdi dir="ltr">${H(x)}</bdi>`;
const tbl=(heads,rows)=>`<div class="quantScroll phase9Table"><table dir="ltr"><thead><tr>${heads.map(x=>`<th>${H(x)}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(x=>`<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const tag=(ok,limited=false)=>ok==null?'REVIEW':ok?(limited?'LIMIT PASS':'PASS'):'FAIL';
let activeDetail=()=>null;
export function detailContext(fn){activeDetail=fn;}
export function detailHTML(mode,p,detail,live=true){
 if(mode==='bridge')return '';
 const d={...defaultDetail,...(detail??(live?activeDetail():null))}, rows=spacingChecks(mode,p), bond=detailDiameters(mode,p).map(dia=>{
  const b=elementBond(mode,p,d,dia,lapConditions(d));return [dia,b.type==='plain'?'Plain':'Type 2',b.anchorT,b.anchorC,b.lapT,b.lapC,b.factor,b.source];
 });
 return `<section class="phase9Details"><h4>التثبيت والتراكب المستقيم (mm) · 3.12.8</h4>${tbl(['Ø','Surface','T anchor','C anchor','T lap','C lap','Factor','BS 8110'],bond)}<p>عند إجهاد ${l('0.95fy')}. حسب الغطاء الاسمي المدخل؛ تحقّق من الغطاء الفعلي والكانات والوصلات. تُضبط ظروف الوصلات والبدلات للعنصر المحفوظ من جدول ${l('BBS')}.</p>
 <h4>التزاحم والتباعد الصافي · ${l('3.12.11')}</h4>${rows.map(x=>`<div class="phase9Check"><b>${x.label}</b><span>${l(`${mm(x.gap)} mm / min ${mm(x.min)} · ${tag(x.fit)}`)}${x.layout?` · ${l(`d = ${mm(x.d)} mm / ${x.layout.rows.join('+')}`)}`:''}</span><small>${l(`${x.ref} · ${x.max==null?'—':`max ${mm(x.max)} mm · ${tag(x.crack,x.partial)}`}`)}${x.layout?.congested?' · مزدحم في طبقة واحدة':''}</small></div>`).join('')}
 <p>حدود تباعد فقط وليست حساباً لعرض الشرخ. حد الكمرة لغلاف مرن دون إعادة توزيع حيث ينطبق؛ راجع المسافة لأقرب وجه واشتراطات الوجه الجانبي. ${rows.some(x=>x.partial)?'LIMIT PASS يعني اجتياز الحد الهندسي فقط؛ يلزم فحص إضافي وفق 3.12.11.2.7.':''}</p></section>`;
}
export function liveDetail(mode,p){
 const node=$(mode==='beam'?'#detailLive':'#labDetailLive'),xs=spacingChecks(mode,p),fail=xs.some(x=>!x.fit),two=xs.some(x=>x.layout?.congested);
 const button=$(mode==='beam'?'#beamAutoLayers':'#labAutoLayers');button.hidden=!(p.layerMode==='single'&&two);
 node.hidden=!(fail||two); node.textContent=fail?'⚠ ازدحام: عدّل العرض أو عدد القضبان أو اختر التوزيع التلقائي حيث يتاح.':two?'طبقتان تلقائياً: تغير العمق الفعّال d.':'';
}
const option=(value,title=value)=>`<option value="${H(value)}">${H(title)}</option>`;
const groupLabels={force:'القوة',stress:'الإجهاد',moment:'العزم',length:'الطول',mass:'الكتلة / الوزن المتداول'};
const dias=[10,12,16,20,25,32];
const refGroups={
 cover:['Table 3.3 · الغطاء', ['Exposure / الغطاء','C30','C35','C40','C45','C50'],[['Mild / خفيف',25,20,'20*','20*','20*'],['Moderate / متوسط','—',35,30,25,20],['Severe / شديد','—','—',40,30,25],['Very severe / شديد جداً','—','—','50†','40†',30],['Most severe / أقصى','—','—','—','—',50],['Max w/c',.65,.60,.55,.50,.45],['Min cement kg/m³',275,300,325,350,400]],'mm؛ ركام عادي 20 mm. * راجع شرط الركام ≤15 mm؛ † راجع التجمد؛ راجع ملاحظات الكبريتات والتآكل في الجدول الأصلي.'],
 minimum:['Table 3.25 · الحد الأدنى للتسليح',['Section','Ratio','fy 250 %','fy 460 %'],[['Pure tension','As/Ac',.8,.45],['Flanged web tension bw/b < 0.4','As/bwh',.32,.18],['Flanged web tension bw/b ≥ 0.4','As/bwh',.24,.13],['T flange in tension','As/bwh',.48,.26],['L flange in tension','As/bwh',.36,.20],['Rectangular flexure / slab in both directions','As/Ac',.24,.13],['Compression general','Asc/Acc',.4,.4],['Column / wall','Asc/Ac',.4,.4],['Compression flange','Asc/bhf',.4,.4],['Compression web','Asc/bwh',.2,.2],['Compression rectangular beam','Asc/Ac',.2,.2],['Transverse flange steel','Ast/hfl',.15,.15]],'Section 3.12.6 (ليس ضمن Table 3.25): الكمرات ≤4% لكل وجه شد/ضغط؛ الأعمدة المصبوبة رأسياً ≤6% وأفقياً ≤8% وعند الوصلات ≤10%؛ حديد الجدران الرأسي ≤4%.'],
 bond:['Table 3.27 · التثبيت والتراكب',['fcu','Steel','T anchor & basic lap','×1.4 lap','×2 lap','C anchor','C lap'],Object.entries(bondTable).flatMap(([f,t])=>Object.entries(t).map(([s,x])=>['C'+f,s.replace('plain','Plain ').replace('type2','Type 2 / '),...x])),'القيم مضاعفات Ø؛ يطبق أيضاً الحد الأدنى للتراكب. مقتطف للقضبان المتاحة في التطبيق.'],
 count:['Steel · العدد',['Ø mm','n','As mm²','kg/m'],dias.flatMap(d=>Array.from({length:16},(_,i)=>[d,i+1,mm(area(d)*(i+1)),(WEIGHT*d*d*(i+1)).toFixed(3)])),'الوزن لكل متر من مجموعة القضبان.'],
 grid:['Steel · التباعد',['Ø mm','@ mm','As mm²/m','kg/m²'],dias.flatMap(d=>[100,125,150,175,200,225,250,275,300].map(s=>[d,s,mm(area(d)*1000/s),(WEIGHT*d*d*1000/s).toFixed(3)])),'لكل اتجاه منفرد من شبكة واحدة.'],
};
export function initToolbox(){
 const dlg=$('#toolboxDialog'),body=$('#toolboxBody');
 const nav=$('#toolboxNav');
 const number=(id,name,value,min=0)=>`<label>${name}<input id="${id}" type="number" step="any" min="${min}" value="${value}" dir="ltr"></label>`;
 let current='picker';
 const pick=()=>{const val=s=>$(s).valueAsNumber,strip=$('#pickKind').value==='strip';$('#pickWidth').disabled=strip;$('#pickLink').disabled=strip;$('#pickLayers').disabled=strip;const a=rebarPicker(val('#pickAs'),strip?1000:val('#pickWidth'),{h:val('#pickH'),cover:val('#pickCover'),link:val('#pickLink'),layers:+$('#pickLayers').value,strip});$('#pickOut').innerHTML=a.length?tbl(['Bars','As mm²','Excess','Clear mm','d mm','Rows'],a.map(r=>[r.text,mm(r.A),`${mm(r.excess)}%`,mm(r.gap),mm(r.d),r.rows?.join('+')??'—'])):'لا توجد نتيجة ضمن الحدود المدخلة.';};
 function conv(reset){const g=$('#convGroup').value,a=Object.keys(units[g]);if(reset){$('#convFrom').innerHTML=$('#convTo').innerHTML=a.map(x=>option(x)).join('');$('#convTo').selectedIndex=1;}const v=convertUnits($('#convValue').valueAsNumber,g,$('#convFrom').value,$('#convTo').value);$('#convOut').textContent=Number.isFinite(v)?Number(v.toPrecision(10))+' '+$('#convTo').value:'—';}
 function refs(){const [title,heads,rows,notes]=refGroups[$('#refKind').value],q=$('#refQuery').value.trim().toLowerCase().split(/\s+/);const filtered=rows.filter(row=>q.every(t=>row.join(' ').toLowerCase().includes(t)||title.toLowerCase().includes(t)));$('#refOut').innerHTML=`<h4>${H(title)}</h4><p>${H(notes)}</p>${tbl(heads,filtered.map(row=>row.map(H)))}<small>${filtered.length} / ${rows.length}</small>`;}
 function render(){for(const x of nav.querySelectorAll('button')){const on=x.dataset.p9===current;x.classList.toggle('on',on);x.setAttribute('aria-pressed',String(on));}
  if(current==='picker'){body.innerHTML=`<div class="phase9Fields"><label>نوع المقطع<select id="pickKind">${option('beam','كمرة')}${option('strip','شريحة 1 m')}</select></label>${number('pickAs','As مطلوب (mm² أو mm²/m)',800,1)}${number('pickWidth','عرض الكمرة (mm)',300,1)}${number('pickH','العمق الكلي (mm)',500,1)}${number('pickCover','الغطاء (mm)',30)}${number('pickLink','قطر الكانة (mm)',8)}<label>أقصى عدد للطبقات<select id="pickLayers">${option('1')}${option('2')}</select></label></div><div id="pickOut" aria-live="polite"></div><p>ترشيح هندسي لا تصميم: ركام 20 mm، T460؛ للشريحة حد تباعد هندسي فقط.</p>`;body.oninput=pick;body.onchange=pick;pick();}
  else if(current==='converter'){body.innerHTML=`<div class="phase9Fields"><label>الكمية<select id="convGroup">${Object.entries(groupLabels).map(([k,v])=>option(k,v)).join('')}</select></label>${number('convValue','القيمة',1,'')}<label>من<select id="convFrom"></select></label><label>إلى<select id="convTo"></select></label></div><p id="convOut" dir="ltr" aria-live="polite"></p>`;body.onchange=e=>conv(e.target.id==='convGroup');body.oninput=e=>conv(e.target.id==='convGroup');conv(true);}
  else{body.innerHTML=`<div class="phase9Fields"><label>المرجع<select id="refKind">${Object.entries(refGroups).map(([k,v])=>option(k,v[0])).join('')}</select></label><label>بحث داخل الجدول<input id="refQuery" type="search" placeholder="C35, 150, Type 2"></label></div><div id="refOut" aria-live="polite"></div>`;body.oninput=refs;body.onchange=refs;refs();}
 }
 $('#showToolbox').onclick=()=>{render();dlg.showModal();};nav.onclick=e=>{const b=e.target.closest('[data-p9]');if(b){current=b.dataset.p9;render();}};
}
