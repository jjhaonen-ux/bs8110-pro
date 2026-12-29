import {describe,it,expect} from 'vitest';
import * as E from '../src/bs8110Engine.js';
import {checkBeam} from '../src/detailing.js';
import {
  FIRE_COVER,FIRE_MIN_DIM,fireCheck,flangedEffectiveWidth,betaF,flangedFlexure,
  basicLdFlanged,checkBeamExtended,ribbedSlab,autoDesign,compareSections,
} from '../src/phase13.js';
import {inferShape,shapeSVG} from '../src/bbsShapes.js';
import {optimizeCuttingStock,cuttingPlanCSV,cuttingPlanSVG} from '../src/cuttingStock.js';
import {takeoff,aggregateTakeoff} from '../src/takeoff.js';
import {projectSheetDXF} from '../src/dxf.js';

const baseBeam={
  shape:'rect',b:300,h:550,hf:150,bfActual:1200,fireHours:0,cover:30,fcu:30,fy:460,fyv:250,
  L:6,support:'simple',gk:15,qk:10,selfWeight:true,exposure:'mild',qc:false,
  nBot:4,dBot:20,nTop:2,dTop:12,layerMode:'auto',linkDia:10,sv:200,legs:2,
};

const baseRib={
  L:4.5,slabWidth:4,support:'simple',blockType:'permanentMortar',
  bw:125,hr:200,hf:50,clearDist:400,wallThick:20,useBlockShear:false,blockWeight:1.8,
  nBot:2,dBot:16,linkDia:8,sv:200,meshDia:6,meshSp:200,
  cover:25,fcu:30,fy:460,fyv:250,gk:1.5,qk:3,exposure:'mild',fireHours:0,
};

describe('BS 8110-1:1997 Table 3.4 & Figure 3.2 Fire Resistance',()=>{
  it('matches exact PDF Table 3.4 nominal cover values',()=>{
    expect(FIRE_COVER[2].beamSimple).toBe(40);
    expect(FIRE_COVER[2].beamCont).toBe(30);
    expect(FIRE_COVER[3].beamSimple).toBe(60);
    expect(FIRE_COVER[4].ribSimple).toBe(65);
    expect(FIRE_COVER[4].column).toBe(25);
    expect(FIRE_COVER[1.5].ribSimple).toBe(35);
    expect(FIRE_COVER[1.5].ribCont).toBe(20);
  });

  it('matches exact PDF Figure 3.2 minimum member dimensions',()=>{
    expect(FIRE_MIN_DIM[2]).toMatchObject({beam:200,rib:125,floor:125,colFully:300,col50:200,colOne:160});
    expect(FIRE_MIN_DIM[4]).toMatchObject({beam:280,rib:175,floor:170,colFully:450});
    expect(FIRE_MIN_DIM[2].wallLow).toBeNull();
  });

  it('detects insufficient fire cover and width, and flags spalling risk per Note 2',()=>{
    const bad=fireCheck({kind:'beam',support:'simple',fireHours:2,cover:30,b:180,h:500});
    expect(bad.ok).toBe(false);
    expect(bad.coverOk).toBe(false);
    expect(bad.dimOk).toBe(false);
    const rib=fireCheck({kind:'rib',support:'simple',fireHours:2,cover:45,b:125,h:250});
    expect(rib.ok).toBe(true);
    expect(rib.spallingNote).toContain('Note 2');
    expect(fireCheck({kind:'beam',fireHours:0,cover:20,b:150,h:300}).checked).toBe(false);
  });
});

describe('BS 8110-1:1997 Flanged Beams (Clauses 3.4.1.5, 3.4.4.5, Table 3.6, Table 3.9)',()=>{
  it('computes effective flange width per Clause 3.4.1.5',()=>{
    // T-beam simple: bw + L/5 = 300 + 6000/5 = 1500 mm, capped by actualBf
    expect(flangedEffectiveWidth('T',300,6,'simple',2000)).toBe(1500);
    expect(flangedEffectiveWidth('T',300,6,'simple',1200)).toBe(1200);
    // L-beam continuous: bw + 0.7L/10 = 300 + 420 = 720 mm
    expect(flangedEffectiveWidth('L',300,6,'contInt',1200)).toBeCloseTo(720,4);
  });

  it('matches Table 3.6 βf values from Equation 2 (PDF p. 37)',()=>{
    // b/bw = 2, d/hf = 3 → Table 3.6 = 0.14
    expect(betaF(600,300,450,150)).toBeCloseTo(0.1375,3);
    // b/bw = 4, d/hf = 6 → Table 3.6 = 0.09
    expect(betaF(1200,300,600,100)).toBeCloseTo(0.08906,3);
    // b/bw = 8, d/hf = 4 → Table 3.6 = 0.10
    expect(betaF(2400,300,400,100)).toBeCloseTo(0.10469,2);
  });

  it('designs flanged beams both inside flange and below flange (Eq. 1)',()=>{
    // NA inside flange
    const r1=flangedFlexure({M:180,bf:1200,bw:300,hf:150,d:500,dc:50,fcu:30,fy:460});
    expect(r1.inFlange).toBe(true);
    expect(r1.AsReq).toBeCloseTo(180e6/(0.95*460*r1.z),2);
    // NA below flange (Eq. 1): hf=100 < 0.45*550=247.5, M=880 forces x > hf while <= βf*fcu*bf*d² (~1016 kNm)
    const M=880,bf=1200,bw=300,hf=100,d=550,fcu=30,fy=460;
    const r2=flangedFlexure({M,bf,bw,hf,d,dc:50,fcu,fy});
    expect(r2.inFlange).toBe(false);
    expect(r2.method).toBe('eq1');
    const handEq1=(M*1e6+0.1*fcu*bw*d*(0.45*d-hf))/(0.95*fy*(d-0.5*hf));
    expect(r2.AsReq).toBeCloseTo(handEq1,2);
  });

  it('interpolates basic L/d ratios per Table 3.9',()=>{
    expect(basicLdFlanged('simple',300,1200)).toBeCloseTo(16.0,4); // bw/bf = 0.25 <= 0.3
    expect(basicLdFlanged('contInt',300,1200)).toBeCloseTo(20.8,4);
    expect(basicLdFlanged('simple',650,1000)).toBeCloseTo(16+(20-16)*(0.65-0.3)/0.7,4);
  });

  it('preserves exact rectangular beam results when shape=rect and fireHours=0',()=>{
    const a=E.checkDesign(baseBeam);
    const b=checkBeamExtended(baseBeam,E.checkDesign);
    expect(b.ok).toBe(a.ok);
    expect(b.sections[0].AsReq).toBe(a.sections[0].AsReq);
    expect(b.deflection.allow).toBe(a.deflection.allow);
  });

  it('checks T-beam with fire resistance end-to-end',()=>{
    const tb={...baseBeam,shape:'T',bfActual:1200,hf:150,fireHours:2,cover:30};
    const r=checkBeamExtended(tb,E.checkDesign);
    expect(r.flange.bf).toBe(1200);
    expect(r.fire.checked).toBe(true);
    expect(r.fire.coverOk).toBe(false); // 30 < 40 mm required for 2h simple beam
    expect(r.ok).toBe(false);
  });
});

describe('BS 8110-1:1997 Section 3.6 Ribbed & Hollow Block Slabs',()=>{
  it('passes a well-proportioned hollow block slab and checks Eq. 22 shear',()=>{
    const r=ribbedSlab(baseRib);
    expect(r.sc).toBe(525);
    expect(r.hTotal).toBe(250);
    expect(r.minTop).toBe(25);
    expect(r.rows.every(x=>x.ok!==false)).toBe(true);
    expect(r.blockCountPerM2).toBeCloseTo((1000/525)*5,3);
  });

  it('enforces Table 3.17 topping, 3.6.1.3 rib spacing & depth, and 3.6.6.2 mesh limits',()=>{
    const bad=ribbedSlab({...baseRib,blockType:'voided',hf:35,clearDist:1450,bw:100,hr:450,meshSp:850});
    const fails=bad.rows.filter(x=>x.ok===false).map(x=>x.name);
    expect(fails.some(n=>n.includes('تباعد مراكز'))).toBe(true);
    expect(fails.some(n=>n.includes('نسبة عمق العصب'))).toBe(true);
    expect(fails.some(n=>n.includes('Topping'))).toBe(true);
    expect(fails.some(n=>n.includes('شبكة تسليح'))).toBe(true);
  });

  it('applies Clause 3.6.4.3 hollow block wall shear contribution when enabled',()=>{
    const rNo=ribbedSlab({...baseRib,useBlockShear:false});
    const rYes=ribbedSlab({...baseRib,useBlockShear:true,wallThick:20});
    expect(rYes.bv).toBe(rNo.bv+20);
    expect(rYes.v).toBeLessThan(rNo.v);
  });
});

describe('Auto-Design Optimizer & Quick Section Compare',()=>{
  it('repairs failing beam, column, slab, ribbed slab, and pad automatically',()=>{
    const badBeam={...baseBeam,h:350,nBot:2,dBot:12,sv:300,fireHours:1.5};
    expect(checkBeam(badBeam,q=>checkBeamExtended(q,E.checkDesign)).ok).toBe(false);
    const opt=autoDesign('beam',badBeam);
    expect(opt.ok).toBe(true);
    expect(opt.after.ok).toBe(true);
    expect(opt.changes.length).toBeGreaterThan(0);

    const badRib={...baseRib,hf:20,nBot:1,dBot:10,hr:150,L:5.5};
    const optR=autoDesign('ribbed',badRib);
    expect(optR.ok).toBe(true);
    expect(optR.after.ok).toBe(true);

    const cmp=compareSections('beam',baseBeam);
    expect(cmp.length).toBe(3);
    expect(cmp.every(v=>Number.isFinite(v.conc)&&Number.isFinite(v.steel))).toBe(true);
  });
});

describe('BS 8666 Shape Codes, 1D Cutting Stock & Combined Project DXF',()=>{
  it('assigns BS 8666 codes (00, 11, 51) and emits crisp inline SVG shapes',()=>{
    const t=takeoff({name:'B1',mode:'beam',p:{...baseBeam,legs:4}});
    expect(t.rows.find(x=>x.label.includes('سفلي')).shape).toBe('00');
    expect(t.rows.find(x=>x.label.includes('كانة')).shape).toBe('51');
    expect(t.rows.find(x=>x.label.includes('رجل داخلية')).shape).toBe('11');
    expect(inferShape('51','كانة')).toMatchObject({code:'51'});
    for(const code of ['00','11','21','51','99*']){
      const svg=shapeSVG(code,{A:240,B:480,C:80});
      expect(svg).toContain('<svg');
      expect(svg).toContain('</svg>');
    }
  });

  it('packs bars with 1D Best-Fit Decreasing without exceeding stock length and flags oversized bars',()=>{
    const bars=[
      {mark:'B1-01',label:'سفلي',type:'T20',diameter:20,qty:4,cut:5900},
      {mark:'B1-02',label:'علوي',type:'T20',diameter:20,qty:2,cut:4000},
      {mark:'B2-01',label:'طويل',type:'T20',diameter:20,qty:1,cut:13500},
      {mark:'B1-03',label:'كانة',type:'R10',diameter:10,qty:10,cut:1500},
    ];
    const plan=optimizeCuttingStock(bars,{stockMm:12000,minReuseMm:600});
    expect(plan.oversized.length).toBe(1);
    const t20=plan.groups.find(g=>g.type==='T20');
    expect(t20.stockBars).toBe(3); // 2×5900 fit in 1 bar! 2×5900 in bar 2! 2×4000 in bar 3!
    for(const g of plan.groups){
      for(const bp of g.plans)expect(bp.used).toBeLessThanOrEqual(12000);
    }
    const csv=cuttingPlanCSV(plan);
    expect(csv).toContain('CUTTING PLAN');
    expect(csv).toContain('OVERSIZED');
    const svg=cuttingPlanSVG(plan);
    expect(svg).toContain('<svg');
    expect(svg).toContain('T20');
  });

  it('exports ribbed slab takeoff including hollow block estimate',()=>{
    const t=takeoff({name:'RS1',mode:'ribbed',p:baseRib});
    expect(t.blocks).toBeGreaterThan(0);
    expect(t.volume).toBeGreaterThan(0);
    expect(t.rows.length).toBeGreaterThanOrEqual(3);
  });

  it('generates valid framed R2000 and R12 project key-plan DXF with BBS table and zero NaN/undefined',()=>{
    const els=[
      {name:'B1',mode:'beam',p:{...baseBeam,shape:'T',bfActual:1200,hf:150}},
      {name:'RS1',mode:'ribbed',p:baseRib},
    ];
    const q=aggregateTakeoff(els);
    const plan=optimizeCuttingStock(q.bars,{stockMm:12000});
    for(const v of ['R2000','R12']){
      const raw=projectSheetDXF(els,q,plan,v,'Villa Ground Floor');
      expect(raw).toContain('SECTION');
      expect(raw).toContain('HEADER');
      expect(raw).toContain('TABLES');
      expect(raw).toContain('ENTITIES');
      expect(raw).toContain('BAR BENDING SCHEDULE (BBS)');
      expect(raw).toContain('1D CUTTING STOCK');
      expect(raw).toContain('EOF');
      expect(raw).not.toMatch(/\bNaN\b|\bundefined\b|Infinity/);
    }
  });
});
