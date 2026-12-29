import {describe,it,expect} from 'vitest';
import {calculateItem,cleanQuantities,defaultItem,concreteMix,excavation,soilBalance,foundationOptions,masterQuantities,mixDefaults,quantitiesCSV} from '../src/quantitiesEngine.js';
const item=(kind,p={},elsewhere={})=>{const x=defaultItem(kind,kind);return {...x,p:{...x.p,...p},...elsewhere};};
const get=(a,k)=>a.rows.find(r=>r.key===k);
const el={id:'P1',name:'F1',mode:'pad',p:{L:2,B:2,h:450,cx:400,cy:400,fcu:30,fy:460,cover:50,dx:16,dy:16,sx:150,sy:150}};
describe('concrete materials and earthworks',()=>{
 it.each([[25,2,4],[30,1.5,3]])('10 m³ C%i dry mix material balance',(grade,s,g)=>{
  const q=concreteMix(10,mixDefaults(grade)),dry=15.4,share=dry/(1+s+g);
  expect(q.kg).toBeCloseTo(share*1440);expect(q.bags*50).toBeCloseTo(q.kg);expect(q.sand).toBeCloseTo(share*s);expect(q.gravel).toBeCloseTo(share*g);expect(q.water).toBeCloseTo(q.kg*.5);expect(q.sand+q.gravel+q.kg/1440).toBeCloseTo(dry);
 });
 it('honours entered cement content, water ratio and waste before bag rounding',()=>{
  const q=calculateItem(item('concrete',{cement:320,wc:.45},{waste:10}));expect(get(q,'mix-cement')).toMatchObject({net:64,gross:71});expect(get(q,'mix-water').gross).toBeCloseTo(1584);expect(get(q,'C30').gross).toBeCloseTo(11);
 });
 it('deducts the linked pad, its neck and blinding before computing loose surplus',()=>{
  const x=item('earth',{depth:1.5,space:.25,neckH:.5,blind:.1,lip:.1},{source:'F1'}),q=calculateItem(x,{foundations:foundationOptions([el])});
  const v=2.5**2*1.5-1.8-.4*.4*.5-2.2**2*.1;
  expect(get(q,'base').net).toBeCloseTo(1.8);expect(get(q,'fill').net).toBeCloseTo(v);expect(get(q,'surplus').net).toBeCloseTo((2.5**2*1.5-v)*1.25);
 });
 it('uses full prismoidal slope volume instead of average end areas',()=>{
  const p=item('earth',{L:2,B:3,space:0,H:.4,blind:0,depth:2,slope:.5}).p;
  expect(excavation(p).bank).toBeCloseTo(12+10+8/3);expect(excavation(p).loose).toBeCloseTo((12+10+8/3)*1.25);
 });
 it('does not treat unusable or loose soil as compacted fill',()=>{
  expect(soilBalance(10,8,{usable:60,reuse:.9,bulking:1.2})).toEqual({surplus:4.8,importFill:2.5999999999999996});
 });
 it('rejects excavation below the occupied depth',()=>expect(()=>calculateItem(item('earth',{depth:.4}))).toThrow());
});
describe('masonry, finishes and insulation',()=>{
 const wall=item('masonry',{L:5,H:3,joint:10},{waste:10,openings:[{L:1,H:2,count:1},{L:1,H:1,count:2}]});
 it('deducts doors/windows, rounds supply and computes joint mortar',()=>{
  const q=calculateItem(wall),n=11/(.41*.21),m=(11-n*.4*.2)*.2;
  expect(get(q,'wall').net).toBe(11);expect(get(q,'blocks').net).toBeCloseTo(n);expect(get(q,'blocks').gross).toBe(Math.ceil(n*1.1));expect(get(q,'mortar').net).toBeCloseTo(m);expect(get(q,'mortar-cement').net).toBeCloseTo(m*1.33/5*1440/50);
 });
 it('rejects openings larger than a wall or overly large combined deductions',()=>expect(()=>calculateItem({...wall,openings:[{L:5,H:3,count:2}]})).toThrow());
 it('links net wall area across both sides and estimates dash coat separately',()=>{
  const q=calculateItem(item('plaster',{faces:2,thick:15,dash:3},{source:'masonry',waste:5}),{walls:new Map([['masonry',11]])});
  expect(get(q,'plaster').net).toBe(22);expect(get(q,'plaster-sand').net).toBeCloseTo(22*.015*1.33*4/5);expect(get(q,'dash-sand').gross).toBeCloseTo(22*.003*1.05*1.33*2/3);
 });
 it('calculates tiles with skirting, cut waste and cartons',()=>{
  const q=calculateItem(item('tile',{area:18,L:600,B:600,pack:4,skirt:12,skirtH:100,bag:20}));
  expect(get(q,'tiles').net).toBeCloseTo(50+20/6);expect(get(q,'tiles').gross).toBe(58);expect(get(q,'cartons').gross).toBe(15);expect(get(q,'glue-bag').gross).toBe(5);
 });
 it('calculates tile bedding and mortar only for mortar installation',()=>{
  const q=calculateItem(item('tile',{method:'mortar',area:20,fill:30}));expect(get(q,'bedding').net).toBe(.6);expect(get(q,'tile-cement').net).toBeGreaterThan(0);expect(get(q,'glue')).toBeUndefined();
 });
 it('computes each paint coat separately after openings, in L, kg and US gal',()=>{
  const q=calculateItem(item('paint',{area:50,deduction:10,top:2,topRate:8,topKg:1.4}));expect(get(q,'top').net).toBe(10);expect(get(q,'top-gal').net).toBeCloseTo(2.64172,5);expect(get(q,'top-kg').net).toBe(14);expect(get(q,'primer').net).toBe(4);
 });
 it('adds membrane side and end overlaps and rounds whole rolls',()=>{
  const q=calculateItem(item('roll',{L:10.5,B:2,rollL:10,rollB:1,end:.15,side:.1},{waste:10}));expect(get(q,'rolls')).toMatchObject({net:6,gross:7});
 });
 it('keeps an exact full roll when no seam is needed',()=>expect(get(calculateItem(item('roll',{L:10,B:1})), 'rolls').net).toBe(1));
 it('refuses an overlap at least as large as the roll',()=>expect(()=>calculateItem(item('roll',{side:1}))).toThrow());
 it('rounds pails and board packs with waste',()=>{
  expect(get(calculateItem(item('coating',{area:40,rate:2,coats:2,pail:20},{waste:5})),'coating-pail').gross).toBe(3);
  expect(get(calculateItem(item('board',{area:20,L:1,B:.5,pack:6},{waste:5})),'board-pack').gross).toBe(7);
 });
});
describe('project ledger',()=>{
 it('merges automatic concrete, formwork and steel, and counts blinding once',()=>{
  const data={name:'فيلا',quantities:{items:[item('concrete',{volume:10,grade:30}),item('earth',{}, {source:'F1'}),item('masonry',{})],waste:{steel:5,form:10,C30:5}}};
  const q=masterQuantities(data,[el]),r=k=>q.summary.find(r=>r.key===k);
  expect(r('C30').net).toBeCloseTo(11.8);expect(r('C30').gross).toBeCloseTo(11.89);expect(r('C15').net).toBeCloseTo(.484);expect(r('blind')).toBeUndefined();expect(r('form').gross).toBeCloseTo(3.96);expect(r('steel-16').net).toBeGreaterThan(0);expect(r('steel-t-16').net*1000).toBeCloseTo(r('steel-16').net);
  expect(q.warnings.some(x=>/لم يُحتسب|غير متاحة/.test(x))).toBe(false);
 });
 it('keeps linked wall IDs through backup and strips unknown fields',()=>{
  const q=cleanQuantities({items:[item('masonry'),item('paint',{}, {source:'masonry'})],foreign:1});expect(JSON.parse(JSON.stringify(q))).toEqual(q);expect(q.items[1].source).toBe('masonry');expect(Object.keys(q)).toEqual(['items','mixes','waste']);
 });
 it('reports duplicate foundation use and deleted wall reference without fake zeroes',()=>{
  const q=masterQuantities({name:'X',quantities:{items:[item('earth',{}, {id:'x',source:'F1'}),item('earth',{}, {id:'y',source:'F1'}),item('paint',{}, {source:'deleted'})]}},[el]);expect(q.warnings.filter(x=>/غير متاح|بند حفر آخر/.test(x))).toHaveLength(2);expect(q.records.filter(r=>r.group==='earth')).toHaveLength(1);expect(q.records.some(r=>r.group==='finishes')).toBe(false);
 });
 it('protects Arabic UTF-8 CSV from formula strings and excludes non-quantity fields and NaN',()=>{
  const csv=quantitiesCSV(masterQuantities({name:'=دفتر',quantities:{items:[item('concrete')] }},[el])), encoded=new TextEncoder().encode(csv);expect([...encoded.slice(0,3)]).toEqual([239,187,191]);expect(new TextDecoder().decode(encoded)).toContain("'=دفتر");expect(csv).toContain('الإجمالي للتوريد');expect(csv).not.toMatch(/NaN|undefined|Infinity|price|currency|cost|budget|سعر|تكلفة|ميزانية/i);
 });
 it('rejects non-finite values and duplicate IDs',()=>{expect(()=>cleanQuantities({items:[item('tile',{area:NaN})]})).toThrow();expect(()=>cleanQuantities({items:[item('tile'),item('tile')]})).toThrow();});
});
