// BMD / SFD as static SVG. The same markup is printed in the report and shown on screen;
// only the on-screen stylesheet animates it, so paper output is always complete.
const n=(v,d=1)=>Number.isFinite(v)?v.toFixed(d):'—';
const signed=v=>(v<-0.05?'−':'')+n(Math.abs(v));
const f2=v=>v.toFixed(2);
export function plot(title,unit,L,f,marks,reverse=false){
 const N=160,xs=[...new Set([...Array.from({length:N+1},(_,i)=>L*i/N),...marks])].sort((a,b)=>a-b),vals=xs.map(f);
 let peak=0;vals.forEach((v,i)=>{if(Math.abs(v)>Math.abs(vals[peak])+1e-9)peak=i;});
 const max=Math.max(.01,Math.abs(vals[peak])),sym=title.startsWith('BMD')?'M':'V';
 const X=x=>66+382*x/L,Y=v=>92+(reverse?1:-1)*48*v/max,line=xs.map((x,i)=>`${f2(X(x))},${f2(Y(vals[i]))}`).join(' ');
 const ink=reverse?'#1d4ed8':'#0f766e',fill=reverse?'#dbeafe':'#ccfbf1';
 const text=(x,y,s,a='middle',c='')=>`<text x="${f2(x)}" y="${f2(y)}" text-anchor="${a}"${c}>${s}</text>`;
 // Gridlines at the extreme value either side of zero, with the value written once on the left axis.
 const grid=[1,.5,-.5,-1].map(k=>`<path d="M66 ${f2(Y(k*max))}H448" stroke="#cfd9e3" stroke-width="1"/>`).join('')+
  [1,0,-1].map(k=>text(60,Y(k*max)+4,signed(k*max),'end',' class="tick"')).join('');
 const ticks=[0,.25,.5,.75,1].map(t=>`<path d="M${f2(X(t*L))} 146v5" stroke="#4d647a"/>`+text(X(t*L),164,n(t*L,2),'middle',' class="tick"')).join('');
 const dots=[...new Set([...marks,xs[peak]])].map(x=>{const v=f(x);if(Math.abs(v)<.05)return '';const isPeak=Math.abs(x-xs[peak])<1e-9;
  return (isPeak?`<circle class="ptHalo" cx="${f2(X(x))}" cy="${f2(Y(v))}" r="8" fill="${ink}" fill-opacity="0.18"/>`:'')+`<circle class="pt" cx="${f2(X(x))}" cy="${f2(Y(v))}" r="${isPeak?4.5:3}" fill="${isPeak?ink:'#1e3347'}"/>`;}).join('');
 // Other marked values sit beside their dot; the peak is stated in the caption so nothing collides with it.
 const labels=marks.map(x=>{const v=f(x);if(Math.abs(v)<.05||Math.abs(x-xs[peak])<1e-9||Math.abs(Math.abs(v)-max)<.05)return '';
  const left=x/L<.5,y=Y(v)+(Y(v)<92?-7:16);return text(X(x)+(left?7:-7),y,signed(v),left?'start':'end');}).join('');
 const head=`${sym}max = ${signed(vals[peak])} @ x = ${n(xs[peak],2)} m`;
 return `<figure class="memoPlot" dir="ltr"><figcaption><span>${title} <small>${unit}</small></span><strong>${head}</strong></figcaption><svg viewBox="0 0 480 186" role="img" aria-label="${title}. ${head}">${grid}<polygon class="area" points="66,92 ${line} 448,92" fill="${fill}"/><polyline class="curve" points="${line}" fill="none" stroke="${ink}" stroke-width="2.5" stroke-linejoin="round"/><path d="M66 36V146H448" fill="none" stroke="#4d647a" stroke-width="1"/><path d="M66 92H448" stroke="#1e3347" stroke-width="1.5"/>${ticks}${dots}${labels}${text(257,180,`x (m), L = ${n(L,2)}`,'middle',' class="tick"')}${text(66,22,reverse?'+ sagging drawn downward':'+ upward','start',' class="tick"')}</svg></figure>`;
}
