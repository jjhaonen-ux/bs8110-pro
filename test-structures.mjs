import assert from 'node:assert/strict';
import {effectiveColumn,slenderBeta,rcColumn,padFoundation} from './src/bs8110Engine.js';
import {starter,trussAnalysis} from './src/truss.js';
let n=0;const near=(x,y,d=1e-9)=>{assert(Math.abs(x-y)<=d,`${x} !== ${y}`);n++;};
for(const [braced,a] of [[true,[[.75,.8,.9],[.8,.85,.95],[.9,.95,1]]],[false,[[1.2,1.3,1.6],[1.3,1.5,1.8],[1.6,1.8,null],[2.2,null,null]]]])
 for(let j=0;j<a.length;j++)for(let i=0;i<3;i++){const r=effectiveColumn(3000,braced,j+1,i+1);if(a[j][i]==null)assert.equal(r,null);else{near(r.beta,a[j][i]);near(r.le,a[j][i]*3000);}}
assert.equal(effectiveColumn(3000,true,4,1),null);
for(const [r,v] of [[12,.07],[15,.11],[20,.2],[25,.31],[30,.45],[35,.61],[40,.80],[45,1.01],[50,1.25],[55,1.51],[60,1.80]])near(slenderBeta(r*300,300),v,.0051);
const col={b:350,h:350,lo:3,braced:true,top:2,bottom:1,N:800,M:40,n:8,dia:20,link:8,sp:175,cover:35,fcu:30,fy:460};
const c=rcColumn(col),A=8*Math.PI*100;
near(c.Nuz,(.45*30*(350**2-A)+.95*460*A)/1000);assert(!c.slender);assert(!c.rows.some(x=>x.ok===false));
const s=rcColumn({...col,lo:7,N:1100,M:170});assert(s.slender);near(s.au,slenderBeta(s.le,350)*350);near(s.Madd,1100*s.au/1000);assert(s.rows.some(x=>x.key==='buckling'&&!x.ok));
assert(rcColumn({...col,N:5000}).rows.some(x=>x.key==='crush'&&!x.ok));
for(const [L,braced] of [[5.25,true],[3.5,false]]){
 const p=rcColumn({...col,lo:L,braced,top:braced?3:1,bottom:braced?3:1});assert(p.slender);
}
const p={L:3.5,B:3,h:525,cx:450,cy:450,qa:200,blind:true,cover:50,gk:850,qk:375,dx:16,dy:16,sx:125,sy:125,fcu:30,fy:460};const pad=padFoundation(p);
near(pad.qs,1225/10.5);near(pad.qu,(1.4*850+1.6*375)/10.5);near(pad.offset,1.5*(467+451)/2000);near(parseFloat(pad.rows.find(x=>x.name.includes('MX')).value),pad.qu*1.525**2/2,.0051);assert(!pad.rows.some(x=>x.ok===false));
assert(padFoundation({...p,blind:false}).rows.some(x=>x.key==='cover'&&!x.ok));assert(padFoundation({...p,qa:50}).rows.some(x=>x.key==='soil'&&!x.ok));
assert(padFoundation({...p,h:225,cx:250,cy:250,gk:2000,qk:1000}).rows.some(x=>x.key==='punch'&&!x.ok));
const tr=starter(),t=trussAnalysis(tr.nodes,tr.members,80,5);
near(t.reactions[0][1],26);near(t.reactions[5][1],26);near(t.reactions[0][0],0);assert(t.forces.some(x=>x.N>0)&&t.forces.some(x=>x.N<0));assert(t.max<1);
assert(trussAnalysis(tr.nodes,tr.members,420,5).max>1);
assert.equal(trussAnalysis(tr.nodes,tr.members.filter((_,i)=>i!==3),80,5),null);
console.log(`${n} numerical assertions plus failure and scope checks passed`);
