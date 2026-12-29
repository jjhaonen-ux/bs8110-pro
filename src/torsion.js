/**
 * torsion.js — BS 8110: Part 2: 1985, Section 2.4 (Torsion)
 * Pure ES module, zero external dependencies.
 * Every coefficient & equation verified directly from rendered PDF pp. 180–182 (doc pp. 2/3–2/5):
 *   - Table 2.2: St. Venant torsional coefficient β for C = β h_min³ h_max (Eq. 1)
 *   - Clause 2.4.4.1 (Eq. 2): vt = 2T / [h_min² (h_max − h_min / 3)]
 *   - Clause 2.4.4.2: T-, L-, I-sections divided into rectangles maximizing Σ(h_min³ h_max)
 *   - Table 2.3: vt,min = min(0.067√fcu, 0.40), vtu = min(0.8√fcu, 5.00) N/mm²
 *   - Table 2.4: Shear & torsion reinforcement matrix
 *   - Clause 2.4.5: v + vt ≤ vtu; for y1 < 550 mm, vt ≤ vtu × y1 / 550
 *   - Clause 2.4.7: Asv/sv > T / [0.8 x1 y1 (0.87 fyv)] (outer 2 legs),
 *                   As > (Asv/sv) (fyv / fy) (x1 + y1); fy, fyv ≤ 460 N/mm²
 *   - Clause 2.4.8: sv ≤ min(x1, y1/2, 200 mm), closed links (BS 4466 code 74 / BS 8666 code 51)
 *   - Clause 2.4.9: longitudinal bars around perimeter, ≥ 4 corner bars, clear spacing ≤ 300 mm
 *   - Note: Part 2:1985 retains 0.87 fyv (γm = 1.15, conservative vs Part 1:1997 0.95 fyv).
 * Units: mm, N/mm², kN·m. Zero prices/currencies.
 */

const BETA_POINTS = [
  [1.0, 0.14],
  [1.5, 0.20],
  [2.0, 0.23],
  [3.0, 0.26],
  [5.0, 0.29],
];

/** Table 2.2 (BS 8110-2:1985, PDF p. 181): coefficient β depending on h_max / h_min. */
export function torsionBeta(hMax, hMin) {
  if (!(hMin > 0) || !(hMax > 0)) return 0.14;
  const r = Math.max(hMax, hMin) / Math.min(hMax, hMin);
  if (r > 5) return 0.33;
  if (r <= 1) return 0.14;
  for (let i = 1; i < BETA_POINTS.length; i++) {
    const [r0, b0] = BETA_POINTS[i - 1];
    const [r1, b1] = BETA_POINTS[i];
    if (r <= r1) return b0 + (b1 - b0) * (r - r0) / (r1 - r0);
  }
  return 0.29;
}

/** Table 2.3 (BS 8110-2:1985, PDF p. 181): vt,min and vtu (N/mm²). */
export function torsionLimits(fcu) {
  const f = Math.max(1, Number(fcu) || 25);
  return {
    vtMin: Math.min(0.067 * Math.sqrt(f), 0.40),
    vtu: Math.min(0.8 * Math.sqrt(f), 5.00),
  };
}

const rectStiff = (a, b) => {
  const hMin = Math.min(a, b), hMax = Math.max(a, b);
  return { b: hMin, h: hMax, hMin, hMax, stiff: hMin ** 3 * hMax, beta: torsionBeta(hMax, hMin) };
};

/**
 * Clause 2.4.4.2: Splits rectangular, T-, or L-sections into component rectangles
 * choosing the split that maximizes Σ(h_min³ h_max).
 */
export function torsionRects(shape, bw, h, hf = 0, bfActual = 0) {
  if ((shape !== 'T' && shape !== 'L') || !(hf > 0) || !(bfActual > bw) || !(h > hf)) {
    return [{ role: 'web', ...rectStiff(bw, h) }];
  }
  const outstand = shape === 'T' ? (bfActual - bw) / 2 : (bfActual - bw);
  const optWeb = [
    { role: 'web', ...rectStiff(bw, h) },
    ...(shape === 'T'
      ? [{ role: 'flange-L', ...rectStiff(outstand, hf) }, { role: 'flange-R', ...rectStiff(outstand, hf) }]
      : [{ role: 'flange', ...rectStiff(outstand, hf) }]),
  ];
  const optFlange = [
    { role: 'flange', ...rectStiff(bfActual, hf) },
    { role: 'web', ...rectStiff(bw, h - hf) },
  ];
  const sumA = optWeb.reduce((s, r) => s + r.stiff, 0);
  const sumB = optFlange.reduce((s, r) => s + r.stiff, 0);
  return sumA >= sumB ? optWeb : optFlange;
}

/**
 * Full BS 8110-2:1985 Section 2.4 torsion check for rectangular, T-, or L-beams.
 * Returns { checked: false } cleanly when torque T <= 0.
 */
export function torsionCheck({
  T = 0, shape = 'rect', b, h, hf = 0, bfActual = 0,
  cover, linkDia, sv, legs = 2, fcu, fy, fyv = 250,
  v = 0, vc = 0, nLong = 0, AsLongExcess = 0,
}) {
  const torque = Math.abs(Number(T) || 0);
  if (torque <= 0) return { checked: false, torque: 0, ok: true, needsTorsion: false, AsvSvReq: 0, AsReq: 0 };

  const fyEff = Math.min(460, Number(fy) || 460);
  const fyvEff = Math.min(460, Number(fyv) || 250);
  const { vtMin, vtu } = torsionLimits(fcu);

  const rects = torsionRects(shape, b, h, hf, bfActual);
  const sumStiff = rects.reduce((s, r) => s + r.stiff, 0);
  const components = rects.map((r) => {
    const Ti = torque * (r.stiff / Math.max(1, sumStiff));
    const denom = r.hMin * r.hMin * (r.hMax - r.hMin / 3);
    const vt = denom > 0 ? (2 * Ti * 1e6) / denom : Infinity;
    const C = r.beta * r.stiff; // Equation 1 (St. Venant constant = C/2 per 2.4.3)
    return { ...r, Ti, vt, C, needsTorsion: vt > vtMin };
  });

  // Governing web component (or largest rectangle) for closed-link cage design
  const main = components.find((c) => c.role === 'web') ?? components.reduce((a, c) => (c.stiff > a.stiff ? c : a));
  const vt = main.vt;
  const maxVt = Math.max(...components.map((c) => c.vt));
  const Ctotal = components.reduce((s, c) => s + c.C, 0);

  // Outer closed link centre-to-centre dimensions (2.4.2 Symbols)
  const rawX = b - 2 * cover - linkDia;
  const rawY = h - 2 * cover - linkDia;
  const x1 = Math.max(1, Math.min(rawX, rawY));
  const y1 = Math.max(1, Math.max(rawX, rawY));
  const geomOk = rawX > 0 && rawY > 0;

  // Clause 2.4.5 shear + torsion stress limits
  const combinedStress = v + vt;
  const combOk = Number.isFinite(combinedStress) && combinedStress <= vtu + 1e-9;
  const smallLim = y1 < 550 ? vtu * (y1 / 550) : vtu;
  const smallOk = maxVt <= smallLim + 1e-9;
  const stressOk = geomOk && combOk && smallOk;

  // Table 2.4 reinforcement regime
  const needsTorsion = vt > vtMin;
  const designedShear = v > vc + 0.4;
  let AsvSvTor = 0, AsTor = 0, svMaxTor = 200;
  let outerLegsProv = 2 * (Math.PI * linkDia * linkDia / 4) / Math.max(1, sv);
  let allLegsProv = Math.max(2, legs) * (Math.PI * linkDia * linkDia / 4) / Math.max(1, sv);
  let linksOk = true, spacingOk = true, longOk = true, cornerOk = true;
  const minShearRatio = 0.4 * b / (0.95 * fyvEff);
  const shearRatioReq = designedShear ? b * (v - vc) / (0.95 * fyvEff) : 0;

  if (needsTorsion) {
    // Clause 2.4.7 verbatim from BS 8110-2:1985 PDF p. 181 (0.87 fyv)
    AsvSvTor = geomOk ? (main.Ti * 1e6) / (0.8 * x1 * y1 * (0.87 * fyvEff)) : Infinity;
    AsTor = geomOk ? AsvSvTor * (fyvEff / fyEff) * (x1 + y1) : Infinity;
    svMaxTor = Math.min(x1, y1 / 2, 200); // Clause 2.4.8

    // Outer 2 legs carry torsion (footnote * on PDF p. 180); total legs carry additive shear + torsion
    const totalReq = designedShear ? shearRatioReq + AsvSvTor : Math.max(minShearRatio, AsvSvTor);
    linksOk = geomOk && outerLegsProv >= AsvSvTor - 1e-9 && allLegsProv >= totalReq - 1e-9;
    spacingOk = geomOk && sv <= svMaxTor + 1e-9;
    cornerOk = nLong >= 4;
    longOk = geomOk && AsLongExcess >= AsTor - 1e-6;
  }

  const perimWarn = needsTorsion && (y1 > 300 || x1 > 300)
    ? 'BS 8110-2 §2.4.9: وزّع حديد الالتواء الطولي حول محيط الكانة بحيث لا تتجاوز المسافة الصافية بين الأسياخ 300 mm (≥ 4 أسياخ في الأركان).'
    : '';
  const minorNote = components.some((c) => c.role !== 'web' && !c.needsTorsion) && needsTorsion
    ? 'BS 8110-2 §2.4.10: أجنحة الشفة التي فيها vt ≤ vt,min لا تحتاج كانات التواء إضافية؛ يلزم تشابك الأقفاص عند التقاء المستطيلات.'
    : '';
  const majorFlangeNote = components.some((c) => c.role !== 'web' && c.needsTorsion)
    ? 'BS 8110-2 §2.4.10: أحد مستطيلات الشفة تجاوز vt,min — أضف كانات مغلقة متشابكة في الشفة أيضاً.'
    : '';

  return {
    checked: true,
    torque,
    vtMin,
    vtu,
    vt,
    maxVt,
    v,
    vc,
    combinedStress,
    smallLim,
    isSmall: y1 < 550,
    x1,
    y1,
    C: Ctotal,
    Ceff: Ctotal / 2,
    components,
    needsTorsion,
    designedShear,
    regime: !needsTorsion
      ? (designedShear ? 'shearOnly' : 'minOnly')
      : (designedShear ? 'shearAndTorsion' : 'torsionMinShear'),
    AsvSvTor,
    AsvSvShear: designedShear ? shearRatioReq : minShearRatio,
    AsvSvTotal: needsTorsion ? (designedShear ? shearRatioReq + AsvSvTor : Math.max(minShearRatio, AsvSvTor)) : (designedShear ? shearRatioReq : minShearRatio),
    outerLegsProv,
    allLegsProv,
    AsTor,
    AsLongExcess,
    svMaxTor,
    combOk,
    smallOk,
    stressOk,
    linksOk,
    spacingOk,
    longOk,
    cornerOk,
    geomOk,
    ok: stressOk && linksOk && spacingOk && longOk && cornerOk,
    warnings: [perimWarn, minorNote, majorFlangeNote].filter(Boolean),
    clause: 'BS 8110-2:1985 Sec 2.4',
  };
}
