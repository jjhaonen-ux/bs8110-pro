import {safe as h} from './escape.js';
const key='bs8110.brand.v1';
export const brandFields={engineer:80,office:80,classification:40,phone:32};
const isLogo=x=>typeof x==='string'&&x.length<=250000&&/^data:image\/(?:webp|png);base64,[a-z0-9+/]+=*$/i.test(x);
const clean=(o={})=>({...Object.fromEntries(Object.entries(brandFields).map(([k,n])=>[k,String(o?.[k]??'').trim().slice(0,n)])),logo:isLogo(o?.logo)?o.logo:''});
export function readBrand(){try{return clean(JSON.parse(localStorage.getItem(key)||'{}'));}catch{return clean();}}
export function saveBrand(o){localStorage.setItem(key,JSON.stringify(clean(o)));}
export function localDate(){const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');}
export function brandHeader(p=readBrand()){
 const name=[p.office,p.engineer].filter(Boolean);
 if(!name.length&&!p.logo)return '';
 return `<div class="brandHead">${p.logo?`<img src="${p.logo}" alt="شعار المكتب">`:''}<div>${name.map((x,i)=>`<${i?'span':'strong'} dir="auto">${h(x)}</${i?'span':'strong'}>`).join('')}</div></div>`;
}
export function brandFooter(p=readBrand()){
 const details=[p.office,p.engineer,p.classification?'تصنيف '+p.classification:'',p.phone].filter(Boolean);
 return details.length?`<span class="brandFooter">${details.map(x=>`<bdi dir="auto">${h(x)}</bdi>`).join(' · ')}</span>`:'';
}
export async function rasterLogo(file){
 if(!/\.(?:png|jpe?g|svg)$/i.test(file.name)||file.size>5e6)throw Error('اختر PNG أو JPG أو SVG بحجم لا يتجاوز 5 MB.');
 const type=/\.svg$/i.test(file.name)?'image/svg+xml':/\.png$/i.test(file.name)?'image/png':'image/jpeg';
 const uri=URL.createObjectURL(new Blob([file],{type}));
 try{
  // SVG is decoded only as an inert image. Only re-encoded pixels are ever saved or printed.
  const img=new Image();img.src=uri;await img.decode();
  if(!img.naturalWidth||!img.naturalHeight||img.naturalWidth*img.naturalHeight>25e6)throw Error();
  const canvas=document.createElement('canvas');
  for(const edge of [360,240,160]){
   const k=Math.min(1,edge/Math.max(img.naturalWidth,img.naturalHeight));canvas.width=Math.max(1,Math.round(img.naturalWidth*k));canvas.height=Math.max(1,Math.round(img.naturalHeight*k));
   canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);const png=canvas.toDataURL('image/webp',.84);if(isLogo(png))return png;
  }
  throw Error();
 }catch{throw Error('تعذّر قراءة الشعار أو ضغطه. جرّب صورة أصغر.');}finally{URL.revokeObjectURL(uri);}
}
