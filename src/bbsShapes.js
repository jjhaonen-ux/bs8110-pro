/**
 * bbsShapes.js — BS 8666 standard bar bending shape codes, inline mini SVG sketches,
 * and normalized CAD polyline segments for AutoCAD DXF BBS tables.
 * Pure ES module, zero external dependencies, RTL-safe & print-friendly.
 * Note: Dimensions A, B, C are indicative nominal leg lengths derived from model geometry
 * (not fabrication bend-deduction schedules).
 */
import {safe as h} from './escape.js';

export const SHAPE_LABELS = {
  '00': 'مستقيم (Straight)',
  '11': 'حرف L (Bent leg)',
  '21': 'حرف U (U-bar)',
  '51': 'كانة مغلقة (Closed link)',
  '99*': 'شكل خاص تقديري (Special)',
};

/** Infers a BS 8666 shape code and indicative nominal leg dimensions (mm) from a bar spec. */
export function inferShape(rawShape, label = '', dims = null) {
  if (dims && SHAPE_LABELS[rawShape]) return { code: rawShape, dims };
  const s = String(label);
  if (/كانة|محيطية|link|tie|stirrup/i.test(s) && !/رجل داخلية/.test(s)) {
    return { code: '51', dims: dims ?? {} };
  }
  if (/رجل داخلية|أشاير|starter/i.test(s)) {
    return { code: '11', dims: dims ?? {} };
  }
  if (rawShape === '11' || rawShape === '21' || rawShape === '51') return { code: rawShape, dims: dims ?? {} };
  if (rawShape === '00') return { code: '00', dims: dims ?? {} };
  return { code: rawShape || '99*', dims: dims ?? {} };
}

/** Normalized [0..1] polyline segments for drawing mini BS 8666 shape glyphs inside DXF tables. */
export function shapeCADSegments(code = '00') {
  const c = String(code);
  if (c === '00') return [[[0.08, 0.5], [0.92, 0.5]]];
  if (c === '11') return [[[0.18, 0.85], [0.18, 0.2], [0.88, 0.2]]];
  if (c === '21') return [[[0.16, 0.82], [0.16, 0.22], [0.84, 0.22], [0.84, 0.82]]];
  if (c === '51') return [
    [[0.22, 0.18], [0.78, 0.18], [0.78, 0.82], [0.22, 0.82], [0.22, 0.18]],
    [[0.22, 0.66], [0.36, 0.82]],
    [[0.34, 0.82], [0.22, 0.72]],
  ];
  // 99* stepped stair waist profile
  return [[[0.06, 0.22], [0.26, 0.22], [0.68, 0.78], [0.94, 0.78]]];
}

/** Crisp inline SVG bending sketch for BS 8666 codes 00, 11, 21, 51, 99*. */
export function shapeSVG(code = '00', dims = {}, w = 88, hgt = 38) {
  const c = String(code);
  const f = (v) => (Number.isFinite(v) && v > 0 ? Math.round(v) : '');
  const lbl = (x, y, txt, anchor = 'middle') => txt ? `<text x="${x}" y="${y}" font-size="7.5" text-anchor="${anchor}" fill="currentColor" font-family="ui-monospace,Consolas,monospace">${h(txt)}</text>` : '';
  const A = f(dims?.A), B = f(dims?.B), C = f(dims?.C);
  let body = '';
  if (c === '00') {
    body = `<path d="M10 21H78" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" fill="none"/>`
      + lbl(44, 15, A ? `A=${A}` : 'A');
  } else if (c === '11') {
    body = `<path d="M14 9V25a3 3 0 0 0 3 3H76" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`
      + lbl(20, 17, A ? `A=${A}` : 'A', 'start')
      + lbl(46, 36, B ? `B=${B}` : 'B');
  } else if (c === '21') {
    body = `<path d="M14 10V24a3 3 0 0 0 3 3H71a3 3 0 0 0 3-3V10" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`
      + lbl(19, 16, A ? `A=${A}` : 'A', 'start')
      + lbl(44, 36, B ? `B=${B}` : 'B')
      + lbl(69, 16, C ? `C=${C}` : 'C', 'end');
  } else if (c === '51') {
    body = `<rect x="14" y="4" width="38" height="22" rx="3" stroke="currentColor" stroke-width="2" fill="none"/>`
      + `<path d="M14 9l6-5M20 4l-6 5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>`
      + lbl(33, 35, A ? `A=${A}` : 'A')
      + lbl(56, 18, B ? `B=${B}` : 'B', 'start');
  } else {
    // Clear stepped stair-flight waist sketch for 99*
    body = `<path d="M8 27H25L25 23H33L33 19H41L41 15H49L49 11H57L57 7H80" stroke="currentColor" stroke-width="1.2" stroke-opacity="0.38" fill="none"/>`
      + `<path d="M8 29H27L59 10H80" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`
      + lbl(44, 36, A ? `L≈${A}` : 'Stair 99*');
  }
  return `<svg class="bbsShapeSvg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 88 38" width="${w}" height="${hgt}" role="img" aria-label="Shape ${h(c)}" dir="ltr">${body}</svg>`;
}
