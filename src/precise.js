import {toast} from './ux.js';
export function precise(k,label,v,min,max,step,unit){
 const fine=['steps','nBot','nTop'].includes(k)?1:.01;
 return `<div class="precise" dir="ltr"><input type="range" data-number="${k}" min="${min}" max="${max}" step="${fine}" value="${v}" aria-label="${label}"><input type="number" inputmode="${fine===1?'numeric':'decimal'}" data-number="${k}" min="${min}" max="${max}" step="${fine===1?1:'any'}" value="${v}" aria-label="${label}, ${unit}"><small>${unit||'×'}</small></div>`;
}
export function bindPrecise(root,apply){
 root.addEventListener('input',e=>{const t=e.target;if(!t.dataset.number||t.type!=='range')return;apply(t.dataset.number,t.valueAsNumber,true);t.parentNode.querySelector('input[type=number]').value=t.value;});
 root.addEventListener('change',e=>{
  const t=e.target;if(t.type!=='number'||!t.dataset.number)return;
  const n=t.valueAsNumber,range=t.parentNode.querySelector('input[type=range]');
  if(!t.validity.valid||!Number.isFinite(n)){
   t.parentNode.classList.add('badVal');setTimeout(()=>t.parentNode.classList.remove('badVal'),1400);
   const u=t.parentNode.querySelector('small')?.textContent||'';
   toast(`أدخل قيمة بين ${t.min} و ${t.max}${u&&u!=='×'?' '+u:''}`,'bad');
   t.value=range.value;return;
  }
  apply(t.dataset.number,n,true);range.value=n;
 });
 root.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.type==='number'&&e.target.dataset.number)e.target.blur();});
}
