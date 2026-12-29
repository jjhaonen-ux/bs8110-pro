/**
 * cuttingStock.js — 1D Cutting Stock Optimizer (Best-Fit Decreasing bin packing).
 * Pure ES module, zero external dependencies, zero prices/currencies.
 * Supports:
 *   - saw kerf allowance (kerfMm: 0–6 mm)
 *   - optional dual commercial stock lengths (e.g. 12m primary + 6m secondary)
 *   - optional auto lap-splitting for oversized pieces (cut > max stock) using Table 3.27 factor (default 40d)
 *   - show-all or truncated inline SVG diagram + UTF-8 BOM CSV export.
 */
import {WEIGHT} from './takeoff.js';
import {safe as h} from './escape.js';

/**
 * @param {Array} bars - aggregateTakeoff(els).bars
 * @param {object} opts - { stockMm=12000, stockMm2=0, kerfMm=0, minReuseMm=600, autoSplit=false, lapFactor=40 }
 */
export function optimizeCuttingStock(bars = [], {
  stockMm = 12000,
  stockMm2 = 0,
  kerfMm = 0,
  minReuseMm = 600,
  autoSplit = false,
  lapFactor = 40,
} = {}) {
  const S1 = Math.max(1000, Number(stockMm) || 12000);
  const S2 = Number(stockMm2) >= 1000 && Number(stockMm2) !== S1 ? Number(stockMm2) : 0;
  const stockChoices = [S1, ...(S2 ? [S2] : [])].sort((a, b) => a - b); // ascending: prefer smaller stock if a single piece fits tightly
  const maxS = stockChoices.at(-1);
  const kerf = Math.max(0, Math.min(20, Number(kerfMm) || 0));
  const reuse = Math.max(0, Number(minReuseMm) || 600);
  const lapF = Math.max(15, Number(lapFactor) || 40);
  const byType = new Map();

  for (const b of bars) {
    if (!Number.isFinite(b.cut) || b.cut <= 0 || !Number.isInteger(b.qty) || b.qty <= 0) continue;
    const key = `${b.type}`;
    if (!byType.has(key)) byType.set(key, { type: b.type, dia: b.diameter, pieces: [] });
    const grp = byType.get(key);
    for (let i = 0; i < b.qty; i++) grp.pieces.push({ len: Math.round(b.cut * 100) / 100, mark: b.mark, label: b.label });
  }

  const groups = [];
  let totalStockBars = 0, totalStockMm = 0, totalDemandMm = 0, totalTheoKg = 0, totalStockKg = 0, totalReuseMm = 0, totalScrapMm = 0;
  const oversized = [];
  const splits = [];

  for (const [, g] of [...byType.entries()].sort((a, b) => a[1].dia - b[1].dia || a[0].localeCompare(b[0]))) {
    const unitKgM = WEIGHT * g.dia * g.dia;
    const lapMm = Math.max(300, Math.ceil(lapF * g.dia / 10) * 10);
    const expanded = [];
    const grpOver = [];

    for (const piece of g.pieces) {
      if (piece.len > maxS) {
        if (autoSplit && maxS > lapMm + 300) {
          const eff = maxS - lapMm;
          const parts = Math.ceil((piece.len - lapMm) / eff);
          const each = Math.round(((piece.len + (parts - 1) * lapMm) / parts) * 100) / 100;
          splits.push({ type: g.type, mark: piece.mark, origLen: piece.len, parts, lapMm, pieceLen: each });
          for (let k = 1; k <= parts; k++) expanded.push({ len: each, mark: `${piece.mark}/${k}`, label: piece.label, split: true });
        } else {
          grpOver.push(piece);
          oversized.push({ type: g.type, dia: g.dia, ...piece, stockMm: maxS });
        }
      } else {
        expanded.push(piece);
      }
    }

    const sorted = expanded.sort((a, b) => b.len - a.len);
    const open = []; // { stockLen, cuts: [], used: 0, rem }

    for (const piece of sorted) {
      // Best-Fit Decreasing across all open bars (even mixed stock lengths!)
      let bestIdx = -1, bestRem = Infinity;
      for (let i = 0; i < open.length; i++) {
        const extra = open[i].cuts.length > 0 ? kerf : 0;
        const need = piece.len + extra;
        if (open[i].rem >= need && open[i].rem - need < bestRem) {
          bestRem = open[i].rem - need;
          bestIdx = i;
        }
      }
      if (bestIdx >= 0) {
        const bar = open[bestIdx];
        const extra = bar.cuts.length > 0 ? kerf : 0;
        bar.cuts.push(piece);
        bar.used += piece.len + extra;
        bar.rem = Math.max(0, bar.stockLen - bar.used);
      } else {
        // Choose smallest commercial stock length that fits piece (saves waste when dual-stock enabled!)
        const pick = stockChoices.find((s) => s >= piece.len) ?? maxS;
        open.push({ stockLen: pick, cuts: [piece], used: piece.len, rem: Math.max(0, pick - piece.len) });
      }
    }

    const plans = open.map((b, i) => ({
      index: i + 1,
      stockLen: b.stockLen,
      cuts: b.cuts,
      used: Math.round(b.used * 100) / 100,
      rem: Math.round(b.rem * 100) / 100,
      reusable: b.rem >= reuse,
    }));
    const stockBars = plans.length;
    const stockLenMm = plans.reduce((a, b) => a + b.stockLen, 0);
    const demandMm = sorted.reduce((a, b) => a + b.len, 0);
    const wasteMm = Math.max(0, stockLenMm - demandMm);
    const reuseMm = plans.filter((p) => p.reusable).reduce((a, b) => a + b.rem, 0);
    const scrapMm = Math.max(0, wasteMm - reuseMm);
    const theoKg = (demandMm / 1000) * unitKgM;
    const stockKg = (stockLenMm / 1000) * unitKgM;
    const wastePct = stockLenMm > 0 ? (wasteMm / stockLenMm) * 100 : 0;
    const barBreakdown = Object.entries(plans.reduce((acc, p) => { acc[p.stockLen] = (acc[p.stockLen] ?? 0) + 1; return acc; }, {}))
      .sort((a, b) => Number(b[0]) - Number(a[0]))
      .map(([len, count]) => `${count}×${Number(len) / 1000}m`).join(' + ');

    groups.push({
      type: g.type, dia: g.dia, pieceCount: sorted.length + grpOver.length, oversizedCount: grpOver.length,
      stockMm: maxS, stockBars, barBreakdown, stockLenMm, demandMm, wasteMm, wastePct,
      reuseMm, scrapMm, theoKg, stockKg, wasteKg: Math.max(0, stockKg - theoKg),
      plans, reusableOffcuts: plans.filter((p) => p.reusable).map((p) => p.rem),
    });
    totalStockBars += stockBars; totalStockMm += stockLenMm; totalDemandMm += demandMm;
    totalTheoKg += theoKg; totalStockKg += stockKg; totalReuseMm += reuseMm; totalScrapMm += scrapMm;
  }

  return {
    stockMm: S1, stockMm2: S2, maxStockMm: maxS, kerfMm: kerf, minReuseMm: reuse, autoSplit,
    groups, oversized, splits,
    totalStockBars, totalStockMm, totalDemandMm,
    totalTheoKg, totalStockKg, totalWasteKg: Math.max(0, totalStockKg - totalTheoKg),
    totalWasteMm: Math.max(0, totalStockMm - totalDemandMm),
    totalWastePct: totalStockMm > 0 ? ((totalStockMm - totalDemandMm) / totalStockMm) * 100 : 0,
    totalReuseMm, totalScrapMm,
  };
}

/** Exports CSV cutting plan (UTF-8 BOM, CSV-injection safe, zero prices). */
export function cuttingPlanCSV(plan) {
  const f = (n, d = 1) => Number(n).toFixed(d);
  const cell = (x) => {
    let s = String(x ?? '');
    if (typeof x === 'string' && /^[\s\uFEFF]*[=+\-@\t\r]/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  };
  const rows = [
    ['CUTTING PLAN', `Primary Stock: ${plan.stockMm} mm`, `Secondary Stock: ${plan.stockMm2 || 'NONE'}`, `Kerf: ${plan.kerfMm} mm`, `Min Reuse: ${plan.minReuseMm} mm`, 'BFD 1D Optimizer', 'PRELIMINARY - NO PRICES'],
    ['SUMMARY', 'Total Stock Bars', plan.totalStockBars, 'Theoretical kg', f(plan.totalTheoKg, 2), 'Stock kg', f(plan.totalStockKg, 2), 'Waste %', f(plan.totalWastePct, 2)],
    ['GROUP', 'Type', 'Dia (mm)', 'Stock Bars', 'Mix', 'Demand (m)', 'Stock (m)', 'Waste %', 'Reusable Offcuts (m)', 'Scrap (m)', 'Stock Weight (kg)'],
    ...plan.groups.map((g) => ['GROUP', g.type, g.dia, g.stockBars, g.barBreakdown, f(g.demandMm / 1000, 2), f(g.stockLenMm / 1000, 2), f(g.wastePct, 2), f(g.reuseMm / 1000, 2), f(g.scrapMm / 1000, 2), f(g.stockKg, 2)]),
    ['BAR PLAN', 'Type', 'Stock #', 'Stock (mm)', 'Cuts (mm / mark)', 'Used (mm)', 'Offcut (mm)', 'Reusable'],
    ...plan.groups.flatMap((g) => g.plans.map((p) => ['BAR', g.type, p.index, p.stockLen ?? g.stockMm, p.cuts.map((c) => `${Math.round(c.len)}(${c.mark})`).join(' + '), f(p.used, 0), f(p.rem, 0), p.reusable ? 'YES' : 'SCRAP'])),
  ];
  if (plan.splits?.length) {
    rows.push(['AUTO SPLITS', 'Type', 'Mark', 'Original (mm)', 'Parts', 'Lap (mm)', 'Piece (mm)']);
    for (const s of plan.splits) rows.push(['SPLIT', s.type, s.mark, f(s.origLen, 0), s.parts, s.lapMm, f(s.pieceLen, 0)]);
  }
  if (plan.oversized.length) {
    rows.push(['OVERSIZED', 'Type', 'Mark', 'Cut (mm)', 'Stock (mm)', 'Action']);
    for (const o of plan.oversized) rows.push(['OVERSIZED', o.type, o.mark, f(o.len, 0), o.stockMm ?? plan.stockMm, 'Requires lap splice > stock']);
  }
  return '\uFEFF' + rows.map((r) => r.map(cell).join(',')).join('\r\n');
}

const SEG_COLORS = ['#1d4ed8', '#0284c7', '#0f766e', '#2563eb', '#0369a1'];

/** Renders clean inline SVG horizontal cutting bars showing pieces, kerf loss, reusable offcuts & scrap. */
export function cuttingPlanSVG(plan, maxBarsPerGroup = 6) {
  if (!plan?.groups?.length) return '';
  const limit = maxBarsPerGroup > 0 ? maxBarsPerGroup : Infinity;
  const rowH = 26, headH = 24, W = 720, x0 = 60, barW = 480;
  let totalH = 12;
  const shown = plan.groups.map((g) => {
    const slice = g.plans.slice(0, limit);
    totalH += headH + slice.length * rowH + (g.plans.length > slice.length ? 16 : 6);
    return { g, slice };
  });
  let y = 8, body = '';
  for (const { g, slice } of shown) {
    const hdr = `${g.type}  |  ${g.barBreakdown || `${g.stockBars}×${(g.stockMm / 1000).toFixed(0)}m`}  |  Waste ${g.wastePct.toFixed(1)}%${plan.kerfMm ? `  |  Kerf ${plan.kerfMm}mm` : ''}`;
    body += `<text x="8" y="${y + 15}" text-anchor="start" font-size="11.5" font-weight="700" fill="currentColor" font-family="ui-monospace,Consolas,monospace">${h(hdr)}</text>`;
    y += headH;
    for (const b of slice) {
      const sLen = b.stockLen ?? g.stockMm;
      const bw = Math.max(80, (sLen / (plan.maxStockMm || g.stockMm)) * barW);
      let cx = x0;
      body += `<text x="8" y="${y + 14}" text-anchor="start" font-size="10" fill="currentColor" opacity="0.78" font-family="ui-monospace,Consolas,monospace">#${b.index}·${(sLen / 1000).toFixed(0)}m</text>`;
      body += `<rect x="${x0}" y="${y + 2}" width="${bw.toFixed(1)}" height="18" rx="3" fill="none" stroke="currentColor" stroke-opacity="0.28"/>`;
      b.cuts.forEach((c, i) => {
        if (i > 0 && plan.kerfMm > 0) cx += (plan.kerfMm / sLen) * bw;
        const w = Math.max(2, (c.len / sLen) * bw);
        body += `<rect x="${cx.toFixed(1)}" y="${y + 3}" width="${Math.max(1, w - 1).toFixed(1)}" height="16" rx="2" fill="${c.split ? '#0f766e' : SEG_COLORS[i % SEG_COLORS.length]}"/>`;
        if (w >= 44) body += `<text x="${(cx + w / 2).toFixed(1)}" y="${y + 14}" font-size="9" text-anchor="middle" style="fill:#fff!important" font-family="ui-monospace,Consolas,monospace">${Math.round(c.len)}</text>`;
        cx += w;
      });
      if (b.rem > 1) {
        const rw = Math.max(1, (b.rem / sLen) * bw);
        body += `<rect x="${cx.toFixed(1)}" y="${y + 3}" width="${rw.toFixed(1)}" height="16" rx="2" fill="${b.reusable ? '#059669' : '#dc2626'}" fill-opacity="${b.reusable ? '0.28' : '0.22'}" stroke="${b.reusable ? '#059669' : '#dc2626'}" stroke-dasharray="${b.reusable ? '3 2' : 'none'}"/>`;
        if (rw >= 52) body += `<text x="${(cx + rw / 2).toFixed(1)}" y="${y + 14}" font-size="8.5" text-anchor="middle" fill="${b.reusable ? '#059669' : '#dc2626'}" font-family="ui-monospace,Consolas,monospace">${Math.round(b.rem)}</text>`;
      }
      body += `<text x="${x0 + bw + 10}" y="${y + 14}" text-anchor="start" font-size="10.5" style="fill:${b.reusable ? '#10b981' : '#f87171'}!important" font-family="ui-monospace,Consolas,monospace">${b.reusable ? 'Reuse ' : 'Scrap '}${Math.round(b.rem)} mm</text>`;
      y += rowH;
    }
    if (g.plans.length > slice.length) {
      body += `<text x="${x0}" y="${y + 11}" text-anchor="start" font-size="10" fill="currentColor" opacity="0.7" font-family="ui-monospace,Consolas,monospace">+ ${g.plans.length - slice.length} more bars (toggle Show All or CSV)</text>`;
      y += 16;
    } else y += 6;
  }
  return `<svg class="cutPlanSvg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${totalH}" width="${W}" height="${totalH}" role="img" aria-label="1D cutting stock plan" dir="ltr">${body}</svg>`;
}
