// Shared UI-only helpers: accessible toasts, quick engineering presets,
// logical input edge-case guards, actionable BS 8110-1:1997 fix tips, and empty states.
import {safe as h} from './escape.js';

const dialogOrder = [
  'exportDialog', 'verifyDialog', 'settingsDialog', 'supPreview', 'supReportDialog',
  'supItemDialog', 'supDialog', 'masterPreview', 'masterDialog', 'optDialog', 'toolboxDialog',
  'memoDialog', 'sectionDialog', 'quantDialog', 'pathDialog', 'projectDialog',
];

export function topOpenDialog() {
  return dialogOrder.map((id) => document.getElementById(id)).find((d) => d?.open) ?? null;
}

/** Shows a non-blocking toast on both Web and Capacitor Android (even above modal dialogs). */
export function toast(text, kind = 'info') {
  let t = document.getElementById('nativeToast');
  if (!t) {
    t = document.createElement('div');
    t.id = 'nativeToast';
    t.setAttribute('role', 'status');
    t.setAttribute('aria-live', 'polite');
  }
  const host = topOpenDialog() ?? document.body;
  if (t.parentElement !== host) host.append(t);
  t.dataset.kind = kind;
  t.textContent = text;
  t.hidden = false;
  clearTimeout(t._timer);
  t._timer = setTimeout(() => { t.hidden = true; }, kind === 'bad' ? 3600 : 2600);
}

/** Realistic site/office presets strictly within each element's declared field bounds. */
export const PRESETS = {
  beam: [
    { label: 'سكنية 300×550', v: { shape: 'rect', b: 300, h: 550, hf: 150, bfActual: 1200, fireHours: 0, cover: 30, fcu: 30, fy: 460, fyv: 250, L: 6, support: 'simple', gk: 15, qk: 10, selfWeight: true, nBot: 4, dBot: 20, nTop: 2, dTop: 12, layerMode: 'auto', linkDia: 10, sv: 200, legs: 2, exposure: 'mild' } },
    { label: 'كمرة T (1200×600)', v: { shape: 'T', b: 300, h: 600, hf: 150, bfActual: 1200, fireHours: 1, cover: 30, fcu: 35, fy: 460, fyv: 250, L: 7.5, support: 'simple', gk: 18, qk: 12, selfWeight: true, nBot: 5, dBot: 25, nTop: 2, dTop: 16, layerMode: 'auto', linkDia: 10, sv: 150, legs: 2, exposure: 'mild' } },
    { label: 'ثقيلة 400×750', v: { shape: 'rect', b: 400, h: 750, hf: 150, bfActual: 1200, fireHours: 0, cover: 35, fcu: 35, fy: 460, fyv: 250, L: 8.5, support: 'contEnd', gk: 28, qk: 20, selfWeight: true, nBot: 6, dBot: 25, nTop: 4, dTop: 20, layerMode: 'auto', linkDia: 10, sv: 150, legs: 4, exposure: 'moderate' } },
    { label: 'كابولي 300×500', v: { shape: 'rect', b: 300, h: 500, hf: 150, bfActual: 1200, fireHours: 0, torque: 0, cover: 35, fcu: 35, fy: 460, fyv: 250, L: 2.5, support: 'cantilever', gk: 14, qk: 10, selfWeight: true, nBot: 2, dBot: 12, nTop: 5, dTop: 20, layerMode: 'auto', linkDia: 10, sv: 150, legs: 2, exposure: 'moderate' } },
    { label: 'كمرة التواء (T=18)', v: { shape: 'rect', b: 350, h: 600, hf: 150, bfActual: 1200, fireHours: 0, torque: 18, cover: 30, fcu: 35, fy: 460, fyv: 460, L: 5.5, support: 'simple', gk: 14, qk: 10, selfWeight: true, nBot: 4, dBot: 20, nTop: 4, dTop: 16, layerMode: 'auto', linkDia: 10, sv: 125, legs: 2, exposure: 'mild' } },
  ],
  slab: [
    { label: 'اتجاه واحد 160', v: { lx: 3.0, ly: 7.0, h: 160, cover: 25, fcu: 30, fy: 460, dx: 12, sx: 150, dy: 10, sy: 200, gk: 1.5, qk: 3, x1: false, x2: false, y1: false, y2: false, rest: false, tor: 0, ts: 200 } },
    { label: 'اتجاهان 180', v: { lx: 4.5, ly: 5.5, h: 180, cover: 25, fcu: 30, fy: 460, dx: 12, sx: 150, dy: 12, sy: 175, gk: 2, qk: 3, x1: false, x2: true, y1: true, y2: false, rest: true, tor: 10, ts: 150 } },
    { label: 'تجارية 225', v: { lx: 5.5, ly: 6.0, h: 225, cover: 30, fcu: 35, fy: 460, dx: 12, sx: 125, dy: 12, sy: 150, gk: 2.5, qk: 5, x1: true, x2: true, y1: true, y2: true, rest: true, tor: 10, ts: 150 } },
  ],
  ribbed: [
    { label: 'هوردي 250 (4.5م)', v: { twoWay: false, L: 4.5, ly: 4.5, slabWidth: 4, support: 'simple', blockType: 'permanentMortar', bw: 125, hr: 200, hf: 50, clearDist: 400, wallThick: 20, useBlockShear: false, blockWeight: 1.8, nBot: 2, dBot: 16, nTop: 0, dTop: 12, linkDia: 8, sv: 200, meshDia: 6, meshSp: 200, cover: 25, fcu: 30, fy: 460, fyv: 250, gk: 1.5, qk: 3, exposure: 'mild', fireHours: 0 } },
    { label: 'هوردي مستمر 300', v: { twoWay: false, L: 6.0, ly: 6.0, slabWidth: 5, support: 'contEnd', blockType: 'permanentMortar', bw: 150, hr: 250, hf: 60, clearDist: 400, wallThick: 20, useBlockShear: true, blockWeight: 2.1, nBot: 2, dBot: 20, nTop: 2, dTop: 16, linkDia: 8, sv: 175, meshDia: 6, meshSp: 200, cover: 25, fcu: 35, fy: 460, fyv: 250, gk: 2.0, qk: 3.5, exposure: 'mild', fireHours: 1 } },
    { label: 'وافل باتجاهين 350', v: { twoWay: true, L: 6.5, ly: 7.5, slabWidth: 6.5, support: 'contInt', blockType: 'voided', bw: 150, hr: 275, hf: 75, clearDist: 600, wallThick: 0, useBlockShear: false, blockWeight: 0, nBot: 2, dBot: 16, nTop: 2, dTop: 16, linkDia: 8, sv: 175, meshDia: 8, meshSp: 200, cover: 30, fcu: 35, fy: 460, fyv: 250, gk: 2.0, qk: 4.0, exposure: 'mild', fireHours: 1.5 } },
    { label: 'أعصاب مفرّغة (قالب)', v: { twoWay: false, L: 6.5, ly: 6.5, slabWidth: 4, support: 'contInt', blockType: 'voided', bw: 150, hr: 300, hf: 70, clearDist: 600, wallThick: 0, useBlockShear: false, blockWeight: 0, nBot: 3, dBot: 16, nTop: 2, dTop: 16, linkDia: 8, sv: 175, meshDia: 8, meshSp: 200, cover: 30, fcu: 35, fy: 460, fyv: 250, gk: 2.0, qk: 4.0, exposure: 'mild', fireHours: 1.5 } },
  ],
  flat: [
    { label: 'داخلي 5×5 م', v: { lx: 5, ly: 5, h: 275, cx: 450, cy: 450, position: 'interior', cover: 25, fcu: 35, fy: 460, dx: 16, sx: 100, dy: 16, sy: 100, gk: 1.5, qk: 3, explicit: false, frames: false } },
    { label: 'واسعة 6.5×6 م', v: { lx: 6.5, ly: 6, h: 300, cx: 550, cy: 550, position: 'interior', cover: 30, fcu: 40, fy: 460, dx: 16, sx: 100, dy: 16, sy: 100, gk: 2, qk: 4, explicit: false, frames: false } },
    { label: 'عمود طرفي', v: { lx: 5, ly: 5, h: 275, cx: 450, cy: 450, position: 'edge', cover: 30, fcu: 35, fy: 460, dx: 16, sx: 100, dy: 16, sy: 100, gk: 1.5, qk: 3, explicit: false, frames: false } },
  ],
  stairs: [
    { label: 'سكني قياسي', v: { R: 170, G: 280, steps: 11, land: 1.0, h: 200, cover: 25, fcu: 30, fy: 460, dx: 16, sx: 125, dy: 12, sy: 200, gk: 1.5, qk: 3 } },
    { label: 'طويل 14 درجة', v: { R: 165, G: 300, steps: 14, land: 1.2, h: 250, cover: 25, fcu: 35, fy: 460, dx: 16, sx: 100, dy: 12, sy: 175, gk: 2, qk: 4 } },
  ],
  column: [
    { label: 'قصير 350×350', v: { b: 350, h: 350, lo: 3, braced: true, top: 2, bottom: 1, cover: 35, fcu: 35, fy: 460, n: 8, dia: 20, link: 8, sp: 175, N: 900, M: 45, biax: false, My: 0 } },
    { label: 'نحيف 300×500', v: { b: 300, h: 500, lo: 5.5, braced: false, top: 2, bottom: 1, cover: 35, fcu: 35, fy: 460, n: 8, dia: 20, link: 8, sp: 175, N: 1100, M: 60, biax: false, My: 0 } },
    { label: 'ثنائي المحور', v: { b: 400, h: 500, lo: 3.5, braced: true, top: 1, bottom: 1, cover: 35, fcu: 40, fy: 460, n: 12, dia: 20, link: 10, sp: 150, N: 1800, M: 110, biax: true, My: 75 } },
  ],
  pad: [
    { label: 'قياسية 3×2.5 م', v: { L: 3.0, B: 2.5, h: 500, cx: 400, cy: 400, qa: 200, blind: true, cover: 50, fcu: 35, fy: 460, dx: 16, sx: 125, dy: 16, sy: 125, gk: 650, qk: 250 } },
    { label: 'ثقيلة 4×4 م', v: { L: 4.0, B: 4.0, h: 650, cx: 550, cy: 550, qa: 220, blind: true, cover: 50, fcu: 35, fy: 460, dx: 20, sx: 125, dy: 20, sy: 125, gk: 1600, qk: 700 } },
    { label: 'تربة ضعيفة', v: { L: 3.5, B: 3.5, h: 550, cx: 400, cy: 400, qa: 120, blind: false, cover: 75, fcu: 35, fy: 460, dx: 16, sx: 125, dy: 16, sy: 125, gk: 600, qk: 250 } },
  ],
  continuous: [
    { label: '3 بحور × 5 م', v: { count: 3, l1: 5, l2: 5, l3: 5, left: 0, right: 0, b: 350, h: 650, cover: 35, fcu: 35, fy: 460, dBot: 20, nBot: 5, dTop: 20, nTop: 5, layerMode: 'auto', linkDia: 10, sv: 175, gk: 20, qk: 15 } },
    { label: '4 بحور + كابولي', v: { count: 4, l1: 5, l2: 6, l3: 6, l4: 5, left: 1.5, right: 0, b: 400, h: 700, cover: 35, fcu: 35, fy: 460, dBot: 20, nBot: 6, dTop: 20, nTop: 6, layerMode: 'auto', linkDia: 10, sv: 150, gk: 22, qk: 16 } },
  ],
  combined: [
    { label: 'مشتركة 6×3 م', v: { strap: false, L: 6, B: 3, h: 600, x1: 1.35, x2: 4.65, cx1: 400, cy1: 400, cx2: 400, cy2: 400, g1: 620, g2: 620, q1: 140, q2: 140, qa: 220, cover: 75, fcu: 35, fy: 460, dx: 16, sx: 125, dy: 16, sy: 150 } },
    { label: 'قاعدتان + شدّاد', v: { strap: true, L: 6.5, B: 2.8, h: 600, pad1: 2.2, pad2: 2.4, sb: 550, sh: 600, x1: 0.45, x2: 5.2, cx1: 400, cy1: 400, cx2: 400, cy2: 400, g1: 500, g2: 650, q1: 120, q2: 160, qa: 200, cover: 75, fcu: 35, fy: 460, dx: 16, sx: 125, dy: 16, sy: 150 } },
  ],
  wall: [
    { label: 'جدار 3.25 م جاف', v: { H: 3.25, stem: 325, h: 450, toe: 0.9, heel: 1.9, gamma: 18, gsat: 20, phi: 32, qa: 220, mu: 0.55, surcharge: 8, water: 0, key: false, cover: 75, fcu: 35, fy: 460, dx: 16, sx: 125, dy: 16, sy: 150 } },
    { label: 'جدار 4.5 م + مفتاح قص', v: { H: 4.5, stem: 450, h: 550, toe: 1.2, heel: 2.6, gamma: 18, gsat: 21, phi: 30, qa: 240, mu: 0.45, surcharge: 10, water: 0, key: true, keyDepth: 0.55, keyWidth: 300, keyResistance: 40, cover: 75, fcu: 35, fy: 460, dx: 20, sx: 125, dy: 16, sy: 150 } },
  ],
};

/** Detects illogical or degenerate inputs before rendering so the user gets clear Arabic guidance instead of NaN. */
export function validateEdgeCases(mode, p) {
  const issues = [];
  if (!p || typeof p !== 'object') return ['تعذرت قراءة مدخلات العنصر.'];
  if (mode === 'bridge') return issues;
  if (Number.isFinite(p.cover) && Number.isFinite(p.h) && p.cover >= p.h / 2) {
    issues.push(`الغطاء الخرساني (${p.cover} mm) يساوي أو يتجاوز نصف السماكة (${(p.h / 2).toFixed(0)} mm) — قلّل الغطاء أو زد h.`);
  }
  if (Number.isFinite(p.b) && Number.isFinite(p.cover) && p.cover * 2 >= p.b) {
    issues.push(`الغطاء الخرساني من الجانبين (${p.cover * 2} mm) يتجاوز عرض المقطع b (${p.b} mm).`);
  }
  if (mode === 'beam') {
    if (!(p.L > 0)) issues.push('يجب أن يكون البحر الفعّال L أكبر من صفر.');
    if ((p.shape === 'T' || p.shape === 'L')) {
      if (p.hf >= p.h - 50) issues.push('سماكة الشفة hf تقترب من أو تتجاوز العمق الكلي h.');
      if (p.bfActual <= p.b) issues.push('العرض الفعلي للشفة bf يجب أن يكون أكبر من عرض العصب b.');
    }
  }
  if (mode === 'ribbed') {
    if (p.bw + p.clearDist > 1500) issues.push('تباعد مراكز الأعصاب يتجاوز الحد الأقصى 1500 mm (BS 8110-1 Clause 3.6.1.3).');
    if (p.hr > 4 * p.bw) issues.push('عمق العصب hr يتجاوز 4 أضعاف عرضه bw (Clause 3.6.1.3).');
    if (p.cover * 2 >= p.bw) issues.push('الغطاء الخرساني من الجانبين يتجاوز عرض العصب bw.');
  }
  if (mode === 'slab' || mode === 'flat') {
    if (!(p.lx > 0 && p.ly > 0)) issues.push('يجب أن يكون كل من lx و ly أكبر من صفر.');
    if (mode === 'flat' && (p.cx >= p.lx * 1000 || p.cy >= p.ly * 1000)) issues.push('أبعاد العمود تقارب أو تتجاوز طول الباكية.');
  }
  if (mode === 'pad') {
    if (p.cx >= p.L * 1000 || p.cy >= p.B * 1000) issues.push('أبعاد العمود تتجاوز طول أو عرض القاعدة المنفصلة.');
    if (!p.blind && p.cover < 75) issues.push('الصب المباشر على التربة يتطلب غطاءً اسمياً ≥ 75 mm وفق BS 8110-1 Clause 3.3.1.4.');
  }
  if (mode === 'combined') {
    if (p.x1 >= p.x2) issues.push('يجب أن يكون محور العمود الأول X1 أصغر من محور العمود الثاني X2.');
    if (p.x1 <= 0 || p.x2 >= p.L) issues.push('موقع أحد الأعمدة خارج حدود طول القاعدة L.');
    if (p.strap && p.pad1 + p.pad2 >= p.L) issues.push('مجموع طولي الوسادتين يتجاوز الطول الكلي L — زد L أو قلّل الوسادتين.');
  }
  if (mode === 'wall') {
    if (p.water > p.H + p.h / 1000) issues.push('ارتفاع الماء يتجاوز الارتفاع الكلي للجدار.');
    if (p.toe + p.stem / 1000 + p.heel <= 0.5) issues.push('عرض قاعدة الجدار الكلي صغير جداً وغير مستقر.');
  }
  if (mode === 'stairs') {
    const rule = 2 * p.R + p.G;
    if (rule < 550 || rule > 700) issues.push(`مقياس راحة الدرج 2R+G = ${rule} mm خارج المدى الشائع (550–700 mm).`);
  }
  return issues;
}

/** Actionable Arabic engineering fix advice mapped to BS 8110-1:1997 checks. */
export function fixAdvice(item) {
  if (!item) return '';
  const hay = `${item.code ?? ''} ${item.key ?? ''} ${item.group ?? ''} ${item.clause ?? ''} ${item.name ?? ''} ${item.msg ?? ''}`.toLowerCase();
  if (/fire|حريق|table 3\.4|figure 3\.2/.test(hay)) return 'الاقتراح العملي: ارفع الغطاء الاسمي أو عرض المقطع/العصب لتحقيق متطلبات Table 3.4 و Figure 3.2 لمدة الحريق المطلوبة.';
  if (/topping|بلاطة علوية|3\.17|mesh|شبكة تسليح البلاطة/.test(hay)) return 'الاقتراح العملي: زد سماكة البلاطة العلوية hf لتوافق Table 3.17 أو قلل تباعد شبكة التسليح العلوية (≤ 0.5×sc، ≥ 0.12%).';
  if (/3\.6\.1\.3|أعصاب|hr\/bw/.test(hay)) return 'الاقتراح العملي: وسّع عرض العصب bw أو قلل عمق العصب hr/عرض البلوك لتحقيق حدود البند 3.6.1.3.';
  if (/slid|انزلاق|mu/.test(hay)) return 'الاقتراح العملي: فعّل مفتاح القص (Shear Key) أو زِد طول الكعب/القاعدة لرفع الوزن المقاوم، وتحقق من قيمة μ.';
  if (/overturn|انقلاب/.test(hay)) return 'الاقتراح العملي: زِد طول الكعب (Heel) أو القدم (Toe) لزيادة ذراع العزم المقاوم.';
  if (/soil|bearing|تحمّل|تربة|qsls|eccentr/.test(hay)) return 'الاقتراح العملي: كبّر أبعاد القاعدة (L × B) أو عدّل موقع الأعمدة لموازنة مركز المحصلة.';
  if (/punch|ثاقب/.test(hay)) return 'الاقتراح العملي: زِد سماكة البلاطة/القاعدة h، أو كبّر أبعاد العمود، أو ارفع رتبة الخرسانة fcu، أو أضف حديد قص ثاقب.';
  if (/torsion|التواء|v \+ vt|bs 8110-2/.test(hay)) return 'الاقتراح العملي: كبّر أبعاد المقطع (b × h) أو رتبة fcu، قلل تباعد الكانات المغلقة (≤ min(x1, y1/2, 200 mm))، وزِد الحديد الطولي (≥ 4 أسياخ في الأركان) وفق BS 8110-2 Sec 2.4.';
  if (/vmax|max shear|وجه المسند/.test(hay)) return 'الاقتراح العملي: زِد عرض المقطع b أو عمقه h أو رتبة الخرسانة fcu لتخفيض إجهاد القص عند وجه المسند (≤ min(0.8√fcu, 5 MPa)).';
  if (/shear|قص|link|كانة|sv|legs/.test(hay)) return 'الاقتراح العملي: قلّل تباعد الكانات sv، أو زِد قطر الكانة أو عدد الأرجل (legs = 4)، أو عمّق المقطع h.';
  if (/defl|sag|ترخيم/.test(hay)) return 'الاقتراح العملي: زِد العمق h لتحسين نسبة L/d، أو أضف حديد ضغط علوي، أو ارفع نسبة الشد لتعديل معامل MF.';
  if (/fit|overlap|cong|ازدحام|تباعد|spacing/.test(hay)) return 'الاقتراح العملي: فعّل «التوزيع التلقائي (طبقتان)» أو وسّع العرض b أو استخدم قطراً أكبر بعدد أسياخ أقل.';
  if (/cover|غطاء|grade|رتبة/.test(hay)) return 'الاقتراح العملي: ارفع الغطاء الاسمي أو رتبة الخرسانة fcu بما يتوافق مع بيئة التعرض (Table 3.3).';
  if (/buckl|slend|نحيف|انبعاج|biax|madd/.test(hay)) return 'الاقتراح العملي: كبّر بُعد العمود في اتجاه الانحناء، أو حسّن التثبيت الجانبي (Braced)، أو زِد التسليح/رتبة الخرسانة.';
  if (/crush|nuz|axial|محوري/.test(hay)) return 'الاقتراح العملي: زِد أبعاد مقطع العمود (b × h) أو رتبة الخرسانة fcu أو عدد/قطر الأسياخ الرأسية.';
  if (/moment|flex|انحناء|عزم|as|corner|tor|ليّ/.test(hay)) return 'الاقتراح العملي: زِد عدد أو قطر أسياخ الشد (أو عمّق المقطع h)، وأضف حديد الضغط عند تجاوز K′ = 0.156.';
  return 'الاقتراح العملي: راجع القيمة المدخلة وحدود البند في BS 8110-1:1997 ثم أعد الفحص.';
}

/** Clean modern empty-state block. */
export function emptyState(iconHtml, title, hint, actionHtml = '') {
  return `<div class="emptyState"><span class="emptyIcon" aria-hidden="true">${iconHtml}</span><strong>${h(title)}</strong><p>${h(hint)}</p>${actionHtml}</div>`;
}
