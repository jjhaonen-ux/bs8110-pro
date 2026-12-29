import {describe,it,expect} from 'vitest';
import {benchmarks} from '../src/verification.js';
import * as E from '../src/bs8110Engine.js';
import {beamCase,beta322,twoColumnFooting,retainingWall} from '../src/phase8.js';
import {bondLengths,spacingChecks} from '../src/detailing.js';
import {phase8Defaults} from '../src/phase8Spec.js';
const rows=benchmarks();
describe('Phase 12 independent BS 8110 benchmark matrix',()=>{
 it('keeps the complete benchmark register and unique row IDs',()=>{expect(rows).toHaveLength(58);expect(new Set(rows.map(r=>r.id)).size).toBe(58);});
 it.each(rows)('$id · $label ($unit): $actual vs $expected',r=>{
  expect(Number.isFinite(r.actual)).toBe(true);
  expect(r.tolerance).toBeLessThanOrEqual(.02);
  expect(r.pass).toBe(true);
 });
});

describe('BS 8110-1:1997 PDF reference tables & clauses',()=>{
 it('Tables 2.1 & 2.2 (PDF pp. 17–18): partial factors & 1997 γm = 1.05',()=>{
  expect(E.LOAD).toEqual({dead:1.4,imposed:1.6,deadBeneficial:1.0});
  expect(E.GAMMA).toEqual({steel:1.05,concrete:1.5,shear:1.25});
  expect(E.flexure({M:0,b:300,d:500,dc:40,fcu:30,fy:460}).fyd).toBe(437);
  expect(E.K_PRIME).toBe(0.156);
 });

 it('Table 3.3 & Clause 3.3.5.3 (PDF pp. 30, 32): covers and allowed grade relaxations only',()=>{
  expect(E.requiredCover('mild',30)).toBe(25);
  expect(E.requiredCover('moderate',35)).toBe(35);
  expect(E.requiredCover('severe',40)).toBe(40);
  expect(E.requiredCover('mild',25)).toBeNull();
  expect(E.requiredCover('mild',25,true)).toBe(25);
  expect(E.requiredCover('moderate',30,true)).toBe(35);
  expect(E.requiredCover('severe',35,true)).toBe(40);
  // Clause 3.3.5.3 permits relaxing C30–C45 only; C50 may NOT be relaxed to C45.
  expect(E.requiredCover('severe',45,true)).toBe(30);
  expect(E.requiredCover('moderate',45,true)).toBe(25);
  expect(E.requiredCover('severe',50)).toBe(25);
 });

 it('Clause 3.3.1.4 (PDF p. 29): footing nominal cover against earth / blinding',()=>{
  const base={L:2,B:2,h:500,fcu:30,fy:460,cx:400,cy:400,gk:600,qk:200,qa:250,dx:16,dy:16,sx:150,sy:150};
  const soil=E.padFoundation({...base,blind:false,cover:50}).rows.find(r=>r.key==='cover');
  const blind=E.padFoundation({...base,blind:true,cover:40}).rows.find(r=>r.key==='cover');
  expect(soil.ok).toBe(false);expect(soil.limit).toContain('75');
  expect(blind.ok).toBe(true);expect(blind.limit).toContain('40');
 });

 it('Table 3.5 (PDF p. 35): continuous beam envelope coefficients',()=>{
  const w=100,L=6,F=w*L;
  const end=E.analyse('contEnd',w,L),int_=E.analyse('contInt',w,L);
  expect(end.sections.find(s=>s.id==='mid').M).toBeCloseTo(0.09*F*L,6);
  expect(end.sections.find(s=>s.id==='sup1').M).toBeCloseTo(-0.11*F*L,6);
  expect(end.supports[0].V).toBeCloseTo(0.45*F,6);
  expect(end.supports[1].V).toBeCloseTo(0.6*F,6);
  expect(int_.sections.find(s=>s.id==='mid').M).toBeCloseTo(0.07*F*L,6);
  expect(int_.sections.find(s=>s.id==='sup1').M).toBeCloseTo(-0.08*F*L,6);
  expect(int_.supports[0].V).toBeCloseTo(0.55*F,6);
 });

 it('Table 3.8 (PDF p. 40): all 64 tabulated vc cells and clamps (ρ ∈ [0.15, 3], fcu ∈ [25, 40])',()=>{
  const ds=[125,150,175,200,225,250,300,400];
  const pdf=[
   [0.15,[0.45,0.43,0.41,0.40,0.39,0.38,0.36,0.34]],
   [0.25,[0.53,0.51,0.49,0.47,0.46,0.45,0.43,0.40]],
   [0.50,[0.67,0.64,0.62,0.60,0.58,0.56,0.54,0.50]],
   [0.75,[0.77,0.73,0.71,0.68,0.66,0.65,0.62,0.57]],
   [1.00,[0.84,0.81,0.78,0.75,0.73,0.71,0.68,0.63]],
   [1.50,[0.97,0.92,0.89,0.86,0.83,0.81,0.78,0.72]],
   [2.00,[1.06,1.02,0.98,0.95,0.92,0.89,0.86,0.80]],
   [3.00,[1.22,1.16,1.12,1.08,1.05,1.02,0.98,0.91]],
  ];
  for(const [rho,vals] of pdf)for(let i=0;i<ds.length;i++){
   const d=ds[i],As=rho*1000*d/100;
   expect(Math.abs(E.vcDesign({As,b:1000,d,fcu:25,minLinks:true})-vals[i])).toBeLessThanOrEqual(0.011);
  }
  expect(E.vcDesign({As:50,b:1000,d:300,fcu:20,minLinks:false})).toBeCloseTo(E.vcDesign({As:0.15*1000*300/100,b:1000,d:300,fcu:25,minLinks:false}),8);
  expect(E.vcDesign({As:50000,b:1000,d:300,fcu:50,minLinks:false})).toBeCloseTo(E.vcDesign({As:3*1000*300/100,b:1000,d:300,fcu:40,minLinks:false}),8);
  // Regression: flatSlab and padFoundation punching vc must respect the Table 3.8 ρ >= 0.15% floor.
  const lightPad=E.padFoundation({L:2.4,B:2.4,h:550,cover:50,fcu:35,fy:460,dx:8,dy:8,sx:300,sy:300,cx:500,cy:500,gk:500,qk:200,qa:300,blind:true});
  const dm=lightPad.d.reduce((a,b)=>a+b)/2,u=2*(0.5+3*dm/1000)*2*1000;
  const expectedFloor=E.vcDesign({As:0,b:u,d:dm,fcu:35,minLinks:false});
  expect(parseFloat(lightPad.rows.find(r=>r.name==='القص الثاقب · 1.5d').limit.replace(/[^\d.]/g,''))).toBeCloseTo(expectedFloor,2);
 });

 it('Tables 3.9–3.11 (PDF pp. 43–45): basic L/d and modification factors',()=>{
  expect(E.BASIC_LD).toEqual({cantilever:7,simple:20,contEnd:26,contInt:26});
  expect(E.mfTension({M:100,b:1000,d:1000/Math.sqrt(1000/1.5),fy:460,AsReq:1,AsProv:1.54}).mf).toBeLessThanOrEqual(2);
  const t311=[[0,1],[0.15,1.05],[0.25,1.08],[0.35,1.10],[0.50,1.14],[0.75,1.20],[1.0,1.25],[1.5,1.33],[2.0,1.40],[2.5,1.45],[3.0,1.50]];
  for(const [pct,exp] of t311)expect(Math.abs(E.mfCompression({AsComp:pct*1000,b:1000,d:100})-exp)).toBeLessThanOrEqual(0.01);
 });

 it('Tables 3.13, 3.14 & 3.18 (PDF pp. 50–51, 63): slab & flat slab coefficients',()=>{
  const t313=[[1.0,0.062,0.062],[1.1,0.074,0.061],[1.2,0.084,0.059],[1.3,0.093,0.055],[1.4,0.099,0.051],[1.5,0.104,0.046],[1.75,0.113,0.037],[2.0,0.118,0.029]];
  for(const [r,ax,ay] of t313){
   expect(Math.abs(r**4/(8*(1+r**4))-ax)).toBeLessThanOrEqual(0.001);
   expect(Math.abs(r**2/(8*(1+r**4))-ay)).toBeLessThanOrEqual(0.001);
  }
  expect(E.slabCoefficients(1.0,2,2)).toMatchObject({x:0.024,y:0.024,nx:0.031,ny:0.032});
  expect(E.slabCoefficients(1.5,1,2)).toMatchObject({x:0.055,y:0.028,nx:0.073,ny:0.037});
  expect(E.slabCoefficients(1.5,1,1)).toMatchObject({x:0.059,y:0.034,nx:0.078,ny:0.045});
  expect(E.slabCoefficients(2.0,0,0)).toMatchObject({x:0.111,y:0.056,nx:0,ny:0});
  const fl=E.distributeFlat(100,200);
  expect(fl.posColumn).toBeCloseTo(55,8);expect(fl.posMiddle).toBeCloseTo(45,8);
  expect(fl.negColumn).toBeCloseTo(150,8);expect(fl.negMiddle).toBeCloseTo(50,8);
 });

 it('Tables 3.19–3.22 (PDF pp. 75, 79, 82): column β, βa, and biaxial β',()=>{
  const t319=[[1,1,0.75],[1,2,0.80],[1,3,0.90],[2,1,0.80],[2,2,0.85],[2,3,0.95],[3,1,0.90],[3,2,0.95],[3,3,1.00]];
  for(const [t,b,exp] of t319)expect(E.effectiveColumn(1000,true,t,b).beta).toBe(exp);
  const t320=[[1,1,1.2],[1,2,1.3],[1,3,1.6],[2,1,1.3],[2,2,1.5],[2,3,1.8],[3,1,1.6],[3,2,1.8],[3,3,null],[4,1,2.2],[4,2,null],[4,3,null]];
  for(const [t,b,exp] of t320)expect(E.effectiveColumn(1000,false,t,b)?.beta??null).toBe(exp);
  const t321=[[12,0.07],[15,0.11],[20,0.20],[25,0.31],[30,0.45],[35,0.61],[40,0.80],[45,1.01],[50,1.25],[55,1.51],[60,1.80]];
  for(const [sl,exp] of t321)expect(Math.abs(E.slenderBeta(sl*100,100)-exp)).toBeLessThanOrEqual(0.005);
  const t322=[[0,1.00],[0.1,0.88],[0.2,0.77],[0.3,0.65],[0.4,0.53],[0.5,0.42],[0.6,0.30]];
  for(const [n,exp] of t322)expect(beta322(n)).toBeCloseTo(exp,6);
 });

 it('Table 3.25 & Clause 3.12.6.2 (PDF pp. 95–96): column steel % uses gross concrete area b×h',()=>{
  // 12T25 = 5890.5 mm² in 300×330 = 99000 mm² => 5.95% gross (PASS <= 6%), 6.33% net (would wrongly FAIL).
  const r=E.rcColumn({b:300,h:330,lo:3,fcu:30,fy:460,cover:30,link:8,sp:200,n:12,dia:25,braced:true,top:1,bottom:1,N:500,M:10});
  const pctRow=r.rows.find(x=>x.key==='rebar');
  expect(pctRow.ok).toBe(true);
  expect(parseFloat(pctRow.value)).toBeCloseTo(5.95,2);
 });

 it('Table 3.27 (PDF p. 100): all 60 bond & lap multipliers',()=>{
  const table=[
   [25,'plain',250,[43,60,85,34,43]],[25,'plain',460,[79,110,157,63,79]],[25,'type2',460,[44,62,88,35,44]],
   [30,'plain',250,[39,55,78,32,39]],[30,'plain',460,[72,100,143,58,72]],[30,'type2',460,[40,56,80,32,40]],
   [35,'plain',250,[36,51,72,29,36]],[35,'plain',460,[67,93,133,53,67]],[35,'type2',460,[38,52,75,30,38]],
   [40,'plain',250,[34,48,68,27,34]],[40,'plain',460,[62,87,124,50,62]],[40,'type2',460,[35,49,70,28,35]],
  ];
  for(const [fcu,type,fy,m] of table){
   const d=25; // ensures 15d = 375 >= 300 so lapT equals exact Table 3.27 multiple
   expect(bondLengths({fcu,fy,dia:d,type,cover:30})).toMatchObject({anchorT:m[0]*d,lapT:m[0]*d,anchorC:m[3]*d,lapC:m[4]*d});
   expect(bondLengths({fcu,fy,dia:d,type,cover:30,top:true}).lapT).toBe(m[1]*d);
   expect(bondLengths({fcu,fy,dia:d,type,cover:30,top:true,corner:true}).lapT).toBe(m[2]*d);
  }
 });

 it('Table 3.28 & Clause 3.12.11 (PDF pp. 103–104): beam tension spacing limits',()=>{
  expect(spacingChecks('beam',{b:500,h:500,cover:30,linkDia:10,sv:150,nBot:2,nTop:2,dBot:20,dTop:12,fy:460,support:'simple'})[0].max).toBe(155);
  expect(spacingChecks('beam',{b:500,h:500,cover:30,linkDia:10,sv:150,nBot:2,nTop:2,dBot:20,dTop:12,fy:250,support:'simple'})[0].max).toBe(280);
 });

 it('Independent equilibrium checks (ΣFy = 0, ΣM = 0) across beams, footings & retaining wall',()=>{
  const b2=beamCase([6,8],[15,15]);
  expect(b2.R[0]).toBeCloseTo(28.75,6);expect(b2.R[1]).toBeCloseTo(133.4375,6);expect(b2.R[2]).toBeCloseTo(47.8125,6);
  expect(b2.pieces[1].m).toBeCloseTo(-97.5,6);expect(Math.abs(b2.fy)).toBeLessThan(1e-9);expect(Math.abs(b2.mz)).toBeLessThan(1e-9);
  const f=twoColumnFooting(phase8Defaults.combined);
  expect(Math.abs(f.s.fy)).toBeLessThan(1e-9);expect(Math.abs(f.s.mz)).toBeLessThan(1e-9);
  expect(Math.abs(f.u.fy)).toBeLessThan(1e-9);expect(Math.abs(f.u.mz)).toBeLessThan(1e-9);
  const w=retainingWall({H:3.25,stem:325,toe:0.9,heel:1.9,h:450,gamma:18,gsat:20,phi:30,surcharge:10,mu:0.55,water:1.0,cover:75,qa:220,key:false,dx:16,dy:12,sx:150,sy:200,fy:460,fcu:30});
  expect(Math.abs(w.fy)).toBeLessThan(1e-9);expect(Math.abs(w.mz)).toBeLessThan(1e-9);
  expect(w.fosO).toBeCloseTo(2.2999,3);expect(w.fosS).toBeCloseTo(1.5454,3);
 });
});
