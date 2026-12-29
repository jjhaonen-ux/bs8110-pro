// One icon family: 24×24 grid, 1.7 stroke, round joins, currentColor. No mirrored directional glyphs, so RTL safe.
const I={
 beam:'M2 8h20v5H2zM5 13l-2 4h4zM19 13l2 4h-4zM7 3v3M12 3v3M17 3v3',
 slab:'M2 10l6-5h14l-6 5zM2 10v4h14l6-5V5M16 10v4',
 ribbed:'M2 7h20v3H2zM2 10v8h4v-8M10 10v8h4v-8M18 10v8h4v-8M6 12h4v6H6zM14 12h4v6h-4z',
 flat:'M2 7l5-3h15l-5 3zM2 7v2h15l5-3V4M10 9v11M14 9v11M7 20h10',
 stairs:'M3 20v-4h4v-4h5V8h5V4h4v4L9 20z',
 column:'M7 6h10M7 18h10M9 6v12M15 6v12M9 10h6M9 14h6M5 3h14v3H5zM4 18h16v3H4z',
 pad:'M9 3h6v10H9zM3 13h18v6H3zM2 22h20',
 bridge:'M2 17h20M2 17l5-9h10l5 9M7 8l5 9 5-9M7 8v9M17 8v9',
 continuous:'M2 7h20v4H2zM4 11l-2 5h4zM12 11l-2 5h4zM20 11l-2 5h4z',
 combined:'M2 13h20v6H2zM5 13V5h3v8M16 13V5h3v8',
 wall:'M4 16h16v4H4zM10 4h4v12h-4zM15 8h4m-4 4h5',
 inspect:'M6 5H4v16h16V5h-2M9 3h6l1 4H8zM7 13l2 2 3-4M14 13h3M7 18h10',flag:'M5 22V3m0 1c5-3 9 3 14 0v11c-5 3-9-3-14 0',edit:'M4 20l5-1 11-11-4-4L5 15zM13 7l4 4',
 ledger:'M5 3h14v18H5zM8 3v18M11 7h5M11 11h5M11 15h5',blocks:'M3 5h18v14H3zM3 12h18M9 5v7m6 0v7',finish:'M4 4h14v6H4zM18 7h3v7h-9v7',layers:'M3 9l9-5 9 5-9 5zM3 13l9 5 9-5M3 17l9 5 9-5',
 toolbox:'M3 8h18v12H3zM8 8V4h8v4M3 13h7m4 0h7M10 11h4v4h-4z',
 projects:'M3 6h6l2 2h10v11H3zM3 11h18',
 section:'M4 4h16v16H4zM7.5 7.5h9v9h-9zM10 10h.01M14 10h.01M10 14h.01M14 14h.01',
 pdf:'M6 3h8l5 5v13H6zM14 3v5h5M9 13h7M9 17h7',
 fold:'M4 4h16v16H4zM4 14h16M9 9l3-2 3 2',
 check:'M4 12l5 5L20 6',
 results:'M4 20V4M4 20h16M8 16v-5M12 16V8M16 16v-3',
 reset:'M5 9a8 8 0 1 1-1 5M5 4v5h5',
 close:'M6 6l12 12M18 6L6 18',
 save:'M12 3v12M7 10l5 5 5-5M4 20h16',
 csv:'M4 4h16v16H4zM4 9h16M4 14.5h16M10 9v11',
 path:'M5 4h5v4H5zM14 16h5v4h-5zM7.5 8v4h9v4',
 print:'M7 9V3h10v6M7 17H3V9h18v8h-4M7 14h10v7H7z',
 cube:'M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9',
 front:'M4 6h16v12H4zM4 14h16',
 top:'M4 4h16v16H4zM12 4v16M4 12h16',
 ghost:'M4 8h12v12H4zM8 4h12v12',
 upload:'M12 16V4M7 9l5-5 5 5M4 20h16',
 plus:'M12 5v14M5 12h14',minus:'M5 12h14',fit:'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
 load:'M3 9h18M6 9V3M12 9V3M18 9V3M3 13h18v5H3z',
 sun:'M12 3v2M12 19v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M3 12h2M19 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
 moon:'M20 14.5A8.5 8.5 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z',
 gear:'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.01a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z',
 camera:'M4 7h4l2-2h4l2 2h4v12H4zM12 10a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z',
 design:'M3 20l10-10M15 4l5 5-10 10H5v-5zM13 6l5 5',
 warn:'M12 3L2 20h20zM12 9v5M12 17h.01',
 chevron:'M6 9l6 6 6-6',
 expand:'M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7',
 preset:'M12 3l2.2 5.3L20 9l-4.2 3.8L17 19l-5-3-5 3 1.2-6.2L4 9l5.8-.7z',
 verify:'M12 3l8 3.5v5.5c0 4.8-3.4 8.2-8 9.5-4.6-1.3-8-4.7-8-9.5V6.5zM8.5 12l2.3 2.3 4.7-5',
 wand:'M15 4V2m0 14v-2M8 9h2m10 0h2m-4.2 2.8L19 13m-1.2-7.8L19 4M3 21l9-9m2.5-6.5l3 3',
 compare:'M3 4h7v16H3zM14 4h7v16h-7zM6 8h1m0 4h-1m11-4h1m0 4h-1',
 cut:'M6 6a3 3 0 1 0 0 .01M6 18a3 3 0 1 0 0 .01M8.6 7.4L20 18M8.6 16.6L20 6',
};
export const icon=(name,cls='')=>`<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="${I[name]}"/></svg>`;
const BUTTONS={showSupervision:'inspect',projectSupervision:'inspect',supReportOpen:'pdf',supCSV:'csv',supPrint:'print',openMaster:'ledger',showQuantCalc:'ledger',masterPDF:'pdf',masterCSV:'csv',masterPrint:'print',showToolbox:'toolbox',saveSectionDXF:'save',showProjects:'projects',showSection:'section',printElement:'pdf',headPdf:'pdf',fold:'fold',check:'check',labCheck:'check',results:'results',labResults:'results',reset:'reset',labReset:'reset',ghost:'ghost',labGhost:'ghost',labChartToggle:'results',
 exportProject:'save',importProject:'upload',printProject:'pdf',projectQuant:'csv',projectPath:'path',printMemo:'print',quantCSV:'save',saveSectionSVG:'save',saveSectionPNG:'save',sectionFit:'fit',bridgeRun:'load',bridgeReplay:'reset',bridgeReset:'bridge',show3d:'cube',close:'close',showSettings:'gear',openVerification:'verify',beamQuickDxf:'save',labQuickDxf:'save',beamQuickPng:'camera',labQuickPng:'camera',bridgeQuickPng:'camera',beamCamReset:'fit',labCamReset:'fit',bridgeCamReset:'fit',beamExpand2d:'expand',labExpand2d:'expand',beamAutoDesign:'wand',labAutoDesign:'wand',beamCompare:'compare',labCompare:'compare',projectDXFBtn:'save',cutCSV:'cut'};
const SHORT={beam:'كمرة',slab:'بلاطة',flat:'مسطحة',stairs:'درج',column:'عمود',pad:'قاعدة',bridge:'جسر',continuous:'بحور',combined:'مشتركة',wall:'جدار',ribbed:'هوردي'};
const prefix=(el,name)=>{if(el&&!el.querySelector(':scope>.ic'))el.insertAdjacentHTML('afterbegin',icon(name));};
export function initIcons(){
 for(const [id,name] of Object.entries(BUTTONS))prefix(document.getElementById(id),name);
 for(const b of document.querySelectorAll('[data-view],[data-lview]')){const v=b.dataset.view??b.dataset.lview;prefix(b,v==='iso'?'cube':v==='front'?'front':v==='top'?'top':'section');}
 for(const b of document.querySelectorAll('[data-close]'))b.innerHTML=icon('close');
 for(const [id,name] of [['sectionPlus','plus'],['sectionMinus','minus']]){const x=document.getElementById(id);if(x)x.innerHTML=icon(name);}
 const show=document.getElementById('show3d'),close=document.getElementById('close');
 if(show)show.lastChild.textContent=show.lastChild.textContent.replace('👁 ','');
 if(close)close.lastChild.textContent=close.lastChild.textContent.replace(' ✕','');
 const labClose=document.querySelector('#labSheetHead button:last-child');if(labClose){labClose.textContent='إغلاق';prefix(labClose,'close');}
 const mark=document.querySelector('.drawingMark');if(mark)mark.innerHTML=icon('beam');
 // Bottom navigation icons
 for(const b of document.querySelectorAll('#bottomNav [data-nav]')){
  const n=b.dataset.nav;
  prefix(b,{design:'design',quantities:'ledger',supervision:'inspect',tools:'toolbox',project:'projects'}[n]||'design');
 }
 // Sync theme icon inside #themeToggle without breaking aria-label or text updates.
 const tt=document.getElementById('themeToggle');
 if(tt){const sync=()=>{const d=document.documentElement.dataset.theme==='dark';tt.innerHTML=icon(d?'sun':'moon')+`<span class="srOnly">${d?'نهاري':'ليلي'}</span>`;};document.addEventListener('themechange',sync);sync();}
 // The ten-element scrollable pill bar drives the existing <select>, which stays the single source of truth.
 const select=document.getElementById('mode'),bar=document.createElement('nav');bar.id='elementBar';bar.setAttribute('aria-label','العناصر الإنشائية');
 bar.innerHTML=[...select.options].map(o=>`<button type="button" data-el="${o.value}" aria-label="${o.textContent.replace(/^\d+ · /,'')}">${icon(o.value)}<span>${SHORT[o.value]}</span></button>`).join('');
 bar.onclick=e=>{const b=e.target.closest('button');if(!b||select.disabled||b.dataset.el===select.value)return;select.value=b.dataset.el;select.dispatchEvent(new Event('change'));};
 select.className='srOnly';select.tabIndex=-1;select.setAttribute('aria-hidden','true');document.querySelector('#app>header').prepend(bar);
 const mark_=()=>{for(const b of bar.children){const on=b.dataset.el===select.value;b.classList.toggle('on',on);b.setAttribute('aria-current',on?'true':'false');if(on){const d=b.getBoundingClientRect(),p=bar.getBoundingClientRect();if(d.left<p.left||d.right>p.right)b.scrollIntoView({block:'nearest',inline:'nearest'});}}};
 select.addEventListener('change',()=>queueMicrotask(mark_));document.addEventListener('designchange',mark_);mark_();
}
