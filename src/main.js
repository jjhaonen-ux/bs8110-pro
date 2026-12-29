import {initSettings} from './settings.js';
import {beamLayout,checkBeam} from './detailing.js';
import {detailHTML,liveDetail,initToolbox} from './phase9UI.js';
import {precise,bindPrecise} from './precise.js';
import {initPro} from './pro.js';
import * as E from './bs8110Engine.js';
import { plot } from './diagrams.js';
import { sectionSVG } from './sections.js';
import { sectionDXF } from './dxf.js';
import { saveFile, dataBlob } from './native.js';
import { PRESETS, validateEdgeCases, fixAdvice, toast } from './ux.js';
import { initIcons, icon } from './icons.js';
import { initMotion } from './motion.js';
import { createScene } from './scene.js';
import { checkBeamExtended, FIRE_HOURS } from './phase13.js';
import { openAutoDesign, openSectionCompare, syncUndoChip } from './optUI.js';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// keep English terms, numbers and formulas left-to-right inside Arabic text
const ar = (s) => esc(s).replace(/(?:&lt;|&gt;|[A-Za-z0-9(√−\-′])(?:&lt;|&gt;|[A-Za-z0-9'′²³√\/.=≤≥+×%()\-–, |:])*(?:[A-Za-z0-9'′²³%)])/g, (m) => `<bdi dir="ltr">${m}</bdi>`);
const f = (v, d = 0) => (Number.isFinite(v) ? v.toFixed(d) : '—');

const DEFAULTS = { shape: 'rect', b: 300, h: 550, hf: 150, bfActual: 1200, fireHours: 0, torque: 0, cover: 30, fcu: 30, fy: 460, fyv: 250, L: 6, support: 'simple', gk: 15, qk: 10, selfWeight: true,
  exposure: 'mild', qc: false, nBot: 4, dBot: 20, nTop: 2, dTop: 12, layerMode:'auto', linkDia: 10, sv: 200, legs: 2 };
let p = { ...DEFAULTS }, r, shown = null, vp = '3d', scene;
const emit=(type)=>document.dispatchEvent(new CustomEvent(type,{detail:{mode:'beam',p:{...p},r}}));

const SUPPORTS = [['simple', 'بسيط'], ['cantilever', 'كابولي'], ['contEnd', 'مستمر: بحر طرفي'], ['contInt', 'مستمر: بحر داخلي']];
const chips = (vals, fmt = (v) => v) => ({ type: 'chips', opts: vals.map((v) => [v, fmt(v)]) });
const step = (min, max, s, unit) => ({ type: 'step', min, max, step: s, unit });
const TABS = {
  section: ['المقطع', [['shape', 'شكل المقطع', { type: 'chips', opts: [['rect', 'مستطيل'], ['T', 'T-Beam'], ['L', 'L-Beam']] }],
    ['b', 'العرض b / العصب bw', step(150, 800, 25, 'mm')], ['h', 'العمق h', step(200, 1200, 25, 'mm')],
    ['hf', 'سماكة الشفة hf', step(75, 400, 25, 'mm')], ['bfActual', 'العرض الفعلي للشفة bf', step(300, 3500, 50, 'mm')],
    ['cover', 'الغطاء cover', step(15, 75, 5, 'mm')],
    ['fcu', 'الخرسانة fcu', chips(E.GRADES, (v) => 'C' + v)], ['fy', 'حديد رئيسي fy', chips([250, 460])]]],
  steel: ['التسليح', [['nBot', 'عدد الأسياخ السفلية', step(2, 12, 1, '')], ['dBot', 'قطر السفلي', chips([10, 12, 16, 20, 25, 32])],
    ['nTop', 'عدد الأسياخ العلوية', step(2, 12, 1, '')], ['dTop', 'قطر العلوي', chips([10, 12, 16, 20, 25, 32])],
    ['layerMode','توزيع القضبان',{type:'chips',opts:[['single','طبقة واحدة'],['auto','تلقائي (حتى طبقتين)']]}], ['linkDia', 'قطر الكانات Links', chips([6, 8, 10, 12])], ['sv', 'تباعد الكانات sv', step(50, 500, 25, 'mm')],
    ['legs', 'أرجل الكانة', chips([2, 4])], ['fyv', 'حديد الكانات fyv', chips([250, 460])]]],
  span: ['البحر والأحمال', [['support', 'نوع المساند', { type: 'chips', opts: SUPPORTS }], ['L', 'البحر الفعّال L', step(1, 14, 0.5, 'm')],
    ['gk', 'حمل ميت إضافي Gk', step(0, 100, 2.5, 'kN/m')], ['qk', 'حمل حي Qk', step(0, 100, 2.5, 'kN/m')],
    ['torque', 'عزم الالتواء T (BS 8110-2)', step(0, 200, 2, 'kN·m')],
    ['selfWeight', 'إضافة وزن الكمرة (24 kN/m³)', { type: 'chips', opts: [[true, 'نعم'], [false, 'لا']] }]]],
  env: ['البيئة والحريق', [['exposure', 'بيئة التعرض', { type: 'chips', opts: [['mild', 'Mild معتدلة'], ['moderate', 'Moderate متوسطة'], ['severe', 'Severe قاسية']] }],
    ['qc', 'ضبط جودة منتظم (3.3.5.3): تخفيض الرتبة 5', { type: 'chips', opts: [[false, 'لا'], [true, 'نعم']] }],
    ['fireHours', 'مقاومة الحريق (Table 3.4 / Fig. 3.2)', chips(FIRE_HOURS, (v) => (v === 0 ? 'غير مفحوص' : `${v}h`))]]],
};
let tab = 'section';
const openGroups = new Set(['section']);

function renderPresets() {
  const host = $('#beamPresets'); if (!host) return;
  host.innerHTML = `<span class="presetTag">${icon('preset')} قوالب:</span>` + PRESETS.beam.map((x, i) => `<button type="button" data-bpreset="${i}">${esc(x.label)}</button>`).join('');
}

function renderControls() {
  $('#tabs').innerHTML = Object.entries(TABS).map(([k, [name]]) => `<button role="tab" data-tab="${k}" class="${k === tab ? 'on' : ''}">${name}</button>`).join('');
  $('#fields').innerHTML = Object.entries(TABS).map(([k, [name, items]]) => {
    const bodyHtml = items.filter(([key]) => !(['hf', 'bfActual'].includes(key) && (p.shape || 'rect') === 'rect')).map(([key, label, c]) => {
      const body = c.type === 'chips'
        ? `<div class="chips">${c.opts.map(([v, t]) => `<button data-set="${key}" data-val="${v}" class="${p[key] === v ? 'on' : ''}">${ar(t)}</button>`).join('')}</div>`
        : precise(key, label, p[key], c.min, c.max, c.step, c.unit);
      return `<div class="field ${c.type}"><label>${ar(label)}</label>${body}</div>`;
    }).join('');
    return `<details class="accCard" data-acc="${k}" ${openGroups.has(k) || k === tab ? 'open' : ''}><summary><span>${name}</span>${icon('chevron', 'chev')}</summary><div class="accBody">${bodyHtml}</div></details>`;
  }).join('');
}

function renderViewport() {
  const is3d = vp === '3d', is2d = vp === '2d', isCh = vp === 'charts';
  const stage = $('#stage');
  stage?.classList.toggle('vp-2d', is2d);
  stage?.classList.toggle('vp-charts', isCh);
  $('#view').hidden = !is3d;
  const v2 = $('#beamInline2d'), vc = $('#beamChart');
  if (v2) {
    v2.hidden = !is2d;
    if (is2d) {
      try { v2.innerHTML = `<div class="inlineSvgWrap">${sectionSVG({ name: 'Beam', mode: 'beam', p })}</div><button type="button" id="beamExpand2d" class="expandChip">${icon('expand')} تكبير وتصدير</button>`; }
      catch { v2.innerHTML = '<p class="note">راجع أبعاد المقطع لإظهار الرسم.</p>'; }
    }
  }
  if (vc) {
    vc.hidden = !isCh;
    if (isCh) vc.innerHTML = r?.layoutBlocked ? '<p class="note">أزل ازدحام الطبقة الواحدة لعرض المخططات.</p>' : diagrams();
  }
  for (const b of document.querySelectorAll('#stage [data-bvp]')) {
    const on = b.dataset.bvp === vp; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on));
  }
  const activeDesign = $('#mode').value === 'beam' && !document.querySelector('dialog.tabPane[open]');
  scene?.setVisible(is3d && activeDesign);
}

function renderHud() {
  const host = $('#beamHud'); if (!host || !r) return;
  const issues = validateEdgeCases('beam', p);
  if (r.layoutBlocked) {
    host.innerHTML = `<div class="hudRow"><span class="hudBadge bad">FAIL</span><strong class="hudTitle">ازدحام في طبقة واحدة</strong></div>${issues.map((m) => `<p class="hudWarn">${icon('warn')} ${ar(m)}</p>`).join('')}`;
    return;
  }
  const asRatio = Math.max(...r.sections.map((s) => s.AsReq / Math.max(1, s.AsProv)));
  const vRatio = Math.max(...r.supports.map((s) => s.vFace / Math.max(0.01, s.vmax)));
  const dRatio = r.deflection.actual / Math.max(0.1, r.deflection.allow);
  const gov = Math.max(asRatio, vRatio, dRatio);
  const pct = Number.isFinite(gov) ? Math.min(999, Math.round(gov * 100)) : 0;
  const state = issues.length ? 'warn' : r.ok ? 'pass' : 'fail';
  const label = issues.length ? 'تحذير' : r.ok ? 'PASS' : `FAIL (${uniq(r.fails).length})`;
  const sGov = r.sections.reduce((a, s) => (s.AsReq / Math.max(1, s.AsProv) > a.AsReq / Math.max(1, a.AsProv) ? s : a));
  host.innerHTML = `<div class="hudRow">
      <span class="hudBadge ${state}" dir="ltr">${label}</span>
      <div class="hudUtil"><small>الاستغلال الأقصى</small><span class="meter${gov > 1 ? ' over' : ''}"><i style="width:${Math.min(100, pct)}%"></i></span><b dir="ltr">${pct}%</b></div>
      <div class="hudMeta" dir="ltr"><span><b>As</b> ${f(sGov.AsReq)}/${f(sGov.AsProv)}</span><span><b>L/d</b> ${f(r.deflection.actual, 1)}/${f(r.deflection.allow, 1)}</span><span><b>v</b> ${f(Math.max(...r.supports.map((s) => s.vFace)), 2)}</span></div>
    </div>${issues.map((m) => `<p class="hudWarn">${icon('warn')} ${ar(m)}</p>`).join('')}`;
}

function update(keep=false) {
  r = checkBeam(p,q=>checkBeamExtended(q,E.checkDesign));
  shown = null;
  $('#banner').hidden = true;
  const tf = r.sections[0];
  $('#live').innerHTML = [['d', f(tf.d) + ' mm'], ...(r.flange?[['bf',f(r.flange.bf)+' mm']]:[]), ['w', f(r.w, 1) + ' kN/m'], ['M', f(Math.abs(tf.M), 0) + ' kNm'], ['As', f(tf.AsProv) + ' mm²']]
    .map(([k, v]) => `<span><b>${k}</b> ${v}</span>`).join('');
  if(r.layoutBlocked)$('#live').innerHTML='<span>التصميم متوقف: ازدحام طبقة واحدة</span>';
  liveDetail('beam',p);
  $('#legend').innerHTML = `<i class="t"></i>${p.support.startsWith('cont') ? 'أسياخ الشد (سفلي بالمنتصف، علوي عند المسند)' : 'أسياخ الشد'}${p.support.startsWith('cont') ? '' : '<i class="c"></i>ضغط/تعليق'}<i class="l"></i>Links`;
  renderHud();
  renderViewport();
  scene?.build(p, r, null);
  if(!keep)renderControls();
  emit('designchange');
}

function animate() {
  const t0 = performance.now();
  const tick = (now) => {
    if (!shown) return;
    const k = Math.min(1, (now - t0) / 900);
    scene?.build(p, r, shown, Math.max(0.1, k));
    if (k < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

// Demand ÷ capacity for the three checks that have a direct ratio. Display only; the engine decides pass/fail.
function summary() {
  const top = (list) => Math.max(...list);
  const kpi = (label, value, ratio) => `<div class="kpi${ratio > 1 ? ' over' : ''}"><small>${label}</small><b dir="ltr">${value}</b>${ratio === undefined ? '' : `<span class="meter" aria-hidden="true"><i style="width:${Math.min(100, ratio * 100).toFixed(1)}%"></i></span>`}</div>`;
  const as = top(r.sections.map((s) => s.AsReq / s.AsProv)), v = top(r.supports.map((s) => s.vFace / s.vmax)), d = r.deflection.actual / r.deflection.allow;
  const gov = r.sections.reduce((a, s) => (s.AsReq / s.AsProv > a.AsReq / a.AsProv ? s : a));
  return `<div class="kpis">${kpi('Mmax', `${f(top(r.sections.map((s) => Math.abs(s.M))), 1)} kN·m`)}${kpi('Vmax', `${f(top(r.supports.map((s) => Math.abs(s.V))), 1)} kN`)}${kpi('As المطلوب', `${f(gov.AsReq)} mm²`)}${kpi('As req / prov', `${f(as * 100)} %`, as)}${kpi('v / vmax', `${f(v * 100)} %`, v)}${kpi('L/d الفعلي / المسموح', `${f(d * 100)} %`, d)}</div>`;
}
function diagrams() {
  const marks = p.support === 'cantilever' ? [0] : [0, p.L / 2, p.L];
  return `<div class="sheetPlots">${plot('BMD', 'kN·m' + (r.analysis.envelope ? ' · Table 3.5 envelope' : ''), p.L, (x) => r.analysis.M(x / p.L), marks, true)}${plot('SFD', 'kN', p.L, (x) => r.analysis.V(x / p.L), [0, p.L])}</div>`;
}

const uniq = (list) => [...new Map(list.map((x) => [x.msg, x])).values()];

function results() {
  if(r.layoutBlocked){$('#sheetBody').innerHTML='<div class="verdict bad">لا يمكن تحليل هذا الترتيب بطبقة واحدة</div>'+`<p class="fixTip">${fixAdvice({code:'fit'})}</p>`+detailHTML('beam',p);$('#sheet').hidden=false;return;}
  const names = { moment: 'العزم', shear: 'القص', deflection: 'الترخيم', cover: 'الغطاء والحريق', detail: 'التفاصيل' };
  const rows = (list) => `<table dir="ltr">${list.map(([a, b]) => `<tr><th>${a}</th><td>${b}</td></tr>`).join('')}</table>`;
  const detail = {
    moment: r.sections.map((s) => `<h4>${s.where}: ${ar('M = ' + f(Math.abs(s.M), 1) + ' kNm')}</h4>` + rows([['d', f(s.d) + ' mm'],
      ...(s.bf&&s.bf>p.b?[['bf (Clause 3.4.1.5)',f(s.bf)+' mm'],['βf (Table 3.6)',f(s.betaF,3)],['Method',s.method==='eq1'?'Eq. 1 (NA below flange)':s.inFlange?'NA in flange':'Direct 3.4.4.1']]:[]),
      ["K = M/(bd²fcu)", `${f(s.K, 4)} ${s.doubly ? '&gt;' : '≤'} K' = ${f(s.Kprime??0.156,3)}`], ['z', f(s.z) + ' mm'],
      ['As required', f(s.AsReq) + ' mm²'], ['As min (T3.25)', f(s.AsMin) + ' mm²'], ['As provided', f(s.AsProv) + ' mm²'],
      ...(s.doubly ? [["As' required", f(s.AsCompReq) + ' mm²'], ["As' provided", f(s.AsCompProv) + ' mm²'], ["f's", f(s.fsc) + ' N/mm²']] : [])])).join(''),
    shear: r.supports.map((s, i) => `<h4>${p.support === 'cantilever' ? 'عند المسند' : i === 0 ? 'المسند الأيسر' : 'المسند الأيمن'}</h4>` + rows([['V (support)', f(s.V, 1) + ' kN'], ['V at d', f(s.Vd, 1) + ' kN'], ['v max check', `${f(s.vFace, 2)} ≤ ${f(s.vmax, 2)}`],
      ['v at d', f(s.v, 2) + ' N/mm²'], ['vc', f(s.vc, 2) + ' N/mm²'], ['Asv/sv required', f(s.required, 3)], ['Asv/sv provided', f(s.provided, 3)], ['sv ≤ 0.75d', `${p.sv} ≤ ${f(s.svMax)}`]])).join('')
      + (r.torsion?.checked ? `<h4>الالتواء (BS 8110-2:1985 Sec 2.4)</h4>` + rows([
        ['T (torque)', f(r.torsion.torque, 1) + ' kN·m'],
        ['vt / vt,min / vtu', `${f(r.torsion.vt, 2)} / ${f(r.torsion.vtMin, 2)} / ${f(r.torsion.vtu, 2)} N/mm²`],
        ['v + vt ≤ vtu', `${f(r.torsion.combinedStress, 2)} ≤ ${f(r.torsion.vtu, 2)} (${r.torsion.combOk ? 'PASS' : 'FAIL'})`],
        ...(r.torsion.isSmall ? [['Small section (y1<550)', `${f(r.torsion.maxVt, 2)} ≤ ${f(r.torsion.smallLim, 2)}`]] : []),
        ...(r.torsion.needsTorsion ? [
          ['Asv/sv torsion (outer 2)', `${f(r.torsion.AsvSvTor, 3)} / ${f(r.torsion.outerLegsProv, 3)} mm²/mm`],
          ['Asv/sv combined', `${f(r.torsion.AsvSvTotal, 3)} / ${f(r.torsion.allLegsProv, 3)} mm²/mm`],
          ['As,tor longitudinal', `${f(r.torsion.AsTor, 0)} / ${f(r.torsion.AsLongExcess, 0)} mm²`],
          ['sv ≤ min(x1,y1/2,200)', `${p.sv} ≤ ${Math.floor(r.torsion.svMaxTor)} mm`],
        ] : [['Torsion steel', 'vt ≤ vt,min (not required)']]),
      ]) : ''),
    deflection: rows([['basic L/d (T3.9)', f(r.deflection.basic,1) + (r.deflection.long < 1 ? ` × 10/L` : '')], ['fs', f(r.deflection.fs) + ' N/mm²'], ['M/bd²', f(r.deflection.mbd, 2)], ['MF tension (T3.10)', f(r.deflection.mfT, 2)],
      ["MF compression (T3.11)", f(r.deflection.mfC, 2)], ['allowable L/d', f(r.deflection.allow, 1)], ['actual L/d', f(r.deflection.actual, 1)]]),
    cover: rows([['nominal cover', p.cover + ' mm'], ['Table 3.3', r.cover.table === null ? 'not permitted' : r.cover.table + ' mm'], ['required (durability)', r.cover.need ? r.cover.need + ' mm' : '—'],
      ...(r.fire?.checked?[['Fire cover (Table 3.4)',`${p.cover} ≥ ${r.fire.coverReq} mm (${r.fire.coverOk?'PASS':'FAIL'})`],['Min width (Fig. 3.2)',`${p.b} ≥ ${r.fire.dimReq} mm (${r.fire.dimOk?'PASS':'FAIL'})`]]:[])]) + (r.fire?.checked?'':`<p class="note">${ar('لتفعيل فحص مقاومة الحريق اختر عدد الساعات من تبويب «البيئة والحريق».')}</p>`),
    detail: rows([['links', p.legs + ' legs Ø' + p.linkDia + ' @ ' + p.sv], ['bottom layers', r.layouts.bottom.rows.join(' + ')], ['top layers', r.layouts.top.rows.join(' + ')]]),
  };
  const cards = Object.keys(names).map((k) => {
    const bad = uniq(r.fails.filter((x) => x.group === k));
    return `<details class="card ${bad.length ? 'bad' : 'good'}" ${bad.length ? 'open' : ''}><summary><span>${bad.length ? '✗' : '✓'} ${names[k]}</span><em>${bad.length ? 'راسب' : 'ناجح'}</em></summary>
      ${bad.map((x) => `<p class="msg">${ar(x.msg)}<br><small>البند المخالف: <bdi dir="ltr">BS 8110 · ${esc(x.clause)}</bdi></small><span class="fixTip">${fixAdvice(x)}</span></p>`).join('')}${detail[k]}</details>`;
  }).join('');
  $('#sheetBody').innerHTML = `<div class="verdict ${r.ok ? 'good' : 'bad'}">${r.ok ? 'التصميم ناجح ✓' : `التصميم فاشل: ${uniq(r.fails).length} مخالفة`}</div>
    ${summary()}
    <p class="note">${ar(`الحمل الأقصى 1.4Gk + 1.6Qk = ${r.w.toFixed(1)} kN/m، حيث Gk = ${r.Gk.toFixed(1)} kN/m. الحمل الميت المفيد (beneficial) 1.0Gk = ${r.load.beneficial.toFixed(1)} kN/m.`)}</p>
    ${diagrams()}
    ${r.warnings.map((w) => `<p class="warn">⚠ ${ar(w)}</p>`).join('')}${cards}${detailHTML('beam',p)}
    <p class="note">${ar('أداة تعليمية، وليست بديلاً عن مراجعة مهندس. التصميم الصريح للالتواء مضمّن وفق BS 8110-2:1985 Sec 2.4، والمنشآت المائية تخضع لـ BS 8007.')}</p>`;
  $('#sheet').hidden = false;
  $('#sheet').scrollTop = 0;
}

function check() {
  r = checkBeam(p,q=>checkBeamExtended(q,E.checkDesign)); shown = r;
  const b = $('#banner');
  if (!r.ok) {
    const main = r.fails.find((x) => x.group === 'moment') || r.fails.find((x) => x.group === 'shear') || r.fails[0];
    b.innerHTML = `${ar(main.msg)} <small><bdi dir="ltr">BS 8110 · ${esc(main.clause)}</bdi></small>`;
    b.className = 'bad';
  } else { b.innerHTML = 'التصميم يحقق كل الفحوصات ✓'; b.className = 'good'; }
  b.hidden = false;
  if (vp !== '3d') { vp = '3d'; renderViewport(); }
  scene?.setView('front');
  if(!r.layoutBlocked)animate();
  results();
}

function quickSavePng() {
  try {
    if (vp === '3d' && scene) {
      const dataUrl = scene.snapshot();
      saveFile(dataBlob(dataUrl), 'beam-3d.png'); toast('تم تجهيز صورة 3D', 'good');
      return;
    }
    const svgEl = $(vp === '2d' ? '#beamInline2d .inlineSvgWrap svg' : '#beamChart svg');
    if (!svgEl) return toast('لا يوجد رسم متاح للتصدير حالياً', 'warn');
    const xml = new XMLSerializer().serializeToString(svgEl);
    const url = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml;charset=utf-8' })), im = new Image();
    im.onload = () => { const c = document.createElement('canvas'); c.width = (im.width || 850) * 2; c.height = (im.height || 420) * 2; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url); c.toBlob((blob) => { if (blob) { saveFile(blob, `beam-${vp}.png`); toast('تم حفظ الصورة', 'good'); } }); };
    im.onerror = () => { URL.revokeObjectURL(url); toast('تعذّر تصدير الصورة', 'bad'); };
    im.src = url;
  } catch { toast('تعذّر التقاط الصورة', 'bad'); }
}

document.addEventListener('click', (ev) => {
  const t = ev.target.closest('button'); if (!t) return;
  const d = t.dataset;
  if (d.bvp) { vp = d.bvp; renderViewport(); }
  else if (d.bpreset != null) { const pr = PRESETS.beam[+d.bpreset]; if (pr) { p = { ...DEFAULTS, ...pr.v }; update(); toast(`تم تحميل قالب: ${pr.label}`, 'good'); } }
  else if (d.tab) { tab = d.tab; openGroups.add(tab); renderControls(); $('#fields .accCard[data-acc="' + tab + '"]')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
  else if (d.set) { const v = d.val === 'true' ? true : d.val === 'false' ? false : Number.isNaN(+d.val) ? d.val : +d.val; p[d.set] = v; update(); }
  else if (d.view) { vp = '3d'; renderViewport(); scene?.setView(d.view); }
  else if (t.id === 'beamCamReset') { vp = '3d'; renderViewport(); scene?.resetView(); toast('أُعيد ضبط الكاميرا'); }
  else if (t.id === 'beamQuickDxf') { try { saveFile(new Blob([sectionDXF({ name: 'Beam', mode: 'beam', p }, 'R2000')], { type: 'application/dxf' }), 'beam-R2000.dxf'); toast('تم تجهيز ملف DXF', 'good'); } catch { toast('تعذّر إنشاء DXF', 'bad'); } }
  else if (t.id === 'beamQuickPng') quickSavePng();
  else if (t.id === 'beamExpand2d') $('#showSection')?.click();
  else if (t.id === 'ghost') scene?.toggleGhost();
  else if (t.id === 'beamAutoLayers') { p.layerMode = 'auto'; update(); toast('تم تفعيل التوزيع التلقائي (طبقتان)', 'good'); }
  else if (t.id === 'beamAutoDesign') openAutoDesign('beam', p, (next) => { p = { ...DEFAULTS, ...next }; update(); });
  else if (t.id === 'beamCompare') openSectionCompare('beam', p, (next) => { p = { ...DEFAULTS, ...next }; update(); });
  else if (t.id === 'check') check();
  else if (t.id === 'close' || t.id === 'show3d') $('#sheet').hidden = true;
  else if (t.id === 'results') results();
  else if (t.id === 'reset') { p = { ...DEFAULTS }; update(); toast('أُعيدت القيم الافتراضية'); }
});

$('#fields').addEventListener('toggle', (e) => {
  const det = e.target; if (!det.matches?.('details.accCard')) return;
  if (det.open) openGroups.add(det.dataset.acc); else openGroups.delete(det.dataset.acc);
}, true);

document.addEventListener('navsync', () => {
  const isBeam = $('#mode').value === 'beam' && !document.querySelector('dialog.tabPane[open]');
  scene?.setVisible(isBeam && vp === '3d');
});

function openBeam(){
 if(!scene&&!$('#view').childNodes.length){try{scene=createScene($('#view'));}catch{$('#view').innerHTML='<p class="note">تعذر تشغيل العرض ثلاثي الأبعاد (WebGL). الحسابات تعمل.</p>';}}
 syncUndoChip('beam',(next)=>{p={...DEFAULTS,...next};update();});
 renderPresets();
 update();
}
bindPrecise($('#fields'),(k,n)=>{p[k]=n;update(true);});
const beamAPI={spec:Object.values(TABS).flatMap(x=>x[1]).map(([k,l,c])=>[k,l,...(c.type==='chips'?[c.opts]:[c.min,c.max,c.step,c.unit])]),defaults:()=>({...DEFAULTS}),load(o){p={...DEFAULTS,...o};update();},adopt(o){Object.assign(p,o);update(true);},state(){return {p,r};}};
import {initLab} from './lab.js';
const lab=initLab(openBeam);
initSettings();
initPro(beamAPI,lab);
initToolbox();
initIcons();
initMotion();
if(location.search.includes('qa=1'))window.__beam={set(o){Object.assign(p,o);update();},check,get result(){return r;}};
