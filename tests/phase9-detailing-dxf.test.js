import {describe,it,expect} from 'vitest';
import {bondLengths,beamLayout,spacingChecks,checkBeam,rebarPicker,convertUnits} from '../src/detailing.js';
import {checkDesign} from '../src/bs8110Engine.js';
import {phase8Defaults} from '../src/phase8Spec.js';
import {sectionDXF,CAD_LAYERS} from '../src/dxf.js';
import {takeoff} from '../src/takeoff.js';
const beam={b:300,h:550,cover:30,linkDia:10,sv:150,nBot:4,nTop:2,dTop:12,dBot:20,legs:2,L:6,support:'simple',gk:15,qk:10,selfWeight:true,fy:460,fyv:460,fcu:30,exposure:'mild'};
const slab={h:225,cover:25,fcu:30,fy:460,dx:12,dy:12,sx:150,sy:150,gk:1.5,qk:3,lx:4,ly:5};
const designs={beam,slab,flat:{...slab,cx:400,cy:400},stairs:{...slab,R:170,G:280,steps:11,land:.8},column:{...slab,b:350,h:350,lo:3,n:8,dia:20,link:8,sp:175},pad:{...slab,L:3.5,B:3,cx:450,cy:450},...phase8Defaults};
const bond=(fcu,o={})=>bondLengths({fcu,fy:460,dia:20,type:'type2',cover:35,...o});
describe('BS 8110 detailing',()=>{
 it.each([[25,44,62,88,35,44],[30,40,56,80,32,40],[35,38,52,75,30,38],[40,35,49,70,28,35]])('Table 3.27: Type 2 460, C%i',(f,at,l14,l2,ac,lc)=>{
  expect(bond(f)).toMatchObject({anchorT:at*20,lapT:at*20,anchorC:ac*20,lapC:lc*20});
  expect(bond(f,{top:true}).lapT).toBe(l14*20);expect(bond(f,{corner:true}).lapT).toBe(l14*20);expect(bond(f,{top:true,lapClear:30}).lapT).toBe(l2*20);
 });
 it.each([[25,43,79],[30,39,72],[35,36,67],[40,34,62]])('Table 3.27: plain 250 and 460, C%i',(f,a250,a460)=>{
  expect(bond(f,{fy:250,type:'plain'}).anchorT).toBe(a250*20);expect(bond(f,{hasMinimumLinks:false}).anchorT).toBe(a460*20);
 });
 it('minimum lap and strict cover boundary',()=>{expect(bond(40,{dia:8}).lapC).toBe(300);expect(bond(30,{top:true,cover:40}).factor).toBe(1);expect(bond(30,{corner:true,cover:40,lapClear:120}).factor).toBe(1);});
 it('uses actual bar centroid in engine for two layers',()=>{
  const p={...beam,nBot:6};const a=beamLayout({...p,layerMode:'single'}),b=beamLayout({...p,layerMode:'auto'});
  expect(a).toMatchObject({fits:false,congested:true,d:500});expect(b).toMatchObject({fits:true,rows:[5,1]});expect(b.d).toBeCloseTo(500-40/6);expect(checkBeam(p,checkDesign).sections[0].d).toBeCloseTo(b.d);
  expect(checkBeam({...p,layerMode:'single'},checkDesign)).toMatchObject({ok:false,layoutBlocked:true});
 });
 it('recognises excessive width and shallow/overlapping faces',()=>{expect(beamLayout({...beam,nBot:16}).fits).toBe(false);expect(spacingChecks('beam',{...beam,h:115}).at(-1).fit).toBe(false);});
 it('distinguishes beam crack spacing, direct-check scope and slab geometric cap',()=>{
  expect(spacingChecks('beam',{...beam,b:490,nBot:2})[0]).toMatchObject({crack:false,max:155,ref:'3.12.11.2.3 / Table 3.28'});
  expect(spacingChecks('beam',{...beam,cover:65})[0].crack).toBeNull();expect(spacingChecks('beam',beam)[1].crack).toBeNull();
  expect(spacingChecks('slab',{...slab,h:160,sx:420})[0]).toMatchObject({max:387,crack:false});
  expect(spacingChecks('slab',slab)[0]).toMatchObject({crack:true,partial:true});
 });
 it('adds calculated lap and explicit end anchorage without changing default cut length',()=>{
  const el={name:'B1',mode:'beam',p:beam};expect(takeoff(el).rows[0].cut).toBe(5940);
  const line=takeoff({...el,detail:{lapCount:1,lapMethod:'code',anchorEnds:1}}).rows[0];expect(line).toMatchObject({qty:8,cut:3770,overlap:800,anch:800});
 });
 it('retains manual historical allowance and flags a short design lap',()=>{
  const r=takeoff({name:'B1',mode:'beam',p:beam,detail:{lapCount:1,lapMm:500}});expect(r.rows[0].overlap).toBe(500);expect(r.notes.join(' ')).toContain('غير مطابق');
 });
});
describe('DXF models in real millimetres',()=>{
 for(const v of ['R12','R2000'])for(const [mode,p] of Object.entries(designs))it(`${v} ${mode}`,()=>{
  const raw=sectionDXF({mode,p},v),pairs=raw.trim().split('\r\n'),map=[];
  for(let i=0;i<pairs.length;i+=2)map.push([+pairs[i],pairs[i+1]]);
  for(const name of ['HEADER','TABLES','ENTITIES'])expect(map).toContainEqual([2,name]);expect(map.at(-1)).toEqual([0,'EOF']);
  expect(map).toContainEqual([1,v==='R12'?'AC1009':'AC1015']);if(v==='R2000')expect(map).toContainEqual([9,'$INSUNITS']);
  for(const layer of Object.keys(CAD_LAYERS))expect(map).toContainEqual([2,layer]);
  expect(raw).not.toMatch(/NaN|undefined|Infinity/);expect(map.filter(([k])=>[10,11,20,21,30,31,40].includes(k)).every(([,x])=>x!==''&&Number.isFinite(+x))).toBe(true);
  expect(map).toContainEqual([8,'CONCRETE']);expect(map).toContainEqual([8,'REBAR']);expect(map).toContainEqual([8,'DIMS']);expect(map).toContainEqual([8,'TEXT']);
  if(['beam','column','continuous'].includes(mode))expect(map).toContainEqual([8,'STIRRUPS']);
  if(mode==='beam')expect(map).toContainEqual([11,'300']);
 });
 it('does not export the steel bridge as concrete',()=>expect(()=>sectionDXF({mode:'bridge'})).toThrow());
});
describe('toolbox',()=>{
 it('ranks feasible beam options by real excess',()=>{const a=rebarPicker(800,300);expect(a).toHaveLength(4);expect(a[0]).toMatchObject({dia:16,n:4});expect(a[0].A).toBeCloseTo(804.2477);expect(a.every((r,i)=>r.gap>=Math.max(25,r.dia)&&r.gap<=155&&(!i||r.excess>=a[i-1].excess))).toBe(true);});
 it('strip spacing and infeasible width',()=>{expect(rebarPicker(1000,110)).toEqual([]);const options=rebarPicker(950,1000,{h:180,strip:true});expect(options.length).toBeGreaterThan(0);expect(options.every(x=>x.gap<=3*x.d&&x.A>=950)).toBe(true);});
 it.each([[1,'force','tonf','kN',9.80665],[1000,'force','N','kN',1],[1,'stress','MPa','kN/m²',1000],[100,'stress','kgf/cm²','N/mm²',9.80665],[1,'moment','tonf·m','kN·m',9.80665],[1,'length','in','mm',25.4],[1,'mass','t','kg',1000]])('converts %s %s %s to %s',(x,g,f,t,y)=>expect(convertUnits(x,g,f,t)).toBeCloseTo(y,8));
 it('rejects a mismatched unit and non-finite input',()=>{expect(convertUnits(1,'force','m','kN')).toBeNull();expect(convertUnits(NaN,'force','N','kN')).toBeNull();});
});
