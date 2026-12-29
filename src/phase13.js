/**
 * phase13.js — BS 8110-1:1997 & BS 8110-2:1985 Structural Engineering Extensions
 * Pure ES module, zero external dependencies.
 * Every coefficient verified directly against BS 8110-1:1997 / Part 2:1985 PDF:
 *   - Fire resistance cover: Table 3.4 (doc p. 24 / PDF p. 32)
 *   - Fire min member dims:  Figure 3.2 (doc p. 25 / PDF p. 33)
 *   - Flanged eff. width:    Clause 3.4.1.5 (doc p. 26 / PDF p. 34)
 *   - Flanged flexure & βf:  Clause 3.4.4.5, Table 3.6, Eq. 1 & 2 (doc p. 29 / PDF p. 37)
 *   - Table 3.25 min steel:  doc p. 88 (T flange in tension: 0.26%/0.48%, L: 0.20%/0.36%)
 *   - Flanged basic L/d:     Table 3.9 (doc p. 35 / PDF p. 43)
 *   - Ribbed & waffle slabs: Section 3.6, Table 3.17, Eq. 22, Cl. 3.6.2, 3.6.6.3
 *   - Solid/rib shear links: Table 3.16 (doc p. 46 / PDF p. 54)
 *   - Torsion design:        BS 8110-2:1985 Section 2.4 (src/torsion.js, PDF pp. 180–182)
 * Units: mm, N/mm², kN, kN/m, kN/m², kN·m, m. Zero prices/currencies.
 */
import * as E from './bs8110Engine.js';
import { biaxialColumn } from './phase8.js';
import { torsionCheck } from './torsion.js';

export const FIRE_HOURS = [0, 0.5, 1, 1.5, 2, 3, 4];

// Table 3.4 (BS 8110-1:1997, doc p. 24 / PDF p. 32): nominal cover (mm) to ALL reinforcement incl. links.
export const FIRE_COVER = {
  0.5: { beamSimple: 20, beamCont: 20, floorSimple: 20, floorCont: 20, ribSimple: 20, ribCont: 20, column: 20 },
  1:   { beamSimple: 20, beamCont: 20, floorSimple: 20, floorCont: 20, ribSimple: 20, ribCont: 20, column: 20 },
  1.5: { beamSimple: 20, beamCont: 20, floorSimple: 25, floorCont: 20, ribSimple: 35, ribCont: 20, column: 20 },
  2:   { beamSimple: 40, beamCont: 30, floorSimple: 35, floorCont: 25, ribSimple: 45, ribCont: 35, column: 25 },
  3:   { beamSimple: 60, beamCont: 40, floorSimple: 45, floorCont: 35, ribSimple: 55, ribCont: 45, column: 25 },
  4:   { beamSimple: 70, beamCont: 50, floorSimple: 55, floorCont: 45, ribSimple: 65, ribCont: 55, column: 25 },
};

// Figure 3.2 (BS 8110-1:1997, doc p. 25 / PDF p. 33): minimum member dimensions (mm).
export const FIRE_MIN_DIM = {
  0.5: { beam: 200, rib: 125, floor: 75,  colFully: 150, col50: 125, colOne: 100, wallLow: 150, wallMid: 100, wallHigh: 75  },
  1:   { beam: 200, rib: 125, floor: 95,  colFully: 200, col50: 160, colOne: 120, wallLow: 150, wallMid: 120, wallHigh: 75  },
  1.5: { beam: 200, rib: 125, floor: 110, colFully: 250, col50: 200, colOne: 140, wallLow: 175, wallMid: 140, wallHigh: 100 },
  2:   { beam: 200, rib: 125, floor: 125, colFully: 300, col50: 200, colOne: 160, wallLow: null, wallMid: 160, wallHigh: 100 },
  3:   { beam: 240, rib: 150, floor: 150, colFully: 400, col50: 300, colOne: 200, wallLow: null, wallMid: 200, wallHigh: 150 },
  4:   { beam: 280, rib: 175, floor: 170, colFully: 450, col50: 350, colOne: 240, wallLow: null, wallMid: 240, wallHigh: 180 },
};

const fix = (x, n = 2) => (Number.isFinite(x) ? x.toFixed(n) : '—');
const row = (name, value, limit, ok, clause, key) => ({ name, value, limit, ok, clause, key });

/** Checks Table 3.4 cover & Figure 3.2 minimum dimensions for specified fire resistance hours. */
export function fireCheck({ kind, support = 'simple', fireHours = 0, cover, b, h, colExposure = 'fully', wallSteelPct = 1 }) {
  const hrs = Number(fireHours) || 0;
  if (hrs <= 0) return { checked: false, fireHours: 0, ok: true, coverOk: true, dimOk: true };
  const covRow = FIRE_COVER[hrs], dimRow = FIRE_MIN_DIM[hrs];
  if (!covRow || !dimRow) return { checked: false, fireHours: hrs, ok: true, coverOk: true, dimOk: true };
  const isCont = support === 'cont' || support === 'contEnd' || support === 'contInt';
  let coverReq = null, dimReq = null, dimProv = null, dimLabel = '';
  if (kind === 'beam') {
    coverReq = isCont ? covRow.beamCont : covRow.beamSimple;
    dimReq = dimRow.beam; dimProv = b; dimLabel = 'عرض الكمرة b';
  } else if (kind === 'floor') {
    coverReq = isCont ? covRow.floorCont : covRow.floorSimple;
    dimReq = dimRow.floor; dimProv = h; dimLabel = 'سماكة البلاطة h';
  } else if (kind === 'rib') {
    coverReq = isCont ? covRow.ribCont : covRow.ribSimple;
    dimReq = dimRow.rib; dimProv = b; dimLabel = 'عرض العصب bw';
  } else if (kind === 'column') {
    coverReq = covRow.column;
    dimReq = colExposure === 'one' ? dimRow.colOne : colExposure === '50' ? dimRow.col50 : dimRow.colFully;
    dimProv = Math.min(b, h); dimLabel = 'أصغر بُعد للعمود';
  } else if (kind === 'wall') {
    dimReq = wallSteelPct < 0.4 ? dimRow.wallLow : wallSteelPct <= 1 ? dimRow.wallMid : dimRow.wallHigh;
    dimProv = b; dimLabel = 'سماكة الجدار';
    coverReq = null;
  }
  const coverOk = coverReq == null ? true : cover >= coverReq;
  const dimOk = dimReq == null ? false : dimProv >= dimReq;
  // NOTE 2 under Table 3.4: cases below the bold line (Ribs SS >= 2h) require anti-spalling attention (BS 8110-2 Sec 4).
  const spallingNote = (kind === 'rib' && !isCont && hrs >= 2) || (coverReq != null && coverReq > 40)
    ? 'Table 3.4 (Note 2): غطاء > 40 mm أو عصب بسيط ≥ 2h يتطلب تدابير إضافية لمنع التشظي (BS 8110-2 Sec 4).'
    : '';
  return {
    checked: true, fireHours: hrs, kind, support: isCont ? 'cont' : 'simple',
    coverReq, coverProv: cover, coverOk, dimLabel, dimReq, dimProv, dimOk,
    spallingNote, ok: coverOk && dimOk, clause: 'Table 3.4 / Fig. 3.2',
  };
}

/** Appends Table 3.4 / Fig. 3.2 fire rows cleanly to any element result object (no-op when fireHours <= 0). */
export function appendFireRows(rows, notes, opts) {
  const f = fireCheck(opts);
  if (!f.checked) return f;
  if (f.coverReq != null) {
    rows.push(row(`غطاء الحريق (${f.fireHours}h)`, `${opts.cover} mm`, `≥ ${f.coverReq} mm`, f.coverOk, 'Table 3.4', 'cover'));
  }
  rows.push(row(
    `${f.dimLabel} للحريق (${f.fireHours}h)`,
    `${fix(f.dimProv, 0)} mm`,
    f.dimReq == null ? 'غير مسموح لهذه النسبة' : `≥ ${f.dimReq} mm`,
    f.dimOk,
    'Figure 3.2',
    'geometry',
  ));
  if (f.spallingNote) notes.push(f.spallingNote);
  return f;
}

/** Table 3.25 (doc p. 88) minimum tension steel percentage for flanged beams. */
export function flangedMinSteelPct(shape, fy, bw, bf, hogging) {
  if (hogging) {
    if (shape === 'T') return fy >= 460 ? 0.26 : 0.48;
    if (shape === 'L') return fy >= 460 ? 0.20 : 0.36;
    return fy >= 460 ? 0.13 : 0.24;
  }
  return bw / Math.max(1, bf) < 0.4 ? (fy >= 460 ? 0.18 : 0.32) : (fy >= 460 ? 0.13 : 0.24);
}

/** Clause 3.4.1.5 (doc p. 26 / PDF p. 34): Effective width of flanged beam (mm). */
export function flangedEffectiveWidth(shape, bw, L, support = 'simple', actualBf = Infinity) {
  if (shape !== 'T' && shape !== 'L') return bw;
  const Lmm = L * 1000;
  // lz = distance between points of zero moment: 0.7L continuous, 1.0L simply supported (2.0L cantilever hogging note).
  const lz = support === 'simple' ? Lmm : support === 'cantilever' ? 2 * Lmm : 0.7 * Lmm;
  const cap = Number.isFinite(actualBf) && actualBf > bw ? actualBf : Infinity;
  const maxBySpan = bw + (shape === 'T' ? lz / 5 : lz / 10);
  return Math.min(maxBySpan, cap);
}

/** Table 3.6 / Equation 2 (doc p. 29 / PDF p. 37): Flanged beam moment factor βf. */
export function betaF(bf, bw, d, hf) {
  if (bf <= bw || d <= 0 || hf <= 0) return 0.15;
  const ratio = bw / bf;
  const hd = hf / d;
  return 0.45 * hd * (1 - ratio) * (1 - hd / 2) + 0.15 * ratio;
}

/**
 * Clauses 3.4.4.4 & 3.4.4.5 (doc p. 29 / PDF p. 37):
 * Flanged beam flexural design for T- and L-beams (M in kN·m).
 */
export function flangedFlexure({ M, bf, bw, hf, d, dc, fcu, fy }) {
  if (!(bf > bw) || !(hf > 0)) return { ...E.flexure({ M, b: bw, d, dc, fcu, fy }), inFlange: true, bf: bw, bw, hf: 0, betaF: 0.15, method: 'rect' };
  const Mn = Math.abs(M) * 1e6;
  const fyd = 0.95 * fy;
  const K = Mn / (bf * d * d * fcu);
  const bfVal = betaF(bf, bw, d, hf);
  const Ks = Math.min(K, E.K_PRIME);
  const zTry = Math.min(d * (0.5 + Math.sqrt(Math.max(0, 0.25 - Ks / 0.9))), 0.95 * d);
  const xTry = (d - zTry) / 0.45;

  // Case 1: Neutral axis lies inside flange (or K <= K' with stress block inside flange)
  if (K <= E.K_PRIME && xTry <= hf) {
    return {
      K, Kprime: E.K_PRIME, z: zTry, x: xTry, doubly: false,
      AsReq: Mn / (fyd * zTry), AsCompReq: 0, fsc: 0, fyd,
      inFlange: true, bf, bw, hf, betaF: bfVal, method: 'flangeRect',
    };
  }

  // Case 2: NA below flange, Equation 1 (Clause 3.4.4.5): valid when hf < 0.45d and M <= βf fcu bf d²
  const MuLimitEq1 = bfVal * fcu * bf * d * d;
  if (hf < 0.45 * d && Mn <= MuLimitEq1 + 1e-6) {
    const AsReq = (Mn + 0.1 * fcu * bw * d * (0.45 * d - hf)) / (fyd * (d - 0.5 * hf));
    return {
      K, Kprime: bfVal, z: d - 0.5 * hf, x: 0.5 * d, doubly: false,
      AsReq, AsCompReq: 0, fsc: 0, fyd,
      inFlange: false, bf, bw, hf, betaF: bfVal, method: 'eq1',
    };
  }

  // Case 3: Direct application of rectangular stress block (Clause 3.4.4.1), s = 0.9x, fcc = 0.67*fcu/1.5
  const fcc = 0.67 * fcu / E.GAMMA.concrete;
  const evalM = (x) => {
    const s = Math.min(0.9 * x, d);
    const ff = fcc * (bf - bw) * Math.min(hf, s);
    const fw = fcc * bw * s;
    return {
      fc: ff + fw,
      mu: ff * (d - 0.5 * Math.min(hf, s)) + fw * (d - 0.5 * s),
    };
  };
  const xLim = 0.5 * d;
  const lim = evalM(xLim);
  if (Mn <= lim.mu) {
    let lo = hf, hi = xLim;
    for (let i = 0; i < 64; i++) {
      const mid = 0.5 * (lo + hi);
      if (evalM(mid).mu < Mn) lo = mid; else hi = mid;
    }
    const x = 0.5 * (lo + hi);
    const { fc } = evalM(x);
    const z = fc > 0 ? Math.min(Mn / fc, 0.95 * d) : 0.95 * d;
    return {
      K, Kprime: bfVal, z, x, doubly: false,
      AsReq: fc / fyd, AsCompReq: 0, fsc: 0, fyd,
      inFlange: false, bf, bw, hf, betaF: bfVal, method: 'direct',
    };
  }

  // Doubly reinforced flanged section (x = 0.5d)
  const fsc = Math.max(0, Math.min(fyd, E.ES * 0.0035 * (xLim - dc) / xLim));
  const extra = Mn - lim.mu;
  const AsCompReq = fsc > 0 && d > dc ? extra / (fsc * (d - dc)) : Infinity;
  const AsReq = lim.fc / fyd + (Number.isFinite(AsCompReq) ? AsCompReq * fsc / fyd : Infinity);
  return {
    K, Kprime: bfVal, z: lim.fc > 0 ? lim.mu / lim.fc : 0.775 * d, x: xLim, doubly: true,
    AsReq, AsCompReq, fsc, fyd,
    inFlange: false, bf, bw, hf, betaF: bfVal, method: 'directDoubly',
  };
}

/** Table 3.9 (BS 8110-1:1997, doc p. 35 / PDF p. 43): Basic L/d ratio for rectangular or flanged beams. */
export function basicLdFlanged(support, bw, bf) {
  const rect = E.BASIC_LD[support] ?? 20;
  const flanged = rect * 0.8;
  if (!(bf > bw)) return rect;
  const ratio = bw / bf;
  if (ratio <= 0.3) return flanged;
  if (ratio >= 1) return rect;
  return flanged + (rect - flanged) * (ratio - 0.3) / 0.7;
}

/**
 * Applies optional BS 8110-2:1985 Section 2.4 torsion check onto a beam result object.
 */
function attachTorsion(res, p) {
  const T = Math.abs(Number(p.torque) || 0);
  if (T <= 0) return res;
  const supGov = res.supports.reduce((a, c) => (c.v > a.v ? c : a), res.supports[0]);
  const secBot = res.sections.find((s) => s.face === 'bottom');
  const secTop = res.sections.find((s) => s.face === 'top');
  const botProv = res.layouts.bottom.area;
  const topProv = res.layouts.top.area;
  const minPctWeb = (p.fy >= 460 ? 0.13 : 0.24) / 100 * p.b * p.h;
  const botReq = secBot ? Math.max(secBot.AsReq, secBot.AsMin ?? minPctWeb) : minPctWeb;
  const topReq = secTop ? Math.max(secTop.AsReq, secTop.AsMin ?? minPctWeb) : 0;
  const AsLongExcess = Math.max(0, (botProv + topProv) - (botReq + topReq));
  const tor = torsionCheck({
    T,
    shape: p.shape || 'rect',
    b: p.b,
    h: p.h,
    hf: Number(p.hf) || 0,
    bfActual: Number(p.bfActual) || 0,
    cover: p.cover,
    linkDia: p.linkDia,
    sv: p.sv,
    legs: p.legs || 2,
    fcu: p.fcu,
    fy: p.fy,
    fyv: p.fyv,
    v: supGov?.v ?? 0,
    vc: supGov?.vc ?? 0,
    nLong: (p.nBot || 0) + (p.nTop || 0),
    AsLongExcess,
  });

  const fails = [...res.fails];
  const warnings = [...res.warnings, ...(tor.warnings ?? [])];
  if (!tor.geomOk) {
    fails.push({ group: 'detail', code: 'torsionGeom', clause: tor.clause, msg: 'أبعاد الكانة المغلقة للالتواء غير صالحة (غطاء كبير أو عرض ضيق).' });
  } else {
    if (!tor.combOk) {
      fails.push({ group: 'shear', code: 'torsionStress', clause: 'BS 8110-2 §2.4.5', msg: `إجهاد القص والالتواء المشترك v + vt = ${tor.combinedStress.toFixed(2)} > vtu = ${tor.vtu.toFixed(2)} N/mm². كبّر المقطع أو ارفع fcu.` });
    }
    if (!tor.smallOk) {
      fails.push({ group: 'shear', code: 'torsionSmall', clause: 'BS 8110-2 §2.4.5', msg: `مقطع صغير (y1 < 550 mm): إجهاد الالتواء vt = ${tor.maxVt.toFixed(2)} > vtu·y1/550 = ${tor.smallLim.toFixed(2)} N/mm².` });
    }
    if (tor.needsTorsion) {
      if (!tor.linksOk) {
        fails.push({ group: 'shear', code: 'torsionLinks', clause: 'BS 8110-2 §2.4.7', msg: `كانات الالتواء غير كافية (Asv/sv خارجية = ${tor.outerLegsProv.toFixed(3)} / مطلوب التواء ${tor.AsvSvTor.toFixed(3)}، كلي = ${tor.allLegsProv.toFixed(3)} / مطلوب مشترك ${tor.AsvSvTotal.toFixed(3)} mm²/mm).` });
      }
      if (!tor.spacingOk) {
        fails.push({ group: 'shear', code: 'torsionSpacing', clause: 'BS 8110-2 §2.4.8', msg: `تباعد كانات الالتواء ${p.sv} mm > الحد الأقصى min(x1, y1/2, 200) = ${Math.floor(tor.svMaxTor)} mm.` });
      }
      if (!tor.cornerOk) {
        fails.push({ group: 'detail', code: 'torsionBars', clause: 'BS 8110-2 §2.4.9', msg: 'الالتواء يتطلب 4 أسياخ طولية على الأقل (سيخ واحد في كل ركن من الكانة المغلقة).' });
      }
      if (!tor.longOk) {
        fails.push({ group: 'moment', code: 'torsionLong', clause: 'BS 8110-2 §2.4.7', msg: `حديد الالتواء الطولي الإضافي غير كافٍ: الفائض المتاح ${Math.round(AsLongExcess)} mm² < المطلوب ${Math.round(tor.AsTor)} mm².` });
      }
    }
  }
  const groupOk = (g) => !fails.some((x) => x.group === g);
  return {
    ...res,
    ok: fails.length === 0,
    fails,
    warnings,
    torsion: tor,
    status: {
      moment: groupOk('moment'),
      shear: groupOk('shear'),
      deflection: groupOk('deflection'),
      cover: groupOk('cover'),
      detail: groupOk('detail'),
    },
  };
}

/**
 * Extended beam check supporting rectangular, T- and L-flanged beams,
 * optional Table 3.4 fire resistance, and optional BS 8110-2 Sec 2.4 torsion.
 * Strictly preserves base BS 8110-1:1997 results when shape='rect', fireHours=0, and torque=0!
 */
export function checkBeamExtended(p, baseCheckDesign) {
  const shape = p.shape || 'rect';
  const fireHours = Number(p.fireHours) || 0;
  const torque = Math.abs(Number(p.torque) || 0);
  if (shape === 'rect' && fireHours <= 0 && torque <= 0) return baseCheckDesign(p);

  const isFlanged = (shape === 'T' || shape === 'L') && Number(p.hf) > 0;
  if (!isFlanged) {
    const base = baseCheckDesign(p);
    const fire = fireCheck({ kind: 'beam', support: p.support, fireHours, cover: p.cover, b: p.b, h: p.h });
    const fails = [...base.fails], warnings = [...base.warnings];
    if (fire.checked && !fire.coverOk) fails.push({ group: 'cover', code: 'fireCover', clause: 'Table 3.4', msg: `غطاء الحريق غير كافٍ لمدة ${fireHours}h: ${p.cover} mm < ${fire.coverReq} mm.` });
    if (fire.checked && !fire.dimOk) fails.push({ group: 'detail', code: 'fireDim', clause: 'Figure 3.2', msg: `عرض الكمرة غير كافٍ لمقاومة الحريق ${fireHours}h: ${p.b} mm < ${fire.dimReq} mm.` });
    if (fire.spallingNote) warnings.push(fire.spallingNote);
    const out = { ...base, ok: fails.length === 0, fails, warnings, fire, status: { ...base.status, cover: !fails.some(x => x.group === 'cover'), detail: !fails.some(x => x.group === 'detail') } };
    return attachTorsion(out, p);
  }

  // Flanged beam (T or L)
  const bw = p.b, h = p.h, hf = Math.min(p.hf, h - 50);
  const bfActual = Math.max(bw, Number(p.bfActual) || bw);
  const bf = flangedEffectiveWidth(shape, bw, p.L, p.support, bfActual);
  const swFlange = p.selfWeight === false ? 0 : E.UNIT_WEIGHT * (bfActual - bw) * hf / 1e6;
  const pForBase = { ...p, gk: p.gk + swFlange };
  const base = baseCheckDesign(pForBase);

  const fails = base.fails.filter((x) => !['moment', 'deflection'].includes(x.group));
  const warnings = [...base.warnings];
  const AsMinFlanged = flangedMinSteelPct(shape, p.fy, bw, bf, false) / 100 * bw * h;
  const AsMinTensionFlange = flangedMinSteelPct(shape, p.fy, bw, bf, true) / 100 * bw * h; // Table 3.25!

  const sections = base.sections.map((s) => {
    const hogging = s.face === 'top';
    const r = hogging
      ? E.flexure({ M: s.M, b: bw, d: s.d, dc: s.dc, fcu: p.fcu, fy: p.fy })
      : flangedFlexure({ M: s.M, bf, bw, hf, d: s.d, dc: s.dc, fcu: p.fcu, fy: p.fy });
    const AsMin = hogging ? AsMinTensionFlange : AsMinFlanged;
    const need = Math.max(r.AsReq, AsMin);
    let ok = true;
    const barsName = s.face === 'bottom' ? 'السفلي' : 'العلوي';
    if (s.AsProv < need) {
      ok = false;
      fails.push({
        group: 'moment', code: AsMin > r.AsReq ? 'minSteel' : 'flexure',
        clause: hogging ? '3.4.4.4 / Table 3.25' : r.method === 'eq1' ? '3.4.4.5 (Eq. 1)' : '3.4.4.4–5',
        msg: `حديد الشد ${barsName} عند ${s.where} غير كافٍ: الموجود As = ${Math.round(s.AsProv)} mm² والمطلوب ${Number.isFinite(need) ? Math.round(need) : '—'} mm².`,
        at: s.at, face: s.face,
      });
    }
    if (r.doubly) {
      const AscNeed = Math.max(r.AsCompReq, 0.002 * bw * h);
      if (s.AsCompProv < AscNeed) {
        ok = false;
        fails.push({
          group: 'moment', code: 'compression', clause: '3.4.4.4',
          msg: `عند ${s.where}: يلزم حديد ضغط As' = ${Number.isFinite(AscNeed) ? Math.round(AscNeed) : '—'} mm² (الموجود ${Math.round(s.AsCompProv)} mm²).`,
          at: s.at, face: s.face,
        });
      }
      const cd = s.face === 'bottom' ? p.dTop : p.dBot;
      if (p.linkDia < Math.max(6, cd / 4) || p.sv > 12 * cd) {
        fails.push({ group: 'detail', code: 'containment', clause: '3.12.7.1', msg: `حديد الضغط يحتاج كانات قطرها ≥ ${Math.max(6, cd / 4)} mm وتباعدها ≤ ${12 * cd} mm.`, at: s.at, face: s.face });
      }
    }
    return { ...s, ...r, AsMin, ok, effWidth: hogging ? bw : bf };
  });

  // Table 3.9 flanged deflection (bw/b interpolated; cantilever hogging uses bw only)
  const key = sections[0];
  const isCant = p.support === 'cantilever';
  const bDefl = isCant ? bw : bf;
  const basic = isCant ? E.BASIC_LD.cantilever : basicLdFlanged(p.support, bw, bf);
  const long = p.L > 10 && !isCant ? 10 / p.L : 1;
  const t = E.mfTension({ M: key.M, b: bDefl, d: key.d, fy: p.fy, AsReq: Math.min(key.AsReq, 1e9), AsProv: key.AsProv });
  const mfC = E.mfCompression({ AsComp: key.AsCompProv, b: bDefl, d: key.d });
  const mfT = Math.max(0, t.mf);
  const allow = basic * long * mfT * mfC;
  const actual = p.L * 1000 / key.d;
  const deflection = { basic, long, mfT, mfC, fs: t.fs, mbd: t.mbd, allow, actual, ok: actual <= allow };
  if (!deflection.ok) {
    fails.push({ group: 'deflection', code: 'deflection', clause: '3.4.6 (Tables 3.9–3.11)', msg: `الترخيم غير مقبول للكمرة المثلّثة/ذات الشفة: L/d = ${actual.toFixed(1)} > ${allow.toFixed(1)}.`, at: isCant ? 1 : 0.5, face: key.face });
  }

  const fire = fireCheck({ kind: 'beam', support: p.support, fireHours, cover: p.cover, b: bw, h });
  if (fire.checked && !fire.coverOk) fails.push({ group: 'cover', code: 'fireCover', clause: 'Table 3.4', msg: `غطاء الحريق غير كافٍ لمدة ${fireHours}h: ${p.cover} mm < ${fire.coverReq} mm.` });
  if (fire.checked && !fire.dimOk) fails.push({ group: 'detail', code: 'fireDim', clause: 'Figure 3.2', msg: `عرض العصب bw غير كافٍ لمقاومة الحريق ${fireHours}h: ${bw} mm < ${fire.dimReq} mm.` });
  if (fire.spallingNote) warnings.push(fire.spallingNote);
  warnings.push(`كمرة ذات شفة (${shape}-Beam): العرض الفعّال bf = ${Math.round(bf)} mm (Clause 3.4.1.5)، والشفة تُهمل عند العزم السالب فوق المساند (Table 3.25: ${flangedMinSteelPct(shape, p.fy, bw, bf, true)}%).`);
  warnings.push(`يتطلب البند 3.12.11.2 / Table 3.25 تسليحاً عرضياً بالشفة لا يقل عن 0.15% × hf × 1000 = ${Math.round(0.0015 * hf * 1000)} mm²/m.`);

  const groupOk = (g) => !fails.some((f) => f.group === g);
  const concreteM3 = (bw * h + (bfActual - bw) * hf) * p.L / 1e6;
  const out = {
    ...base, sw: base.sw + swFlange, ok: fails.length === 0, fails, warnings, sections, deflection,
    flange: { shape, bf, bfActual, bw, hf, betaF: betaF(bf, bw, key.d, hf), transAsPerM: 0.0015 * hf * 1000 }, fire, concreteM3,
    status: { moment: groupOk('moment'), shear: groupOk('shear'), deflection: groupOk('deflection'), cover: groupOk('cover'), detail: groupOk('detail') },
  };
  return attachTorsion(out, p);
}

/**
 * Rib bar layout helper permitting a single bar (n === 1) per Clause 3.6.6.3!
 * Unlike E.barLayout which requires perLayer >= 2, narrow ribs (bw = 100–125 mm)
 * may legally hold 1 bar provided inner >= dia.
 */
export function ribBarLayout({ n, dia, b, cover, link }) {
  if (n === 1) {
    const inner = b - 2 * (cover + link);
    const fits = inner >= dia;
    const centroid = cover + link + dia / 2;
    return {
      fits,
      perLayer: inner >= dia ? 1 : 0,
      rows: [1],
      centroid,
      clear: inner - dia,
      area: E.area(dia),
      rowXs: [[b / 2]],
      vGap: 0,
    };
  }
  return E.barLayout({ n, dia, b, cover, link });
}

/**
 * BS 8110-1:1997 Section 3.6 — Ribbed, Hollow Block & Two-Way Waffle Slabs
 * (doc pp. 47–50 / PDF pp. 55–58, Clauses 3.6.1–3.6.6).
 */
export function ribbedSlab(p) {
  const {
    L, ly: lyRaw, twoWay = false, support = 'simple', blockType = 'permanentMortar',
    bw, hr, hf, clearDist, wallThick = 20, useBlockShear = false, blockWeight = 1.8,
    nBot, dBot, nTop = 0, dTop = 12, linkDia = 8, sv = 200, meshDia = 6, meshSp = 200,
    cover, fcu, fy, fyv = 250, gk = 1.5, qk = 3, exposure = 'mild', fireHours = 0,
  } = p;
  const rows = [], notes = [];
  const sc = bw + clearDist; // rib centre-to-centre distance (mm)
  const hTotal = hr + hf;
  const isPerm = blockType.startsWith('permanent');
  const effBlockW = isPerm ? blockWeight : 0;
  const isCont = support === 'contEnd' || support === 'contInt';

  // Table 3.17 (doc p. 48 / PDF p. 56) minimum structural topping thickness
  const minTop = blockType === 'permanentMortar' ? (clearDist <= 500 ? 25 : Math.max(40, clearDist / 10))
    : blockType === 'permanentDry' ? (clearDist <= 500 ? 30 : Math.max(40, clearDist / 10))
    : blockType === 'permanentOther' ? Math.max(40, clearDist / 10)
    : Math.max(50, clearDist / 10);

  rows.push(row('تباعد مراكز الأعصاب sc', `${fix(sc, 0)} mm`, '≤ 1500 mm', sc <= 1500, '3.6.1.3', 'geometry'));
  rows.push(row('نسبة عمق العصب لعرضه hr/bw', `${fix(hr / Math.max(1, bw), 2)}`, '≤ 4.0', hr <= 4 * bw, '3.6.1.3', 'geometry'));
  rows.push(row('سماكة البلاطة العلوية (Topping) hf', `${fix(hf, 0)} mm`, `≥ ${fix(minTop, 0)} mm`, hf >= minTop, 'Table 3.17 (3.6.1.5)', 'geometry'));

  const inner = bw - 2 * (cover + linkDia);
  const lay = ribBarLayout({ n: nBot, dia: dBot, b: bw, cover, link: linkDia });
  const d = hTotal - lay.centroid;
  const geomOk = d > hf && lay.fits && inner > 0 && L > 0 && sc > 0;
  if (!geomOk) {
    rows.push(row('تركيب أسياخ العصب', `${nBot}T${dBot} داخل ${bw} mm`, nBot === 1 ? 'يتسع داخل الكانة' : 'يتسع بمسافة صافية ≥ max(25, Ø)', false, nBot === 1 ? '3.6.6.3' : '3.12.11.1', 'geometry'));
  }

  // Self-weight per m² (waffle slab has ribs in TWO perpendicular directions!)
  const ribAreaRatio = twoWay
    ? (2 * bw * sc - bw * bw) / Math.max(1, sc * sc)
    : bw / Math.max(1, sc);
  const concVolPerM2 = hf / 1000 + ribAreaRatio * (hr / 1000);
  const blockAreaRatio = twoWay ? (clearDist / Math.max(1, sc)) ** 2 : (clearDist / Math.max(1, sc));
  const sw = E.UNIT_WEIGHT * concVolPerM2 + effBlockW * (twoWay ? blockAreaRatio / Math.max(0.01, clearDist / Math.max(1, sc)) : 1);
  const Gk = gk + sw;
  const wArea = E.loads(Gk, qk).ultimate; // kN/m²
  const wRib = wArea * (sc / 1000);       // kN/m per rib

  let an, M, Mneg = 0, MyPos = 0, V, Vd, lxEff = L, lyEff = Number(lyRaw) || L, waffleCoeff = null;
  if (twoWay) {
    // Clause 3.6.2: Two-way ribbed / waffle slab using Section 3.5.3 (Tables 3.13 / 3.14)
    lxEff = Math.min(L, Math.max(1, lyEff));
    lyEff = Math.max(L, Math.max(1, lyEff));
    const rRatio = Math.min(2, lyEff / Math.max(0.1, lxEff));
    if (isCont) {
      const X = support === 'contInt' ? 2 : 1;
      const Y = support === 'contInt' ? 2 : 1;
      const c = E.slabCoefficients(rRatio, X, Y);
      waffleCoeff = c;
      M = c.x * wArea * lxEff * lxEff * (sc / 1000);
      MyPos = c.y * wArea * lxEff * lxEff * (sc / 1000);
      Mneg = Math.max(c.nx, c.ny) * wArea * lxEff * lxEff * (sc / 1000);
      V = 0.55 * wArea * lxEff * (sc / 1000);
    } else {
      const r4 = rRatio ** 4;
      const ax = r4 / (8 * (1 + r4)), ay = (rRatio * rRatio) / (8 * (1 + r4));
      waffleCoeff = { x: ax, y: ay, nx: 0, ny: 0 };
      M = ax * wArea * lxEff * lxEff * (sc / 1000);
      MyPos = ay * wArea * lxEff * lxEff * (sc / 1000);
      V = 0.5 * wArea * lxEff * (sc / 1000);
    }
    an = {
      sections: [{ id: 'mid', at: 0.5, face: 'bottom', M }, ...(Mneg > 0 ? [{ id: 'sup', at: 1, face: 'top', M: -Mneg }] : [])],
      supports: [{ at: 0, face: isCont ? 'top' : 'bottom', V }, { at: 1, face: isCont ? 'top' : 'bottom', V }],
      M: (t) => (Mneg > 0 ? -Mneg * (2 * t - 1) ** 2 + M * 4 * t * (1 - t) : M * 4 * t * (1 - t)),
      V: (t) => V * (1 - 2 * t),
      envelope: isCont,
    };
    notes.push(`بلاطة وافل باتجاهين (Clause 3.6.2 / ${isCont ? 'Table 3.14' : 'Table 3.13'}): ly/lx = ${fix(lyEff / Math.max(0.1, lxEff), 2)} | m_sx = ${fix(M / (sc / 1000), 1)} kN·m/m | m_sy = ${fix(MyPos / (sc / 1000), 1)} kN·m/m.`);
    rows.push(row('عزم العصب بالاتجاه الطويل My', `${fix(MyPos)} kN·m/rib`, `≤ M_short = ${fix(M)} kN·m/rib`, null, isCont ? 'Table 3.14' : 'Table 3.13', 'info'));
  } else {
    an = E.analyse(support, wRib, L);
    const mid = an.sections[0];
    M = Math.abs(mid.M);
    Mneg = Math.max(0, ...an.sections.filter((s) => s.face === 'top').map((s) => Math.abs(s.M)));
    V = Math.max(...an.supports.map((s) => Math.abs(s.V)));
  }
  Vd = Math.max(0, V - wRib * Math.max(0, d) / 1000);

  // Flanged T-rib effective width per Clause 3.4.1.5 capped by centre spacing sc
  const bf = flangedEffectiveWidth('T', bw, lxEff, support, sc);
  const flex = geomOk ? flangedFlexure({ M, bf, bw, hf, d: Math.max(10, d), dc: cover + linkDia + 6, fcu, fy }) : { AsReq: Infinity, doubly: false, inFlange: true, method: 'invalid', z: 0, K: 0 };
  const minPct = flangedMinSteelPct('T', fy, bw, bf, false); // Table 3.25 web in tension
  const AsMin = minPct / 100 * bw * hTotal;
  const AsProv = lay.area;
  const AsNeed = Math.max(flex.AsReq, AsMin);
  rows.push(row('تسليح العصب السفلي As', `${fix(AsProv, 0)} mm²/rib`, `≥ ${fix(AsNeed, 0)} mm²/rib`, geomOk && !flex.doubly && AsProv >= AsNeed, flex.method === 'eq1' ? '3.6.3 / 3.4.4.5 Eq. 1' : '3.6.3 / Table 3.25', 'flex'));

  // Continuous rib hogging moment check over support (flange in tension → rectangular web b = bw!)
  let topFlex = null, topSupportAs = 0, topProv = 0;
  if (isCont && Mneg > 0) {
    const effNTop = nTop > 0 ? nTop : Math.max(2, nBot);
    const topLay = ribBarLayout({ n: effNTop, dia: dTop || dBot, b: bw, cover, link: linkDia });
    const dTopEff = hTotal - topLay.centroid;
    topFlex = geomOk ? E.flexure({ M: Mneg, b: bw, d: Math.max(10, dTopEff), dc: lay.centroid, fcu, fy }) : { AsReq: Infinity, doubly: false, z: 0, K: 0 };
    const topMinPct = flangedMinSteelPct('T', fy, bw, bf, true); // Table 3.25 T-flange in tension (0.26% / 0.48%)
    const topMin = topMinPct / 100 * bw * hTotal;
    topSupportAs = Math.max(topFlex.AsReq, topMin);
    topProv = nTop > 0 ? topLay.area : topSupportAs; // When nTop not manually given, report required support steel as checkable info
    if (nTop > 0) {
      rows.push(row(`تسليح العصب العلوي عند المسند (M− = ${fix(Mneg, 1)} kN·m)`, `${fix(topProv, 0)} mm²/rib`, `≥ ${fix(topSupportAs, 0)} mm²/rib`, geomOk && !topFlex.doubly && topProv >= topSupportAs && topLay.fits, '3.6.2 / Table 3.25', 'flex'));
    } else {
      rows.push(row(`الحديد العلوي المطلوب عند المسند (M− = ${fix(Mneg, 1)} kN·m)`, `${fix(topSupportAs, 0)} mm²/rib`, 'أدخِل nTop/dTop للتحقق', null, '3.6.2 / Table 3.25', 'info'));
      notes.push(`العزم السالب فوق المسند M− = ${fix(Mneg, 1)} kN·m/عصب: يلزم حديد علوي ≥ ${fix(topSupportAs, 0)} mm²/عصب (Table 3.25 لشفة T في الشد: ${topMinPct}% من bw·h).`);
    }
  }

  // Shear per Clause 3.6.4.2 Eq. 22 (with optional block wall contribution per 3.6.4.3)
  const bv = bw + (useBlockShear && isPerm ? Math.max(0, wallThick) : 0);
  const vmax = E.vMax(fcu);
  const v = geomOk ? Vd * 1000 / (bv * d) : Infinity;
  const vFace = geomOk ? V * 1000 / (bv * d) : Infinity;
  const AsvProv = 2 * E.area(linkDia);
  const fyLink = Math.min(fyv, 460);
  const minLinksRatio = 0.4 * bv / (0.95 * fyLink);
  const linksActive = (!twoWay && nBot >= 2) || (AsvProv / sv >= minLinksRatio);
  const vc = geomOk ? E.vcDesign({ As: AsProv, b: bv, d, fcu, minLinks: linksActive && AsvProv / sv >= minLinksRatio }) : 0;
  const needsShearSteel = v >= vc;
  const shearOk = geomOk && vFace <= vmax && (!needsShearSteel || (AsvProv / sv >= Math.max(minLinksRatio, bv * (v - vc) / (0.95 * fyLink)) - 1e-9 && sv <= 0.75 * d + 1e-9));
  rows.push(row('قص العصب (وجه المسند)', `${fix(vFace)} N/mm²`, `≤ ${fix(vmax)} N/mm²`, geomOk && vFace <= vmax, '3.6.4.6', 'shear'));
  rows.push(row('قص العصب عند d (Eq. 22)', `${fix(v)} N/mm²`, `vc = ${fix(vc)} N/mm²`, geomOk && shearOk, '3.6.4.2 / Table 3.16', 'shear'));

  // Deflection per Clause 3.6.5.1 (Table 3.9 flanged ratio; bvDefl may include both block walls)
  const bvDefl = bw + (isPerm ? 2 * Math.max(0, wallThick) : 0);
  const basic = basicLdFlanged(support, bvDefl, bf);
  const long = lxEff > 10 && support !== 'cantilever' ? 10 / lxEff : 1;
  const t = E.mfTension({ M, b: bf, d: Math.max(10, d), fy, AsReq: Math.min(flex.AsReq, 1e9), AsProv: Math.max(1, AsProv) });
  const allow = basic * long * Math.max(0, t.mf);
  const actual = lxEff * 1000 / Math.max(10, d);
  const deflOk = geomOk && actual <= allow;
  rows.push(row('الترخيم L/d', `${fix(actual, 1)}`, `≤ ${fix(allow, 1)}`, deflOk, '3.6.5.1 / Tables 3.9–3.10', 'sag'));

  // Topping welded fabric mesh per Clause 3.6.6.2 (>= 0.12% of topping, spacing <= 0.5*sc)
  const meshReq = 0.0012 * hf * 1000;
  const meshProv = E.area(meshDia) * 1000 / Math.max(1, meshSp);
  const meshSpMax = 0.5 * sc;
  const meshOk = meshProv >= meshReq && meshSp <= meshSpMax;
  rows.push(row('شبكة تسليح البلاطة العلوية', `${fix(meshProv, 0)} mm²/m @ ${meshSp}`, `≥ ${fix(meshReq, 0)} mm²/m / ≤ ${fix(meshSpMax, 0)}`, meshOk, '3.6.6.2', 'mesh'));

  // Cover (durability Table 3.3 + barMin + HAGG)
  const tabCov = E.requiredCover(exposure, fcu, false);
  const covNeed = tabCov == null ? null : Math.max(tabCov, dBot - linkDia, E.HAGG);
  const covOk = covNeed != null && cover >= covNeed;
  rows.push(row('الغطاء الخرساني (التحمّل)', `${cover} mm`, covNeed == null ? 'رتبة غير مسموحة' : `≥ ${covNeed} mm`, covOk, '3.3.3 (Table 3.3)', 'cover'));

  // Optional Fire Resistance (Table 3.4 / Fig. 3.2)
  const fire = appendFireRows(rows, notes, { kind: 'rib', support, fireHours, cover, b: bw, h: hTotal });

  // Simply supported crack control steel over supports (Clause 3.6.2)
  const supportCrackAs = isCont ? topSupportAs : 0.25 * flex.AsReq;
  if (support === 'simple') notes.push(`Clause 3.6.2: يُوصى بحديد علوي فوق المساند لمنع التشقق ≥ ${fix(supportCrackAs, 0)} mm²/عصب (25%) يمتد ≥ ${fix(0.15 * lxEff, 2)} m في البحر.`);
  if (twoWay && !needsShearSteel && !fire.checked) notes.push('Clause 3.6.6.3: أعصاب بلاطة الوافل لا تتطلب كانات إلا إذا فرضها القص أو مقاومة الحريق.');
  else if (nBot === 1 && !needsShearSteel && !fire.checked) notes.push('Clause 3.6.6.3: عصب بسيخ واحد لا يتطلب كانات إلا إذا فرضها القص أو الحريق (استخدم بسكوت بعرض العصب).');
  if (!twoWay && nBot >= 2 && !needsShearSteel) notes.push('Clause 3.6.6.3: مع سيخين أو أكثر يُوصى بكانات خفيفة لتثبيت الأسياخ (1.0–1.5 m) إن لم يلزم تباعد أصغر للقص.');
  if (an.envelope && qk > Gk) notes.push('Table 3.5 يشترط Qk ≤ Gk للبحور المستمرة.');
  if (isPerm && useBlockShear) notes.push(`تم احتساب مساهمة جدار البلوك (${wallThick} mm) من جهة واحدة في عرض القص bv = ${bv} mm (Clause 3.6.4.3).`);
  notes.push(twoWay ? 'بلاطة وافل: يُقدَّر عدد القوالب/البلوك على أساس شبكة مربعة بمسافة صافية clearDist × clearDist.' : 'طوب الهوردي النموذجي بطول 200 mm لكل قطعة (عرض واضح = clearDist): تُعرض الكمية التقديرية للبلوك في جدول الكميات.');

  const blockCountPerM2 = isPerm
    ? (twoWay ? (1e6 / Math.max(1, sc * sc)) : (1000 / Math.max(1, sc)) * (1000 / 200))
    : 0;
  return {
    rows, notes, sc, hTotal, sw, Gk, wArea, wRib, M, Mneg, MyPos, V, Vd, bf, bv, bvDefl, d, flex, topFlex,
    vFace, v, vc, vmax, needsShearSteel, AsReq: flex.AsReq, AsMin, AsNeed, AsProv, topSupportAs,
    meshReq, meshProv, meshSpMax, supportCrackAs, twoWay, waffleCoeff, lxEff, lyEff,
    defl: { basic, long, mfT: Math.max(0, t.mf), allow, actual, ok: deflOk },
    fire, analysis: an, layout: lay,
    concM3PerM2: concVolPerM2, blockCountPerM2, isPerm, minTop,
  };
}

/** Evaluates whether a design parameter set passes all structural checks (biaxial & fire aware!). */
function evalMode(mode, p) {
  if (mode === 'beam') {
    const r = checkBeamExtended(p, E.checkDesign);
    const asRatio = Math.max(...r.sections.map((s) => (s.AsReq / Math.max(1, s.AsProv))));
    const vRatio = Math.max(...r.supports.map((s) => s.vFace / Math.max(0.01, s.vmax)));
    const dRatio = r.deflection.actual / Math.max(0.1, r.deflection.allow);
    return {
      ok: r.ok, fails: r.fails.map((x) => x.msg), util: Math.max(asRatio, vRatio, dRatio),
      conc: r.concreteM3 / Math.max(0.1, p.L), steel: r.steelKg / Math.max(0.1, p.L),
      deflText: `${fix(r.deflection.actual, 1)} / ${fix(r.deflection.allow, 1)}`,
      keyLabel: 'As prov', keyVal: `${Math.round(r.sections[0].AsProv)} mm²`,
    };
  }
  if (mode === 'slab') {
    const r = E.solidSlab(p);
    const rows = [...r.rows], notes = [...r.notes];
    const isCont = Boolean(p.x1 || p.x2 || p.y1 || p.y2);
    appendFireRows(rows, notes, { kind: 'floor', support: isCont ? 'cont' : 'simple', fireHours: p.fireHours, cover: p.cover, b: 1000, h: p.h });
    const bad = rows.filter((x) => x.ok === false);
    const conc = p.h / 1000;
    const steel = 0.006165 * (p.dx * p.dx * 1000 / p.sx + p.dy * p.dy * 1000 / p.sy);
    return { ok: !bad.length, fails: bad.map((x) => x.name), util: bad.length ? 1.1 : 0.85, conc, steel, deflText: rows.find((x) => x.key === 'sag')?.value ?? '—', keyLabel: 'h', keyVal: `${p.h} mm` };
  }
  if (mode === 'ribbed') {
    const r = ribbedSlab(p), bad = r.rows.filter((x) => x.ok === false);
    const steelRib = 0.006165 * p.nBot * p.dBot * p.dBot * (1000 / r.sc) * (p.twoWay ? 2 : 1);
    const steelMesh = 2 * 0.006165 * p.meshDia * p.meshDia * (1000 / p.meshSp);
    return { ok: !bad.length, fails: bad.map((x) => x.name), util: Math.max(r.AsNeed / Math.max(1, r.AsProv), r.defl.actual / Math.max(0.1, r.defl.allow)), conc: r.concM3PerM2, steel: steelRib + steelMesh, deflText: `${fix(r.defl.actual, 1)} / ${fix(r.defl.allow, 1)}`, keyLabel: 'h كلي', keyVal: `${r.hTotal} mm` };
  }
  if (mode === 'column') {
    // Fix Bug 5: respect biaxial flag AND Table 3.4 / Fig. 3.2 fireHours!
    const r = p.biax ? biaxialColumn(p) : E.rcColumn(p);
    const rows = [...r.rows], notes = [...(r.notes ?? [])];
    appendFireRows(rows, notes, { kind: 'column', fireHours: p.fireHours, cover: p.cover, b: p.b, h: p.h, colExposure: p.colExposure || 'fully' });
    const bad = rows.filter((x) => x.ok === false);
    const conc = p.b * p.h / 1e6;
    const steel = 0.006165 * p.n * p.dia * p.dia;
    const util = p.biax && Number.isFinite(r.util) ? r.util : p.N / Math.max(1, r.Nuz ?? 1);
    return { ok: !bad.length, fails: bad.map((x) => x.name), util, conc, steel, deflText: `le/b' ${fix((r.le ?? 0) / Math.min(p.b, p.h), 1)}`, keyLabel: p.biax ? 'Util' : 'Nuz', keyVal: p.biax ? `${Number.isFinite(r.util) ? Math.round(r.util * 100) + '%' : '—'}` : `${fix(r.Nuz, 0)} kN` };
  }
  if (mode === 'pad') {
    const r = E.padFoundation(p), bad = r.rows.filter((x) => x.ok === false);
    const conc = p.L * p.B * p.h / 1000;
    const steel = 0.006165 * (p.dx * p.dx * (p.B * 1000 / p.sx) * p.L + p.dy * p.dy * (p.L * 1000 / p.sy) * p.B);
    return { ok: !bad.length, fails: bad.map((x) => x.name), util: r.qs / Math.max(1, p.qa), conc, steel, deflText: `qs ${fix(r.qs, 0)}/${p.qa} kPa`, keyLabel: 'L×B×h', keyVal: `${p.L}×${p.B}×${p.h}` };
  }
  return null;
}

const LABELS = {
  b: 'العرض b', h: 'العمق / السماكة h', bw: 'عرض العصب bw', hr: 'عمق العصب hr', hf: 'سماكة الشفة/البلاطة hf',
  L: 'الطول L', B: 'العرض B', cover: 'الغطاء cover', nBot: 'الأسياخ السفلية', dBot: 'قطر السفلي',
  nTop: 'الأسياخ العلوية', dTop: 'قطر العلوي', sv: 'تباعد الكانات sv', legs: 'أرجل الكانة',
  dx: 'قطر X', sx: 'تباعد X', dy: 'قطر Y', sy: 'تباعد Y', n: 'عدد الأسياخ', dia: 'قطر الأسياخ',
  link: 'قطر الكانة', sp: 'تباعد الكانات', meshDia: 'قطر الشبكة', meshSp: 'تباعد الشبكة',
  layerMode: 'توزيع الأسياخ', tor: 'حديد الليّ', ts: 'تباعد الليّ',
};

function diffParams(before, after) {
  const out = [];
  for (const k of Object.keys(after)) {
    if (before[k] !== after[k] && LABELS[k]) out.push({ key: k, label: LABELS[k], from: before[k], to: after[k] });
  }
  return out;
}

/** Deterministic, mathematically pruned, material-efficient Auto-Design optimizer (zero prices!). */
export function autoDesign(mode, p) {
  const before = evalMode(mode, p);
  if (!before) return { ok: false, supported: false, changes: [], message: 'التحسين التلقائي متاح للكمرات، البلاطات المصمتة، الهوردي، الأعمدة، والقواعد المنفصلة.' };
  const score = (m) => m.conc + 0.08 * m.steel;
  let best = null, bestMetric = null, bestScore = Infinity;

  const tryCand = (cand, concLB = 0) => {
    if (concLB > bestScore) return false;
    const m = evalMode(mode, cand);
    if (!m || !m.ok) return false;
    const sc = score(m);
    if (sc < bestScore) { bestScore = sc; best = cand; bestMetric = m; }
    return true;
  };

  if (mode === 'beam') {
    const hrs = Number(p.fireHours) || 0;
    const covFire = hrs > 0 ? fireCheck({ kind: 'beam', support: p.support, fireHours: hrs, cover: 0, b: p.b, h: p.h }).coverReq ?? 0 : 0;
    const bFire = hrs > 0 ? FIRE_MIN_DIM[hrs]?.beam ?? 0 : 0;
    const tabCov = E.requiredCover(p.exposure || 'mild', p.fcu, p.qc) ?? 25;
    const cover = Math.max(p.cover, tabCov, covFire, E.HAGG);
    const hasTorsion = Math.abs(Number(p.torque) || 0) > 0;
    const bStart = Math.max(200, bFire, Math.ceil(Math.min(p.b, 350) / 25) * 25);
    const bs = [p.b >= bStart ? p.b : bStart, Math.max(bStart, p.b + 50), Math.max(bStart, 300), Math.max(bStart, 350), Math.max(bStart, 400)].filter((v, i, a) => a.indexOf(v) === i).sort((a, b) => a - b);
    const wEst = E.loads(p.gk + (p.selfWeight === false ? 0 : 0.024 * p.b * p.h / 1000), p.qk).ultimate;
    const mEst = (p.support === 'cantilever' ? 0.5 : p.support === 'simple' ? 0.125 : 0.11) * wEst * p.L * p.L;
    const dMinSpan = (p.L * 1000) / ((p.support === 'cantilever' ? 7 : 20) * 1.9);
    const hStart = Math.max(300, Math.min(Math.ceil((Math.min(p.h, dMinSpan) + 50) / 50) * 50, Math.ceil(p.h / 50) * 50));
    const hs = []; for (let h = hStart; h <= Math.min(1200, Math.max(p.h + 350, 950)); h += 50) hs.push(h);
    const botOpts = [[2, 16], [3, 16], [4, 16], [3, 20], [4, 20], [5, 20], [4, 25], [5, 25], [6, 25], [6, 32]];
    const topOpts = p.support === 'cantilever' ? [[3, 16], [4, 16], [4, 20], [5, 20], [5, 25], [6, 25]] : p.support.startsWith('cont') ? [[2, 16], [3, 16], [3, 20], [4, 20], [5, 20], [5, 25], [6, 25]] : hasTorsion ? [[2, 12], [2, 16], [3, 16], [4, 16], [4, 20]] : [[2, 12], [2, 16], [3, 16], [3, 20]];
    const svList = hasTorsion ? [200, 175, 150, 125, 100, 75] : [200, 175, 150, 125, 100];
    for (const b of bs) {
      for (const h of hs) {
        const concLB = b * h / 1e6;
        if (concLB > bestScore) continue;
        // Skip clearly under-deep sections where K > 0.35 even with compression steel
        if (mEst * 1e6 / (b * Math.max(100, h - cover - 20) ** 2 * p.fcu) > 0.45 && (p.shape || 'rect') === 'rect') continue;
        let foundAtBH = false;
        for (const [nBot, dBot] of botOpts) {
          if (foundAtBH && best && 0.006165 * nBot * dBot * dBot * 0.08 + concLB > bestScore) continue;
          const cov = Math.max(cover, Math.max(dBot, p.dTop) - p.linkDia);
          for (const [nTop, dTop] of topOpts) {
            const c2 = Math.max(cov, Math.max(dBot, dTop) - p.linkDia);
            if (concLB + 0.08 * 0.006165 * (nBot * dBot * dBot + nTop * dTop * dTop) > bestScore) continue;
            const sv = svList.find((s) => evalMode('beam', { ...p, b, h, cover: c2, nBot, dBot, nTop, dTop, sv: s, legs: b >= 350 ? 4 : 2, layerMode: 'auto' })?.ok);
            if (sv) {
              tryCand({ ...p, b, h, cover: c2, nBot, dBot, nTop, dTop, sv, legs: b >= 350 ? 4 : 2, layerMode: 'auto' }, concLB);
              foundAtBH = true;
            }
          }
        }
      }
    }
  } else if (mode === 'slab') {
    const hrs = Number(p.fireHours) || 0;
    const isCont = Boolean(p.x1 || p.x2 || p.y1 || p.y2);
    const hFire = hrs > 0 ? FIRE_MIN_DIM[hrs]?.floor ?? 0 : 0;
    const covFire = hrs > 0 ? FIRE_COVER[hrs]?.[isCont ? 'floorCont' : 'floorSimple'] ?? 0 : 0;
    const hs = [125, 150, 175, 200, 225, 250, 275, 300, 350, 400].filter((x) => x >= hFire);
    const barOpts = [[10, 200], [10, 150], [12, 200], [12, 150], [12, 125], [16, 150], [16, 125], [16, 100]];
    const covBase = Math.max(p.cover, E.requiredCover('mild', p.fcu) ?? 20, covFire, E.HAGG);
    for (const h of hs) {
      const concLB = h / 1000;
      if (concLB > bestScore) break;
      for (const [dx, sx] of barOpts) {
        const cov = Math.max(covBase, dx, p.dy);
        for (const [dy, sy] of [[10, 200], [10, 150], [12, 200], [12, 150], [12, 125], [16, 150]]) {
          const c2 = Math.max(cov, dy);
          if (concLB + 0.08 * 0.006165 * (dx * dx * 1000 / sx + dy * dy * 1000 / sy) > bestScore) continue;
          const tor = (p.x1 && p.x2 && p.y1 && p.y2) ? 0 : Math.max(p.tor || 10, 10);
          tryCand({ ...p, h, cover: c2, dx, sx, dy, sy, tor, ts: Math.min(p.ts || 150, 150) }, concLB);
        }
      }
    }
  } else if (mode === 'ribbed') {
    const hrs = Number(p.fireHours) || 0;
    const minTop = p.blockType === 'permanentMortar' ? (p.clearDist <= 500 ? 25 : Math.max(40, p.clearDist / 10))
      : p.blockType === 'permanentDry' ? (p.clearDist <= 500 ? 30 : Math.max(40, p.clearDist / 10))
      : p.blockType === 'permanentOther' ? Math.max(40, p.clearDist / 10) : Math.max(50, p.clearDist / 10);
    const hf = Math.max(p.hf, Math.ceil(minTop / 5) * 5);
    const bwMin = Math.max(100, hrs > 0 ? FIRE_MIN_DIM[hrs]?.rib ?? 0 : 0);
    const covMin = Math.max(p.cover, E.requiredCover(p.exposure || 'mild', p.fcu) ?? 25, hrs > 0 ? FIRE_COVER[hrs]?.[p.support === 'simple' ? 'ribSimple' : 'ribCont'] ?? 0 : 0, E.HAGG);
    const isCont = p.support === 'contEnd' || p.support === 'contInt';
    for (const bw of [Math.max(bwMin, p.bw), Math.max(bwMin, 150), Math.max(bwMin, 200)].filter((v, i, a) => a.indexOf(v) === i).sort((a, b) => a - b)) {
      const sc = bw + p.clearDist;
      const mSp = Math.min(p.meshSp || 200, Math.floor(sc / 2 / 25) * 25 || 150);
      const meshDia = [6, 8, 10].find((d) => E.area(d) * 1000 / Math.max(50, mSp) >= 0.0012 * hf * 1000) ?? 8;
      for (const hr of [150, 200, 250, 300, 350, 400]) {
        if (hr > 4 * bw) continue;
        const concLB = hf / 1000 + ((p.twoWay ? (2 * bw * sc - bw * bw) / (sc * sc) : bw / sc) * hr / 1000);
        if (concLB > bestScore) continue;
        for (const [nBot, dBot] of [[1, 12], [2, 12], [2, 16], [2, 20], [3, 16], [3, 20], [4, 20], [3, 25]]) {
          const cov = Math.max(covMin, dBot - (p.linkDia || 8));
          const nTop = isCont ? Math.max(p.nTop || 0, 2) : (p.nTop || 0);
          const dTop = isCont ? Math.max(p.dTop || 12, dBot >= 20 ? 16 : 12) : (p.dTop || 12);
          for (const sv of [200, 150, 125, 100]) {
            if (tryCand({ ...p, bw, hr, hf, cover: cov, nBot, dBot, nTop, dTop, sv, meshDia, meshSp: mSp }, concLB)) break;
          }
        }
      }
    }
  } else if (mode === 'column') {
    const hrs = Number(p.fireHours) || 0;
    const minFireDim = hrs > 0 ? fireCheck({ kind: 'column', fireHours: hrs, cover: 0, b: p.b, h: p.h, colExposure: p.colExposure || 'fully' }).dimReq ?? 0 : 0;
    const covFire = hrs > 0 ? FIRE_COVER[hrs]?.column ?? 0 : 0;
    const covBase = Math.max(p.cover, E.requiredCover('mild', p.fcu) ?? 20, covFire, E.HAGG);
    const areaMin = p.N * 1000 / Math.max(1, 0.45 * p.fcu + 0.06 * 0.95 * p.fy);
    const dims = [200, 250, 300, 350, 400, 450, 500, 550, 600, 700, 800, 900];
    for (const b of dims.filter((x) => x >= Math.max(200, minFireDim, Math.min(p.b, 300)))) {
      for (const h of dims.filter((x) => x >= b && x >= Math.max(200, minFireDim, Math.min(p.h, 300)))) {
        if (b * h < areaMin * 0.92) continue;
        const concLB = b * h / 1e6;
        if (concLB > bestScore) continue;
        for (const [n, dia] of [[4, 16], [8, 16], [8, 20], [8, 25], [12, 20], [12, 25], [16, 25]]) {
          const link = Math.max(8, Math.ceil(dia / 4 / 2) * 2);
          const sp = Math.min(250, 12 * dia);
          const cov = Math.max(covBase, dia - link);
          if (concLB + 0.08 * 0.006165 * n * dia * dia > bestScore) continue;
          tryCand({ ...p, b, h, n, dia, link, sp, cover: cov }, concLB);
        }
      }
    }
  } else if (mode === 'pad') {
    const cov = Math.max(p.cover, p.blind ? 40 : 75);
    const areaReq = (p.gk + p.qk) / Math.max(10, p.qa);
    const ratio = p.B / Math.max(0.1, p.L);
    const L0 = Math.max(1, Math.ceil(Math.sqrt(areaReq / ratio) * 4) / 4);
    for (let dL = 0; dL <= 2; dL += 0.25) {
      const L = Math.min(7, L0 + dL);
      const B = Math.min(7, Math.max(1, Math.ceil(Math.max(areaReq / L, L * ratio - 0.25) * 4) / 4));
      for (const h of [350, 400, 450, 500, 550, 600, 650, 700, 800, 900, 1000]) {
        const concLB = L * B * h / 1000;
        if (concLB > bestScore) break;
        for (const [dx, sx] of [[12, 150], [16, 150], [16, 125], [16, 100], [20, 125], [20, 100], [25, 125]]) {
          tryCand({ ...p, L, B, h, cover: cov, dx, sx, dy: dx, sy: sx }, concLB);
        }
      }
    }
  }

  if (!best) return { ok: false, supported: true, before, after: null, best: null, changes: [], message: 'لم يُعثر على مقطع آمن ضمن الحدود العملية — جرّب رفع رتبة الخرسانة fcu أو تقليل الأحمال.' };
  return {
    ok: true, supported: true, before, after: bestMetric, best,
    changes: diffParams(p, best),
    message: bestMetric.ok ? `تم العثور على تصميم آمن ومحسّن (${diffParams(p, best).length} تعديلات).` : 'راجع النتائج.',
  };
}

/** Side-by-side quick section comparison of 3 engineering alternatives (zero prices!). */
export function compareSections(mode, p) {
  let specs = [];
  if (mode === 'beam') {
    const vars = [
      { label: 'أضيق وأعمق', p: { ...p, b: Math.max(200, p.b - 50), h: Math.min(1200, p.h + 50) } },
      { label: 'الحالي', p: { ...p } },
      { label: 'أعرض وأقل عمقاً', p: { ...p, b: Math.min(800, p.b + 50), h: Math.max(250, p.h - 50) } },
    ];
    specs = vars.map((v) => ({ label: `${v.label} (${v.p.b}×${v.p.h})`, p: v.p }));
  } else if (mode === 'slab') {
    specs = [-25, 0, 25].map((dh) => {
      const h = Math.max(125, Math.min(500, p.h + dh));
      return { label: `${dh === 0 ? 'الحالي' : dh < 0 ? 'أرق' : 'أسمك'} (${h} mm)`, p: { ...p, h } };
    });
  } else if (mode === 'ribbed') {
    specs = [-50, 0, 50].map((dh) => {
      const hr = Math.max(150, Math.min(400, p.hr + dh));
      return { label: `${dh === 0 ? 'الحالي' : dh < 0 ? 'أقل عمقاً' : 'أعمق'} (عصب ${hr})`, p: { ...p, hr } };
    });
  } else if (mode === 'column') {
    specs = [-50, 0, 50].map((d) => {
      const b = Math.max(200, Math.min(1000, p.b + d)), h = Math.max(200, Math.min(1200, p.h + d));
      return { label: `${d === 0 ? 'الحالي' : d < 0 ? 'أصغر' : 'أكبر'} (${b}×${h})`, p: { ...p, b, h } };
    });
  } else if (mode === 'pad') {
    specs = [-50, 0, 50].map((dh) => {
      const h = Math.max(250, Math.min(1400, p.h + dh));
      return { label: `${dh === 0 ? 'الحالي' : dh < 0 ? 'أقل سماكة' : 'أسمك'} (${p.L}×${p.B}×${h})`, p: { ...p, h } };
    });
  }
  return specs.map((s) => {
    const m = evalMode(mode, s.p);
    return { label: s.label, p: s.p, ...m, utilPct: Number.isFinite(m?.util) ? Math.round(m.util * 100) : 0 };
  });
}

/** Wraps BS 8110-1 solidSlab with optional Table 3.4 / Fig. 3.2 fire resistance (no-op when fireHours <= 0). */
export function solidSlabExt(p) {
  const r = E.solidSlab(p);
  if (!(Number(p.fireHours) > 0)) return r;
  const rows = [...r.rows], notes = [...r.notes];
  const isCont = Boolean(p.x1 || p.x2 || p.y1 || p.y2);
  const fire = appendFireRows(rows, notes, { kind: 'floor', support: isCont ? 'cont' : 'simple', fireHours: p.fireHours, cover: p.cover, b: 1000, h: p.h });
  return { ...r, rows, notes, fire };
}

/** Wraps BS 8110-1 flatSlab with optional Table 3.4 / Fig. 3.2 fire resistance (no-op when fireHours <= 0). */
export function flatSlabExt(p) {
  const r = E.flatSlab(p);
  if (!(Number(p.fireHours) > 0)) return r;
  const rows = [...r.rows], notes = [...r.notes];
  const fire = appendFireRows(rows, notes, { kind: 'floor', support: 'cont', fireHours: p.fireHours, cover: p.cover, b: 1000, h: p.h });
  return { ...r, rows, notes, fire };
}

/** Wraps BS 8110-1 rcColumn / biaxialColumn with optional Table 3.4 / Fig. 3.2 fire resistance. */
export function columnExt(p) {
  const r = p.biax ? biaxialColumn(p) : E.rcColumn(p);
  if (!(Number(p.fireHours) > 0)) return r;
  const rows = [...r.rows], notes = [...(r.notes ?? [])];
  const fire = appendFireRows(rows, notes, { kind: 'column', fireHours: p.fireHours, cover: p.cover, b: p.b, h: p.h, colExposure: p.colExposure || 'fully' });
  return { ...r, rows, notes, fire };
}

/** Wraps retainingWall with optional Figure 3.2 fire resistance using stem steel percentage. */
export function wallExt(p, baseWallFn) {
  const r = baseWallFn(p);
  if (!(Number(p.fireHours) > 0)) return r;
  const rows = [...r.rows], notes = [...(r.notes ?? [])];
  const stemPct = (E.area(p.dx) * 1000 / Math.max(1, p.sx)) / Math.max(1, p.stem * 10) * 2; // both faces %
  const fire = appendFireRows(rows, notes, { kind: 'wall', fireHours: p.fireHours, cover: p.cover, b: p.stem, h: p.stem, wallSteelPct: stemPct });
  return { ...r, rows, notes, fire };
}

