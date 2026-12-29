import * as E from './src/bs8110Engine.js';
import fs from 'fs';
const txt = fs.readFileSync('bs.txt', 'utf8');
let n = 0, bad = [];
const near = (name, got, exp, tol) => { n++; if (!(Math.abs(got - exp) <= tol)) bad.push(`${name}: got ${got} expected ${exp}`); };

// ---- Table 3.8 parsed straight from the PDF text (8 depths x 9 ratios) ----
const t38 = txt.slice(txt.lastIndexOf('Table 3.8 — Values of vc'), txt.lastIndexOf('Table 3.8 — Values of vc') + 2500);
const depths = [125, 150, 175, 200, 225, 250, 300, 400];
let rows = 0;
for (const line of t38.split('\n')) {
  const m = line.match(/^(?:\D{0,3})?\s*(\d\.\d\d)\s+((?:\d\.\d\d\s*){8})$/);
  if (!m) continue;
  rows++; process.env.DBG && console.log('A', m[1]);
  m[2].trim().split(/\s+/).map(Number).forEach((v, i) => {
    const d = depths[i], rho = +m[1];
    // the printed table uses (400/d)^1/4 without the floor, all d <= 400
    near(`T3.8 ${rho}% d=${d}`, E.vcDesign({ As: rho / 100 * 1000 * d, b: 1000, d, fcu: 25 }), v, 0.0101);
  });
  if (rows === 8) break;
}
near('T3.8 rows found', rows, 8, 0);
// ---- Table 3.10 parsed from PDF ----
const i10 = txt.indexOf('Table 3.10 — Modification factor for tension reinforcement', txt.indexOf('3.4.7 Crack control'));
const mbd = [0.5, 0.75, 1, 1.5, 2, 3, 4, 5, 6];
let r10 = 0;
for (const line of txt.slice(i10, i10 + 6000).split('\n')) {
  const m = line.match(/(\d{3})\s+((?:\d\.\d\d\s*){9})$/);
  if (!m) continue;
  r10++; process.env.DBG && console.log('B', m[1]);
  const fs_ = +m[1];
  m[2].trim().split(/\s+/).map(Number).forEach((v, i) => {
    near(`T3.10 fs=${fs_} M/bd2=${mbd[i]}`, E.mfTension({ M: mbd[i] * 1000, b: 1000, d: 1000, fy: 1, AsReq: fs_ * 1.5, AsProv: 1 }).mf, v, 0.0101);
  });
}
near('T3.10 rows found', r10, 7, 0);
// ---- Table 3.11 ----
[[0, 1], [0.15, 1.05], [0.25, 1.08], [0.35, 1.1], [0.5, 1.14], [0.75, 1.2], [1, 1.25], [1.5, 1.33], [2, 1.4], [2.5, 1.45], [3, 1.5], [4, 1.5]]
  .forEach(([p, f]) => near('T3.11 ' + p, E.mfCompression({ AsComp: p * 100, b: 100, d: 100 }), f, 0.0051));
// ---- Table 2.1, 3.3, 3.9 ----
near('1.4Gk+1.6Qk', E.loads(10, 5).ultimate, 22, 1e-9);
near('1.0Gk', E.loads(10, 5).beneficial, 10, 1e-9);
const cov = { mild: [25, 20, 20, 20, 20], moderate: [null, 35, 30, 25, 20], severe: [null, null, 40, 30, 25] };
for (const [e, row] of Object.entries(cov)) row.forEach((v, i) => { n++; const g = E.requiredCover(e, 30 + 5 * i); if (g !== v) bad.push(`T3.3 ${e} C${30 + 5 * i}: ${g} != ${v}`); });
n += 2; if (E.requiredCover('mild', 25) !== null) bad.push('C25 without 3.3.5.3'); if (E.requiredCover('mild', 25, true) !== 25) bad.push('C25 with 3.3.5.3');

// ---- flexure: hand values ----
let r = E.flexure({ M: 200, b: 300, d: 500, dc: 50, fcu: 30, fy: 460 });
near('K', r.K, 0.08889, 1e-4); near('z', r.z, 444.4, 0.3); near('As', r.AsReq, 1030, 2);
r = E.flexure({ M: 30, b: 300, d: 500, dc: 50, fcu: 30, fy: 460 });
near('z capped 0.95d', r.z, 475, 1e-9);
// doubly: b=250 d=450 M=300 C30 -> K=0.1975
r = E.flexure({ M: 300, b: 250, d: 450, dc: 50, fcu: 30, fy: 460 });
near('K doubly', r.K, 0.19753, 1e-4); near('z at K\'', r.z / 450, 0.7759, 1e-3);
near("As'", r.AsCompReq, (0.19753 - 0.156) * 30 * 250 * 450 ** 2 / (437 * 400), 4);
near('As doubly', r.AsReq, 0.156 * 30 * 250 * 450 ** 2 / (437 * r.z) + r.AsCompReq, 8);
// ---- independent equilibrium: As from the engine must resist M with the Fig 3.3 stress block ----
let eq = 0;
for (const fcu of [25, 30, 40]) for (const fy of [250, 460]) for (const M of [20, 80, 150, 250, 350, 450]) {
  const b = 300, d = 500, dc = 55;
  const f = E.flexure({ M, b, d, dc, fcu, fy });
  const T = 0.95 * fy * f.AsReq, Cs = f.doubly ? f.fsc * f.AsCompReq : 0;
  // stress 0.67fcu/1.5 over depth 0.9x
  const x = (T - Cs) / (0.67 / 1.5 * fcu * b * 0.9);
  const MR = 0.67 / 1.5 * fcu * b * 0.9 * x * (d - 0.45 * x) + Cs * (d - dc);
  // 0.95d cap makes lightly loaded sections slightly stronger than M
  n++; eq++;
  const ratio = MR / (M * 1e6);
  if (ratio < 0.985 || ratio > (f.z >= 0.95 * d - 1e-6 ? 1.05 : 1.015)) bad.push(`equilibrium fcu${fcu} fy${fy} M${M}: ${ratio.toFixed(4)}`);
}
// ---- shear ----
near('vmax C25', E.vMax(25), 4, 1e-9); near('vmax C50', E.vMax(50), 5, 1e-9);
let s = E.shear({ V: 150, Vd: 150, As: 1500, b: 300, d: 500, fcu: 30, fyv: 250, AsvProv: 157.08, sv: 200 });
near('v', s.v, 1.0, 1e-9); near('vc', s.vc, 0.79 * Math.cbrt(1) * 1 / 1.25 * Math.cbrt(1.2), 1e-9);
near('min links', s.minRatio, 0.4 * 300 / (0.95 * 250), 1e-9);
s = E.shear({ V: 300, Vd: 300, As: 1500, b: 300, d: 500, fcu: 30, fyv: 460, AsvProv: 157.08, sv: 150 });
near('designed links', s.required, 300 * (2 - s.vc) / (0.95 * 460), 1e-9);
// ---- analysis (Table 3.5) ----
const a = E.analyse('contEnd', 30, 6);
near('0.09Fl', a.M(0.5), 0.09 * 180 * 6, 1e-6); near('-0.11Fl', a.M(1), -0.11 * 180 * 6, 1e-6); near('0 outer', a.M(0), 0, 1e-9);
near('0.6F', a.supports[1].V, 108, 1e-9);
near('wl2/8', E.analyse('simple', 40, 6).sections[0].M, 180, 1e-9);
near('wl2/2', E.analyse('cantilever', 40, 2).sections[0].M, -80, 1e-9);
// ---- full design sanity ----
const base = { b: 300, h: 550, cover: 30, fcu: 30, fy: 460, fyv: 250, L: 6, support: 'simple', gk: 15, qk: 10, exposure: 'mild', nBot: 4, dBot: 20, nTop: 2, dTop: 12, linkDia: 10, sv: 200, legs: 2 };
const ok = E.checkDesign(base);
n += 4;
if (!ok.ok) bad.push('base should pass ' + JSON.stringify(ok.fails));
if (E.checkDesign({ ...base, nBot: 2, dBot: 12 }).status.moment) bad.push('should fail moment');
if (E.checkDesign({ ...base, sv: 300, linkDia: 6, gk: 60 }).status.shear) bad.push('should fail shear');
if (E.checkDesign({ ...base, cover: 20 }).status.cover) bad.push('should fail cover');
console.log(`checks: ${n}, failed: ${bad.length}, equilibrium cases: ${eq}`);
console.log(bad.slice(0, 30).join('\n'));
