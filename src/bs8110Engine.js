/**
 * bs8110Engine.js  -  RC rectangular beam design checks to BS 8110-1:1997
 * Pure ES module, no dependencies.
 * Units: mm, N/mm2, kN, kN/m, kNm, m (span).
 *
 * Scope: rectangular beams, uniform load, no torsion, no axial load, no moment
 * redistribution, no bent-up bars. Not covered: fire cover (Table 3.4), crack
 * width calculation, anchorage / laps / curtailment.
 */

export const GAMMA = { steel: 1.05, concrete: 1.5, shear: 1.25 };          // Table 2.2
export const LOAD = { dead: 1.4, imposed: 1.6, deadBeneficial: 1.0 };      // Table 2.1
export const K_PRIME = 0.156;          // 3.4.4.4, redistribution <= 10 %
export const HAGG = 20;                // assumed max aggregate size, mm
export const UNIT_WEIGHT = 24;         // kN/m3, assumed (not from BS 8110-1)
export const ES = 200000;              // N/mm2, Figure 2.2
export const GRADES = [25, 30, 35, 40, 45, 50];
export const BASIC_LD = { cantilever: 7, simple: 20, contEnd: 26, contInt: 26 }; // Table 3.9

// Table 3.3, nominal cover (mm). Columns: C30, C35, C40, C45, C50+.  null = not permitted.
export const COVER_TABLE = {
  mild:     [25, 20, 20, 20, 20],
  moderate: [null, 35, 30, 25, 20],
  severe:   [null, null, 40, 30, 25],
};

export const area = (dia) => Math.PI * dia * dia / 4;

/** Table 2.1, combination 1 */
export function loads(gk, qk) {
  return { ultimate: LOAD.dead * gk + LOAD.imposed * qk, beneficial: LOAD.deadBeneficial * gk };
}

/** Table 3.3. qc = true applies the 3.3.5.3 grade relaxation (5 N/mm2). */
export function requiredCover(exposure, fcu, qc = false) {
  // Clause 3.3.5.3 permits relaxing C30, C35, C40 and C45 by 5 N/mm2 (not C50 to C45).
  const grade = qc && fcu <= 40 ? fcu + 5 : fcu;
  if (grade < 30) return null;
  const col = Math.min(4, Math.floor((grade - 30) / 5));
  return COVER_TABLE[exposure][col];
}

/** 3.4.4.4 flexural design. M in kNm. Returns required steel areas. */
export function flexure({ M, b, d, dc, fcu, fy }) {
  const Mn = Math.abs(M) * 1e6;
  const K = Mn / (b * d * d * fcu);
  const fyd = 0.95 * fy;                            // rounded factor specified in 3.4.4.4
  const doubly = K > K_PRIME;
  const Ks = doubly ? K_PRIME : K;
  const z = Math.min(d * (0.5 + Math.sqrt(0.25 - Ks / 0.9)), 0.95 * d);
  const x = (d - z) / 0.45;
  let AsComp = 0, fsc = 0, AsReq;
  if (!doubly) {
    AsReq = Mn / (0.95 * fy * z);
  } else {
    // 0.95fy unless strain compatibility gives less (d'/x > 0.37 for fy 460)
    fsc = Math.max(0, Math.min(0.95 * fy, ES * 0.0035 * (x - dc) / x));
    const extra = (K - K_PRIME) * fcu * b * d * d;
    AsComp = fsc > 0 && d > dc ? extra / (fsc * (d - dc)) : Infinity;
    AsReq = K_PRIME * fcu * b * d * d / (0.95 * fy * z) + (Number.isFinite(AsComp) ? AsComp * fsc / (0.95 * fy) : Infinity);
  }
  return { K, Kprime: K_PRIME, z, x, doubly, AsReq, AsCompReq: AsComp, fsc: doubly ? fsc : 0, fyd };
}

/** Table 3.8 (equation in Note 2). minLinks: links give >= 0.4 N/mm2. */
export function vcDesign({ As, b, d, fcu, minLinks = true }) {
  const rho = Math.min(3, Math.max(0.15, 100 * As / (b * d)));
  const depth = Math.max(minLinks ? 1 : 0.67, Math.pow(400 / d, 0.25));
  const grade = Math.cbrt(Math.min(40, Math.max(25, fcu)) / 25);
  return 0.79 * Math.cbrt(rho) * depth / GAMMA.shear * grade;
}
export const vMax = (fcu) => Math.min(0.8 * Math.sqrt(fcu), 5);              // 3.4.5.2

/** 3.4.5 / Table 3.7. V = shear at support, Vd = shear at d from support (kN). */
export function shear({ V, Vd, As, b, d, fcu, fyv, AsvProv, sv }) {
  const fy = Math.min(fyv, 460);
  const vFace = Math.abs(V) * 1e3 / (b * d);
  const v = Math.max(0, Math.abs(Vd)) * 1e3 / (b * d);
  const provided = AsvProv / sv;
  const minRatio = 0.4 * b / (0.95 * fy);
  const vc = vcDesign({ As, b, d, fcu, minLinks: provided >= minRatio });
  const designed = v > vc + 0.4;
  const required = designed ? b * (v - vc) / (0.95 * fy) : minRatio;
  return { vFace, v, vc, vmax: vMax(fcu), required, minRatio, provided, designed,
           svMax: 0.75 * d, maxOk: vFace <= vMax(fcu), areaOk: provided >= required - 1e-9, spacingOk: sv <= 0.75 * d + 1e-9 };
}

/** Table 3.10, equation 7 and equation 8 (beta_b = 1) */
export function mfTension({ M, b, d, fy, AsReq, AsProv }) {
  const fs = 2 * fy * AsReq / (3 * AsProv);
  const mbd = Math.abs(M) * 1e6 / (b * d * d);
  return { fs, mbd, mf: Math.min(2, 0.55 + (477 - fs) / (120 * (0.9 + mbd))) };
}
/** Table 3.11, equation 9 */
export function mfCompression({ AsComp, b, d }) {
  const p = 100 * AsComp / (b * d);
  return Math.min(1.5, 1 + p / (3 + p));
}

/** Arrange n bars of one size in up to two layers; returns centroid cover depth. */
export function barLayout({ n, dia, b, cover, link }) {
  const inner = b - 2 * (cover + link);
  const gap = Math.max(HAGG + 5, dia);                    // 3.12.11.1
  const perLayer = Math.max(0, Math.floor((inner + gap) / (dia + gap)));
  const fits = perLayer >= 2 && n <= 2 * perLayer;
  const first = perLayer >= 2 ? Math.min(n, perLayer) : n;
  const rows = [first, n - first].filter((c) => c > 0);
  const vGap = Math.max(14, dia);
  let sum = 0;
  rows.forEach((c, i) => { sum += c * (cover + link + dia / 2 + i * (dia + vGap)); });
  const clear = first > 1 ? (inner - first * dia) / (first - 1) : inner;
  const xs = (c) => Array.from({ length: c }, (_, i) => c === 1 ? b / 2 : cover + link + dia / 2 + i * (inner - dia) / (c - 1));
  return { fits, perLayer, rows, centroid: sum / n, clear, area: n * area(dia), rowXs: rows.map((c, i) => i === 0 ? xs(c) : xs(first).slice(0, c)), vGap };
}

/**
 * Forces for the support types. w = ultimate load kN/m, L = effective span m.
 * Continuous cases use Table 3.5 (envelope values, F = w L).
 */
export function analyse(support, w, L) {
  const F = w * L;
  switch (support) {
    case 'simple':
      return { sections: [{ id: 'mid', at: 0.5, face: 'bottom', M: w * L * L / 8 }],
               supports: [{ at: 0, face: 'bottom', V: F / 2 }, { at: 1, face: 'bottom', V: F / 2 }],
               M: (t) => w * L * L * t * (1 - t) / 2, V: (t) => F * (0.5 - t) };
    case 'cantilever':
      return { sections: [{ id: 'sup', at: 0, face: 'top', M: -w * L * L / 2 }],
               supports: [{ at: 0, face: 'top', V: F }],
               M: (t) => -w * L * L * (1 - t) * (1 - t) / 2, V: (t) => F * (1 - t) };
    case 'contEnd': case 'contInt': {
      const end = support === 'contEnd';
      const m0 = end ? 0 : -0.08 * F * L, mm = (end ? 0.09 : 0.07) * F * L, m1 = (end ? -0.11 : -0.08) * F * L;
      const v0 = (end ? 0.45 : 0.55) * F, v1 = (end ? 0.6 : 0.55) * F;
      const sections = [{ id: 'mid', at: 0.5, face: 'bottom', M: mm }, { id: 'sup1', at: 1, face: 'top', M: m1 }];
      if (!end) sections.push({ id: 'sup0', at: 0, face: 'top', M: m0 });
      // Illustrative curve through the Table 3.5 values (not one equilibrium diagram)
      const M = (t) => m0 * 2 * (t - 0.5) * (t - 1) - mm * 4 * t * (t - 1) + m1 * 2 * t * (t - 0.5);
      return { sections, supports: [{ at: 0, face: end ? 'bottom' : 'top', V: v0 }, { at: 1, face: 'top', V: v1 }],
               M, V: (t) => v0 - (v0 + v1) * t, envelope: true };
    }
    default: throw new Error('unknown support ' + support);
  }
}

/** Full design check. */
export function checkDesign(p) {
  const { b, h, cover, fcu, fy, fyv, L, support, gk, qk, selfWeight = true, exposure = 'mild', qc = false,
          nBot, dBot, nTop, dTop, linkDia, sv, legs = 2 } = p;
  const sw = selfWeight ? UNIT_WEIGHT * b * h / 1e6 : 0;
  const Gk = gk + sw;
  const load = loads(Gk, qk);
  const w = load.ultimate;
  const an = analyse(support, w, L);
  const layouts = {
    bottom: barLayout({ n: nBot, dia: dBot, b, cover, link: linkDia }),
    top: barLayout({ n: nTop, dia: dTop, b, cover, link: linkDia }),
  };
  const dia = { bottom: dBot, top: dTop };
  const other = (f) => (f === 'bottom' ? 'top' : 'bottom');
  const dOf = (face) => h - layouts[face].centroid;
  const fails = [], warnings = [];
  const fail = (group, code, clause, msg, at, face) => fails.push({ group, code, clause, msg, at, face });
  if (fcu < 25) fail('detail', 'grade', '3.1.7', 'رتبة الخرسانة أقل من C25.');

  // ---- flexure ----
  const Ac = b * h;
  const minPct = fy >= 460 ? 0.13 : 0.24;                       // Table 3.25
  const sections = an.sections.map((s) => {
    const face = s.face, d = dOf(face), dc = layouts[other(face)].centroid;
    const r = flexure({ M: s.M, b, d, dc, fcu, fy });
    const AsProv = layouts[face].area, AsCompProv = layouts[other(face)].area;
    const AsMin = minPct / 100 * Ac;
    const where = s.id === 'mid' ? 'منتصف البحر' : 'المسند';
    const barsName = face === 'bottom' ? 'السفلي' : 'العلوي';
    const need = Math.max(r.AsReq, AsMin);
    let ok = true;
    if (AsProv < need) {
      ok = false;
      const byMin = AsMin > r.AsReq;
      fail('moment', byMin ? 'minSteel' : 'flexure', byMin ? '3.12.5.3 (Table 3.25)' : '3.4.4.4',
        `حديد الشد ${barsName} عند ${where} غير كافٍ: الموجود As = ${Math.round(AsProv)} mm² والمطلوب ${Number.isFinite(need) ? Math.round(need) : '—'} mm².`, s.at, face);
    }
    if (r.doubly) {
      const AscNeed = Math.max(r.AsCompReq, 0.002 * Ac);
      if (AsCompProv < AscNeed) {
        ok = false;
        fail('moment', 'compression', '3.4.4.4', `عند ${where}: K = ${r.K.toFixed(3)} > K' = 0.156، ويلزم حديد ضغط As' = ${Number.isFinite(AscNeed) ? Math.round(AscNeed) : '—'} mm² (الموجود ${Math.round(AsCompProv)} mm²). كبّر h أو b أو زد حديد الضغط.`, s.at, face);
      }
      // 3.12.7.1 containment of compression bars
      const cd = dia[other(face)];
      if (linkDia < Math.max(6, cd / 4) || sv > 12 * cd)
        fail('detail', 'containment', '3.12.7.1', `حديد الضغط يحتاج كانات قطرها ≥ ${Math.max(6, cd / 4)} mm وتباعدها ≤ ${12 * cd} mm.`, s.at, face);
    }
    return { ...s, d, dc, ...r, AsProv, AsCompProv, AsMin, ok, where };
  });
  for (const face of ['bottom', 'top']) {
    const L_ = layouts[face], name = face === 'bottom' ? 'السفلي' : 'العلوي';
    if (!L_.fits) fail('detail', 'fit', '3.12.11.1', `أسياخ الحديد ${name} لا تتسع في العرض b حتى على صفين (المسافة الصافية ≥ max(25 mm, قطر السيخ)).`, 0.5, face);
    if (L_.area > 0.04 * Ac) fail('detail', 'maxSteel', '3.12.6.1', `الحديد ${name} يتجاوز 4% من مساحة المقطع.`, 0.5, face);
  }
  if (layouts.top.centroid + layouts.bottom.centroid >= h - 25) fail('detail', 'overlap', '3.12.11.1', 'الحديد العلوي والسفلي متداخلان: العمق h صغير.', 0.5, 'bottom');

  // tension bar spacing, Table 3.28 (0 % redistribution), cover <= 50 mm
  const maxClear = fy >= 460 ? 155 : 280;
  for (const face of new Set(an.sections.map((s) => s.face))) {
    const lay = layouts[face];
    if (cover <= 50 && lay.clear > maxClear + 0.5)
      fail('detail', 'barSpacing', '3.12.11.2.3 (Table 3.28)', `المسافة الصافية بين أسياخ الشد ${Math.round(lay.clear)} mm أكبر من ${maxClear} mm. استخدم أسياخًا أكثر.`, face === 'bottom' ? 0.5 : (support === 'cantilever' ? 0 : 1), face);
  }

  // ---- shear ----
  const AsvProv = legs * area(linkDia);
  const supports = an.supports.map((s) => {
    const d = dOf(s.face);
    const Vd = Math.max(0, s.V - w * d / 1000);                   // 3.4.5.10
    const r = shear({ V: s.V, Vd, As: layouts[s.face].area, b, d, fcu, fyv, AsvProv, sv });
    return { ...s, d, Vd, ...r };
  });
  const gov = supports.reduce((a, c) => (c.required / c.provided > a.required / a.provided ? c : a));
  const maxS = supports.reduce((a, c) => (c.vFace > a.vFace ? c : a));
  if (!maxS.maxOk) fail('shear', 'vmax', '3.4.5.2', `إجهاد القص v = ${maxS.vFace.toFixed(2)} N/mm² أكبر من الحد الأقصى ${maxS.vmax.toFixed(2)}. لا تكفي الكانات: كبّر المقطع.`, maxS.at, maxS.face);
  if (!gov.areaOk) fail('shear', 'links', '3.4.5.3 (Table 3.7)', `الكانات غير كافية: Asv/sv = ${gov.provided.toFixed(3)} والمطلوب ${gov.required.toFixed(3)} mm²/mm.`, gov.at, gov.face);
  const minD = Math.min(...supports.map((s) => s.d), ...sections.map((s) => s.d));
  if (sv > 0.75 * minD) fail('shear', 'spacing', '3.4.5.5', `تباعد الكانات ${sv} mm أكبر من 0.75d = ${Math.floor(0.75 * minD)} mm.`, gov.at, gov.face);

  // transverse leg arrangement, 3.4.5.5
  const inner = b - 2 * cover - linkDia;
  const legXs = legs > 1 ? Array.from({ length: legs }, (_, i) => cover + linkDia / 2 + i * inner / (legs - 1)) : [b / 2];
  const legGap = legs > 1 ? inner / (legs - 1) : inner;
  const tensionFaces = new Set(an.sections.map((s) => s.face));
  let far = false;
  for (const face of tensionFaces) for (const x of layouts[face].rowXs.flat()) if (Math.min(...legXs.map((l) => Math.abs(l - x))) > 150 + 0.5) far = true;
  if (far || legGap > minD) fail('shear', 'legs', '3.4.5.5', 'المسافة العرضية بين أرجل الكانات كبيرة (سيخ شد يبعد أكثر من 150 mm عن أقرب رجل، أو التباعد > d). استخدم 4 أرجل.', gov.at, gov.face);

  // ---- deflection ----
  const key = sections[0];                                      // midspan, or support for cantilever
  const basic = BASIC_LD[support];
  const long = L > 10 && support !== 'cantilever' ? 10 / L : 1;    // 3.4.6.4
  const t = mfTension({ M: key.M, b, d: key.d, fy, AsReq: Math.min(key.AsReq, 1e9), AsProv: key.AsProv });
  const mfC = mfCompression({ AsComp: key.AsCompProv, b, d: key.d });
  const mfT = Math.max(0, t.mf);
  const allow = basic * long * mfT * mfC;
  const actual = L * 1000 / key.d;
  const deflection = { basic, long, mfT, mfC, fs: t.fs, mbd: t.mbd, allow, actual, ok: actual <= allow };
  if (!deflection.ok) fail('deflection', 'deflection', '3.4.6 (Tables 3.9–3.11)', `الترخيم غير مقبول: L/d = ${actual.toFixed(1)} أكبر من المسموح ${allow.toFixed(1)}. زد العمق h أو حديد الشد/الضغط.`, support === 'cantilever' ? 1 : 0.5, key.face);

  // ---- cover ----
  const table = requiredCover(exposure, fcu, qc);
  const barMin = Math.max(dBot, dTop) - linkDia;                  // 3.3.1.2
  const coverRes = { table, barMin, ok: true };
  if (table === null) {
    coverRes.ok = false;
    fail('cover', 'grade', '3.3.3 (Table 3.3)', `رتبة C${fcu} غير مسموحة لبيئة التعرض المختارة. ارفع رتبة الخرسانة${!qc ? '، أو فعّل ضبط الجودة المنتظم (3.3.5.3)' : ''}.`);
  } else {
    const need = Math.max(table, barMin, HAGG);
    coverRes.need = need;
    if (cover < need) {
      coverRes.ok = false;
      fail('cover', 'cover', need === table ? '3.3.3 (Table 3.3)' : need === barMin ? '3.3.1.2' : '3.3.1.3', `الغطاء ${cover} mm أقل من المطلوب ${need} mm.`);
    }
  }

  // ---- lateral stability 3.4.1.6 ----
  const dS = Math.min(...sections.map((s) => s.d));
  const lim = support === 'cantilever' ? Math.min(25 * b, 100 * b * b / dS) : Math.min(60 * b, 250 * b * b / dS);
  if (L * 1000 > lim) fail('detail', 'slender', '3.4.1.6', `الكمرة نحيفة: البحر ${L} m أكبر من حد الاستقرار الجانبي ${(lim / 1000).toFixed(1)} m.`, 0.5, 'bottom');

  if (an.envelope && qk > Gk) warnings.push('Table 3.5 يشترط Qk ≤ Gk (البند 3.4.3)، وهذا الشرط غير محقق هنا.');
  if (an.envelope) warnings.push('قيم الكمرة المستمرة من Table 3.5: تفترض 3 بحور أو أكثر، حمل منتظم، وفرق بحور ≤ 15%.');
  if (h > 750) warnings.push('h > 750 mm: يلزم حديد جانبي (3.12.11.2.6) وهو غير مفحوص هنا.');
  if (cover > 50) warnings.push('الغطاء > 50 mm: قواعد تباعد الأسياخ لا تنطبق (3.12.11.2.1).');

  const steelArea = layouts.bottom.area + layouts.top.area;
  const linkLen = 2 * ((b - 2 * cover) + (h - 2 * cover)) + Math.max(0, legs - 2) * (h - 2 * cover);
  const steelKg = (steelArea * L * 1000 + area(linkDia) * linkLen * (L * 1000 / sv)) * 7850 / 1e9;
  const concreteM3 = b * h * L / 1e6;

  const groupOk = (g) => !fails.some((f) => f.group === g);
  return { ok: fails.length === 0, fails, warnings, sw, Gk, load, w, analysis: an, sections, supports, layouts, deflection, cover: coverRes,
           status: { moment: groupOk('moment'), shear: groupOk('shear'), deflection: groupOk('deflection'), cover: groupOk('cover'), detail: groupOk('detail') },
           steelKg, concreteM3 };
}

// Sections 3.5, 3.7 and 3.10. Slab design strips are 1 m wide.
const B=1000;
const row=(name,value,limit,ok,clause,key)=>({name,value,limit,ok,clause,key});
const steel=(diam,sp)=>area(diam)*1000/sp;
const dep=(p)=>[p.h-p.cover-p.dx/2,p.h-p.cover-p.dx-p.dy/2];
const fix=(x,n=2)=>Number.isFinite(x)?x.toFixed(n):'غير متاح';
const asMin=(p)=>B*p.h*(p.fy===460?.0013:.0024);
function strip(p,M,i,d,beta=1){
  const A=steel(i?p.dy:p.dx,i?p.sy:p.sx);
  const f=flexure({M,b:B,d,dc:p.h-d,fcu:p.fcu,fy:p.fy});
  return {...f,A,d,need:Math.max(asMin(p),f.AsReq), M,beta};
}
function strength(rows,s,name){
  rows.push(row(name,`${fix(s.A,0)} mm²/m`,`≥ ${fix(s.need,0)} mm²/m`,!s.doubly&&s.A>=s.need,'3.4.4.4 / Table 3.25','flex'));
}
function slender(rows,p,s,L,basic,scale,clause,name){
  const mbd=Math.abs(s.M)*1e6/(B*s.d*s.d), fs=2*p.fy*s.AsReq/(3*s.A*s.beta);
  const mf=Math.min(2,.55+(477-fs)/(120*(.9+mbd)));
  const allowed=basic*scale*Math.max(0,mf)*Math.min(1,10/L), actual=1000*L/s.d;
  rows.push(row(name,fix(actual,1),`≤ ${fix(allowed,1)}`,actual<=allowed,clause,'sag'));
}
function geom(p,d){
  const c=requiredCover('mild',p.fcu);
  return Number.isFinite(d[1])&&d[1]>p.cover+p.dx+p.dy/2+10&&c!==null&&p.cover>=Math.max(c,p.dx,p.dy,HAGG)&&[p.sx-p.dx,p.sy-p.dy].every((s,i)=>s>=Math.max(25,i?p.dy:p.dx)&&s<=Math.min(750,3*d[i]));
}
const tally=(p,d)=>[row('الغطاء وتركيب الشبكة',`${p.cover} mm`,'Mild / 20 mm aggregate',geom(p,d),'3.3 / 3.12.11','geometry')];
const moments=(rows,name,v,clause)=>rows.push(row(name,`${fix(v)} kN·m/m`,'',null,clause));
const udl=p=>loads(p.gk+UNIT_WEIGHT*p.h/1000,p.qk).ultimate;
// Table 3.14: negative and positive short-direction rows; long-direction values last.
const grid=[1,1.1,1.2,1.3,1.4,1.5,1.75,2];
const restraint=[
[[31,37,42,46,50,53,59,63,32],[24,28,32,35,37,40,44,48,24]],
[[39,44,48,52,55,58,63,67,37],[29,33,36,39,41,43,47,50,28]],
[[39,49,56,62,68,73,82,89,37],[30,36,42,47,51,55,62,67,28]],
[[47,56,63,69,74,78,87,93,45],[36,42,47,51,55,59,65,70,34]],
[[46,50,54,57,60,62,67,70,0],[34,38,40,43,45,47,50,53,34]],
[[0,0,0,0,0,0,0,0,45],[34,46,56,65,72,78,91,100,34]],
[[57,65,71,76,81,84,92,98,0],[43,48,53,57,60,63,69,74,44]],
[[0,0,0,0,0,0,0,0,58],[42,54,63,71,78,84,96,105,44]],
[[0,0,0,0,0,0,0,0,0],[55,65,74,81,87,92,103,111,56]]];
export function slabCoefficients(r,x,y){ // x = continuous edges normal to x (long edges), y = continuous edges normal to y
  const idx=[[8,7,5],[6,3,2],[4,1,0]][x][y];
  const i=grid.findIndex(v=>v>=r-1e-9);
  const pick=a=>i<=0?a[0]/1000:(a[i-1]+(a[i]-a[i-1])*(r-grid[i-1])/(grid[i]-grid[i-1]))/1000;
  const [n,s]=restraint[idx];
  return {x:pick(s),y:s[8]/1000,nx:pick(n),ny:n[8]/1000};
}
export function solidSlab(p){
  const d=dep(p),rows=tally(p,d), w=udl(p), notes=[], corners=[];
  const r=p.ly/p.lx, one=r>2, X=Number(p.x1)+Number(p.x2),Y=Number(p.y1)+Number(p.y2);
  let c, table, beta=1, basic=X===2?26:20;
  if(r<1) rows.push(row('ترتيب الأبعاد','ly < lx','ly ≥ lx',false,'3.5.3.2','geometry'));
  if(one){
    if(X>0){
      c={x:X===2?.063:.086,nx:X===2?.063:.086,y:0,ny:0}; table='Table 3.12'; beta=.8;
      const ok=p.lx*p.ly>30&&p.qk<=5&&p.qk<=1.25*(p.gk+24*p.h/1000);
      rows.push(row('شروط استخدام معاملات البلاطة المستمرة',ok?'متحققة':'خارج النطاق','>30 m² / Qk ≤ 5 / Qk ≤ 1.25Gk',ok,'3.5.2.3–4','scope'));
      notes.push('Table 3.12 يفترض بحوراً مستمرة متقاربة. حالة الحافة الواحدة تمثل بحراً طرفياً باتصال خارجي بسيط. فحص التسليح يستخدم حد الانحناء المحافظ دون توسعة حد إعادة التوزيع.');
    } else {c={x:.125,y:0,nx:0,ny:0};table='3.5.2.1';notes.push('بحر واحد بسيط: wL²/8؛ Table 3.12 خاص بالبلاطات المستمرة.');}
  } else if(X+Y>0||p.rest){
    c=slabCoefficients(Math.min(2,Math.max(1,r)),X,Y);table='Table 3.14';
    notes.push('يفترض منع رفع الزوايا وتقارب بحور وأحمال البلاطات المجاورة. العزوم لشريحة الوسط؛ الشبكتان كاملتان في العرض التعليمي.');
  } else {c={x:r**4/(8*(1+r**4)),y:r*r/(8*(1+r**4)),nx:0,ny:0};table='Table 3.13';notes.push('الحواف بسيطة والزوايا غير مقيّدة: لا يفترض هذا النموذج مقاومة ليّ عند الزوايا.');}
  if(!geom(p,d)||r<1) return {rows,notes,one,table,corners,d,w};
  rows.push(row(table==='Table 3.14'?'βsx / βsy (+)':table==='Table 3.13'?'αsx / αsy (+)':'معامل العزم (+)',`${fix(c.x,4)} / ${fix(c.y,4)}`,'',null,table));
  if(c.nx||c.ny)rows.push(row('βsx / βsy (−)',`${fix(c.nx,4)} / ${fix(c.ny,4)}`,'',null,table));
  const f=w*p.lx*p.lx, sx=strip(p,f*c.x,0,d[0],beta), sy=strip(p,f*c.y,1,d[1],beta);
  for(const [i,m,s] of [[0,c.x,sx],[1,c.y,sy]]){moments(rows,i?'msy (+)':'msx (+)',m*f,table);strength(rows,s,i?'الشبكة السفلية Y':'الشبكة السفلية X');}
  for(const [i,m] of [[0,c.nx],[1,c.ny]]) if(m){moments(rows,i?'msy (−)':'msx (−)',-m*f,table);strength(rows,strip(p,m*f,i,d[i],beta),i?'الشبكة العلوية Y':'الشبكة العلوية X');}
  slender(rows,p,sx,p.lx,basic,1,'3.5.7','الترخيم lₓ/d');
  if(table==='Table 3.14') {
    const extent=p.lx/5, maxAs=Math.max(sx.AsReq,sy.AsReq);
    for(const [ix,ex] of [p.x1,p.x2].entries())for(const [iy,ey] of [p.y1,p.y2].entries()){
      const factor=(!ex+!ey)*.375; if(!factor)continue;
      const need=factor*maxAs*extent, have=p.tor===0?0:Math.max(0,1+Math.floor((extent*1000-2*p.cover-p.tor)/p.ts))*area(p.tor);
      const ok=have>=need&&p.cover>=p.tor&&p.ts-p.tor>=25;
      corners.push({ix,iy,ok,extent});
      rows.push(row(`حديد الليّ: زاوية ${ix*2+iy+1}`,`${fix(have,0)} mm²`,`≥ ${fix(need,0)} mm²/layer`,ok,'3.5.3.5','corner'));
    }
  }
  return {rows,notes,one,table,corners,d,w};
}
export function distributeFlat(Mpos,Mneg){return {posColumn:.55*Mpos,posMiddle:.45*Mpos,negColumn:.75*Mneg,negMiddle:.25*Mneg};}
export function punchingPerimeter(p,d,a){
  const X=p.cx+2*a,Y=p.cy+2*a;
  const xx=p.position==='corner'?p.cx+a:X, yy=p.position==='interior'?Y:p.cy+a;
  const u=p.position==='interior'?2*(X+Y):p.position==='edge'?Math.min(2*(X+Y),X+2*yy):Math.min(2*(X+Y),xx+yy);
  return {X:xx,Y:yy,u,a};
}
export function punchingForce(V,pos,x,y,mx=0,my=0,explicit=false){
  if(pos==='corner')return 1.25*V;
  if(pos==='edge')return explicit?1.25*V+1.5*Math.abs(mx)/(y/1000):1.4*V;
  return explicit?V+1.5*Math.max(Math.abs(mx)/(y/1000),Math.abs(my)/(x/1000)):1.15*V;
}
export function punchingLinks(v,vc,u,d,fyv){
  if(v<=vc)return 0;
  if(v>2*vc)return Infinity;
  return Math.max(.4,v<=1.6*vc?v-vc:5*(.7*v-vc))*u*d/(.95*fyv);
}
export function flatSlab(p){
  const d0=dep(p), d=(d0[0]+d0[1])/2, rows=tally(p,d0), notes=[], w=udl(p);
  rows.push(row('أقل سماكة',`${p.h} mm`,'≥ 125 mm',p.h>=125,'3.7.1.6','geometry'));
  const scope=Math.max(p.lx/p.ly,p.ly/p.lx)<=2&&p.cx<p.lx*500&&p.cy<p.ly*500;
  rows.push(row('نطاق الباكية','نسبة البحور وأبعاد العمود','aspect ≤ 2',scope,'3.7.1.2','scope'));
  if(!scope||!geom(p,d0))return {rows,notes,d,w};
  const approx=Math.max(p.lx/p.ly,p.ly/p.lx)<=1.15;
  const valid=p.explicit||p.position==='corner'||approx;
  if(!valid)rows.push(row('العزم المنقول للعمود','يلزم إدخاله','Mt من تحليل إطار',false,'3.7.6.2–3','scope'));
  notes.push('العمود الطرفي والركني بمحاذاة الحافة الحرة، بلا فتحات أو Drop. رد الفعل من مساحة التحميل الهندسية؛ لا يُطرح الحمل داخل المحيط (تقدير محافظ). وضع العزم التلقائي يفترض نظاماً مقيّداً جانبياً وبحوراً متقاربة.');
  const useTable=p.qk<=5&&p.qk<=1.25*(p.gk+24*p.h/1000);
  if(!p.frames&&!useTable)rows.push(row('حدود طريقة العزوم المبسطة','خارج النطاق','أدخل عزوم الإطار',false,'3.7.2.7','scope'));
  for(const [i,L,W] of (p.frames||useTable?[[0,p.lx,p.ly],[1,p.ly,p.lx]]:[])){
    const explicit=p.frames;
    const pos=explicit?(i?p.py:p.px):.086*w*W*L*L, neg=explicit?(i?p.ny:p.nx):.086*w*W*L*L;
    const m=distributeFlat(pos,neg), cw=Math.min(L,W)/2,mw=W-cw;
    for(const [k,label,ww] of [['posColumn','Column +',cw],['posMiddle','Middle +',mw],['negColumn','Column −',cw],['negMiddle','Middle −',mw]]){
      rows.push(row(`${i?'Y':'X'} · ${label}`,`${fix(m[k])} kN·m`,'',null,'Table 3.18'));
      strength(rows,strip(p,m[k]/ww,i,d0[i],explicit?1:.8),`${i?'Y':'X'} · ${label} As`);
    }
    slender(rows,p,strip(p,m.posMiddle/mw,i,d0[i],explicit?1:.8),L,26,.9,'3.7.8',`الترخيم ${i?'Y':'X'}`);
  }
  notes.push('توزيع Table 3.18 لمنتصف البحر والمساند الداخلية. عزوم المثال تفترض ثلاثة بحور متقاربة فأكثر؛ العزم عند الحافة الحرة وفحص انتقاله وفق 3.7.4 ليسا جزءاً من هذا الفحص.');
  const vt=w*p.lx*p.ly/(p.position==='interior'?1:p.position==='edge'?2:4);
  const face=punchingPerimeter(p,d,0), crit=punchingPerimeter(p,d,1.5*d);
  const calc=pm=>{const V=punchingForce(vt,p.position,pm.X,pm.Y,p.mx,p.my,p.explicit); return {...pm,V,v:V*1000/(pm.u*d)};};
  const fa=calc(face),cr=calc(crit),max=vMax(p.fcu);
  // 1.3.3.5: sum steel crossing the effective perimeter, nominal rate × each face width.
  // Mesh bars are assumed fully anchored beyond the 1.5d zone on the faces counted.
  const vcAt=q=>{
    const edge=p.position!=='interior', corner=p.position==='corner';
    const As=steel(p.dx,p.sx)*q.Y/B*(corner?1:2)+steel(p.dy,p.sy)*q.X/B*(edge?1:2);
    return vcDesign({As,b:q.u,d,fcu:p.fcu,minLinks:false});
  };
  const vc=vcAt(cr);
  notes.push('حساب vc يفترض تثبيت الشبكة العلوية حول منطقة القص وفق 1.3.3.5؛ لا يتحقق من أطوال التثبيت.');
  rows.push(row('وجه العمود · Veff',`${fix(fa.V)} kN`,'',null,'3.7.6'));
  rows.push(row('إجهاد وجه العمود',`${fix(fa.v)} N/mm²`,`≤ ${fix(max)}`,valid&&fa.v<=max,'3.7.6.4','punch'));
  rows.push(row('المحيط الحرج · u / Veff',`${fix(cr.u,0)} mm / ${fix(cr.V)} kN`,'1.5d',null,'3.7.7.6'));
  const linkArea=punchingLinks(cr.v,vc,cr.u,d,460), rings=[];
  rows.push(row('إجهاد المحيط الحرج',`${fix(cr.v)} N/mm²`,`vc = ${fix(vc)} N/mm²`,valid&&cr.v<=vc,'3.7.7.4','punch'));
  const canShow=fa.v<=max&&valid&&p.h>200&&linkArea>0&&Number.isFinite(linkArea);
  if(linkArea>0){
    rows.push(row('روابط القص الثاقب',canShow?`ΣAsv ≥ ${fix(linkArea,0)} mm²`: 'خارج نطاق الروابط العادية',canShow?'تخطيط مبدئي فقط':'h > 200 mm / v ≤ 2vc',null,'3.7.7.5–6'));
    if(canShow){ for(let j=0;j<16;j++){
      const q=calc(punchingPerimeter(p,d,(1.5+.75*j)*d));
      if(q.v<=vcAt(q))break;
      rings.push(punchingPerimeter(p,d,(.5+.75*j)*d));
    } if(rings.length===1)rings.push(punchingPerimeter(p,d,1.25*d));
    notes.push('حلقات الروابط المعروضة تخطيط تعليمي، لا تُحتسب كمقاومة معتمدة. يلزم تصميم مساحة كل حلقة وتثبيتها والتحقق من المحيطات المتعاقبة.'); }
  }
  return {rows,notes,d,w,face:fa,critical:cr,rings,vt,vc};
}
export function stairActions(p){
  const n=p.steps, flight=n*p.G/1000, L=flight+2*p.land, cos=p.G/Math.hypot(p.G,p.R);
  const gFlight=UNIT_WEIGHT*(p.h/1000/cos+p.R/2000), gLand=UNIT_WEIGHT*p.h/1000;
  const wf=loads(p.gk+gFlight,p.qk).ultimate, wl=loads(p.gk+gLand,p.qk).ultimate;
  const V=(wf*flight+2*wl*p.land)/2, M=V*L/2-wl*p.land*(L/2-p.land/2)-wf*flight**2/8;
  return {flight,L,cos,gFlight,gLand,wf,wl,V,M,boost:flight/L>=.6?1.15:1};
}
export function stairs(p){
  const d=dep(p),rows=tally(p,d),s=stairActions(p), notes=['قلبة مستقيمة وبسطتان متساويتان على مسندين بسيطين، عرض الحساب 1 m. أحمال البسطات والقلبة على المسقط الأفقي. طول البسطة ظاهر حتى محور المسند. التراكب في العرض رمز فقط؛ طوله لا يُحسب هنا.'];
  const comfort=2*p.R+p.G;
  rows.push(row('الراحة الهندسية 2R+G',`${comfort} mm`,'550–700 mm',comfort>=550&&comfort<=700,'معيار تعليمي، ليس بند BS 8110','comfort'));
  if(!geom(p,d))return {rows,notes,...s,d};
  rows.push(row('الوزن الذاتي · القلبة / البسطة',`${fix(s.gFlight)} / ${fix(s.gLand)} kN/m²`,'',null,'3.10.1.2'));
  moments(rows,'أقصى عزم M',s.M,'3.10.2.1');
  const m=strip(p,s.M,0,d[0]); strength(rows,m,'التسليح الرئيسي As'); strength(rows,strip(p,0,1,d[1]),'التسليح الثانوي As');
  const v=s.V*1000/(B*d[0]),vc=vcDesign({As:m.A,b:B,d:d[0],fcu:p.fcu,minLinks:false});
  rows.push(row('قص المقطع عند المسند',`${fix(v)} N/mm²`,`≤ ${fix(Math.min(vc,vMax(p.fcu)))} N/mm²`,v<=Math.min(vc,vMax(p.fcu)),'3.5.5 / Table 3.16','shear'));
  slender(rows,p,m,s.L,20,s.boost,'3.10.2.2',`الترخيم L/d · ×${s.boost}`);
  return {rows,notes,...s,d};
}

// Sections 3.8 and 3.11, teaching models for rectangular columns and centred pads.
export const END_FACTORS={braced:[[.75,.80,.90],[.80,.85,.95],[.90,.95,1]],unbraced:[[1.2,1.3,1.6],[1.3,1.5,1.8],[1.6,1.8,null],[2.2,null,null]]};
export function effectiveColumn(lo,braced,top,bottom){
  const beta=END_FACTORS[braced?'braced':'unbraced'][top-1]?.[bottom-1];
  return beta==null?null:{beta,le:beta*lo};
}
export const slenderBeta=(le,b)=>((le/b)**2)/2000;
export function columnBarPositions(p){
 const o=p.cover+p.link+p.dia/2, x=p.b/2-o,z=p.h/2-o;
 const out=[[-x,-z],[x,-z],[x,z],[-x,z]];
 for(let i=4;i<p.n;i++){
  const e=(i-4)%4,k=Math.floor((i-4)/4)+1, n=Math.floor((p.n-5-e)/4)+1,t=k/(n+1);
  const a=out[e],b=out[(e+1)%4];out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);
 }
 return out;
}
export function columnCapacity(p,N){
  const bars=columnBarPositions(p), Ab=area(p.dia),Ac=p.b*p.h-Ab*bars.length;
  // Simplified rectangular stress block, Fig. 3.3; neglect concrete tension.
  const stress=.67*p.fcu/1.5;
  const evalX=x=>{
    const a=Math.min(.9*x,p.h);let force=p.b*a*stress, M=force*(p.h-a)/2;
    for(const [_,z] of bars){const d=z+p.h/2;const eps=.0035*(1-d/x);
      const fs=Math.max(-.95*p.fy,Math.min(.95*p.fy,ES*eps));
      const f=Ab*(fs-(d<a?stress:0));force+=f; M+=f*(-z);
    }
    return {force,M};
  };
  let l=.000001,r=p.h*20;
  if(N*1000>evalX(r).force)return {M:0,Ac};
  for(let i=0;i<72;i++){const x=(l+r)/2;if(evalX(x).force<N*1000)l=x;else r=x;}
  return {M:Math.max(0,evalX((l+r)/2).M/1e6),Ac};
}
export function rcColumn(p){
 const rows=[],notes=['N و M أحمال تصميم ULS مدخلة. نفس التثبيت على المحورين؛ M على عمق h. لعزم البداية نأخذ M عند المقطع الحرج (يمثل أيضاً قيمة نهاية ثابتة على الطول)، ونستخدم K = 1 محافظاً. لا يحل هذا النموذج محل تحليل تأثيرات إطار متعدد الأعمدة.'];
 const e=effectiveColumn(p.lo*1000,p.braced,p.top,p.bottom);
 const ect=p.braced?'Table 3.19':'Table 3.20';
 if(!e){rows.push(row('شروط النهايات','تركيبة غير مدرجة','غيّر التثبيت أو النهايات',false,ect,'scope'));return {rows,notes};}
 const {beta,le}=e,b0=Math.min(p.b,p.h),ratio=le/b0,limit=p.braced?15:10,slender=ratio>=limit;
 const emin=Math.min(.05*p.h,20),ba=slenderBeta(le,b0),au=slender?ba*p.h:0,Madd=p.N*au/1000;
 const As=p.n*area(p.dia), Ac=p.b*p.h-As, AsPct=100*As/(p.b*p.h),Nuz=(.45*p.fcu*Ac+.95*p.fy*As)/1e3;
 const useLength=!p.braced&&p.top===4?Math.min(60*b0,100*b0*b0/Math.max(p.b,p.h)):60*b0;
 const biax=slender&&p.h>p.b&&(le/p.h>20||p.h/p.b>=3);
 const barPts=columnBarPositions(p);
 const fit=2*(p.cover+p.link+p.dia/2)<b0&&p.n>=4&&barPts.every(([x,z],i)=>barPts.slice(i+1).every(([a,b])=>Math.hypot(x-a,z-b)-p.dia>=Math.max(25,p.dia)-1e-6));
 const M=Math.max(Math.abs(p.M)+Madd,p.N*emin/1000);
 rows.push(row('β / الطول الفعّال le',`${fix(beta,2)} / ${fix(le,0)} mm`,'',null,ect));
 rows.push(row(slender?'عمود نحيف · Slender':'عمود قصير · Short',`${fix(ratio)} le/b′`,`حد التصنيف ${limit}`,null,'3.8.1.3'));
 rows.push(row('الارتفاع الصافي بين القيود',`${fix(p.lo*1000,0)} mm`,`≤ ${fix(useLength,0)} mm`,p.lo*1000<=useLength,'3.8.1.7–8','buckling'));
 rows.push(row('اللامركزية الدنيا emin',`${fix(emin,1)} mm`,'',null,'3.8.2.4'));
 if(slender){rows.push(row('βa / au',`${fix(ba,4)} / ${fix(au,1)} mm`,'K = 1',null,'Table 3.21 / Eq. 32–34'));rows.push(row('العزم الإضافي Madd',`${fix(Madd)} kN·m`,'',null,'Eq. 35'));}
 rows.push(row('مساحة الحديد / المقطع الكلي',`${fix(AsPct)} %`,'0.4–6 %',AsPct>=.4&&AsPct<=6,'Table 3.25 / 3.12.6.2','rebar'));
 const cov=requiredCover('mild',p.fcu);
 rows.push(row('الغطاء وترتيب القضبان',`${p.cover} mm`,cov===null?'رتبة غير مسموحة':`≥ ${Math.max(cov,20,p.dia-p.link)} mm`,fit&&cov!==null&&p.cover>=Math.max(cov,20,p.dia-p.link),'3.3 / 3.12.11','geometry'));
 const xSpacing=Math.min(12*p.dia,Math.max(0,p.lo*1000));
 rows.push(row('قطر وتباعد الكانات',`Ø${p.link} @ ${p.sp} mm`,`Ø ≥ ${Math.max(6,p.dia/4)} / s ≤ ${xSpacing} mm`,p.link>=Math.max(6,p.dia/4)&&p.sp<=xSpacing,'3.12.7.1','ties'));
 rows.push(row('حد السحق المحوري Nuz',`${fix(p.N,0)} kN`,`≤ ${fix(Nuz,0)} kN`,p.N<=Nuz,'3.8.3.1','crush'));
 if(biax)rows.push(row('يلزم فحص انحناء ثنائي المحور','لا يكفي M واحد','Biaxial bending',false,'3.8.3.4–5','scope'));
 if(fit&&!biax&&p.N<=Nuz){const m=columnCapacity(p,p.N).M;
  rows.push(row('العزم التصميمي / مقاومة المقطع',`${fix(M)} kN·m`,`≤ ${fix(m)} kN·m`,M<=m,'3.8.4.1 / Fig. 3.3',slender?'buckling':'crush'));}
 notes.push('Nuz حد محوري في معادلة النحافة وليس سعة مستقلة لعزم غير صفري. نسبة 6% تخص الصب الرأسي؛ لا يُفحص القص أو الحريق أو توزيع الكانات والتثبيت تفصيلياً.');
 return {rows,notes,beta,le,slender,Nuz,ba,au,Madd,M};
}
export function padFoundation(p){
 const d=dep(p), w=p.L*p.B, qu=loads(p.gk,p.qk).ultimate/w, qs=(p.gk+p.qk)/w;
 const rows=[row('ضغط التربة SLS',`${fix(qs)} kN/m²`,`≤ ${p.qa} kN/m²`,qs<=p.qa,'SLS / qa المدخلة','soil')];
 const notes=['عمود مركزي، ضغط منتظم، دون عزوم أو رفع، وتستعمل qa كقدرة تحمل صافية. وزن القاعدة والردم خارج نموذج الضغط الصافي. العكفات المعروضة توضيحية فقط.'];
 const cv=p.blind?40:75;
 rows.push(row('الغطاء فوق التربة',`${p.cover} mm`,`≥ ${cv} mm`,p.cover>=cv,'3.3.1.4','cover'));
 const cX=p.cx/1000,cY=p.cy/1000,x=(p.L-cX)/2,y=(p.B-cY)/2;
 const geomOk=x>0&&y>0&&d[1]>p.cover+10;
 rows.push(row('أبعاد القاعدة والعمود','عمود داخل القاعدة','d موجب',geomOk,'3.11.2','geometry'));
 if(!geomOk)return {rows,notes,d,qs,qu};
 const tributary=[x,y];
 for(const [i,a] of tributary.entries()){
   const dir=i?'Y':'X',m=qu*a*a/2,W=i?p.L:p.B,c=i?cX:cY;
   const f=strip(p,m,i,d[i]);moments(rows,`M${dir} عند الوجه`,m,'3.11.3.1');strength(rows,f,`As${dir} · شبكة سفلية`);
   const V=qu*Math.max(0,a-d[i]/1000),v=V/d[i], vc=vcDesign({As:f.A,b:1000,d:d[i],fcu:p.fcu,minLinks:false});
   rows.push(row(`Beam Shear ${dir} · d`,`${fix(v)} N/mm²`,`≤ ${fix(Math.min(vc,vMax(p.fcu)))} N/mm²`,v<=Math.min(vc,vMax(p.fcu)),'3.11.3.3–4 / Table 3.8','beamShear'));
   if(W/2>3*c/4+9*d[i]/4000){
    const width=Math.min(W,c+3*d[i]/1000), required=2*f.need*W/3, actual=f.A*width;
    rows.push(row(`تركيز التسليح ${dir}`,`${fix(actual,0)} mm²`,`≥ ${fix(required,0)} mm²`,actual>=required,'3.11.3.2','rebar'));
   }
 }
 const dm=(d[0]+d[1])/2,offset=1.5*dm/1000;
 const fac=qu*(w-cX*cY)*1000/(2*(p.cx+p.cy)*dm), hi=vMax(p.fcu);
 rows.push(row('القص الثاقب · وجه العمود',`${fix(fac)} N/mm²`,`≤ ${fix(hi)} N/mm²`,fac<=hi,'3.11.3.4 / 3.7.7.2','punch'));
 const X=cX+2*offset,Y=cY+2*offset;
 if(X<=p.L&&Y<=p.B){
  const u=2*(X+Y)*1000, v=qu*(w-X*Y)*1000/(u*dm),As=2*(steel(p.dx,p.sx)*Y+steel(p.dy,p.sy)*X);
  const vc=vcDesign({As,b:u,d:dm,fcu:p.fcu,minLinks:false});
  rows.push(row('القص الثاقب · 1.5d',`${fix(v)} N/mm²`,`≤ ${fix(vc)} N/mm²`,v<=vc,'3.11.3.4 / 3.7.7.4','punch'));
 }else rows.push(row('محيط القص 1.5d','يبلغ الحافة الحرة','يتطلب تحليلاً خارج النموذج',false,'3.7.7.8','scope'));
 return {rows,notes,d,qs,qu,offset,critical:{X,Y}};
}
