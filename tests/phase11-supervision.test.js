import {describe,it,expect} from 'vitest';
import {stages,stageKeys,states,makeZone,cleanSupervision,defaultSupervision,dateOK,metrics,openSnags,progressSummary,scopedRows,updateInspection,handoverData,inspectionCSV} from '../src/supervisionEngine.js';
const one=()=>({zones:[makeZone('a','الأساسات',['layout']),makeZone('b','الأرضي',['layout','excavation'])],report:{date:'2026-12-28',engineer:'المهندسة سارة'}});
const loc=(i=1,zoneId='a',stageKey='layout')=>({itemId:`${stageKey}-${i}`,zoneId,stageKey});
const set=(x,i,state,zoneId='a',k='layout')=>updateInspection(x,loc(i,zoneId,k),{state,notes:'تحقق وفق الرسم',inspector:'أحمد',date:'2026-12-28'});
describe('editable project checklists',()=>{
 it('seeds the four default floors with all ten available checklists',()=>{
  const d=defaultSupervision();expect(stageKeys).toHaveLength(10);expect(d.zones.map(z=>z.name)).toEqual(['الأساسات','الدور الأرضي','الدور الأول','السطح']);expect(d.zones.every(z=>z.stages.length===10)).toBe(true);
  expect(stages.rebar.items.join(' ')).toMatch(/3\.12\.11\.1.*3\.3.*3\.12\.8/);
 });
 it('round trips a renamed zone, custom zone and edited plus custom inspection with metadata',()=>{
  const d=one();d.zones[0].name='قواعد الجناح الغربي';const z=makeZone('east','الجناح الشرقي',['tiling']);d.zones.push(z);
  z.stages.find(s=>s.key==='tiling').items.push({id:'custom-1',title:'تأكيد ميول الشرفة',state:'FAIL',notes:'تجمع ماء عند الباب\nصورة في سجل الموقع',inspector:'مروان',date:'2026-12-28'});
  const x=updateInspection(d,loc(),{title:'محور A-02',notes:'إعادة قياس'});
  const backup=JSON.stringify({format:'structura-project',version:4,name:'بيت',supervision:x});
  const restored=cleanSupervision(JSON.parse(backup).supervision);expect(restored).toEqual(x);expect(openSnags(restored)[0]).toMatchObject({zone:'الجناح الشرقي',state:'FAIL',notes:'تجمع ماء عند الباب\nصورة في سجل الموقع'});
 });
 it('rejects duplicate zone IDs, twin names and a tampered status',()=>{
  const d=one();expect(()=>cleanSupervision({...d,zones:[d.zones[0],d.zones[0]]})).toThrow();d.zones[1].name=d.zones[0].name;expect(()=>cleanSupervision(d)).toThrow();d.zones[1].name='مبنى ب';d.zones[0].stages[0].items[0].state='UNKNOWN';expect(()=>cleanSupervision(d)).toThrow();
 });
 it('filters unknown fields from stored records without deleting known data',()=>{const x=one();x.zones[0].unrelated='x';x.zones[0].stages[0].items[0].unrelated='x';const d=cleanSupervision(x);expect(JSON.stringify(d)).not.toContain('unrelated');expect(d.zones[0].stages[0].items[0].id).toBe('layout-1');});
 it('validates Gregorian leap days and rejects impossible dates',()=>{expect(dateOK('2028-02-29')).toBe(true);expect(dateOK('2026-02-29')).toBe(false);expect(dateOK('2026-13-01')).toBe(false);});
 it('can remove an entire zone, including the last one, with finite progress',()=>{const d=cleanSupervision({zones:[]});expect(progressSummary(d).total).toMatchObject({total:0,pct:0,open:0});});
});
describe('progress and open snags',()=>{
 it('counts only PASS in the numerator, all four states in the denominator',()=>{
  let d=one();d=set(d,1,'PASS');d=set(d,2,'FAIL');d=set(d,3,'REWORK');
  expect(metrics(scopedRows(d,{zoneId:'a',stageKey:'layout'}))).toEqual({PASS:1,FAIL:1,REWORK:1,PENDING:1,pct:25,total:4,open:2});
 });
 it('uses item weighting, rather than averaging floor percentages',()=>{
  let d=one();for(let i=1;i<=4;i++)d=set(d,i,'PASS');d=set(d,1,'PASS','b','excavation');
  const p=progressSummary(d);expect(p.zones[0].progress.pct).toBe(100);expect(p.zones[1].progress.pct).toBe(12.5);expect(p.total.total).toBe(12);expect(p.total.pct).toBeCloseTo(100*5/12);
 });
 it('aggregates FAIL and REWORK in independent zones and clears only the repaired item',()=>{
  let d=set(set(set(one(),1,'FAIL'),2,'REWORK','b','excavation'),3,'PASS');
  expect(openSnags(d).map(r=>[r.zone,r.state])).toEqual([['الأساسات','FAIL'],['الأرضي','REWORK']]);
  d=set(d,1,'PASS');expect(openSnags(d)).toHaveLength(1);expect(openSnags(d,{zoneId:'a'})).toEqual([]);expect(scopedRows(d,{zoneId:'a'})[0].notes).toBe('تحقق وفق الرسم');
 });
 it('excludes inactive stages, keeps data and refuses to hide a live snag',()=>{
  const d=set(one(),1,'FAIL');d.zones[0].stages[0].enabled=false;expect(()=>cleanSupervision(d)).toThrow();d.zones[0].stages[0].items[0].state='PASS';
  const x=cleanSupervision(d);expect(scopedRows(x,{zoneId:'a'})).toEqual([]);expect(x.zones[0].stages[0].items[0].state).toBe('PASS');
 });
 it('refuses an update to a missing or non-active item',()=>{expect(()=>updateInspection(one(),loc(10),{state:'PASS'})).toThrow();expect(()=>updateInspection(one(),loc(1,'a','tiling'),{state:'PASS'})).toThrow();});
});
describe('handover and CSV',()=>{
 it.each([{}, {zoneId:'b'}, {zoneId:'b',stageKey:'excavation'},{stageKey:'excavation'}])('scopes report rows and summary consistently %j',scope=>{
  const d=set(one(),1,'FAIL','b','excavation');const report=handoverData('فيلا تجريبية',d,scope);
  expect(report.rows).toEqual(scopedRows(d,scope));expect(report.metrics.total).toBe(report.rows.length);expect(report.snags).toEqual(openSnags(d,scope));expect(report.signatures).toEqual(['المهندس المشرف','المقاول','المالك']);expect(report.date).toBe('2026-12-28');
 });
 it('produces Arabic UTF-8 BOM CSV, with multiline quote escaping and formula protection',()=>{
  const d=updateInspection(one(),loc(),{state:'FAIL',notes:'=نص "ميداني"\nالسطر الثاني',date:'2026-12-28',inspector:'مروان'});
  const csv=inspectionCSV(handoverData('فيلا',d));const bytes=new TextEncoder().encode(csv);
  expect([...bytes.slice(0,3)]).toEqual([239,187,191]);expect(new TextDecoder().decode(bytes)).toContain("'=نص \"\"ميداني\"\"\nالسطر الثاني");expect(csv).toContain('المهندسة سارة');expect(csv).toContain('FAIL');expect(csv).not.toMatch(/NaN|undefined|Infinity|price|budget|currency|cost|سعر|تكلفة|ميزانية/i);
 });
 it('empty report remains finite and includes no fabricated date or inspector',()=>{const r=handoverData('مشروع', {zones:[]});expect(r.metrics.pct).toBe(0);expect(r.date).toBe('');expect(r.engineer).toBe('');expect(inspectionCSV(r)).not.toMatch(/NaN|undefined/);expect(Object.keys(states)).toHaveLength(4);});
});
