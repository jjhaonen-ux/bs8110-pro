import {Capacitor,registerPlugin} from '@capacitor/core';
import {App} from '@capacitor/app';
import {Filesystem,Directory} from '@capacitor/filesystem';
import {Share} from '@capacitor/share';
import {toast,topOpenDialog} from './ux.js';
const $=s=>document.querySelector(s);
const NativeFiles=registerPlugin('NativeFiles');
export const isNative=()=>Capacitor.isNativePlatform();
export {toast};
const shown=s=>{const e=$(s);return !!e&&e.getClientRects().length>0;};

/** Decode a canvas data: URL in place; fetch() on it is refused by the page's connect-src 'none'. */
export function dataBlob(url){
 const comma=url.indexOf(','),type=url.slice(5,url.indexOf(';')),bytes=atob(url.slice(comma+1));
 return new Blob([Uint8Array.from(bytes,c=>c.charCodeAt(0))],{type});
}
const base64=blob=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(',')[1]??'');r.onerror=()=>no(r.error);r.readAsDataURL(blob);});
function chooser(name){
 return new Promise(done=>{
  const d=document.createElement('dialog');d.id='exportDialog';
  d.innerHTML='<section><h2>تصدير الملف</h2><p dir="ltr"></p><button data-v="save">حفظ على الجهاز</button><button data-v="share">مشاركة</button><button data-v="">إلغاء</button></section>';
  d.querySelector('p').textContent=name;
  d.onclick=e=>{const b=e.target.closest('button');if(b){d.returnValue=b.dataset.v;d.close(b.dataset.v);}};
  d.onclose=()=>{d.remove();done(d.returnValue);};
  document.body.append(d);d.showModal();
 });
}
/** Browser: normal download. Android: save through the system file picker, or share. */
export async function saveFile(blob,name){
 if(window.desktop?.saveFile)return window.desktop.saveFile(blob,name);
 if(!isNative()){const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),30000);return;}
 const safe=name.replace(/[\\/:*?"<>|\u0000-\u001f]/g,'_');
 try{
  const how=await chooser(safe);if(!how)return;
  const {uri}=await Filesystem.writeFile({path:'exports/'+safe,data:await base64(blob),directory:Directory.Cache,recursive:true});
  if(how==='share')await Share.share({title:safe,files:[uri]});
  else{const r=await NativeFiles.save({uri,name:safe,mime:blob.type.split(';')[0]||'application/octet-stream'});toast(r.saved?'حُفظ الملف':'لم يُحفظ الملف');}
 }catch(e){if(!/cancel/i.test(e?.message??''))toast('تعذّر تصدير الملف');}
}
export async function printDocument(name='BS8110 Pro'){
 if(!isNative())return window.print();
 try{await NativeFiles.print({name});}catch{toast('تعذّر فتح خدمة الطباعة في هذا الجهاز');}
}

let lastBack=0;
/** One press closes or leaves exactly one layer. */
export function handleBack(){
 const d=topOpenDialog();if(d){d.close('');document.dispatchEvent(new CustomEvent('navsync'));return 'dialog';}
 for(const s of ['#labSheet','#sheet'])if(shown(s)){$(s).hidden=true;return 'sheet';}
 if(Date.now()-lastBack<2000){App.exitApp();return 'exit';}
 lastBack=Date.now();toast('اضغط رجوع مرة أخرى للخروج');return 'confirm-exit';
}
export function initNative(){
 if(!isNative())return;
 document.documentElement.classList.add('native');
 App.addListener('backButton',handleBack);
 // Some Android file managers label .json as a generic file, which the picker would grey out.
 $('#importFile')?.removeAttribute('accept');
 const where=$('#projectDialog header p');if(where)where.textContent='ملفات العناصر محفوظة داخل التطبيق.';
 const hint=$('#memoDialog .memoBar small');if(hint)hint.textContent='من شاشة الطباعة اختر «حفظ بتنسيق PDF»';
}
