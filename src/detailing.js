import {area,barLayout,columnBarPositions,HAGG} from './bs8110Engine.js';
// Table 3.27: [straight tension, 1.4 lap, 2 lap, straight compression, compression lap].
const table={25:{plain250:[43,60,85,34,43],plain460:[79,110,157,63,79],type2460:[44,62,88,35,44]},30:{plain250:[39,55,78,32,39],plain460:[72,100,143,58,72],type2460:[40,56,80,32,40]},35:{plain250:[36,51,72,29,36],plain460:[67,93,133,53,67],type2460:[38,52,75,30,38]},40:{plain250:[34,48,68,27,34],plain460:[62,87,124,50,62],type2460:[35,49,70,28,35]}};
export const bondTable=table;
export const minGap=(dia,hagg=HAGG)=>Math.max(hagg+5,dia);
export const minLapFactor=(a,b)=>a&&b?2:a||b?1.4:1;
export function bondLengths({fcu,fy,dia,type,hasMinimumLinks=true,top=false,corner=false,cover=Infinity,lapClear=Infinity}){
 if(![fcu,fy,dia].every(x=>Number.isFinite(x)&&x>0)||!['plain','type2'].includes(type))throw RangeError('Invalid bond parameters');
 const use=hasMinimumLinks?type:'plain',factor=minLapFactor(top&&cover<2*dia,corner&&cover<2*dia||lapClear<Math.max(75,6*dia));
 const [kt,kc]=use==='type2'?[.50,.63]:[.28,.35],fyd=.95*fy;
 const basicT=fyd/(4*kt*Math.sqrt(fcu)),basicC=fyd/(4*kc*Math.sqrt(fcu)),tab=table[fcu]?.[use+fy];
 const multipliers=tab??[basicT,1.4*basicT,2*basicT,basicC,1.25*basicC];
 const i=factor===2?2:factor===1.4?1:0, min=Math.max(15*dia,300);
 return {type:use,kt,kc,factor,min,source:tab?'Table 3.27':'3.12.8.3–4 / Table 3.26',anchorT:Math.ceil(multipliers[0]*dia),anchorC:Math.ceil(multipliers[3]*dia),lapT:Math.ceil(Math.max(min,multipliers[i]*dia)),lapC:Math.ceil(Math.max(min,multipliers[4]*dia)),requiresLinks:dia>20&&cover<1.5*dia};
}
export const steelType=(p,D)=>D?.barKind&&D.barKind!=='grade'?D.barKind:p.fy===250?'plain':'type2';
export function linksEnough(p,mode){
 if(!['beam','continuous'].includes(mode))return true;
 const fyv=p.fyv??p.fy,need=.4*p.b/(.95*fyv),s=(p.legs??2)*area(p.linkDia)/p.sv;
 return s>=need-1e-9;
}
export function elementBond(mode,p,D,dia,opts={}){
 return bondLengths({dia,fy:p.fy,fcu:p.fcu,type:steelType(p,D),hasMinimumLinks:linksEnough(p,mode),cover:p.cover,...opts});
}
export function layoutTrial({n,dia,b,h,cover,link,layerMode='auto'}){
 const inner=b-2*(cover+link),required=minGap(dia),gapOne=n>1?(inner-n*dia)/(n-1):inner;
 const two=barLayout({n,dia,b,cover,link});
 if(layerMode==='single'){
  const centroid=cover+link+dia/2, rowXs=[Array.from({length:n},(_,i)=>n===1?b/2:centroid+i*(inner-dia)/(n-1))];
  return {fits:gapOne>=required,autoFits:two.fits,congested:gapOne<required,rows:[n],rowXs,centroid,d:h-centroid,clear:gapOne,gapOne,required,vGap:0,area:n*area(dia)};
 }
 return {...two,d:h-two.centroid,congested:gapOne<required,gapOne,required,autoFits:two.fits};
}
export const beamLayout=(p,top=false)=>layoutTrial({n:top?p.nTop:p.nBot,dia:top?p.dTop:p.dBot,b:p.b,h:p.h,cover:p.cover,link:p.linkDia,layerMode:p.layerMode});
export const singleLayerBlocked=(p)=>p.layerMode==='single'&&[false,true].some(f=>!beamLayout(p,f).fits);
export function spacingChecks(mode,p){
 const beam=['beam','continuous'].includes(mode),out=[];
 const add=(label,gap,min,max,d,ref,vert)=>out.push({label,gap,min,max,d,fit:Number.isFinite(gap)&&gap>=min-1e-7&&(vert===undefined||vert>=2*HAGG/3-1e-7),crack:max==null?null:gap<=max+1e-7,ref,vert});
 if(beam){for(const top of [false,true]){const l=beamLayout(p,top);const tension=mode==='continuous'||(p.support==='cantilever'?top:p.support==='simple'?!top:true);add(top?'الوجه العلوي':'الوجه السفلي',l.clear,l.required,tension&&p.cover<=50?(p.fy===250?280:155):null,l.d,'3.12.11.2.3 / Table 3.28',l.rows.length>1?l.vGap:undefined);out.at(-1).fit&&=l.fits;out.at(-1).layout=l;}const reach=(top,l)=>p.cover+p.linkDia+(top?p.dTop:p.dBot)*l.rows.length+(l.rows.length-1)*l.vGap;const clear=p.h-reach(false,out[0].layout)-reach(true,out[1].layout);add('بين الوجهين العلوي والسفلي',clear,2*HAGG/3,null,null,'3.12.11.1');return out;}
 if(mode==='column'){
  const pos=columnBarPositions(p),near=Math.min(...pos.flatMap(([x,y],i)=>pos.slice(i+1).map(([a,b])=>Math.hypot(x-a,y-b)-p.dia)));
  add('المقطع المحيطي',p.b<=2*(p.cover+p.link)+p.dia||p.h<=2*(p.cover+p.link)+p.dia?-1:near,minGap(p.dia),null,null,'3.12.11.1');return out;
 }
 if(!Number.isFinite(p.dx)||!Number.isFinite(p.dy))return out;
 const checks=(h,label)=>{for(const [i,[dia,s,off]] of [[p.dx,p.sx,0],[p.dy,p.sy,p.dx]].entries()){
  const d=h-p.cover-dia/2-off,slab=['slab','flat','stairs','pad','combined'].includes(mode);
  // Universal slab geometric limit. The additional Table 3.28/percentage checks are not inferred from it.
  const simple=p.cover<=50&&h<=(p.fy===250?250:200); const max=slab&&d>0?Math.min(3*d,750):null;
  add(`${label} ${i?'Y':'X'}`,s-dia,minGap(dia),max,d,slab?'3.12.11.2.7 · geometric limit':'3.12.11.1');
  out.at(-1).fit&&=d>0;out.at(-1).partial=slab&&!simple;
 }};
 checks(p.h,mode==='wall'?'القاعدة':'الشبكة');if(mode==='wall')checks(p.stem,'الساق');if(mode==='combined'&&p.strap)checks(p.sh,'الشدّاد');
 return out;
}
export function detailDiameters(mode,p){return [...new Set((['beam','continuous'].includes(mode)?[p.dBot,p.dTop]:mode==='column'?[p.dia]:[p.dx,p.dy,p.tor]).filter(x=>x>0))].sort((a,b)=>a-b);}
export function rebarPicker(As,b,{cover=30,link=8,h=500,layers=1,strip=false}={}){
 if(![As,b,cover,link,h].every(Number.isFinite)||As<=0||b<=0||cover<0||link<0||h<=0)return [];
 const groups=[];
 for(const dia of [10,12,16,20,25,32]){
  if(strip){for(const s of [300,275,250,225,200,175,150,125,100]){const A=area(dia)*1000/s,gap=s-dia;if(A>=As&&gap>=minGap(dia)&&cover<=50&&gap<=Math.min(750,3*(h-cover-dia/2)))groups.push({dia,s,A,gap,d:h-cover-dia/2,text:`T${dia} @ ${s}`});}continue;}
  for(let n=2;n<=60;n++){
   const t=layoutTrial({dia,n,b,h,cover,link,layerMode:layers===1?'single':'auto'}),A=t.area;
   if(A>=As&&t.fits&&t.d>h/2+dia&&t.clear<=155){groups.push({dia,n,A,gap:t.clear,d:t.d,rows:t.rows,text:`${n}T${dia}`});break;}
  }
 }
 return groups.map(g=>({...g,excess:100*(g.A-As)/As})).sort((a,b)=>a.excess-b.excess||a.dia-b.dia).slice(0,4);
}
export const units={force:{kN:1,N:.001,tonf:9.80665},stress:{MPa:1,'N/mm²':1,'kgf/cm²':.0980665,'kN/m²':.001},moment:{'kN·m':1,'tonf·m':9.80665,'N·m':.001},length:{m:1,cm:.01,mm:.001,ft:.3048,in:.0254},mass:{kg:1,t:1000,g:.001,lb:.45359237}};
export function convertUnits(x,group,from,to){const u=units[group];if(!Number.isFinite(x)||!u||!Object.hasOwn(u,from)||!Object.hasOwn(u,to))return null;return x*u[from]/u[to];}

export const spacingFails=(mode,p)=>spacingChecks(mode,p).some(x=>!x.fit||x.crack===false);
export function checkBeam(p,run){
 const r=run(p), fails=[...r.fails];
 const checks=spacingChecks('beam',p);
 for(const x of checks)if(!x.fit)fails.push({group:'detail',code:'p9fit',clause:'3.12.11.1',msg:`${x.label}: تباعد غير كافٍ أو توزيع غير ممكن.`,face:'bottom',at:.5});
 for(const [i,x] of checks.entries())if(x.crack===false&&r.sections.some(s=>s.face===(i?'top':'bottom')))fails.push({group:'detail',code:'p9spacing',clause:x.ref,msg:`${x.label}: تجاوز حد التباعد الصافي لحديد الشد.`,face:i?'top':'bottom',at:.5});
 return {...r,ok:!fails.length,fails,layoutBlocked:singleLayerBlocked(p),layouts:singleLayerBlocked(p)?{top:beamLayout(p,true),bottom:beamLayout(p,false)}:r.layouts};
}
