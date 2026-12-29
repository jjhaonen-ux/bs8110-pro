import {scaleLinear} from 'd3-scale';
import {beamLayout} from './detailing.js';
import {num} from './phase8.js';
import {safe as H} from './escape.js';
export function phase8Charts(m,r){
 if(m==='continuous'&&r.bound)return ['BMD','SFD'].map(title=>{
  const moment=title==='BMD',get=(p,t)=>{const b=r.bound(p,t);return moment?[b.hi,b.lo]:[b.vhi,b.vlo];};
  const groups=r.pieces.map((s,i)=>Array.from({length:65},(_,j)=>{const x=s.l*j/64;return {x:s.x+x,vals:get(i,x)};}));
  const peak=Math.max(.1,...groups.flat().flatMap(g=>g.vals.map(Math.abs)));
  return chart(title,r.end,-peak,peak,'x (m)',moment?'M (kN·m)':'V (kN)',(X,Y)=>groups.map(g=>{
   const line=i=>g.map(({x,vals})=>[X(x),Y(vals[i])].map(z=>num(z,3)).join(',')).join(' ');
   const lower=[...g].reverse().map(({x,vals})=>`${X(x)},${Y(vals[1])}`).join(' ');
   return `<polygon points="${line(0)} ${lower}" fill="#dbeafe"/><polyline class="phaseInk" pathLength="100" points="${line(0)}" stroke="#1d4ed8" fill="none" stroke-width="2.2"/><polyline class="phaseInk" pathLength="100" points="${line(1)}" stroke="#9e1c2f" fill="none" stroke-width="2.2"/>`;
  }).join('')+r.x.map(x=>`<path d="M${X(x)} 28V178" stroke="#4d647a" stroke-dasharray="3 4"/>`).join(''),moment,`Max / min envelope · ${r.cases.length} patterns`);
 }).join('');
 if(m==='column'&&r.curve){
  const {points,pure}=r.curve,Nmax=Math.max(r.N,pure)*1.06,Mmax=Math.max(1,r.M,...points.map(z=>z.M))*1.08;
  return chart('N–M interaction',Mmax,0,Nmax,`M${r.axis}′ (kN·m)`,'N (kN)',(X,Y)=>{
   const line=points.map(z=>`${X(z.M)},${Y(z.N)}`).join(' ');
   const dotColor=r.util<=1?'#0f6b47':'#9e1c2f';
   return `<polygon points="${X(0)},${Y(0)} ${line} ${X(0)},${Y(pure)}" fill="#dbeafe"/><polyline class="phaseInk" pathLength="100" points="${line}" stroke="#1d4ed8" fill="none" stroke-width="2.2"/><path d="M${X(0)} ${Y(r.N)}H${X(r.M)}" stroke="#4d647a" stroke-dasharray="4 3"/><circle cx="${X(r.M)}" cy="${Y(r.N)}" r="9" fill="${dotColor}" fill-opacity="0.22"/><circle cx="${X(r.M)}" cy="${Y(r.N)}" r="5.5" fill="${dotColor}" stroke="#fff" stroke-width="1.6"/>`;
  },false,`N ${num(r.N,0)} kN · M${r.axis}′ ${num(r.M)} kN·m · ${Number.isFinite(r.util)?num(100*r.util,1)+'%':'outside'}`);
 }
 return '';
}
function chart(title,maxX,min,max,lx,ly,marks,flip,cap){
 const X=scaleLinear([0,maxX],[66,455]),Y=scaleLinear([min,max],flip?[28,178]:[178,28]);
 const ticks=(fn,t)=>fn.ticks(5).map(x=>t(x)).join(''),txt=(x,y,label,a='middle')=>`<text x="${x}" y="${y}" text-anchor="${a}" font-family="system-ui,sans-serif" font-size="12" fill="#1e3347">${label}</text>`;
 return `<figure class="phaseChart" dir="ltr"><figcaption><b>${title}</b><span>${cap}</span></figcaption><svg viewBox="0 0 480 218" role="img" aria-label="${title}">${txt(68,19,ly,'start')}${ticks(Y,v=>`<path d="M66 ${Y(v)}H455" stroke="${v===0?'#4d647a':'#cfd9e3'}"/>`+txt(59,Y(v)+4,num(v,max>200?0:1),'end'))}${ticks(X,v=>txt(X(v),194,num(v,maxX>50?0:1)))}${marks(X,Y)}<path d="M66 28V178H455" fill="none" stroke="#4d647a"/>${txt(260,212,lx)}</svg></figure>`;
}
const mm=x=>x/1000;
export function phase8Boxes(m,p){
 if(m==='continuous'){
  const a=p.left,b=a+Array.from({length:p.count},(_,i)=>p[`l${i+1}`]).reduce((s,v)=>s+v,0)+p.right;
  return [{x:0,y:0,z:-mm(p.b)/2,L:b,D:mm(p.h),B:mm(p.b),type:'rc'}];
 }
 if(m==='combined'){
  const d=mm(p.h),parts=p.strap?[[0,p.pad1],[p.L-p.pad2,p.L]]:[[0,p.L]];
  return [...parts.map(([x,b])=>({x,y:0,z:-p.B/2,L:b-x,D:d,B:p.B,type:'rc'})),...(p.strap?[{x:p.pad1,y:d-mm(p.sh),z:-mm(p.sb)/2,L:p.L-p.pad1-p.pad2,D:mm(p.sh),B:mm(p.sb),type:'rc'}]:[]),...[1,2].map(i=>({x:p[`x${i}`]-mm(p[`cx${i}`])/2,y:d,z:-mm(p[`cy${i}`])/2,L:mm(p[`cx${i}`]),D:.65,B:mm(p[`cy${i}`]),type:'support'}))];
 }
 if(m==='wall'){
  const t=mm(p.h),z=mm(p.stem),L=p.toe+z+p.heel;
  return [{x:0,y:0,z:-.5,L,D:t,B:1,type:'rc'},{x:p.toe,y:t,z:-.5,L:z,D:p.H,B:1,type:'rc'},...(p.key?[{x:p.toe+(z-mm(p.keyWidth))/2,y:-p.keyDepth,z:-.5,L:mm(p.keyWidth),D:p.keyDepth,B:1,type:'rc'}]:[])];
 }
 return [];
}
// Individual geometric bar runs shared by 3D, 2D and preliminary quantities.
export function phase8Bars(m,p){
 const boxes=phase8Boxes(m,p),cov=mm(p.cover),bar=(a,b,face,dia,label)=>({a,b,face,dia,label});
 const positions=(a,b,step)=>{if(!(b>=a))return [];if(b-a<.000001)return [(a+b)/2];const n=Math.ceil((b-a)/step-1e-9);return Array.from({length:n+1},(_,i)=>a+(b-a)*i/n);};
 if(m==='continuous'){
  const t=boxes[0],n=[p.nBot,p.nTop],out=[];
  if(t.D<=2*cov||t.B<=2*cov)return [];
  for(const f of [0,1]){
   const dia=f?p.dTop:p.dBot,layout=beamLayout(p,!!f);
   if(!layout.fits)continue;
   layout.rowXs.forEach((zs,i)=>{
    const off=cov+mm(p.linkDia+dia/2+i*(dia+layout.vGap)),y=f?t.D-off:off;
    if(y<=0||y>=t.D)return;
    for(const z of zs)out.push(bar([cov,y,t.z+mm(z)],[t.L-cov,y,t.z+mm(z)],f,dia,f?'طولي علوي مستمر':'طولي سفلي مستمر'));
   });
  }
  return out;
 }
 if(!boxes.length)return [];
 const g=(t,f,label)=>{
  const y=f?t.y+t.D-cov-mm(p.dx)/2:t.y+cov+mm(p.dx)/2, y2=y+(f?-1:1)*mm(p.dx+p.dy)/2;
  const xa=t.x+cov,xb=t.x+t.L-cov,za=t.z+cov,zb=t.z+t.B-cov;
  if(xb<=xa||zb<=za||t.D<=2*cov+mm(p.dx+p.dy))return [];
  return [...positions(za+mm(p.dx)/2,zb-mm(p.dx)/2,mm(p.sx)).map(z=>bar([xa,y,z],[xb,y,z],f,p.dx,`${label} · X`)),...positions(xa+mm(p.dy)/2,xb-mm(p.dy)/2,mm(p.sy)).map(x=>bar([x,y2,za],[x,y2,zb],f,p.dy,`${label} · Y`))];
 };
 if(m==='combined')return boxes.filter(s=>s.type==='rc').flatMap((t,i)=>[0,1].flatMap(f=>g(t,f,`P${i+1} · ${f?'علوي':'سفلي'}`)));
 const out=[...g(boxes[0],0,'القاعدة سفلية'),...g(boxes[0],1,'القاعدة علوية')];
 for(const [i,t] of boxes.slice(1).entries()){
  const label=i?'مفتاح':'ساق';
  if(t.L<=2*cov+mm(p.dx+p.dy)||t.D<=2*cov)continue;
  for(const f of [0,1]){
   const face=f?'الردم':'الأمام',x=t.x+(f?t.L-cov-mm(p.dx)/2:cov+mm(p.dx)/2),x2=x+(f?-1:1)*mm(p.dx+p.dy)/2;
   for(const z of positions(t.z+cov,.5-cov,mm(p.sx)))out.push(bar([x,t.y+cov,z],[x,t.y+t.D-cov,z],f,p.dx,`${label} · رأسي · ${face}`));
   for(const y of positions(t.y+cov,t.y+t.D-cov,mm(p.sy)))out.push(bar([x2,y,t.z+cov],[x2,y,.5-cov],f,p.dy,`${label} · أفقي · ${face}`));
  }
 }
 return out;
}
export function phase8Section(el,r,cad=false){
 const bs=phase8Boxes(el.mode,el.p).filter(b=>b.L>0),bars=phase8Bars(el.mode,el.p),xmax=Math.max(1,...bs.map(b=>b.x+b.L)),y0=Math.min(0,...bs.map(b=>b.y)),y1=Math.max(1,...bs.map(b=>b.y+b.D));
 if(cad)return phase8Cad(el,r,bs,bars,xmax,y0,y1);
 const scale=Math.min(700/xmax,210/(y1-y0)),X=x=>75+x*scale,Y=y=>195+(y1-y0)*scale/2-(y-y0)*scale;
 const rect=bs.map(b=>`<rect x="${X(b.x)}" y="${Y(b.y+b.D)}" width="${b.L*scale}" height="${b.D*scale}" class="outline" fill="${b.type==='support'?'#cbd5e1':'#eef3f8'}" stroke="#243b53" stroke-width="1.4"/>`).join('');
 const key=bar=>[bar.a.slice(0,2),bar.b.slice(0,2),bar.face].join(),dedup=[...new Map(bars.map(b=>[key(b),b])).values()];
 const path=dedup.map(o=>{const a=X(o.a[0]),b=X(o.b[0]),c=Y(o.a[1]),d=Y(o.b[1]),color=o.face?'#9e1c2f':'#1d4ed8';return Math.hypot(a-b,c-d)<.01?`<circle class="bars" cx="${a}" cy="${c}" r="1.8" fill="${color}"/>`:`<path class="bars" d="M${a} ${c}L${b} ${d}" stroke="${color}" stroke-width="2"/>`;}).join('');
 const ticks=(r?.x??[]).map((x,i)=>`<path class="dim" d="M${X(x)-5} ${Y(0)+12}h10l-5 -7z" fill="#243b53"/><text x="${X(x)}" y="${Y(0)+30}" text-anchor="middle">R${i+1}</text>`).join('');
 const dim=(x,a,b,text)=>`<path class="dim" d="M${x-4} ${Y(a)}h8m-4 0V${Y(b)}m-4 0h8" fill="none" stroke="#334e68"/><text x="${x-9}" y="${(Y(a)+Y(b))/2+5}" text-anchor="end">${text}</text>`;
 const dims=el.mode==='wall'?dim(Math.min(775,X(el.p.toe+mm(el.p.stem))+140),mm(el.p.h),y1,`H = ${num(el.p.H)} m`)+dim(61,0,mm(el.p.h),`${el.p.h}`):el.mode==='combined'?dim(61,0,mm(el.p.h),`${el.p.h}`):'';
 const cuts=(r?.cuts??[]).map(c=>{const y=Y(c.face==='top'?mm(el.p.h)-mm(el.p.cover):mm(el.p.cover));return `<path class="dim" d="M${X(c.x)} ${y-8}v16" stroke="#c4760f" stroke-width="2" stroke-dasharray="3 2"/>`;}).join('');
 const titleName=String(el.name??'').length>26?String(el.name).slice(0,25)+'…':String(el.name??'');
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 850 420" width="850" height="420" role="img" aria-label="Preliminary section"><rect class="paper" width="850" height="420" fill="#ffffff"/><g font-family="Arial,sans-serif" font-size="16" fill="#102033"><text x="75" y="40" font-size="22" font-weight="bold">${H(titleName)} · ${el.mode==='wall'?'Wall cross-section':'Longitudinal section'}</text><text x="75" y="64" font-size="13" fill="#475b70">PRELIMINARY · NOT FOR CONSTRUCTION</text>${rect}${path}${ticks}${cuts}${dims}<path class="dim" d="M75 350v-10m0 5H${X(xmax)}m0 -5v10" fill="none" stroke="#334e68"/><text x="${X(xmax/2)}" y="370" text-anchor="middle">L = ${num(xmax,3)} m</text><text x="75" y="401" font-size="13" fill="#475b70">Top / rear: crimson · Bottom / front: cobalt${r?.cuts?.length?' · Dashed: theoretical only':''}</text>${el.incomplete?'<text x="75" y="86" fill="#9e1c2f">LINKED LOADS INCOMPLETE</text>':''}</g></svg>`;
}

function phase8Cad(el,r,bs,bars,xmax,y0,y1){
 const items=[],line=(layer,a,b)=>items.push({type:'LINE',layer,a,b}),dot=(layer,a,r)=>items.push({type:'CIRCLE',layer,a,r}),label=(a,text)=>items.push({type:'TEXT',layer:'TEXT',a,height:18,text}),rect=(layer,x,y,w,h)=>{
  if(w<=0||h<=0)return;const vs=[[x,y],[x+w,y],[x+w,y+h],[x,y+h]];vs.forEach((a,i)=>line(layer,a,vs[(i+1)%4]));
 },p=el.p,m=el.mode,pt=a=>a.slice(0,2).map(i=>i*1000);
 bs.forEach(t=>rect('CONCRETE',t.x*1000,t.y*1000,t.L*1000,t.D*1000));
 for(const b of new Map(bars.map(b=>[[...b.a.slice(0,2),...b.b.slice(0,2),b.dia].join(),b])).values()){
  const a=pt(b.a),z=pt(b.b);a[0]===z[0]&&a[1]===z[1]?dot('REBAR',a,b.dia/2):line('REBAR',a,z);
 }
 label([0,y1*1000+35],m==='wall'?'Wall cross-section':'Longitudinal section');
 const d=-110+y0*1000,w=xmax*1000;line('DIMS',[0,d],[w,d]);for(const v of [0,w])line('DIMS',[v,d-20],[v,d+20]);label([w/2,d-35],`L = ${w.toFixed(1)} mm`);
 if(m==='wall'||m==='combined'){line('DIMS',[-60,0],[-60,p.h]);label([-160,p.h/2],`h = ${p.h} mm`);}
 for(const [i,x] of (r?.x??[]).entries()){line('DIMS',[x*1000,0],[x*1000,-35]);label([x*1000,-65],`R${i+1}`);}
 for(const c of (r?.cuts??[])){const x=c.x*1000,y=c.face==='top'?p.h-p.cover:p.cover;line('DIMS',[x,y-25],[x,y+25]);}
 if(m==='continuous'&&bs.length){
  const c=p.cover+p.linkDia/2,L=bs[0].L*1000,fit=L-2*c,n=Math.max(1,Math.ceil(fit/p.sv));if(fit>0&&p.h>2*c)for(let i=0;i<=n;i++){const x=c+fit*i/n;line('STIRRUPS',[x,c],[x,p.h-c]);}
  const long={w,h:(y1-y0)*1000,items:[...items]};items.length=0;
  rect('CONCRETE',0,0,p.b,p.h);rect('STIRRUPS',c,c,p.b-2*c,p.h-2*c);
  for(const top of [false,true]){const lay=beamLayout(p,top),dia=top?p.dTop:p.dBot;if(!lay.fits)continue;lay.rowXs.forEach((xs,i)=>{const y=p.cover+p.linkDia+dia/2+i*(dia+lay.vGap);xs.forEach(x=>dot('REBAR',[x,top?p.h-y:y],dia/2));});}
  line('DIMS',[0,-60],[p.b,-60]);label([p.b/4,-90],`b = ${p.b} mm`);label([0,p.h+30],'Beam cross-section');return [long,{w:p.b,h:p.h,items}];
 }
 return [{w,h:(y1-y0)*1000,items}];
}
