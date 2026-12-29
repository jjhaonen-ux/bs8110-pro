import {describe,it,expect} from 'vitest';
import {beamCase,continuousBeam,beta322,biaxialColumn,nmCurve,bearing,twoColumnFooting,retainingWall} from '../src/phase8.js';
import {phase8Defaults as defaults} from '../src/phase8Spec.js';
import {phase8Bars,phase8Charts} from '../src/phase8Viz.js';
import {solveLoadPath} from '../src/loadPath.js';
import {aggregateTakeoff} from '../src/takeoff.js';
const close=(a,b,d=7)=>expect(a).toBeCloseTo(b,d);
const col={b:350,h:450,cover:35,lo:3,fy:460,fcu:35,N:700,M:45,My:25,biax:true,braced:true,top:2,bottom:1,n:8,dia:20,link:8,sp:175};
describe('Moment distribution & load patterns',()=>{
 it('reduces to hand-calculated simple UDL and correct signs',()=>{const c=beamCase([6],[18]);close(c.R[0],54);close(c.R[1],54);const p=c.pieces[0];close(p.m+p.v*3-p.w*9/2,81);close(c.fy,0);close(c.mz,0);});
 it('matches 3-span hand formulas and the independent stiffness check (20 kN/m, 5 m × 3)',()=>{const c=beamCase([5,5,5],[20,20,20]);c.R.forEach((x,i)=>close(x,[40,110,110,40][i]));close(c.pieces[1].m,-50);close(c.pieces[2].m,-50);close(c.fy,0);close(c.mz,0);});
 it('matches asymmetric partial loading with two overhangs',()=>{const c=beamCase([4,5,6],[12,20,16],1.2,.8,10,5);c.R.forEach((x,i)=>close(x,[31.0996,72.0299,114.7962,42.0743][i],3));close(c.pieces[1].m,-7.2);close(c.pieces.at(-1).m,-1.6);close(c.fy,0);close(c.mz,0);});
 it('visits every pattern and preserves equilibrium with up to 5 spans and 2 overhangs',()=>{const r=continuousBeam({...defaults.continuous,count:5,left:1.2,right:.8,l4:5.7,l5:4.3});expect(r.cases).toHaveLength(128);for(const c of r.cases){close(c.fy,0);close(c.mz,0);}});
 it('designed envelope uses Table 3.5 only in scope and keeps separate signed analyses',()=>{const p=defaults.continuous,r=continuousBeam(p);expect(r.isTable).toBe(true);expect(r.cases).toHaveLength(8);const e=r.bound(1,2.5);expect(e.hi).toBeGreaterThan(e.lo);expect(r.peaks[0].mMinus).toBeGreaterThanOrEqual(.11*(1.4*(20+24*.35*.65)+1.6*15)*25-1e-6);expect(continuousBeam({...p,l2:4}).isTable).toBe(false);expect(continuousBeam({...p,left:1}).isTable).toBe(false);expect(continuousBeam({...p,qk:120}).isTable).toBe(false);});
 it('flags uplift under unbalanced overhang load',()=>{const r=continuousBeam({...defaults.continuous,count:1,l1:2,left:5,qk:160});expect(r.rows.some(x=>x.key==='scope'&&x.ok===false&&x.clause.includes('uplift'))).toBe(true);});
});
describe('Biaxial column',()=>{
 it('matches Table 3.22 coefficients and interpolation',()=>{close(beta322(0),1);close(beta322(.15),.825);close(beta322(.6),.3);close(beta322(1),.3);});
 it('applies equivalent moment on the normalized governing axis',()=>{const r=biaxialColumn(col);expect(r.axis).toBe('X');close(r.M,45+r.beta*397/297*25);expect(biaxialColumn({...col,M:15,My:150}).axis).toBe('Y');});
 it('marks cases inside, outside, and beyond pure compression',()=>{expect(biaxialColumn(col).util).toBeLessThan(1);expect(biaxialColumn({...col,M:250}).util).toBeGreaterThan(1);expect(biaxialColumn({...col,N:5000}).util).toBe(Infinity);});
 it('matches a separate squash calculation in MPa and mm² and ends at M=0',()=>{const r=nmCurve(col,'X'),As=800*Math.PI;close(r.pure,(.45*35*(350*450-As)+.95*460*As)/1000);close(r.points.at(-1).M,0);expect(r.points[0].M).toBeGreaterThan(0);expect(r.points.every(p=>p.N>=0&&p.M>=0)).toBe(true);});
 it('matches an independent rectangular block at neutral axis 150 mm',()=>{const c={...col,n:4};const A=100*Math.PI;
   const C=.45*35*350*135,Fs=2*A*(.95*460-.45*35),Ft=2*A*.95*460;
   const N=(C+Fs-Ft)/1000,M=(C*157.5+(Fs+Ft)*172)/1e6;
   close(nmCurve(c,'X').capacity(N),M);
 });
 it('screens out asymmetric reinforcement and missing end factor',()=>{expect(biaxialColumn({...col,n:6}).curve).toBeUndefined();expect(biaxialColumn({...col,top:4}).curve).toBeUndefined();});
});
describe('Bearing, two column and strap foundations',()=>{
 it('matches closed-form edge pressures, signed eccentricity and pressure integration',()=>{const c=bearing(600,600*2.3,4,2);close(c.q0,41.25);close(c.q1,108.75);close((c.q0+c.q1)*4,600);close((c.q0+2*c.q1)*16/3,1380);});
 it('balances symmetric footing with gross self weight, sagging ends and hogging center',()=>{const p=defaults.combined,r=twoColumnFooting(p);close(r.s.W,1779.2);close(r.s.x,3);close(r.s.qr[0].max,1779.2/18);close(r.u.actions(3).M,-163.8);expect(r.u.actions(.675).M).toBeGreaterThan(0);for(const c of [r.s,r.u]){close(c.fy,0);close(c.mz,0);}});
 it('rejects tensile pressure and excludes structural checks after loss of contact',()=>{const r=twoColumnFooting({...defaults.combined,x1:.33,g1:7000,g2:0,q2:0});expect(r.s.qr[0].min).toBeLessThan(0);expect(r.rows.some(x=>x.key==='scope'&&x.ok===false)).toBe(true);expect(r.rows.some(x=>x.key==='flex')).toBe(false);});
 it('balances separate pad reactions and credits no soil pressure in the strap gap',()=>{const p={...defaults.combined,strap:true,x1:.75,x2:4.7},r=twoColumnFooting(p),s=r.s;close(s.fy,0);close(s.mz,0);expect(s.qr).toHaveLength(2);expect(s.qr[1].a-s.qr[0].b).toBeGreaterThan(0);close(s.reactions[1],(s.M-1.2*s.W)/(4.7-1.2));expect(s.reactions[0]).toBeGreaterThan(s.reactions[1]);});
 it('routes two distinct column Gk/Qk and dimensions; one source or a moment leaves it incomplete',()=>{const c1={id:'C1',name:'C1',mode:'column',p:{...col,biax:false,N:1028,M:0},service:{g:620,q:100}},c2={...c1,id:'C2',name:'C2',p:{...c1.p,b:400,N:1168},service:{g:720,q:100}},p={id:'F',name:'F',mode:'combined',p:defaults.combined,links:[{from:'C1'},{from:'C2'}]};const z=solveLoadPath([p,c1,c2],{strict:true}).get('F');expect([z.p.g1,z.p.g2,z.p.cx1,z.p.cx2]).toEqual([620,720,350,400]);expect(solveLoadPath([{...p,links:[{from:'C1'}]},c1,c2]).get('F').incomplete).toBeTruthy();expect(solveLoadPath([p,c1,{...c2,p:{...c2.p,M:5}}]).get('F').incomplete).toBeTruthy();});
});
describe('Retaining wall per metre',()=>{
 it('matches dry Rankine closed form and independently recovered equilibrium',()=>{const p={...defaults.wall,phi:30,surcharge:0},r=retainingWall(p),H=3.25,t=.45,L=3.125;const P=18*H**2/6;
   const W=24*t*L+24*.325*H+18*H*1.9;const M=24*t*L*L/2+24*.325*H*(.9+.325/2)+18*H*1.9*(.9+.325+1.9/2)-P*(H/3+t);
   close(r.s.Hforce,P);close(r.s.W,W);close(r.s.M,M);close((r.s.q0+r.s.q1)*L/2,W);close((r.s.q0+2*r.s.q1)*L*L/6,M);close(r.fy,0);close(r.mz,0);
 });
 it('fails sliding without a key at low friction, and credits only specified allowable resistance',()=>{const p={...defaults.wall,mu:.22},a=retainingWall(p),b=retainingWall({...p,key:true,keyResistance:35});expect(a.fosS).toBeLessThan(1.5);expect(b.fosS).toBeGreaterThan(1.5);expect(b.fosS-a.fosS).toBeGreaterThan(35/a.s.Hforce);});
 it('adds hydrostatic load and reduces vertical normal force with groundwater',()=>{const p=defaults.wall,a=retainingWall(p),b=retainingWall({...p,water:1.4});expect(b.s.Hforce).toBeGreaterThan(a.s.Hforce);expect(b.s.W).toBeLessThan(a.s.W);expect(b.fosS).toBeLessThan(a.fosS);close(b.fy,0);close(b.mz,0);});
 it('rejects water height above the retained soil',()=>{expect(retainingWall({...defaults.wall,water:5}).s).toBeUndefined();});
});
describe('Shared outputs',()=>{
 it('records volume and geometric bars for each new mode without changing the v10 engine',()=>{for(const mode of ['continuous','combined','wall']){const p=defaults[mode],q=aggregateTakeoff([{mode,p,name:'T'}]);expect(phase8Bars(mode,p).length).toBeGreaterThan(0);expect(q.kg).toBeGreaterThan(0);expect(q.grades[0].volume).toBeGreaterThan(0);}});
 it('makes static SVG plots for print and live display',()=>{expect(phase8Charts('column',biaxialColumn(col))).toMatch(/N–M interaction/);expect(phase8Charts('continuous',continuousBeam(defaults.continuous))).toMatch(/BMD[\s\S]*SFD/);});
});
