import {sectionGeometry} from './sections.js';
import {inferShape,shapeCADSegments} from './bbsShapes.js';

export const CAD_LAYERS={CONCRETE:7,REBAR:1,STIRRUPS:30,DIMS:4,TEXT:2};

const AR_WORDS={
 'فيلا':'Villa','سكنية':'Residential','تجريبي':'Sample','تجريبية':'Sample','مشروع':'Project',
 'الدور':'Floor','الأرضي':'Ground','الارضي':'Ground','الأول':'First','الاول':'First','السطح':'Roof',
 'الأساسات':'Foundations','الاساسات':'Foundations','كمرة':'Beam','كمرات':'Beams','عمود':'Col','أعمدة':'Cols',
 'قاعدة':'Footing','قواعد':'Footings','بلاطة':'Slab','مسطحة':'Flat','مصمتة':'Solid','هوردي':'Ribbed',
 'درج':'Stair','جدار':'Wall','استنادي':'Retaining','شداد':'Strap','شدّاد':'Strap','مشتركة':'Combined',
 'جسر':'Bridge','مكتب':'Office','مبنى':'Building','محور':'Axis','قطاع':'Sec','لوحة':'Sheet','ملحق':'Annex',
};
const AR_CHARS={
 'أ':'A','إ':'I','آ':'A','ا':'a','ب':'b','ت':'t','ث':'th','ج':'j','ح':'h','خ':'kh','د':'d','ذ':'dh',
 'ر':'r','ز':'z','س':'s','ش':'sh','ص':'s','ض':'d','ط':'t','ظ':'z','ع':'a','غ':'gh','ف':'f','ق':'q',
 'ك':'k','ل':'l','م':'m','ن':'n','ه':'h','ة':'h','و':'w','ؤ':'w','ي':'y','ى':'a','ئ':'y','ء':'',
};

/** Converts Arabic text cleanly to readable ASCII for AutoCAD R12/R2000 standard SHX fonts. */
export function asciiLabel(s){
 let str=String(s??'').replaceAll('Ø','D').replace(/[–—]/g,'-').replaceAll('\\','/');
 str=str.replace(/[\u064B-\u065F\u0670]/g,''); // strip diacritics
 str=str.replace(/[\u0621-\u064A]+/g,word=>AR_WORDS[word]??word.split('').map(ch=>AR_CHARS[ch]??'').join(''));
 return str.replace(/[^\x20-\x7e]/g,' ').replace(/\s+/g,' ').trim().slice(0,220);
}
const ascii=asciiLabel;
const note='PRELIMINARY - NOT FOR CONSTRUCTION - MODEL SPACE MILLIMETRES';

function buildDXF(version,draw){
 if(!['R12','R2000'].includes(version))throw RangeError('Unsupported DXF version');
 const modern=version==='R2000',out=[],p=(...x)=>{for(const v of x){if(typeof v==='number'&&!Number.isFinite(v))throw RangeError('Non-finite DXF coordinate');out.push(v);}};
 const block=(n,fn)=>{p(0,'SECTION',2,n);fn();p(0,'ENDSEC');};
 let handle=0x30;const id=()=>(handle++).toString(16).toUpperCase();
 const cls=(...names)=>{if(modern)for(const n of names)p(100,n);};
 const xy=(i,a)=>p(10+i,Math.round(a[0]*1e5)/1e5,20+i,Math.round(a[1]*1e5)/1e5,30+i,0);
 block('HEADER',()=>{
  p(9,'$ACADVER',1,modern?'AC1015':'AC1009',9,'$LUNITS',70,2,9,'$LUPREC',70,3);
  if(modern)p(9,'$INSUNITS',70,4,9,'$MEASUREMENT',70,1,9,'$HANDSEED',5,'FFFFFF');
 });
 block('TABLES',()=>{
  const table=(n,h,num,fn)=>{p(0,'TABLE',2,n);if(modern)p(5,h,330,'0');cls('AcDbSymbolTable');p(70,num);fn(h);p(0,'ENDTAB');};
  const rec=(type,owner,name,sub,num)=>{p(0,type);if(modern)p(5,num??id(),330,owner);cls('AcDbSymbolTableRecord',sub);p(2,name,70,0);};
  table('LTYPE','11',1,h=>{rec('LTYPE',h,'CONTINUOUS','AcDbLinetypeTableRecord');p(3,'Solid line',72,65,73,0,40,0);});
  table('LAYER','12',6,h=>{for(const [layer,color] of Object.entries({0:7,...CAD_LAYERS})){rec('LAYER',h,layer,'AcDbLayerTableRecord');p(62,color,6,'CONTINUOUS');if(modern)p(370,-3,390,'F');}});
  table('STYLE','13',1,h=>{rec('STYLE',h,'STANDARD','AcDbTextStyleTableRecord');p(40,0,41,1,50,0,71,0,42,18,3,'txt',4,'');});
  if(modern)table('BLOCK_RECORD','14',2,h=>{rec('BLOCK_RECORD',h,'*Model_Space','AcDbBlockTableRecord','20');rec('BLOCK_RECORD',h,'*Paper_Space','AcDbBlockTableRecord','21');});
 });
 block('BLOCKS',()=>{if(modern)for(const [name,h] of [['*Model_Space','20'],['*Paper_Space','21']]){p(0,'BLOCK',5,id(),330,h);cls('AcDbEntity');p(8,'0');cls('AcDbBlockBegin');p(2,name,70,0);xy(0,[0,0]);p(3,name,1,'',0,'ENDBLK',5,id(),330,h);cls('AcDbEntity');p(8,'0');cls('AcDbBlockEnd');}});
 block('ENTITIES',()=>{
  const entity=(e,dx=0,dy=0)=>{
   if(!Object.prototype.hasOwnProperty.call(CAD_LAYERS,e.layer))throw RangeError('Unknown DXF layer');
   p(0,e.type);if(modern)p(5,id(),330,'20');cls('AcDbEntity');p(8,e.layer);cls(e.type==='LINE'?'AcDbLine':e.type==='CIRCLE'?'AcDbCircle':'AcDbText');xy(0,[e.a[0]+dx,e.a[1]+dy]);
   if(e.type==='LINE')xy(1,[e.b[0]+dx,e.b[1]+dy]);else if(e.type==='CIRCLE')p(40,e.r);else{if(e.text===undefined||e.text===null||(typeof e.text==='number'&&!Number.isFinite(e.text)))throw RangeError('Invalid DXF text');p(40,e.height,1,ascii(e.text)||'NOTE',7,'STANDARD');cls('AcDbText');p(73,0);}
  };
  draw(entity);
 });
 p(0,'EOF');return out.join('\r\n')+'\r\n';
}

export function sectionDXF(el,version='R2000'){
 const panels=sectionGeometry(el);if(!panels.length)throw RangeError('No concrete sections');
 const bounds={x:Math.max(...panels.map(x=>x.w)),y:Math.max(...panels.map(x=>x.h))};
 const text=(x,y,s)=>({type:'TEXT',layer:'TEXT',a:[x,y],height:18,text:s});
 return buildDXF(version,(entity)=>{
  entity(text(0,bounds.y+140,note));if(el.incomplete)entity(text(0,bounds.y+110,'DESIGN LOAD DATA INCOMPLETE'));
  let x=0;for(const panel of panels){for(const e of panel.items)entity(e,x,0);x+=panel.w+400;}
 });
}

/**
 * Computes exact layout geometry for Project Key-Plan DXF (also exported for automated overlap testing).
 */
export function computeProjectSheetLayout(elements,takeoffQ=null,cuttingPlan=null){
 const concrete=elements.filter(el=>el&&el.mode!=='bridge');
 const entries=concrete.map(el=>{
  const panels=sectionGeometry(el);
  const w=panels.reduce((a,q)=>a+q.w,0)+Math.max(0,panels.length-1)*400;
  const h=Math.max(500,...panels.map(q=>q.h));
  return {el,panels,w:Math.max(1200,w),h};
 });
 const cols=Math.max(1,Math.ceil(Math.sqrt(entries.length)));
 const colGap=900,rowGap=800,pad=450;
 const cellW=Math.max(...entries.map(e=>e.w))+colGap;
 const cellH=Math.max(...entries.map(e=>e.h))+rowGap;
 const rows=Math.ceil(entries.length/cols);
 const gridW=cols*cellW+pad*2;
 const gridH=rows*cellH+pad*2+420;

 // Title block occupies dedicated bottom strip y ∈ [120, 500]; BBS sits cleanly ABOVE y=580!
 const tbW=2400,tbH=380,tbY=120,bbsBottom=580;
 const rowH=86,headH=210,colW=2900,colGapX=180;
 const summaryLines=takeoffQ?(4+takeoffQ.diam.length+takeoffQ.grades.length+(cuttingPlan?.groups?.length?2+cuttingPlan.groups.length:0)):0;
 const barCount=takeoffQ?.bars?.length??0;
 const maxRowsCap=36; // paginate cleanly into side-by-side columns so 100+ bars NEVER truncate or grow absurdly tall!
 const sheetH=Math.max(gridH,takeoffQ?Math.max(2200,bbsBottom+headH+Math.min(Math.max(12,barCount),maxRowsCap)*rowH+Math.max(520,summaryLines*62)+480):gridH);
 const rowsPerCol=Math.max(8,Math.floor((sheetH-420-bbsBottom-headH-420)/rowH));
 const bbsCols=takeoffQ?Math.max(1,Math.ceil(Math.max(1,barCount)/rowsPerCol)):0;
 const totalBbsW=takeoffQ?(bbsCols*colW+(bbsCols-1)*colGapX):0;
 const bbsStartX=gridW+150;
 const sheetW=Math.max(gridW+(takeoffQ?totalBbsW+350:0),tbW+320);
 const tbX=sheetW-tbW-120;
 const bbsTop=sheetH-420;
 const bbsBoxes=Array.from({length:bbsCols},(_,ci)=>({
  x:bbsStartX+ci*(colW+colGapX),y:bbsBottom,w:colW,h:bbsTop-bbsBottom,
 }));
 return {concrete,entries,cols,colGap,rowGap,pad,cellW,cellH,rows,gridW,gridH,sheetW,sheetH,rowH,headH,colW,rowsPerCol,bbsCols,bbsStartX,bbsTop,bbsBottom,bbsBoxes,titleBox:{x:tbX,y:tbY,w:tbW,h:tbH}};
}

/**
 * Combined Project Key-Plan DXF:
 *   - Non-overlapping dedicated Title Block bottom strip (y=120..500)
 *   - Paginated multi-column BBS table ABOVE y=580 (zero silent row truncation!)
 *   - Mini BS 8666 shape glyphs drawn directly in the SHAPE column
 *   - Arabic-to-Latin transliteration fallback for element/project names
 */
export function projectSheetDXF(elements,takeoffQ=null,cuttingPlan=null,version='R2000',projectName='BS8110 Pro Project'){
 const layout=computeProjectSheetLayout(elements,takeoffQ,cuttingPlan);
 if(!layout.concrete.length)throw RangeError('No concrete elements for project DXF');
 const {entries,cols,rowGap,pad,cellW,cellH,sheetW,sheetH,rowH,headH,colW,rowsPerCol,bbsBoxes,titleBox}=layout;
 const projAscii=ascii(projectName)||'BS8110 PRO PROJECT';

 return buildDXF(version,(entity)=>{
  const ln=(layer,x1,y1,x2,y2)=>entity({type:'LINE',layer,a:[x1,y1],b:[x2,y2]});
  const rect=(layer,x,y,w,h)=>{ln(layer,x,y,x+w,y);ln(layer,x+w,y,x+w,y+h);ln(layer,x+w,y+h,x,y+h);ln(layer,x,y+h,x,y);};
  const tx=(x,y,s,ht=42)=>entity({type:'TEXT',layer:'TEXT',a:[x,y],height:ht,text:s});
  const drawGlyph=(code,gx,gy,gw,gh)=>{
   for(const seg of shapeCADSegments(code)){
    for(let i=1;i<seg.length;i++){
     ln('REBAR',gx+seg[i-1][0]*gw,gy+seg[i-1][1]*gh,gx+seg[i][0]*gw,gy+seg[i][1]*gh);
    }
   }
  };

  // Sheet border & header
  rect('CONCRETE',0,0,sheetW,sheetH);
  rect('DIMS',80,80,sheetW-160,sheetH-160);
  tx(220,sheetH-200,`BS8110 PRO - PROJECT KEY PLAN & BBS: ${projAscii}`,68);
  tx(220,sheetH-280,`${note} | BS 8110-1:1997`,34);

  // Elements grid
  entries.forEach((entry,idx)=>{
   const r=Math.floor(idx/cols),c=idx%cols;
   const ox=pad+c*cellW,oy=sheetH-520-(r+1)*cellH+rowGap/2;
   rect('DIMS',ox-200,oy-entry.h-220,cellW-300,cellH-220);
   const elLabel=ascii(entry.el.cadCode||entry.el.name)||entry.el.mode.toUpperCase();
   tx(ox-150,oy+150,`${elLabel} [${entry.el.mode.toUpperCase()}]`,48);
   let px=ox;
   for(const pan of entry.panels){
    for(const item of pan.items)entity(item,px,oy);
    px+=pan.w+400;
   }
  });

  // Paginated AutoCAD BBS table(s) with mini BS 8666 shape glyphs
  if(takeoffQ){
   const bars=takeoffQ.bars;
   bbsBoxes.forEach((box,ci)=>{
    const slice=bars.slice(ci*rowsPerCol,(ci+1)*rowsPerCol);
    const tx0=box.x,tyTop=box.y+box.h;
    rect('DIMS',tx0,box.y,colW,box.h);
    tx(tx0+60,tyTop-80,bbsBoxes.length>1?`BAR BENDING SCHEDULE (BBS) ${ci+1}/${bbsBoxes.length} - PRELIM.`:'BAR BENDING SCHEDULE (BBS) - PRELIMINARY',40);
    const colsX=[tx0+40,tx0+470,tx0+740,tx0+1180,tx0+1500,tx0+1820,tx0+2280];
    const heads=['MARK','TYPE','SHAPE','CODE','QTY','CUT mm','WEIGHT kg'];
    let y=tyTop-170;
    ln('DIMS',tx0,y-22,tx0+colW,y-22);
    heads.forEach((hd,i)=>tx(colsX[i],y,hd,28));
    y-=rowH;
    for(const b of slice){
     const sh=inferShape(b.shape,b.label,b.dims);
     const markTxt=ascii(b.mark)||'BAR';
     tx(colsX[0],y+18,markTxt,23);
     tx(colsX[1],y+18,b.type,23);
     drawGlyph(sh.code,colsX[2],y-8,260,64);
     tx(colsX[3],y+18,sh.code,23);
     tx(colsX[4],y+18,String(b.qty),23);
     tx(colsX[5],y+18,b.cut.toFixed(0),23);
     tx(colsX[6],y+18,b.weight.toFixed(2),23);
     ln('DIMS',tx0,y-20,tx0+colW,y-20);
     y-=rowH;
    }
    // Totals & Cutting Stock summary at bottom of last BBS column
    if(ci===bbsBoxes.length-1){
     let sy=Math.min(y-30,box.y+380+((takeoffQ.diam.length+takeoffQ.grades.length+(cuttingPlan?.groups?.length??0))*46));
     sy=Math.max(box.y+90,Math.min(y-25,sy));
     tx(tx0+60,sy,`TOTAL STEEL: ${takeoffQ.kg.toFixed(1)} kg (${(takeoffQ.kg/1000).toFixed(3)} t)`,32);
     sy-=56;
     for(const [d,kg] of takeoffQ.diam){if(sy<box.y+40)break;tx(tx0+80,sy,`Dia ${d} mm : ${kg.toFixed(2)} kg`,24);sy-=44;}
     for(const g of takeoffQ.grades){if(sy<box.y+40)break;tx(tx0+80,sy,`Concrete C${g.grade} : ${g.volume.toFixed(2)} m3 | Form : ${g.form.toFixed(2)} m2`,24);sy-=44;}
     if(takeoffQ.blocks>0&&sy>=box.y+40){tx(tx0+80,sy,`Hollow Blocks (est.): ${takeoffQ.blocks}`,24);sy-=44;}
     if(cuttingPlan?.groups?.length&&sy>=box.y+40){
      sy-=18;
      tx(tx0+60,sy,`1D CUTTING STOCK (${(cuttingPlan.stockMm/1000).toFixed(0)}m${cuttingPlan.stockMm2?`+${cuttingPlan.stockMm2/1000}m`:''}) - Waste ${cuttingPlan.totalWastePct.toFixed(1)}%`,28);
      sy-=48;
      for(const g of cuttingPlan.groups){
       if(sy<box.y+32)break;
       tx(tx0+80,sy,`${g.type}: ${g.barBreakdown||g.stockBars} | Waste ${g.wastePct.toFixed(1)}% | Reuse ${(g.reuseMm/1000).toFixed(1)}m`,22);
       sy-=40;
      }
     }
    }
   });
  }

  // Dedicated non-overlapping Title Block bottom-right (y ∈ [120, 500])
  const {x:tbX,y:tbY,w:tbW,h:tbH}=titleBox;
  rect('CONCRETE',tbX,tbY,tbW,tbH);
  ln('DIMS',tbX,tbY+190,tbX+tbW,tbY+190);
  ln('DIMS',tbX+1200,tbY,tbX+1200,tbY+190);
  tx(tbX+50,tbY+290,projAscii,42);
  tx(tbX+50,tbY+220,`ELEMENTS: ${layout.concrete.length} | STANDARD: BS 8110-1:1997`,26);
  tx(tbX+50,tbY+105,`UNITS: MM | ${version}`,28);
  const dt=new Date().toISOString().slice(0,10);
  tx(tbX+1250,tbY+105,`DATE: ${dt}`,28);
  tx(tbX+1250,tbY+45,'PRELIMINARY - NOT FOR CONSTRUCTION',22);
 });
}
