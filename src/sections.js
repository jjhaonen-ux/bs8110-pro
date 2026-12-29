import {checkBeam,spacingChecks} from './detailing.js';
import {phase8Model,phase8Runners} from './phase8Spec.js';
import {phase8Section} from './phase8Viz.js';
import {checkBeamExtended,ribbedSlab,solidSlabExt,flatSlabExt,columnExt,wallExt} from './phase13.js';
import {scaleLinear} from 'd3-scale';
import * as E from './bs8110Engine.js';
import {safe as h} from './escape.js';
import {barCount,preliminary} from './takeoff.js';
const code={beam:'RC Beam',slab:'Solid Slab',ribbed:'Ribbed Slab',flat:'Flat Slab',stairs:'Stair Flight',column:'RC Column',pad:'Pad Foundation'};
const fx=x=>Number(x.toFixed(2));
export const analysisFor=(mode,p)=>{
 if(mode==='wall')return wallExt(p,phase8Runners.wall);
 if(mode==='column')return columnExt(p);
 return phase8Model(mode,p)??({beam:p=>checkBeam(p,q=>checkBeamExtended(q,E.checkDesign)),slab:solidSlabExt,ribbed:ribbedSlab,flat:flatSlabExt,stairs:E.stairs,pad:E.padFoundation})[mode]?.(p);
};
export function exportFlags(el){
 if(el.incomplete)return ['مسار الأحمال غير مكتمل: '+el.incomplete+' لم تُجرَ فحوص الأحمال لهذا العنصر.'];
 const r=analysisFor(el.mode,el.p),notes=[...(el.warnings??[])];
 for(const t of spacingChecks(el.mode,el.p))if(!t.fit||t.crack===false)notes.push(`${t.ref}: ${t.label} — راجع التباعد.`);
 if(r?.fails?.length)notes.push(...r.fails.map(x=>`${x.clause}: ${x.msg}`));
 if(r?.warnings?.length)notes.push(...r.warnings);
 for(const x of r?.rows??[])if(x.ok===false)notes.push(`${x.clause}: ${x.name} (${x.value} / ${x.limit})`);
 return [...new Set(notes)];
}
const style='text{font-family:Arial,Tahoma,sans-serif;fill:#102033} .outline{fill:#eef3f8;stroke:#243b53;stroke-width:1.7}.block{fill:#f1ebe2;stroke:#8a7d6d;stroke-width:1.2;stroke-dasharray:4 2}.axis{fill:none;stroke:#475b70;stroke-width:1}.dim{fill:none;stroke:#334e68;stroke-width:1.15}.bars{fill:#1d4ed8;stroke:#1d4ed8;stroke-width:1}.second{fill:#9e1c2f;stroke:#9e1c2f;stroke-width:1}.tie{fill:none;stroke:#c4760f;stroke-width:1.6}.paper{fill:#ffffff;stroke:#c9d4e0}.note{fill:#475b70}.warn{fill:#9e1c2f}';
function text(x,y,t,attrs=''){return `<text x="${fx(x)}" y="${fx(y)}" ${attrs}>${h(t)}</text>`;}
const rect=(x,y,w,z,c)=>`<rect x="${fx(x)}" y="${fx(y)}" width="${fx(Math.max(0,w))}" height="${fx(Math.max(0,z))}" class="${c}"/>`;
const ln=(x,y,a,b,c='dim')=>`<path d="M${fx(x)} ${fx(y)}L${fx(a)} ${fx(b)}" class="${c}"/>`;
function horiz(x1,x2,y,label){return ln(x1,y-12,x1,y+6)+ln(x2,y-12,x2,y+6)+ln(x1,y,x2,y)+ln(x1-3,y+3,x1+3,y-3)+ln(x2-3,y+3,x2+3,y-3)+text((x1+x2)/2,y+17,label,'text-anchor="middle" font-size="12"');}
function vert(x,y1,y2,label){return ln(x-5,y1,x+9,y1)+ln(x-5,y2,x+9,y2)+ln(x,y1,x,y2)+ln(x-3,y1+3,x+3,y1-3)+ln(x-3,y2+3,x+3,y2-3)+text(x-8,(y1+y2)/2+4,label,'text-anchor="end" font-size="11"');}
const entityLayer=c=>c==='tie'?'STIRRUPS':c==='outline'?'CONCRETE':c==='bars'||c==='second'?'REBAR':'DIMS';
function panel(title,w,d,draw,labels,out){
 if(out){
  const items=[],line=(a,b,c,d,k)=>{items.push({type:'LINE',layer:entityLayer(k),a:[a,-b],b:[c,-d]});return '';};
  const poly=(p,k)=>{for(let i=0;i<p.length;i++)line(...p[i],...p[(i+1)%p.length],k);return '';};
  const q=(x,y,w,d,k)=>w>0&&d>0?poly([[x,y],[x+w,y],[x+w,y+d],[x,y+d]],k):'';
  const dot=(x,y,d,k)=>{items.push({type:'CIRCLE',layer:entityLayer(k),a:[x,-y],r:d/2});return '';};
  const label=(x,y,t)=>items.push({type:'TEXT',layer:'TEXT',a:[x,y],height:18,text:t});
  draw({q,line,dot,poly,cad:true});
  line(0,d+70,w,d+70);line(0,d+50,0,d+90);line(w,d+50,w,d+90);line(-65,0,-65,d);line(-85,0,-45,0);line(-85,d,-45,d);
  label(0,35,title);label(w*.45,-d-100,labels[0]);label(-160,-d*.5,labels[1]);
  out.push({w,h:d,items});return '';
 }
 const k=Math.min(485/w,143/d),X=scaleLinear([0,w],[142+(485-w*k)/2,142+(485+w*k)/2]),Y=scaleLinear([0,d],[81+(143-d*k)/2,81+(143+d*k)/2]);
 const q=(x,y,w,d,c)=>rect(X(x),Y(y),w*k,d*k,c),line=(a,b,c,d,k)=>ln(X(a),Y(b),X(c),Y(d),k),dot=(x,y,d,c)=>`<circle cx="${fx(X(x))}" cy="${fx(Y(y))}" r="${fx(Math.max(d*k/2,.85))}" class="${c}"/>`;
 let box=rect(1,0,846,280,'paper')+text(20,27,title,'font-size="17" font-weight="700"')+text(828,26,'mm · true proportions','text-anchor="end" font-size="12" class="note"');
 box+=horiz(X(0),X(w),251,labels[0])+vert(134,Y(0),Y(d),labels[1]);
 box+=draw({X,Y,q,line,dot,k,poly:(points,c)=>`<polygon points="${points.map(([x,y])=>`${fx(X(x))},${fx(Y(y))}`).join(' ')}" class="${c}"/>`});
 const max=110/k,unit=10**Math.floor(Math.log10(max)),length=[5,2,1].map(n=>n*unit).find(n=>n<=max);const sc=length*k;
 box+=ln(690,58,690+sc,58)+ln(690,54,690,62)+ln(690+sc,54,690+sc,62)+text(690,50,`${fx(length)} mm`,'font-size="11"');
 return box;
}
const arr=(a,b,n)=>Array.from({length:n},(_,i)=>n===1?(a+b)/2:a+(b-a)*i/(n-1));
const call=(ctx,a,b,y,label,cls='axis')=>{if(ctx.cad)return '';const x=ctx.X(a),z=ctx.Y(b);return ln(x,z,650,y,cls)+ln(650,y,676,y,cls)+`<circle cx="${fx(x)}" cy="${fx(z)}" r="2.2" fill="#35606f"/>`+text(682,y+4,label,'font-size="13"');};
const dlabel=(s,n)=>`${s} = ${fx(n)} mm`;
function beam(p,out){
 const r=checkBeam(p,q=>checkBeamExtended(q,E.checkDesign)),L=p.L*1000;
 const fl=(p.shape==='T'||p.shape==='L')&&p.hf>0&&p.bfActual>p.b;
 const bf=fl?p.bfActual:p.b, xOff=p.shape==='T'&&fl?(bf-p.b)/2:0;
 return [panel(`A–A / ${fl?p.shape+'-':''}beam cross-section`,bf,p.h,c=>{
  let z='';
  if(fl){
   const pts=p.shape==='T'
    ?[[0,0],[bf,0],[bf,p.hf],[xOff+p.b,p.hf],[xOff+p.b,p.h],[xOff,p.h],[xOff,p.hf],[0,p.hf]]
    :[[0,0],[bf,0],[bf,p.hf],[p.b,p.hf],[p.b,p.h],[0,p.h]];
   z+=c.poly(pts,'outline');
  }else z+=c.q(0,0,p.b,p.h,'outline');
  z+=c.q(xOff+p.cover+p.linkDia/2,p.cover+p.linkDia/2,p.b-2*p.cover-p.linkDia,p.h-2*p.cover-p.linkDia,'tie');
  for(const [tag,dia,n,klass] of [['top',p.dTop,p.nTop,'second'],['bottom',p.dBot,p.nBot,'bars']]){
   const b=r.layouts[tag],cy=p.cover+p.linkDia+dia/2;
   b.rowXs.forEach((xs,i)=>xs.forEach(x=>z+=c.dot(xOff+x,tag==='top'?cy+i*(dia+b.vGap):p.h-cy-i*(dia+b.vGap),dia,klass)));
   z+=call(c,xOff+p.b-p.cover-p.linkDia,tag==='top'?cy:p.h-cy,tag==='top'?96:196,`${n}${p.fy===250?'R':'T'}${dia} ${tag}`,klass==='second'?'second':'axis');
  }
  if(p.legs===4)for(const x of [1,2].map(i=>xOff+p.cover+p.linkDia/2+i*(p.b-2*p.cover-p.linkDia)/3))z+=c.line(x,p.cover,x,p.h-p.cover,'tie');
  return z+call(c,xOff+p.b-p.cover,p.h/2,146,`${p.fyv===250?'R':'T'}${p.linkDia} @ ${p.sv} / ${p.legs} legs`,'tie')+text(682,225,fl?`hf=${p.hf} · bw=${p.b} · Cover ${p.cover}`:`Cover ${p.cover} mm`,'font-size="11.5"');
 },[dlabel(fl?'bf':'b',bf),dlabel('h',p.h)],out),panel('B–B / beam longitudinal',L,p.h,c=>{
  let z=c.q(0,0,L,p.h,'outline');const c1=p.cover+p.linkDia/2,barL=L-p.cover;
  for(const x of arr(c1,L-c1,barCount(L,p.cover,p.linkDia,p.sv)).filter((_,i,a)=>c.cad||a.length<=200||i%Math.ceil(a.length/200)===0))z+=c.line(x,c1,x,p.h-c1,'tie');
  for(const [tag,dia,cls] of [['top',p.dTop,'second'],['bottom',p.dBot,'bars']])r.layouts[tag].rows.forEach((_,i)=>{const a=p.cover+p.linkDia+dia/2+i*(dia+r.layouts[tag].vGap),y=tag==='top'?a:p.h-a;z+=c.line(p.cover,y,barL,y,cls);});
  return z+call(c,L*.75,p.cover,92,`${p.nTop} × Ø${p.dTop} top`)+call(c,L*.84,p.h/2,149,`Links @ ${p.sv} mm`,'tie')+call(c,L*.75,p.h-p.cover,202,`${p.nBot} × Ø${p.dBot} bottom`);
 },[dlabel('L',L),dlabel('h',p.h)],out)];
}
function ribbed(p,out){
 const rr=ribbedSlab(p),sc=rr.sc,hT=rr.hTotal,W=2*sc+p.bw,L=p.L*1000,link=p.linkDia||8;
 const isCont=p.support==='contEnd'||p.support==='contInt',nTop=isCont&&p.nTop>0?p.nTop:0,dTop=p.dTop||p.dBot;
 const titleA=p.twoWay?'A–A / waffle slab cross-section (2 bays)':'A–A / ribbed slab cross-section (2 bays)';
 return [panel(titleA,W,hT,c=>{
  let z=c.q(0,0,W,p.hf,'outline');
  for(let i=0;i<3;i++){
   const rx=i*sc;
   z+=c.q(rx,p.hf,p.bw,p.hr,'outline');
   z+=c.q(rx+p.cover+link/2,p.cover+link/2,p.bw-2*p.cover-link,hT-2*p.cover-link,'tie');
   const xs=rr.layout.rowXs;xs.forEach((row,ri)=>row.forEach(bx=>z+=c.dot(rx+bx,hT-p.cover-link-p.dBot/2-ri*(p.dBot+rr.layout.vGap),p.dBot,'bars')));
   if(nTop>0){for(let ti=0;ti<nTop;ti++){const tx=nTop===1?rx+p.bw/2:rx+p.cover+link+dTop/2+ti*(p.bw-2*(p.cover+link)-dTop)/(nTop-1);z+=c.dot(tx,p.cover+link+dTop/2,dTop,'second');}}
   if(i<2&&rr.isPerm)z+=c.q(rx+p.bw,p.hf,p.clearDist,p.hr,'block');
  }
  const meshY=Math.max(12,p.hf/2);
  z+=c.line(15,meshY,W-15,meshY,'second');
  for(let x=40;x<W-20;x+=Math.max(60,p.meshSp||200))z+=c.dot(x,meshY,p.meshDia||6,'second');
  return z+call(c,W-p.bw/2,meshY,92,`Mesh Ø${p.meshDia||6} @ ${p.meshSp||200}`)+call(c,sc+p.bw/2,hT-p.cover-link,160,`${p.nBot}T${p.dBot} / rib`)+text(682,202,`sc = ${sc} · hf = ${p.hf}`,'font-size="12"')+text(682,223,`bw = ${p.bw} · hr = ${p.hr}`,'font-size="12"');
 },[dlabel('2sc+bw',W),dlabel('h',hT)],out),panel('B–B / rib longitudinal',L,hT,c=>{
  let z=c.q(0,0,L,hT,'outline')+c.line(0,p.hf,L,p.hf,'axis')+c.line(p.cover,hT-p.cover-link-p.dBot/2,L-p.cover,hT-p.cover-link-p.dBot/2,'bars');
  if(nTop>0)z+=c.line(p.cover,p.cover+link+dTop/2,L*.35,p.cover+link+dTop/2,'second')+c.line(L*.65,p.cover+link+dTop/2,L-p.cover,p.cover+link+dTop/2,'second');
  const meshY=Math.max(12,p.hf/2);z+=c.line(p.cover,meshY,L-p.cover,meshY,'second');
  if((!p.twoWay&&p.nBot>=2)||rr.needsShearSteel||rr.fire?.checked)for(const x of arr(p.cover,L-p.cover,barCount(L,p.cover,link,p.sv||200)).filter((_,i,a)=>c.cad||a.length<=160||i%Math.ceil(a.length/160)===0))z+=c.line(x,p.cover,x,hT-p.cover,'tie');
  return z+call(c,L*.75,meshY,94,`Topping mesh Ø${p.meshDia||6}`)+call(c,L*.75,hT-p.cover,196,`${p.nBot}T${p.dBot} bottom`);
 },[dlabel('L',L),dlabel('h',hT)],out)];
}
function column(p,out){
 const L=p.lo*1000;
 const d=p.cover+p.link/2,main=`${p.n}${p.fy===250?'R':'T'}${p.dia}`;
 return [panel('A–A / column cross-section',p.b,p.h,c=>c.q(0,0,p.b,p.h,'outline')+c.q(d,d,p.b-2*d,p.h-2*d,'tie')+E.columnBarPositions(p).map(([x,z])=>c.dot(x+p.b/2,z+p.h/2,p.dia,'bars')).join('')+call(c,p.b-p.cover-p.link-p.dia/2,p.cover+p.link+p.dia/2,100,`${main} vertical`)+call(c,p.b-d,p.h/2,151,`Ø${p.link} ties`,'tie')+text(682,225,`Cover ${p.cover} mm`,'font-size="12"'),[dlabel('b',p.b),dlabel('h',p.h)],out),panel('B–B / column elevation (rotated)',L,p.h,c=>{
  let z=c.q(0,0,L,p.h,'outline');for(const x of arr(d,L-d,barCount(L,p.cover,p.link,p.sp)).filter((_,i,a)=>c.cad||a.length<=200||i%Math.ceil(a.length/200)===0))z+=c.line(x,d,x,p.h-d,'tie');
  const y=[...new Set(E.columnBarPositions(p).map(([,z])=>z+p.h/2))];for(const a of y)z+=c.line(p.cover,a,L-p.cover,a,'bars');
  return z+call(c,L*.77,y[0],93,`${main} vertical`)+call(c,L*.78,p.h/2,175,`Ø${p.link} @ ${p.sp} mm`,'tie');
 },[dlabel('lo',L),dlabel('h',p.h)],out)];
}
function plate(mode,p,out){
 const pad=mode==='pad',st=mode==='stairs',f=mode==='flat',X=pad?p.L*1000:st?E.stairActions(p).L*1000:p.lx*1000,Y=pad?p.B*1000:st?1000:p.ly*1000;
 const bars=(c,w,dep,way,top)=>{
  const dia=way?p.dx:p.dy,other=way?p.dy:p.dx,sp=way?p.sx:p.sy,off=p.cover+dia/2+(way?0:other), lineOff=p.cover+other/2+(way?dia:0),y=top?off:dep-off,z=top?lineOff:dep-lineOff;
  return c.line(p.cover,z,w-p.cover,z,top?'second':'bars')+arr(p.cover+dia/2,w-p.cover-dia/2,barCount(w,p.cover,dia,sp)).filter((_,i,a)=>c.cad||a.length<120||i%Math.ceil(a.length/120)===0).map(x=>c.dot(x,y,dia,top?'second':'bars')).join('');
 };
 const basic=(way)=>{const w=way?Y:X,up=pad?p.h*.4:0,dep=p.h+up;return panel(way?'A–A / cross-section Y':'B–B / longitudinal X',w,dep,c=>{
  let z=c.q(0,up,w,p.h,'outline')+bars({line:(a,b,d,e,k)=>c.line(a,b+up,d,e+up,k),dot:(a,b,d,k)=>c.dot(a,b+up,d,k)},w,p.h,way,false);
  if(!pad&&!st)z+=bars(c,w,p.h,way,true);
  if(pad||f){const cw=way?p.cy:p.cx;if(pad)z+=c.q((w-cw)/2,0,cw,up,'outline');else z+=c.line((w-cw)/2,p.h,(w+cw)/2,p.h,'axis');}
  z+=call(c,w*.82,up+p.h-p.cover,185,`Ø${p.dx} @ ${p.sx} X`)+call(c,w*.66,up+p.h-p.cover-p.dx,124,`Ø${p.dy} @ ${p.sy} Y`)+text(682,225,`Cover ${p.cover} mm`,'font-size="12"');
  return z;
 },[dlabel(way?'Y':'X',w),dlabel(pad?'h + cut':'h',dep)],out);};
 if(!st)return [basic(true),basic(false)];
 const a=p.land*1000,H=p.R*p.steps,pitch=Math.hypot(p.R,p.G), t=p.h*pitch/p.G, d=H+t;
 return [basic(true),panel('B–B / stepped flight and landings',X,d,c=>{
  const top=[[0,H],[a,H]];for(let i=0;i<p.steps;i++){top.push([a+i*p.G,H-(i+1)*p.R],[a+(i+1)*p.G,H-(i+1)*p.R]);}top.push([X,0]);
  const end=a+p.steps*p.G,points=[...top,[X,p.h],[end,p.h],[end,t],[a,H+t],[a,H+p.h],[0,H+p.h]];
  const poly=c.poly(points,'outline');
  const slope=c.line(a,H+t-p.cover,end,t-p.cover,'bars');
  return poly+slope+c.line(p.cover,H+p.h-p.cover,a,H+p.h-p.cover,'bars')+c.line(end,p.h-p.cover,X-p.cover,p.h-p.cover,'bars')+call(c,end*.80,(end-end*.80)*p.R/p.G+t-p.cover,146,`Main Ø${p.dx} @ ${p.sx}`)+text(682,200,`R ${p.R} / G ${p.G}`,'font-size="12"')+text(682,223,`Waist ${p.h} mm`,'font-size="12"');
 },[dlabel('L',X),dlabel('overall',d)],out)];
}
function wrap(t,n){const out=[];let row='';for(const w of String(t).split(/\s+/)){if(row&&row.length+w.length>n){out.push(row);row=w;}else row+=(row?' ':'')+w;}if(row)out.push(row);return out;}
export function sectionSVG(el){
 if(phase8Runners[el.mode])return phase8Section(el,el.incomplete?null:phase8Model(el.mode,el.p));
 if(!code[el.mode])return '';
 const flags=exportFlags(el),notes=[preliminary,'التفاصيل المبينة تمثل هندسة النموذج. لا تحدد وصلات أو أطوال تثبيت معتمدة.','التباعد بعد @ هو أقصى تباعد مُدخل، وتوزع القضبان بالتساوي.',...(el.mode==='pad'?['أبعاد القاعدة حسب النموذج؛ الجزء الظاهر من العمود رمزي ولا يمثل ارتفاعه.']:[]),...flags].flatMap(s=>wrap(s,108));
 const height=655+notes.length*18,p=el.p;
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 850 ${height}" width="850" height="${height}" role="img" aria-label="Concrete cross and longitudinal sections"><style>${style}</style><rect fill="#fbfdfb" width="850" height="${height}"/><text x="22" y="29" font-size="20" font-weight="700">${h(code[el.mode])}</text>${text(828,29,el.name,'direction="rtl" text-anchor="start" font-size="18" font-weight="700"')}${text(22,47,'BS8110 PRO / RC DETAILS    •    PRELIMINARY / NOT FOR CONSTRUCTION','font-size="11" class="warn"')}${(el.mode==='beam'?beam(p):el.mode==='column'?column(p):el.mode==='ribbed'?ribbed(p):plate(el.mode,p)).map((s,i)=>`<g transform="translate(0,${55+i*286})">${s}</g>`).join('')}${notes.map((s,i)=>text(828,640+i*18,s,'direction="rtl" text-anchor="start" font-size="13" class="warn"')).join('')}</svg>`;
}

export function sectionGeometry(el){
 const {mode,p}=el,out=[];
 if(phase8Runners[mode])return phase8Section(el,el.incomplete?null:phase8Model(mode,p),true);
 if(!code[mode])return out;
 if(mode==='beam')beam(p,out);else if(mode==='column')column(p,out);else if(mode==='ribbed')ribbed(p,out);else plate(mode,p,out);
 return out;
}
