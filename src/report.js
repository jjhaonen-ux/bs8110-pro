import {brandHeader,brandFooter,readBrand} from './branding.js';
import {detailHTML} from './phase9UI.js';
import {checkBeam,spacingFails,singleLayerBlocked} from './detailing.js';
import {phase8Model,phase8Visible} from './phase8Spec.js';
import {phase8Charts} from './phase8Viz.js';
import {sectionSVG,exportFlags} from './sections.js';
import {aggregateTakeoff,preliminary} from './takeoff.js';
import * as E from './bs8110Engine.js';
import {bridgeAssessment} from './truss.js';
import {plot} from './diagrams.js';
import {group} from './elements.js';
import {safe as h} from './escape.js';
import {checkBeamExtended,ribbedSlab,solidSlabExt,flatSlabExt,columnExt} from './phase13.js';
import {shapeSVG,inferShape} from './bbsShapes.js';
import {optimizeCuttingStock} from './cuttingStock.js';
const $=s=>document.querySelector(s);
const fmt=(n,d=2)=>Number.isFinite(n)?n.toFixed(d):'—';
const b=x=>`<bdi dir="ltr">${h(x)}</bdi>`;
const iso=x=>h(x).replace(/[A-Za-zΑ-ω0-9Øπ√±−+≥≤×Σ′][A-Za-zΑ-ω0-9Øπ√±−–+≥≤×Σ′.,:;/²³%· '=*-]*/g,m=>`<bdi dir="ltr">${m}</bdi>`);
const status=ok=>ok==null?'—':`<span class="memoStatus ${ok?'pass':'fail'}" dir="ltr">${ok?'PASS':'FAIL'}</span>`;
const tr=(cells,heading=false)=>`<tr>${cells.map(c=>heading?`<th>${c}</th>`:`<td>${c}</td>`).join('')}</tr>`;
const table=(headers,rows,cl='')=>`<table class="${cl}"><thead>${tr(headers,true)}</thead><tbody>${rows.map(c=>tr(c)).join('')}</tbody></table>`;
const tile=(title,contents)=>`<section class="memoTile"><h3>${title}</h3>${contents}</section>`;
const chunks=(a,n)=>Array.from({length:Math.ceil(a.length/n)},(_,i)=>a.slice(i*n,i*n+n));
const eq=(expression,ref,values='')=>`<div class="memoEq"><code dir="ltr">${h(expression)}</code><small dir="ltr">${h(ref)}</small>${values?`<strong dir="ltr">${h(values)}</strong>`:''}</div>`;
const checkTables=(rows)=>chunks(rows,12).map((part,i)=>tile(`نتائج الفحوص${i?' (تابع)':''}`,table(['الفحص','القيمة','معيار المقارنة','المرجع','الحالة'],part.map(x=>[iso(x.name),(x.ltr?b(x.value):iso(x.value)),(x.ltr?b(x.limit):iso(x.limit||'—')),iso(x.clause),status(x.ok)]),'memoChecks')));
const pair=(...plots)=>`<div class="memoPlots">${plots.join('')}</div>`;
function beam(p,r){
 const rows=[{name:'رتبة الخرسانة الدنيا',value:`C${p.fcu}`,limit:'≥ C25',clause:'3.1.7',ok:!r.fails.some(x=>x.group==='detail'&&x.code==='grade')}];
 const add=(name,value,limit,clause,ok)=>rows.push({name,value,limit,clause,ok});
 const bad=(...codes)=>r.fails.some(x=>codes.includes(x.code));
 const flex=r.sections.map(s=>{
  const spot=`${s.where} · x/L = ${s.at}`;
  add(`حديد الشد · ${spot}`,`${fmt(s.AsProv,1)} mm²`,`≥ ${fmt(Math.max(s.AsMin,s.AsReq),1)} mm²`,s.method==='eq1'?'3.4.4.5 (Eq. 1)':'Clause 3.4.4.4 / Table 3.25',s.AsProv>=Math.max(s.AsReq,s.AsMin));
  if(s.doubly){add('حديد الضغط',`${fmt(s.AsCompProv,1)} mm²`,`≥ ${fmt(Math.max(s.AsCompReq,.002*p.b*p.h),1)} mm²`,'Clause 3.4.4.4',s.AsCompProv>=Math.max(s.AsCompReq,.002*p.b*p.h));}
  const flEq=s.method==='eq1'?eq('As = [M + 0.1 fcu bw d (0.45d − hf)] / [0.95fy (d − 0.5hf)]','Clause 3.4.4.5 (Eq. 1) / Table 3.6',`bf = ${fmt(s.bf,0)} mm | βf = ${fmt(s.betaF,3)} | As = ${fmt(s.AsReq)} mm²`):s.method==='direct'||s.method==='directDoubly'?eq('Rectangular stress block direct integration (s = 0.9x; fcc = 0.67fcu/1.5)','Clause 3.4.4.1',`bf = ${fmt(s.bf,0)} mm | x = ${fmt(s.x,1)} mm | As = ${fmt(s.AsReq)} mm²`):'';
  const baseEq=['eq1','direct','directDoubly'].includes(s.method)?'':(s.doubly?eq('ΔM = (K−K′)fcu b d²; As′ = ΔM/[fsc(d−d′)]; As = K′fcu b d²/(0.95fy z) + As′fsc/(0.95fy)','Clause 3.4.4.4',`d′ = ${fmt(s.dc)} mm | fsc = ${fmt(s.fsc)} N/mm² | As′ = ${fmt(s.AsCompReq)} mm²`):eq('As = |M| × 10⁶ / (0.95fy z)','Clause 3.4.4.4'));
  return eq('K = |M| × 10⁶ / (b d² fcu); K′ = 0.156','Clause 3.4.4.4',`x/L = ${s.at} | M = ${fmt(s.M)} kN·m | d = ${fmt(s.d)} mm | K = ${fmt(s.K,4)}`)+flEq+(['eq1','direct','directDoubly'].includes(s.method)?'':eq('z = min[d(0.5 + √(0.25 − min(K,K′)/0.9)), 0.95d]','Clause 3.4.4.4',`z = ${fmt(s.z)} mm | 0.95fy = ${fmt(s.fyd)} N/mm²`))+baseEq+eq('As,check = max(As, As,min)','Table 3.25',`As = ${fmt(s.AsReq)} | As,min = ${fmt(s.AsMin)} | As,prov = ${fmt(s.AsProv)} mm²`);
 });
 const shear=r.supports.map(s=>{
  add(`قص وجه المسند · x/L = ${s.at}`,`${fmt(s.vFace)} N/mm²`,`≤ ${fmt(s.vmax)} N/mm²`,'3.4.5.2',s.maxOk);
  add(`كانات القص · x/L = ${s.at}`,`${fmt(s.provided,3)} mm²/mm`,`≥ ${fmt(s.required,3)} mm²/mm`,'3.4.5.3 / Table 3.7',s.areaOk);
  return eq('Vd = max(0, V − w d/1000); v = Vd × 1000/(b d)','3.4.5.10',`x/L = ${s.at} | V = ${fmt(s.V)} kN | Vd = ${fmt(s.Vd)} kN | v = ${fmt(s.v)} N/mm²`)+eq('vc = 0.79 ρ^(1/3) D (min(40,fcu)/25)^(1/3) / 1.25','Table 3.8, Note 2',`vc = ${fmt(s.vc)} N/mm² | vface = ${fmt(s.vFace)} | vmax = ${fmt(s.vmax)}`)+eq('ρ = clamp(100 As/bd, 0.15, 3); D = max(Dmin, (400/d)^(1/4))','Table 3.8',`Dmin = ${s.provided>=s.minRatio?'1.00':'0.67'}`)+eq(s.designed?'Asv/sv ≥ b(v−vc)/(0.95fyv)':'Asv/sv ≥ 0.4b/(0.95fyv)','Table 3.7',`Required ${fmt(s.required,3)} | Provided ${fmt(s.provided,3)} mm²/mm`);
 });
 const torBlock=r.torsion?.checked?tile('الالتواء · BS 8110-2:1985 Section 2.4',
  eq('vt = 2T / [hmin² (hmax − hmin/3)]','BS 8110-2 §2.4.4 (Eq. 2)',`T = ${fmt(r.torsion.torque)} kN·m | vt = ${fmt(r.torsion.vt)} | vt,min = ${fmt(r.torsion.vtMin)} | vtu = ${fmt(r.torsion.vtu)} N/mm²`)
  +eq('v + vt ≤ vtu; if y1 < 550: vt ≤ vtu × y1/550','BS 8110-2 §2.4.5 / Table 2.3',`v + vt = ${fmt(r.torsion.combinedStress)} | x1 = ${fmt(r.torsion.x1,0)} | y1 = ${fmt(r.torsion.y1,0)} mm`)
  +(r.torsion.needsTorsion?eq('Asv/sv > T / [0.8 x1 y1 (0.87 fyv)]; As > (Asv/sv)(fyv/fy)(x1 + y1)','BS 8110-2 §2.4.7 (γm = 1.15)',`Asv/sv,tor = ${fmt(r.torsion.AsvSvTor,3)} mm²/mm | As,tor = ${fmt(r.torsion.AsTor,0)} mm² | sv ≤ ${fmt(r.torsion.svMaxTor,0)} mm`):'<p>vt ≤ vt,min — لا يلزم تسليح التواء إضافي وفق Table 2.4.</p>')):'';
 if(r.torsion?.checked){
  add('قص والتواء مشترك (v + vt)',`${fmt(r.torsion.combinedStress)} N/mm²`,`≤ ${fmt(r.torsion.vtu)} N/mm²`,'BS 8110-2 §2.4.5',r.torsion.combOk&&r.torsion.smallOk);
  if(r.torsion.needsTorsion){
   add('كانات الالتواء الخارجية',`${fmt(r.torsion.outerLegsProv,3)} mm²/mm`,`≥ ${fmt(r.torsion.AsvSvTor,3)} mm²/mm`,'BS 8110-2 §2.4.7',r.torsion.linksOk);
   add('حديد الالتواء الطولي الإضافي',`${fmt(r.torsion.AsLongExcess,0)} mm²`,`≥ ${fmt(r.torsion.AsTor,0)} mm²`,'BS 8110-2 §2.4.7',r.torsion.longOk);
  }
 }
 const d=r.deflection;
 add('تباعد الكانات',`${p.sv} mm`,'sv ≤ 0.75d','3.4.5.5',!bad('spacing'));
 add('توزيع أرجل الكانات',`${p.legs}`,'≤ d / 150 mm','3.4.5.5',!bad('legs'));
 add('الترخيم',fmt(d.actual),`≤ ${fmt(d.allow)}`,'Tables 3.9–3.11',d.ok);
 add('الغطاء الخرساني',`${p.cover} mm`,r.cover.table===null?'رتبة غير مسموحة':`≥ ${r.cover.need} mm`,'Table 3.3 / 3.3.1.2–3',r.cover.ok);
 if(r.fire?.checked){
  add(`غطاء الحريق (${r.fire.fireHours}h)`,`${p.cover} mm`,`≥ ${r.fire.coverReq} mm`,'Table 3.4',r.fire.coverOk);
  add(`عرض الكمرة للحريق (${r.fire.fireHours}h)`,`${p.b} mm`,`≥ ${r.fire.dimReq} mm`,'Figure 3.2',r.fire.dimOk);
 }
 for(const [name,lim,ref,keys] of [['تركيب القضبان','طبقتان كحد أقصى؛ مسافات صافية','3.12.11.1',['fit','overlap']],['نسبة الحديد العليا','≤ 4% لكل وجه','3.12.6.1',['maxSteel']],['تباعد حديد الشد','للغطاء حتى 50 mm','Table 3.28',['barSpacing']],['تقييد حديد الضغط','إذا كان مطلوباً','3.12.7.1',['containment']],['الاستقرار الجانبي','حد البحر غير المدعوم','3.4.1.6',['slender']]])add(name,'—',lim,ref,(keys[0]==='barSpacing'&&p.cover>50||keys[0]==='containment'&&!r.sections.some(s=>s.doubly))?null:!bad(...keys));
 const m=x=>r.analysis.M(x/p.L),v=x=>r.analysis.V(x/p.L),marks=p.support==='cantilever'?[0]:[0,p.L/2,p.L];
 const forces=tile('الحمل والتحليل',eq('w = 1.4(Gk,add + SW) + 1.6Qk','Table 2.1',`SW = ${fmt(r.sw)} | Gk = ${fmt(r.Gk)} | w = ${fmt(r.w)} kN/m`)+eq(p.support==='simple'?'Mmid = wL²/8; |Vsupport| = wL/2':p.support==='cantilever'?'Mroot = −wL²/2; Vroot = wL':'F = wL; M = αFL; V = βF',r.analysis.envelope?'Table 3.5':'Static equilibrium')+pair(plot('BMD','kN·m',p.L,m,marks,true),plot('SFD','kN',p.L,v,[0,p.L]))+(r.analysis.envelope?'<p>منحنيات توضيحية لقيم الغلاف؛ ليست مخططات اتزان لحالة تحميل واحدة.</p>':''));
 return {ok:r.ok,notes:[rcScope,...r.warnings,...r.fails.map(x=>x.msg)],blocks:[forces,...flex.map((x,i)=>tile(`الانحناء · المقطع ${i+1}`,x)),...shear.map((x,i)=>tile(`القص · المسند ${i+1}`,x)),...(torBlock?[torBlock]:[]),tile('حدود الخدمة والغطاء',eq('L/d,allow = (L/d)basic × kL × MFt × MFc','Tables 3.9, 3.10, 3.11',`${fmt(d.basic,1)} × ${fmt(d.long)} × ${fmt(d.mfT)} × ${fmt(d.mfC)} = ${fmt(d.allow)} | Actual = ${fmt(d.actual)}`)+eq('cover,min = max(Table 3.3, Ømax−Ølink, 20 mm)','Table 3.3 / 3.3.1.2–3',`Provided ${p.cover} mm | Required ${r.cover.need??'N/A'} mm`)),...checkTables(rows)]};
}
const rcScope='تُقيّم فقط الحالات والمعادلات المعروضة. التصميم الصريح للالتواء يخضع للبند 3.4.5.13 → BS 8110-2:1985 Sec 2.4، والمنشآت المائية لـ BS 8007 (خارج نطاق هذه النسخة).';
const grid=(r,p)=>eq('dX = h−cover−ØX/2; dY = h−cover−ØX−ØY/2','Section geometry',`dX = ${fmt(p.h-p.cover-p.dx/2)} mm | dY = ${fmt(p.h-p.cover-p.dx-p.dy/2)} mm`)+eq('K = |M|10⁶/(1000 d² fcu); As = |M|10⁶/(0.95fy z) for K ≤ 0.156','Clause 3.4.4.4 / Table 3.25',`As,prov = ${fmt(E.area(p.dx)*1000/p.sx)} / ${fmt(E.area(p.dy)*1000/p.sy)} mm²/m (X/Y)`);
const noPlot='<p>لا ينتج هذا النموذج منحنيات عزم وقص على طول العنصر؛ تُعرض قيم المقاطع والمحيطات التي حسبها المحرك، دون رسم منحنيات غير محسوبة.</p>';
function others(mode,p,r){
 let equations='',plots='';
 if(mode==='ribbed'){
  const isCont=p.support==='contEnd'||p.support==='contInt';
  equations=eq('sc = bw + clearDist; wRib = (1.4Gk + 1.6Qk) × sc/1000',p.twoWay?'Clause 3.6.2 (Waffle) / Table 2.1':'Section 3.6 / Table 2.1',`sc = ${fmt(r.sc,0)} mm | h = ${fmt(r.hTotal,0)} mm | w = ${fmt(r.wArea)} kN/m² | wRib = ${fmt(r.wRib)} kN/m`)
   +(r.topFlex?eq('M− = support hogging (b = bw, flange in tension); Table 3.25 = 0.26%/0.48%','Clause 3.6.2 / 3.4.4.4',`M− = ${fmt(r.Mneg)} kN·m/rib | As,top req = ${fmt(r.topSupportAs,0)} mm²/rib`):'')
   +eq('v = Vd × 1000 / (bv d); v ≤ min(0.8√fcu, 5 N/mm²)','Clause 3.6.4.2 (Eq. 22)',`bv = ${fmt(r.bv,0)} mm | v = ${fmt(r.v)} | vc = ${fmt(r.vc)} N/mm²`)
   +eq('As,mesh ≥ 0.12% × hf × 1000; sp ≤ 0.5 sc','Clause 3.6.6.2',`Mesh req = ${fmt(r.meshReq,0)} | prov = ${fmt(r.meshProv,0)} mm²/m`);
  const mLabel='kN·m / rib'+(r.analysis.envelope?' · Table 3.5 envelope':'');
  plots=pair(plot('BMD · per rib',mLabel,p.L,x=>r.analysis.M(x/p.L),[0,p.L/2,p.L],true),plot('SFD · per rib','kN / rib',p.L,x=>r.analysis.V(x/p.L),[0,p.L]))+(isCont&&r.analysis.envelope?'<p>منحنيات توضيحية لقيم الغلاف المستمر (Table 3.5)؛ ليست مخطط اتزان لحالة تحميل واحدة.</p>':'');
 }else if(['slab','flat'].includes(mode)){
  equations=eq('w = 1.4(Gk,add+24h/1000) + 1.6Qk','Table 2.1',`w = ${fmt(r.w)} kN/m²`)+grid(r,p);
  if(mode==='slab')equations+=eq('m = α w lx² (or β w lx²)',''+r.table,`ly/lx = ${fmt(p.ly/p.lx)} | lx = ${fmt(p.lx)} m`);
  else equations+=eq(p.frames?'M = Mframe (input); Mstrip = M × distribution factor':'M = 0.086 w W L² (where applicable); Mstrip = M × distribution factor','3.7.2.7 / Table 3.18')+(r.critical?eq('Vt = w × Atrib; v = 1000 Veff/(u d); acrit = 1.5d','3.7.6–3.7.7 / Table 3.8',`Vt = ${fmt(r.vt)} kN | u = ${fmt(r.critical.u)} mm | v = ${fmt(r.critical.v)} | vc = ${fmt(r.vc)} N/mm²`):'');
 }else if(mode==='stairs'){
  equations=eq('Lf = nG/1000; L = Lf + 2a; cos θ = G/√(G²+R²)','3.10.1–3.10.2',`Lf = ${fmt(r.flight)} m | L = ${fmt(r.L)} m`)+eq('V = (wf Lf + 2wl a)/2; Mmid = V L/2 − wl a (L/2−a/2) − wf Lf²/8','3.10.2.1',`wf = ${fmt(r.wf)} | wl = ${fmt(r.wl)} kN/m | V = ${fmt(r.V)} kN | M = ${fmt(r.M)} kN·m`)+grid(r,p);
  const u=(t)=>Math.max(0,t),a=p.land,f=r.flight;
  const v=x=>r.V-r.wl*x-(r.wf-r.wl)*u(x-a)+(r.wf-r.wl)*u(x-a-f);
  const m=x=>r.V*x-r.wl*x*x/2-(r.wf-r.wl)*u(x-a)**2/2+(r.wf-r.wl)*u(x-a-f)**2/2;
  plots=pair(plot('BMD','kN·m / 1 m strip',r.L,m,[r.L/2],true),plot('SFD','kN / 1 m strip',r.L,v,[0,r.L]));
 }else if(mode==='column'){
  equations=eq('le = β lo; slenderness = le/min(b,h)','Tables 3.19 / 3.20',`β = ${fmt(r.beta)} | le = ${fmt(r.le)} mm`)+eq('Nuz = (0.45 fcu Ac + 0.95fy As)/1000','3.8.3.1',`Nuz = ${fmt(r.Nuz)} kN | N = ${p.N} kN`)+eq('ea = (le/b′)² h/2000 for slender columns; Madd = N ea/1000','Table 3.21 / Eq. 32–35',`Madd = ${fmt(r.Madd)} kN·m`)+eq('MEd = max(|Minput| + Madd, N emin/1000); ΣF = N; MR = Σ(F z)','3.8.2.4 / 3.8.4.1 / Fig. 3.3',`MEd = ${fmt(r.M)} kN·m`);
 }else if(mode==='pad'){
  equations=eq('qs = (Gk+Qk)/(LB); qu = (1.4Gk+1.6Qk)/(LB)','SLS / Table 2.1',`qs = ${fmt(r.qs)} | qu = ${fmt(r.qu)} kN/m²`)+eq('a = (L−cx)/2; mface = qu a²/2; Vd = qu max(0,a−d/1000)','3.11.3.1–4 / Table 3.8')+eq('v = (qu × Aoutside) × 1000 / (u d); acrit = 1.5 dmean','3.11.3.4 / 3.7.7')+grid(r,p);
  if(r.critical){const a=(p.L-p.cx/1000)/2;plots=pair(plot('BMD · X','kN·m/m, face → free edge',a,x=>r.qu*(a-x)**2/2,[0],true),plot('SFD · X','kN/m, face → free edge',a,x=>r.qu*(a-x),[0]));}
 }
 return {ok:r.rows.every(x=>x.ok!==false),notes:[rcScope,...r.notes],blocks:[tile('خطوات الحساب',equations+(plots||noPlot)),...checkTables(r.rows)]};
}
function bridge(p){
 const r=bridgeAssessment(p), rows=[{name:'استمرار سطح الطريق',ok:r.connected,value:`${p.nodes.filter(n=>n.deck).length} عقدة على السطح`,limit:'مسار متصل 0–10 m',clause:'نموذج الجملون'}, {name:'استقرار مصفوفة الجساءة',ok:r.stable,value:r.stable?'مصفوفة قابلة للحل':'آلية أو عدم استقرار',limit:'K غير مفردة',clause:'نموذج الجملون'}];
 r.envelope.forEach((s,i)=>rows.push({name:`عضو ${p.members[i].a}–${p.members[i].b}`,value:`${fmt(s.N)} kN @ ${s.x<0?'بدون شاحنة':`${s.x} m`}`,limit:`${fmt(s.cap)} kN | ${fmt(100*s.util,1)}%`,ok:s.util<1,clause:'Yield / Euler',ltr:true}));
 return {ok:r.ok,notes:['نموذج جملون مستوٍ، مفاصل مثالية، نصف الحمل على كل جانب. لا يشمل الوصلات أو الصدمات أو الانبعاج الكلي. لا ينطبق كود الخرسانة BS 8110.'],blocks:[tile('خطوات التحليل',eq('K u = F; N = (EA/L) B u','Linear elastic pin-jointed truss',`Truck = ${p.weight} kN | E = 200 GPa | A = 450 mm² | I = 360,000 mm⁴`)+eq('Nt,R = fy A; Nc,R = min(fy A, π²EI/L²)','Material yield / Euler (K = 1)',`fy = 250 N/mm² | Peak = ${r.peak?fmt(100*r.peak.r.max,1)+'%':'N/A'}`)+noPlot),...checkTables(rows),...chunks(p.nodes,12).map(l=>tile('جدول العقد',table(['العقدة','x (m)','y (m)','المسند'],l.map(n=>[b(n.id),b(n.x),b(n.y),b(n.support)]))))]};
}
 const runners={beam:p=>checkBeam(p,q=>checkBeamExtended(q,E.checkDesign)),slab:solidSlabExt,ribbed:ribbedSlab,flat:flatSlabExt,stairs:E.stairs,column:columnExt,pad:E.padFoundation};
function qBlocks(els,summary=false){
 const q=aggregateTakeoff(els),note=`<p class="takeoffNote">${h(preliminary)}</p>`,num=x=>b(fmt(x,3));
 const plan=summary&&q.bars.length?optimizeCuttingStock(q.bars,{stockMm:12000,minReuseMm:600}):null;
 const rows=summary?[]:chunks(q.bars,10).map((part,i)=>tile(`تفريد الحديد · BBS (BS 8666)${i?' (تابع)':''}`,table(['الرمز','النوع/الكود','الشكل','العدد','القاعدة mm','عكفة mm','تراكب mm','القطع mm','الوزن kg'],part.map(x=>{const sh=inferShape(x.shape,x.label,x.dims);return [b(x.mark),b(`${x.type}/${sh.code}`),shapeSVG(sh.code,sh.dims,68,30),b(x.qty),num(x.base),num(x.hook),num(x.overlap),num(x.cut),num(x.weight)];}),'takeoff')+note));
 if(!q.bars.length&&!q.grades.length)return [];
 const cutHtml=plan?tile('ملخص خطة قص الأسياخ (12 m)',table(['النوع','عدد الأسياخ','نظري kg','مشترى kg','هالك %','فائض m'],plan.groups.map(g=>[b(g.type),b(g.stockBars),num(g.theoKg),num(g.stockKg),num(g.wastePct),num(g.reuseMm/1000)]),'takeoff')+`<p>إجمالي الأسياخ التجارية: ${b(plan.totalStockBars)} × 12m · نسبة الهالك الكلية: ${b(fmt(plan.totalWastePct,1)+'%')}.</p>`):'';
 return [...rows,tile(summary?'حصر المشروع بالكامل · BOQ':'إجمالي الحديد والخرسانة والشدات · BOQ',table(['القطر mm','الوزن kg'],q.diam.map(([d,w])=>[b(d),num(w)]),'takeoff')+`<p>الحديد: ${b(fmt(q.kg,3)+' kg')} / ${b(fmt(q.kg/1000,6)+' t')}، بمعامل ${b('0.006165 × Ø² kg/m')}${q.blocks?` · بلوك هوردي تقديري: ${b(q.blocks)}`:''}.</p>`+table(['الرتبة','الخرسانة m³','الشدات m²'],q.grades.map(r=>[b('C'+r.grade),num(r.volume),num(r.form)]),'takeoff')+note+`<p>أكواد BS 8666 توضيحية: ${b('00')} مستقيم، ${b('11')} حرف L، ${b('51')} كانة مغلقة، ${b('99*')} شكل خاص.</p>`),...(cutHtml?[cutHtml]:[]),...chunks(q.results.flatMap(x=>x.notes.map(t=>`${x.name}: ${t}`)),8).map(a=>tile('حدود الحصر',`<ul>${a.map(t=>`<li>${iso(t)}</li>`).join('')}</ul>`))];
}
function model(el,spec){
 const {mode:m,p}=el;
 const blocked=el.incomplete||(m==='beam'&&singleLayerBlocked(p)?'ازدحام على طبقة واحدة. اختر التوزيع التلقائي أو غيّر التسليح.':'')||(m==='pad'&&el.warnings?.length?el.warnings.join(' '):'');
 const r8=blocked?null:phase8Model(m,p);
 const c=r8?{ok:r8.rows.every(x=>x.ok!==false),notes:r8.notes,blocks:[...(phase8Charts(m,r8)?[tile('مخططات التحليل',`<div class="phasePrint">${phase8Charts(m,r8)}</div>`)]:[]),...checkTables(r8.rows)]}:blocked?{ok:null,notes:[blocked],blocks:[tile('الفحص غير مكتمل',`<p class="takeoffNote">${iso(blocked)} لا يمكن اعتماد فحص التصميم.</p>`)]}:m==='bridge'?bridge(p):m==='beam'?beam(p,runners[m](p)):others(m,p,runners[m](p));
 const extras=el.trace?.length? [tile('الأحمال المرتبطة',`<p dir="ltr">${el.g==null?'':`Gk ${fmt(el.g)} kN | Qk ${fmt(el.q)} kN | N(ULS) ${fmt(el.N)} kN`}</p><ul>${el.trace.map(s=>`<li>${b(s)}</li>`).join('')}</ul>`)] : [];

 const values=m==='bridge'?[['وزن الشاحنة',b(`${p.weight} kN`)],['المواد',b('fy = 250 N/mm²')],['عدد الأعضاء',b(p.members.length)],['معامل الخرسانة والغطاء','غير منطبق']]:spec.filter(([k])=>phase8Visible(m,p,k)&&!(['mx','my'].includes(k)&&!p.explicit)&&!(['px','nx','py','ny'].includes(k)&&!p.frames)).map(([k,l,a,_,d,u])=>[iso(l),blocked&&el.derived?.includes(k)?'غير مكتمل':Array.isArray(a)?(['fy','fyv'].includes(k)?b(`${p[k]} N/mm²`):['dx','dy','dBot','dTop','dia','link','linkDia','tor'].includes(k)&&p[k]?b(`Ø${p[k]} mm`):iso(a.find(x=>x[0]===p[k])?.[1]??p[k])):b(`${el.derived?.includes(k)?fmt(p[k],2):p[k]} ${u||''}`)]);
 if(m!=='bridge')values.push([iso('γm (حديد التسليح) · Table 2.2'),b(`γm = ${E.GAMMA.steel}; fyd = 0.95fy = ${fmt(.95*p.fy)} N/mm²`)],[iso('γm (خرسانة / قص) · Table 2.2'),b(`${E.GAMMA.concrete} / ${E.GAMMA.shear}`)]);
 let pairs=[];for(let i=0;i<values.length;i+=2)pairs.push([...values[i],...(values[i+1]??['',''])]);
 const flags=[...new Set([...c.notes,...exportFlags(el)])];
 return [tile('المعطيات والمواد',table(['المعطى','القيمة','المعطى','القيمة'],pairs,'memoInputs')),...extras,...c.blocks,
 ...(m==='bridge'?[]:[tile('التثبيت والتراكب والتباعد',detailHTML(m,p,el.detail,false)),tile('المقاطع التنفيذية الأولية · 2D',`<div class="detailSVG">${sectionSVG(el)}</div><p class="takeoffNote">${h(preliminary)}</p>`),...qBlocks([el])]),
 ...chunks(flags,10).map(a=>tile('ملاحظات ونطاق التطبيق',`<ul>${a.map(x=>`<li>${iso(x)}</li>`).join('')}</ul>`)),{ok:m!=='bridge'&&c.ok!==null&&spacingFails(m,p)?false:c.ok,blocked}];
}
export function createMemo(project,els,spec){
 const dialog=$('#memoDialog'),root=$('#memoPages'),print=$('#printRoot');root.replaceChildren();root.style.zoom='1';print.replaceChildren();$('#printMemo').disabled=true;
 if(!dialog.open)dialog.showModal();$('#memoScroll').scrollTop=0;
 const brand=readBrand(), date=new Date(), dateText=[date.getFullYear(),date.getMonth()+1,date.getDate()].map(x=>String(x).padStart(2,'0')).join('-');
 const assemble=()=>{
  const pages=[];
  for(const el of (els.length>1?[{mode:'summary',name:'حصر المشروع'},...els]:els)){const content=el.mode==='summary'?[...qBlocks(els,true),{ok:null}]:model(el,spec(el.mode)),c=content.pop();if(!content.length)continue;let body,section;
   const add=()=>{section=document.createElement('article');section.className='memoPaper calcPaper';section.innerHTML=`<div class="memoHead"><div><p>مختبر المنشآت / مذكرة حسابية</p><h2 dir="auto">${h(project)}</h2>${brandHeader(brand)}<p>${h(group[el.mode]?.[0]??'ملخص الكميات')} / <bdi dir="auto">${h(el.name)}</bdi></p></div><div class="memoMeta">${b(dateText)}<br>${el.mode==='bridge'?'تحليل جملون خطي':b('BS 8110-1:1997')}<br>${c.blocked?'<span class="memoStatus fail">غير مكتمل</span>':status(c.ok)}<br><small>للفحوص المعروضة</small></div></div><div class="memoBody"></div><div class="memoFooter"><span>فحوص محدودة. ليست اعتماداً للتنفيذ.</span>${brandFooter(brand)}<bdi class="memoPageNo" dir="ltr"></bdi></div>`;root.append(section);body=section.querySelector('.memoBody');pages.push(section);};
   add();for(const part of content){body.insertAdjacentHTML('beforeend',part);if(body.scrollHeight>body.clientHeight&&body.children.length>1){const last=body.lastElementChild;add();body.append(last);}}
  }
  pages.forEach((p,i)=>{p.querySelector('.memoPageNo').textContent=`${i+1} / ${pages.length}`;});
  print.replaceChildren(...pages.map(p=>p.cloneNode(true)));resizeMemo();$('#printMemo').disabled=false;
 };
 // Measure at the same physical width as print after Arabic fonts have loaded.
 Promise.resolve(document.fonts?.load('600 12px StructuraArabic','مختبر المنشآت')).catch(()=>{}).then(()=>{if(dialog.open)assemble();}).catch(()=>{if(dialog.open)root.textContent='تعذّر إعداد المذكرة. أغلق المعاينة وراجع معطيات العنصر.';});
}

function resizeMemo(){const scroll=$('#memoScroll');if($('#memoDialog').open)$('#memoPages').style.zoom=String(Math.min(1,Math.max(.37,(scroll.clientWidth-18)/(210*96/25.4))));}
window.addEventListener('resize',resizeMemo);
