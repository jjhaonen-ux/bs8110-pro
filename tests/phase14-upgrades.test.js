import {describe,it,expect} from 'vitest';
import * as E from '../src/bs8110Engine.js';
import {retainingWall} from '../src/phase8.js';
import {torsionBeta,torsionLimits,torsionRects,torsionCheck} from '../src/torsion.js';
import {
  flangedMinSteelPct,checkBeamExtended,ribBarLayout,ribbedSlab,
  solidSlabExt,flatSlabExt,columnExt,wallExt,autoDesign,
} from '../src/phase13.js';
import {solveLoadPath} from '../src/loadPath.js';
import {computeProjectSheetLayout,projectSheetDXF,asciiLabel} from '../src/dxf.js';
import {shapeSVG,shapeCADSegments} from '../src/bbsShapes.js';
import {optimizeCuttingStock,cuttingPlanCSV,cuttingPlanSVG} from '../src/cuttingStock.js';
import {takeoff,aggregateTakeoff} from '../src/takeoff.js';
import {stages} from '../src/supervisionEngine.js';

const baseBeam={
  shape:'rect',b:350,h:600,hf:150,bfActual:1200,fireHours:0,torque:0,cover:30,fcu:35,fy:460,fyv:460,
  L:5.5,support:'simple',gk:14,qk:10,selfWeight:true,exposure:'mild',qc:false,
  nBot:4,dBot:20,nTop:4,dTop:16,layerMode:'auto',linkDia:10,sv:125,legs:2,
};

const baseRib={
  twoWay:false,L:4.5,ly:5.5,slabWidth:4,support:'simple',blockType:'permanentMortar',
  bw:125,hr:200,hf:50,clearDist:400,wallThick:20,useBlockShear:false,blockWeight:1.8,
  nBot:2,dBot:16,nTop:0,dTop:12,linkDia:8,sv:200,meshDia:6,meshSp:200,
  cover:25,fcu:30,fy:460,fyv:250,gk:1.5,qk:3,exposure:'mild',fireHours:0,
};

describe('BS 8110-2:1985 Section 2.4 Torsion (PDF pp. 180–182)',()=>{
  it('matches Table 2.2 β coefficients and Table 2.3 vt,min / vtu limits',()=>{
    expect(torsionBeta(300,300)).toBeCloseTo(0.14,4);
    expect(torsionBeta(450,300)).toBeCloseTo(0.20,4);
    expect(torsionBeta(600,300)).toBeCloseTo(0.23,4);
    expect(torsionBeta(900,300)).toBeCloseTo(0.26,4);
    expect(torsionBeta(1500,300)).toBeCloseTo(0.29,4);
    expect(torsionBeta(2000,300)).toBeCloseTo(0.33,4);
    expect(torsionLimits(25).vtMin).toBeCloseTo(0.335,3);
    expect(torsionLimits(25).vtu).toBeCloseTo(4.00,2);
    expect(torsionLimits(30).vtMin).toBeCloseTo(0.367,3);
    expect(torsionLimits(30).vtu).toBeCloseTo(4.38,2);
    expect(torsionLimits(40).vtMin).toBeCloseTo(0.40,2);
    expect(torsionLimits(40).vtu).toBeCloseTo(5.00,2);
  });

  it('matches hand calculation of Eq. 2, Asv/sv and As (0.87 fyv per PDF p. 181)',()=>{
    // Rectangular 350×600, cover 30, link 10, fcu 35, fy=fyv=460, T=18 kN·m
    const t=torsionCheck({T:18,shape:'rect',b:350,h:600,cover:30,linkDia:10,sv:125,legs:2,fcu:35,fy:460,fyv:460,v:0.6,vc:0.55,nLong:8,AsLongExcess:1200});
    const vtHand=(2*18e6)/(350**2*(600-350/3));
    expect(t.vt).toBeCloseTo(vtHand,4);
    const x1=350-60-10,y1=600-60-10; // 280, 530
    expect(t.x1).toBe(280);
    expect(t.y1).toBe(530);
    expect(t.isSmall).toBe(true); // y1=530 < 550
    const asvHand=18e6/(0.8*x1*y1*(0.87*460));
    const asHand=asvHand*(x1+y1);
    expect(t.AsvSvTor).toBeCloseTo(asvHand,5);
    expect(t.AsTor).toBeCloseTo(asHand,3);
    expect(t.svMaxTor).toBe(200);
    expect(t.ok).toBe(true);
  });

  it('splits T-beam into component rectangles maximizing Σ(hmin³ hmax) and flags excessive torsion',()=>{
    const rects=torsionRects('T',300,600,150,1200);
    expect(rects.length).toBeGreaterThanOrEqual(2);
    const stiff=rects.reduce((s,r)=>s+r.stiff,0);
    expect(stiff).toBeGreaterThan(300**3*600);
    const fail=checkBeamExtended({...baseBeam,torque:140},E.checkDesign);
    expect(fail.ok).toBe(false);
    expect(fail.torsion.combOk).toBe(false);
    expect(fail.torsion.smallOk).toBe(false);
    expect(checkBeamExtended({...baseBeam,torque:0},E.checkDesign).torsion).toBeUndefined();
  });
});

describe('Phase 14 Bug Fixes Verification',()=>{
  it('Bug 1: DXF title block never overlaps BBS columns, paginates 100+ bars without truncation, and transliterates Arabic',()=>{
    expect(asciiLabel('فيلا سكنية B1')).toContain('Villa');
    expect(asciiLabel('فيلا سكنية B1')).toContain('B1');
    const els=[{name:'كمرة-1',mode:'beam',p:baseBeam},{name:'RS1',mode:'ribbed',p:baseRib}];
    const manyBars=Array.from({length:112},(_,i)=>({
      mark:`B${Math.floor(i/4)+1}-0${(i%4)+1}`,label:'حديد سفلي',type:'T20',diameter:20,
      shape:i%3===0?'51':i%3===1?'21':'00',dims:{A:250,B:500,C:250},qty:4,base:5000,hook:0,overlap:0,allow:0,cut:5000,weight:49.32,
    }));
    const q={bars:manyBars,diam:[[20,5523.8]],grades:[{grade:35,volume:12,form:40}],kg:5523.8,blocks:120};
    const lay=computeProjectSheetLayout(els,q,null);
    expect(lay.bbsCols).toBeGreaterThanOrEqual(3);
    const overlap=(a,b)=>!(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y);
    for(const box of lay.bbsBoxes)expect(overlap(box,lay.titleBox)).toBe(false);
    const dxf=projectSheetDXF(els,q,null,'R2000','فيلا سكنية');
    expect(dxf).toContain('B28-04'); // bar #112 present — zero silent truncation!
    expect(dxf).toContain('Villa');
    expect(dxf).not.toMatch(/\bNaN\b|\bundefined\b|Infinity/);
  });

  it('Bug 2 & 3: ribbedSlab allows single bar (nBot=1) per Cl. 3.6.6.3 and checks continuous hogging moments',()=>{
    const lay1=ribBarLayout({n:1,dia:16,b:125,cover:25,link:8});
    expect(lay1.fits).toBe(true);
    expect(lay1.area).toBeCloseTo(E.area(16),3);
    const rCont=ribbedSlab({...baseRib,support:'contEnd',bw:150,hr:200,hf:60,nTop:2,dTop:16});
    expect(rCont.Mneg).toBeGreaterThan(0);
    expect(rCont.topFlex).not.toBeNull();
    expect(rCont.rows.some(r=>r.name.includes('تسليح العصب العلوي عند المسند'))).toBe(true);
  });

  it('Bug 4: flangedMinSteelPct matches Table 3.25 flange-in-tension exact values',()=>{
    expect(flangedMinSteelPct('T',460,300,1200,true)).toBe(0.26);
    expect(flangedMinSteelPct('T',250,300,1200,true)).toBe(0.48);
    expect(flangedMinSteelPct('L',460,300,1200,true)).toBe(0.20);
    expect(flangedMinSteelPct('L',250,300,1200,true)).toBe(0.36);
  });

  it('Bug 5: autoDesign(column) respects biax=true and fireHours',()=>{
    const biaxCol={b:300,h:350,lo:3.2,braced:true,top:1,bottom:1,cover:20,fcu:35,fy:460,n:8,dia:16,link:8,sp:175,N:1800,M:120,biax:true,My:90,fireHours:3,colExposure:'fully'};
    const opt=autoDesign('column',biaxCol);
    expect(opt.ok).toBe(true);
    expect(Math.min(opt.best.b,opt.best.h)).toBeGreaterThanOrEqual(400); // Fig. 3.2 3h fully exposed column
    expect(opt.best.cover).toBeGreaterThanOrEqual(25); // Table 3.4
  });

  it('Bug 6: solveLoadPath supports ribbed slabs with actual ribbed self-weight',()=>{
    const rs={id:'rs1',name:'RS1',mode:'ribbed',p:baseRib};
    const b1={id:'b1',name:'B1',mode:'beam',p:{...baseBeam,L:4.5,gk:0,qk:0},links:[{from:'rs1',width:2.0,coverage:1}]};
    const solved=solveLoadPath([rs,b1],{strict:true});
    const sw=ribbedSlab(baseRib).sw;
    expect(solved.get('b1').p.gk).toBeCloseTo((baseRib.gk+sw)*2.0,3);
    expect(solved.get('b1').p.qk).toBeCloseTo(baseRib.qk*2.0,3);
  });
});

describe('Phase 14 Features: Waffle Slabs, Extended Fire, BS 8666, Cutting Stock & Supervision',()=>{
  it('computes two-way waffle slab per Clause 3.6.2 (Tables 3.13 / 3.14)',()=>{
    const wf=ribbedSlab({...baseRib,twoWay:true,L:6,ly:7,support:'contInt',blockType:'voided',bw:150,hr:275,hf:75,clearDist:600,nBot:2,dBot:16,nTop:2,dTop:16,cover:30,fcu:35,meshDia:8,meshSp:200});
    expect(wf.waffleCoeff).not.toBeNull();
    expect(wf.MyPos).toBeGreaterThan(0);
    expect(wf.concM3PerM2).toBeGreaterThan(ribbedSlab({...baseRib,twoWay:false,L:6,blockType:'voided',bw:150,hr:275,hf:75,clearDist:600}).concM3PerM2);
    expect(wf.rows.every(x=>x.ok!==false)).toBe(true);
  });

  it('extends Table 3.4 / Fig. 3.2 fire checks to slab, flat, column, and wall',()=>{
    const sl=solidSlabExt({lx:4,ly:5,h:120,cover:20,fcu:30,fy:460,dx:12,sx:150,dy:12,sy:150,gk:1.5,qk:3,x1:false,x2:false,y1:false,y2:false,rest:true,tor:10,ts:150,fireHours:2});
    expect(sl.fire.ok).toBe(false); // 120 < 125, 20 < 35
    const fl=flatSlabExt({lx:5,ly:5,h:275,cx:450,cy:450,position:'interior',cover:30,fcu:35,fy:460,dx:16,sx:100,dy:16,sy:100,gk:1.5,qk:3,explicit:false,mx:0,my:0,frames:false,px:160,nx:160,py:160,ny:160,fireHours:2});
    expect(fl.fire.ok).toBe(true);
    const col1=columnExt({b:180,h:250,lo:3,braced:true,top:1,bottom:1,cover:25,fcu:35,fy:460,n:4,dia:16,link:8,sp:150,N:300,M:10,biax:false,My:0,fireHours:2,colExposure:'one'});
    expect(col1.fire.dimOk).toBe(true); // 180 >= 160 for one face exposed
    const w=wallExt({H:3.25,stem:325,toe:.9,heel:1.9,h:450,gamma:18,gsat:20,phi:32,surcharge:8,mu:.55,water:0,key:false,keyDepth:.4,keyWidth:250,keyResistance:0,cover:75,fcu:35,fy:460,dx:16,sx:125,dy:16,sy:150,qa:220,fireHours:3},retainingWall);
    expect(w.fire.ok).toBe(true);
  });

  it('emits BS 8666 U-bar (21) for pads, starter L-bar (11) for columns, flange transverse steel for T-beams, and ribbed fire links',()=>{
    const padT=takeoff({name:'F1',mode:'pad',p:{L:3,B:2.5,h:500,cx:400,cy:400,qa:200,blind:true,cover:50,fcu:35,fy:460,dx:16,sx:125,dy:16,sy:125,gk:650,qk:250}});
    expect(padT.rows.every(r=>r.shape==='21')).toBe(true);
    const colT=takeoff({name:'C1',mode:'column',p:{b:350,h:350,lo:3,cover:35,fcu:35,fy:460,n:8,dia:20,link:8,sp:175}});
    expect(colT.rows.some(r=>r.shape==='11'&&r.label.includes('أشاير'))).toBe(true);
    const tbT=takeoff({name:'BT',mode:'beam',p:{...baseBeam,shape:'T',bfActual:1200,hf:150}});
    expect(tbT.rows.some(r=>r.label.includes('عرضي للشفة'))).toBe(true);
    const ribF=takeoff({name:'RF',mode:'ribbed',p:{...baseRib,nBot:1,fireHours:1}});
    expect(ribF.rows.some(r=>r.label.includes('كانات'))).toBe(true);
    expect(shapeSVG('99*',{A:4500})).toContain('<svg');
    expect(shapeCADSegments('21').length).toBeGreaterThan(0);
  });

  it('supports kerf, dual stock lengths, auto lap-splitting, and show-all SVG in 1D cutting stock',()=>{
    const bars=[
      {mark:'B1-01',label:'طويل',type:'T20',diameter:20,qty:2,cut:14000},
      {mark:'B1-02',label:'قصير',type:'T20',diameter:20,qty:4,cut:5800},
    ];
    const plan=optimizeCuttingStock(bars,{stockMm:12000,stockMm2:6000,kerfMm:4,autoSplit:true,lapFactor:40});
    expect(plan.oversized.length).toBe(0);
    expect(plan.splits.length).toBe(2);
    expect(plan.kerfMm).toBe(4);
    expect(plan.stockMm2).toBe(6000);
    expect(plan.groups[0].barBreakdown).toContain('m');
    expect(cuttingPlanCSV(plan)).toContain('AUTO SPLITS');
    expect(cuttingPlanSVG(plan,0)).not.toContain('more bars');
  });

  it('includes ribbed and T/L torsion inspection items in supervisionEngine',()=>{
    expect(stages.formwork.items.join(' ')).toContain('الهوردي');
    expect(stages.rebar.items.join(' ')).toContain('Code 51');
    expect(stages.concrete.items.join(' ')).toContain('Table 3.17');
  });
});
