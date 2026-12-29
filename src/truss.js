// Educational 2D pin-jointed elastic truss, kN / m. No concrete-code design checks.
export function starter(){
 const nodes=Array.from({length:6},(_,i)=>({id:i,x:i*2,y:0,deck:true,support:i===0?'pin':i===5?'roller':'none'}));
 for(let i=0;i<5;i++)nodes.push({id:6+i,x:1+2*i,y:1.8,deck:false,support:'none'});
 const members=[];const e=(a,b)=>members.push({a,b});
 for(let i=0;i<5;i++){e(i,i+1);e(i,i+6);e(i+1,i+6);if(i<4)e(i+6,i+7);}
 return {nodes,members};
}
export function trussAnalysis(nodes,members,weight,truck){
 if(nodes.length<3)return null;
 const id=new Map(nodes.map((n,i)=>[n.id,i]));const sz=nodes.length*2, K=Array.from({length:sz},()=>new Float64Array(sz)), F=new Float64Array(sz), free=[];
 const E=2e8, A=.00045, I=3.6e-7, yieldForce=250000*A;
 nodes.forEach((o,i)=>{
  if(o.support!=='pin')free.push(2*i);
  if(o.support!=='pin'&&o.support!=='roller')free.push(2*i+1);
  if(o.deck)F[2*i+1]=-2;
 });
 const deck=nodes.filter(n=>n.deck).sort((a,b)=>a.x-b.x);
 for(let i=1;i<deck.length;i++)if(truck>=deck[i-1].x&&truck<=deck[i].x){
  const a=deck[i-1],b=deck[i],k=(truck-a.x)/(b.x-a.x);
  F[2*id.get(a.id)+1]-=weight/2*(1-k);F[2*id.get(b.id)+1]-=weight/2*k;break;
 }
 const data=[];
 for(const {a,b} of members){
  if(!id.has(a)||!id.has(b))return null;
  const i=id.get(a),j=id.get(b),u=nodes[i],v=nodes[j];
  const L=Math.hypot(v.x-u.x,v.y-u.y);if(L<.1)return null;
  const c=(v.x-u.x)/L,s=(v.y-u.y)/L, B=[-c,-s,c,s], k=E*A/L, dofs=[2*i,2*i+1,2*j,2*j+1];
  for(let h=0;h<4;h++)for(let q=0;q<4;q++)K[dofs[h]][dofs[q]]+=k*B[h]*B[q];
  data.push({L,B,k,dofs});
 }
 const aug=free.map(i=>[...free.map(j=>K[i][j]),F[i]]), m=free.length;
 for(let k=0;k<m;k++){
  let r=k;for(let j=k+1;j<m;j++)if(Math.abs(aug[j][k])>Math.abs(aug[r][k]))r=j;
  if(Math.abs(aug[r][k])<1e-6)return null;
  [aug[k],aug[r]]=[aug[r],aug[k]];
  for(let j=k+1;j<m;j++){const h=aug[j][k]/aug[k][k];for(let t=k;t<=m;t++)aug[j][t]-=h*aug[k][t];}
 }
 const disp=new Float64Array(sz);
 for(let k=m-1;k>=0;k--){let v=aug[k][m];for(let j=k+1;j<m;j++)v-=aug[k][j]*disp[free[j]];disp[free[k]]=v/aug[k][k];}
 const forces=data.map(({L,B,k,dofs})=>{const N=k*B.reduce((n,b,i)=>n+b*disp[dofs[i]],0),cap=N>=0?yieldForce:Math.min(yieldForce,Math.PI**2*E*I/L**2);return {N,cap,util:Math.abs(N)/cap};});
 const reactions=nodes.map((p,i)=>[0,1].map(j=>K[2*i+j].reduce((sum,k,q)=>sum+k*disp[q],0)-F[2*i+j]));
 return {disp,forces,reactions,max:Math.max(0,...forces.map(x=>x.util))};
}
export function bridgeAssessment(p){
 const {nodes,members,weight}=p, d=nodes.filter(n=>n.deck).sort((a,b)=>a.x-b.x);
 const connected=d.length>=2&&d[0].x===0&&d.at(-1).x===10&&d.slice(1).every((b,i)=>members.some(e=>(e.a===b.id&&e.b===d[i].id)||(e.b===b.id&&e.a===d[i].id)));
 const cases=[-1,...d.map(n=>n.x)].map(x=>({x,r:trussAnalysis(nodes,members,weight,x)}));
 const stable=cases.every(c=>c.r&&Number.isFinite(c.r.max));
 const peak=stable?cases.reduce((a,b)=>a.r.max>=b.r.max?a:b):null;
 const envelope=stable?members.map((_,i)=>cases.map(c=>({...c.r.forces[i],x:c.x})).reduce((a,b)=>a.util>=b.util?a:b)):[];
 return {connected,stable,peak,envelope,ok:connected&&stable&&peak.r.max<1};
}
