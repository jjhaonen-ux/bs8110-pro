import assert from 'node:assert/strict';
import {slabCoefficients,solidSlab,distributeFlat,punchingPerimeter,punchingForce,punchingLinks,flatSlab,stairActions,stairs} from './src/bs8110Engine.js';
let n=0;const near=(a,b,t=1e-8)=>{n++;assert(Math.abs(a-b)<=t,`${a} vs ${b}`);};
const b={lx:4,ly:5,h:250,cover:25,fcu:30,fy:460,dx:16,dy:12,sx:150,sy:150,gk:2,qk:3};
for(const [x,y,sx,sy,nx,ny] of [[2,2,.040,.024,.053,.032],[2,1,.043,.028,.058,.037],[1,2,.055,.028,.073,.037],[1,1,.059,.034,.078,.045],[2,0,.047,.034,.062,0],[0,2,.078,.034,0,.045],[1,0,.063,.044,.084,0],[0,1,.084,.044,0,.058],[0,0,.092,.056,0,0]]){
 const a=slabCoefficients(1.5,x,y);near(a.x,sx);near(a.y,sy);near(a.nx,nx);near(a.ny,ny);
}
near(slabCoefficients(1.625,0,0).x,.0975);
const one=solidSlab({...b,lx:4,ly:9,x1:true,x2:true,y1:false,y2:false,rest:false});
assert(one.one&&one.table==='Table 3.12');near(parseFloat(one.rows.find(r=>r.name==='msx (+)').value),.063*one.w*16,.0051);
const simple=solidSlab({...b,lx:4,ly:6,x1:false,x2:false,y1:false,y2:false,rest:false});
assert(simple.table==='Table 3.13');near(parseFloat(simple.rows.find(r=>r.name==='msx (+)').value)/simple.w/16,.104,.001);near(parseFloat(simple.rows.find(r=>r.name==='msy (+)').value)/simple.w/16,.046,.001);
const t=distributeFlat(80,100);near(t.posColumn,44);near(t.posMiddle,36);near(t.negColumn,75);near(t.negMiddle,25);
for(const [position,u] of [['interior',4200],['edge',2600],['corner',1500]]){
 const q=punchingPerimeter({position,cx:400,cy:500},200,300);near(q.u,u);
}
near(punchingForce(200,'interior',1000,1000),230);near(punchingForce(200,'edge',1000,1000),280);near(punchingForce(200,'corner',1000,1000),250);
near(punchingForce(200,'interior',1000,2000,60,10,true),245);near(punchingForce(200,'edge',1000,1000,40,60,true),310);
near(punchingLinks(.6,.7,4000,200,460),0);near(punchingLinks(.75,.7,4000,200,460),320000/437);near(punchingLinks(1.3,.7,4000,200,460),5*(.7*1.3-.7)*800000/437);
assert(punchingLinks(1.5,.7,4000,200,460)===Infinity);
const flat=flatSlab({...b,lx:5,ly:5,cx:400,cy:400,position:'interior',explicit:false});assert(flat.critical.u>flat.face.u);near(flat.critical.a,1.5*flat.d);
const p={...b,R:170,G:280,steps:10,land:.6};const a=stairActions(p);near(a.flight,2.8);near(a.L,4);near(a.gFlight,24*(.25*Math.hypot(1,170/280)+.085));near(a.boost,1.15);
const M=(a.wl*.6*.3+a.wf*1.4*1.3);near(a.M,M);assert(stairs({...p,R:230,G:350}).rows.some(r=>r.key==='comfort'&&!r.ok));
console.log(`${n} numerical assertions plus scope/limit checks passed`);
