import {GRADES} from './bs8110Engine.js';
import {continuousBeam,twoColumnFooting,retainingWall,biaxialColumn} from './phase8.js';
import {FIRE_HOURS,wallExt,columnExt} from './phase13.js';
export const phase8Runners={continuous:continuousBeam,combined:twoColumnFooting,wall:p=>wallExt(p,retainingWall)};
export const phase8Model=(m,p)=>m==='column'&&p.biax?columnExt(p):phase8Runners[m]?.(p);
const S=(k,l,a,b,d,u)=>[k,l,a,b,d,u],C=(k,l,opts)=>[k,l,opts],yn=[[false,'لا'],[true,'نعم']];
const steel=C('fy','حديد fy',[[460,'460 MPa'],[250,'250 MPa']]),grade=C('fcu','خرسانة fcu',GRADES.filter(x=>x>=30).map(x=>[x,'C'+x])),dia=[8,10,12,16,20,25,32].map(x=>[x,`Ø${x}`]);
const cover=S('cover','الغطاء الاسمي',25,115,5,'mm'), thick=S('h','سماكة الخرسانة h',200,1500,25,'mm');
const mesh=[C('dx','قطر رئيسي',dia),S('sx','تباعد الرئيسي',75,450,25,'mm'),C('dy','قطر عرضي / ثانوي',dia),S('sy','تباعد الثانوي',75,450,25,'mm')];
const dims=(i)=>[S(`x${i}`,`C${i} موقع المحور X`,.1,18,.05,'m'),S(`cx${i}`,`C${i} طول العمود X`,200,1500,25,'mm'),S(`cy${i}`,`C${i} عرض العمود Y`,200,1500,25,'mm')];
const loads=(i)=>[S(`g${i}`,`C${i} حمل ميت Gk`,0,15000,25,'kN'),S(`q${i}`,`C${i} حمل حي Qk`,0,15000,25,'kN')];
export const phase8Fields={
 continuous:[['البحور',[C('count','النظام',[[1,'Simple'],...[2,3,4,5].map(x=>[x,`${x} بحور`])]),...[1,2,3,4,5].map(i=>S(`l${i}`,`بحر L${i}`,1,16,.25,'m')),S('left','كابولي أيسر',0,5,.25,'m'),S('right','كابولي أيمن',0,5,.25,'m')]],['المقطع',[S('b','عرض الكمرة b',200,900,25,'mm'),thick,cover,grade,steel]],['التسليح',[C('dBot','قطر سفلي',dia),S('nBot','عدد الأسياخ السفلية',2,16,1,''),C('dTop','قطر علوي',dia),S('nTop','عدد الأسياخ العلوية',2,16,1,''),C('layerMode','توزيع القضبان',[['single','طبقة واحدة'],['auto','تلقائي (حتى طبقتين)']]),C('linkDia','قطر الكانة',[8,10,12,16].map(x=>[x,`Ø${x}`])),S('sv','تباعد الكانات',75,450,25,'mm')]],['الحمل',[S('gk','حمل ميت إضافي Gk',0,200,1,'kN/m'),S('qk','حمل حي Qk',0,200,1,'kN/m')]]],
 combined:[['الأبعاد',[C('strap','النوع',[[false,'قاعدة مشتركة'],[true,'قاعدتان مع شدّاد']]),S('L','الطول الكلي L',2,18,.25,'m'),S('B','العرض B',1.2,8,.25,'m'),thick,S('pad1','طول الوسادة الأولى',.8,10,.1,'m'),S('pad2','طول الوسادة الثانية',.8,10,.1,'m'),S('sb','عرض الشدّاد',300,1500,25,'mm'),S('sh','عمق الشدّاد',250,1500,25,'mm')]],['الأعمدة',[...dims(1),...dims(2)]],['الأحمال',[...loads(1),...loads(2),S('qa','تحمل إجمالي مسموح qa',50,700,10,'kPa')]],['التسليح',[cover,grade,steel,...mesh]]],
 wall:[['الأبعاد',[S('H','ارتفاع الردم H',1,8,.25,'m'),S('stem','سماكة الساق',200,1200,25,'mm'),thick,S('toe','طول القدم Toe',.2,4,.1,'m'),S('heel','طول الكعب Heel',.4,7,.1,'m')]],['التربة والمياه',[S('gamma','وزن التربة فوق الماء γ',12,24,.5,'kN/m³'),S('gsat','وزن التربة المشبعة γsat',15,26,.5,'kN/m³'),S('phi','زاوية الاحتكاك φ',15,45,1,'°'),S('qa','تحمل إجمالي مسموح qa',50,700,10,'kPa'),S('mu','معامل احتكاك القاعدة μ',.1,.8,.05,''),S('surcharge','حمل إضافي دائم الانتشار Qk',0,50,1,'kPa'),S('water','ارتفاع الماء فوق القاعدة (صفر = جاف)',0,8,.1,'m')]],['مفتاح القص',[C('key','مفتاح القص',yn),S('keyDepth','عمق المفتاح',.2,1.5,.1,'m'),S('keyWidth','سماكة المفتاح',150,800,25,'mm'),S('keyResistance','مقاومة تشغيلية صافية من دراسة التربة',0,150,1,'kN/m')]],['التسليح والحريق',[cover,grade,steel,...mesh,C('fireHours','مقاومة الحريق (Fig. 3.2)',FIRE_HOURS.map(v=>[v,v===0?'غير مفحوص':`${v}h`]))]]]
};
const mat={h:650,cover:75,fy:460,fcu:35,dx:16,dy:16,sx:125,sy:150,qa:220};
export const phase8Defaults={
 continuous:{b:350,h:650,cover:35,fy:460,fcu:35,dBot:20,nBot:5,dTop:20,nTop:5,layerMode:'auto',linkDia:10,sv:175,gk:20,qk:15,count:3,l1:5,l2:5,l3:5,l4:5,l5:5,left:0,right:0},
 combined:{...mat,L:6,B:3,h:600,x1:1.35,x2:4.65,cx1:400,cy1:400,cx2:400,cy2:400,g1:620,g2:620,q1:140,q2:140,strap:false,pad1:2.4,pad2:2.6,sb:550,sh:550},
 wall:{...mat,H:3.25,stem:325,toe:.9,heel:1.9,h:450,gamma:18,gsat:20,phi:32,surcharge:8,mu:.55,water:0,key:false,keyDepth:.4,keyWidth:250,keyResistance:0,fireHours:0}
};
export const phase8Visible=(m,p,k)=>!(m==='continuous'&&/^l[1-5]$/.test(k)&&+k[1]>p.count||m==='combined'&&!p.strap&&['pad1','pad2','sb','sh'].includes(k)||m==='wall'&&!p.key&&k.startsWith('key')&&k!=='key'||m==='column'&&!p.biax&&k==='My'||m==='column'&&!(p.fireHours>0)&&k==='colExposure'||m==='ribbed'&&!p.twoWay&&k==='ly'||m==='ribbed'&&p.support==='simple'&&['nTop','dTop'].includes(k));
