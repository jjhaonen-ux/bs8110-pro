// Screen-only motion. Every tween animates *from* a state and then clears itself, so the DOM rests in its
// final form: exports, printing and reduced-motion users get the static page.
import {gsap} from 'gsap';
import {icon} from './icons.js';
let calm=false;
const mm=gsap.matchMedia();
mm.add({full:'(prefers-reduced-motion: no-preference)',reduce:'(prefers-reduced-motion: reduce)'},ctx=>{calm=ctx.conditions.reduce;document.documentElement.classList.toggle('calm',calm);});
const q=s=>[...document.querySelectorAll(s)];
const shown=e=>e&&e.getClientRects().length>0;

/** Fade and slide without moving anything else (transform and opacity only). */
export function enter(targets,{y=10,stagger=0,duration=.34,delay=0}={}){
 const list=(Array.isArray(targets)?targets:[targets]).filter(Boolean);if(calm||!list.length)return;
 gsap.fromTo(list,{autoAlpha:0,y},{autoAlpha:1,y:0,duration,delay,ease:'power2.out',stagger:stagger&&Math.min(stagger,.45/list.length),overwrite:true,clearProps:'transform,opacity,visibility'});
}
/** Count up to a figure already on the page; the exact original string is always restored. */
function count(el){
 const node=[...el.childNodes].find(n=>n.nodeType===3&&/\d/.test(n.nodeValue))??(el.firstElementChild&&[...el.querySelectorAll('*')].flatMap(e=>[...e.childNodes]).find(n=>n.nodeType===3&&/\d/.test(n.nodeValue)));
 if(!node||calm)return;
 const final=node.__final??node.nodeValue,m=final.match(/-?\d+(\.\d+)?/);if(!m)return;
 node.__final=final;node.__tween?.kill();
 const to=+m[0],dp=m[1]?m[1].length-1:0,state={v:0};
 el.setAttribute('aria-label',el.textContent);
 const done=()=>{node.nodeValue=final;el.removeAttribute('aria-label');node.__final=undefined;};
 node.__tween=gsap.to(state,{v:to,duration:.7,ease:'power2.out',onUpdate:()=>{node.nodeValue=final.slice(0,m.index)+state.v.toFixed(dp)+final.slice(m.index+m[0].length);},onComplete:done,onInterrupt:done});
}
function draw(paths,{duration=.9,stagger=0,delay=0}={}){
 if(calm||!paths.length)return;
 for(const p of paths)p.setAttribute('pathLength','100');
 gsap.fromTo(paths,{strokeDasharray:'100 100',strokeDashoffset:100},{strokeDashoffset:0,autoRound:false,duration,delay,stagger,ease:'power1.inOut',overwrite:true,clearProps:'strokeDasharray,strokeDashoffset'});
}
export function drawSection(svg){
 if(calm||!svg)return;
 const strokes=[...svg.querySelectorAll('path,rect:not(.paper),polygon')].filter(e=>e.getAttribute('class'));
 draw(strokes,{duration:.7,stagger:Math.min(.012,.5/Math.max(1,strokes.length))});
 const rest=[...svg.querySelectorAll('circle,text')];
 gsap.fromTo(rest,{opacity:0},{opacity:1,duration:.3,delay:.55,overwrite:true,clearProps:'opacity'});
}
function drawPlots(root){
 draw([...root.querySelectorAll('.memoPlot .curve')],{duration:1,stagger:.15});
 const late=[...root.querySelectorAll('.memoPlot .area,.memoPlot .pt,.memoPlot text:not(.tick)')];
 if(!calm&&late.length)gsap.fromTo(late,{opacity:0},{opacity:1,duration:.35,delay:.75,overwrite:true,clearProps:'opacity'});
}
/** Verdicts get a badge whose tick or cross draws itself. The wording stays the source of truth. */
function badge(el){
 if(!el||el.querySelector(':scope>.badge'))return;
 const ok=el.classList.contains('good');
 for(const n of el.childNodes)if(n.nodeType===3)n.nodeValue=n.nodeValue.replace(/\s*✓\s*$/,'');
 el.insertAdjacentHTML('afterbegin',`<svg class="badge" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="14" cy="14" r="12"/><path d="${ok?'M8 14.5l4 4 8-9':'M9.5 9.5l9 9M18.5 9.5l-9 9'}"/></svg>`);
 draw([...el.querySelectorAll(':scope>.badge>*')],{duration:.5,stagger:.25});
}
function outcome(sheet){
 for(const v of q(`${sheet} .verdict`))badge(v);
 const box=document.querySelector(sheet);if(!box)return;
 drawPlots(box);
 for(const el of box.querySelectorAll('.kpi b,.labrow strong>span'))count(el);
 for(const bar of box.querySelectorAll('.meter>i'))if(!calm)gsap.from(bar,{scaleX:0,duration:.7,ease:'power2.out',clearProps:'transform'});
 enter([...box.querySelectorAll('.kpi,.card,.labrow')],{stagger:.035});
}
const panels=()=>['#view','#live','#panel','#labStage','#labPanel','#bridgeStage','#bridgePanel','#proHud'].map(s=>document.querySelector(s)).filter(shown);
export function initMotion(){
 document.getElementById('mode').addEventListener('change',()=>requestAnimationFrame(()=>enter(panels(),{y:12,stagger:.04})));
 const moveNavIndicator=()=>{
  const nav=document.getElementById('bottomNav'),ind=nav?.querySelector('.navIndicator'),on=nav?.querySelector('[aria-current="page"]');
  if(!nav||!ind||!on)return;
  const nr=nav.getBoundingClientRect(),br=on.getBoundingClientRect();
  if(!nr.width||!br.width)return;
  const x=br.left-nr.left+br.width*0.18,w=br.width*0.64;
  if(calm)gsap.set(ind,{x,width:w,opacity:1});
  else gsap.to(ind,{x,width:w,opacity:1,duration:.28,ease:'power3.out',overwrite:true});
 };
 document.addEventListener('navsync',()=>requestAnimationFrame(moveNavIndicator));
 window.addEventListener('resize',moveNavIndicator);
 requestAnimationFrame(moveNavIndicator);
 document.addEventListener('toggle',e=>{
  const d=e.target;if(calm||!d.matches?.('details.accCard')||!d.open)return;
  const body=d.querySelector(':scope>.accBody');
  if(body)gsap.fromTo(body,{autoAlpha:0,y:-6},{autoAlpha:1,y:0,duration:.22,ease:'power2.out',overwrite:true,clearProps:'transform,opacity,visibility'});
 },true);
 document.addEventListener('click',e=>{
  const t=e.target.closest('button');if(!t)return;
  if(t.matches('[data-view]'))enter(document.querySelector('#view canvas'),{y:0,duration:.36});
  else if(t.matches('[data-lview]'))enter(document.querySelector('#labView canvas'),{y:0,duration:.36});
  else if(t.matches('[data-tab]'))enter(document.querySelector('#fields'));
  else if(t.closest('#labTabs'))enter(document.querySelector('#labFields'));
  else if(t.matches('[data-state]')&&!calm){
   gsap.fromTo(t,{scale:.93},{scale:1,duration:.24,ease:'back.out(2)',overwrite:true,clearProps:'transform'});
   const badgeEl=t.closest('.supCard')?.querySelector('.supState');
   if(badgeEl)gsap.fromTo(badgeEl,{scale:1.12},{scale:1,duration:.28,ease:'power2.out',overwrite:true,clearProps:'transform'});
  }
  else if(t.id==='check'||t.id==='results'){badge(document.querySelector('#banner'));enter(document.querySelector('#sheet'),{y:20});outcome('#sheet');}
  else if(t.id==='labCheck'){badge(document.querySelector('#labBanner'));enter(document.querySelector('#labSheet'),{y:20});outcome('#labSheet');}
  else if(t.id==='labResults'){enter(document.querySelector('#labSheet'),{y:20});outcome('#labSheet');}
  else if(t.id==='showSection'){const d=document.querySelector('#sectionDialog[open]');if(d){enter(d.firstElementChild);drawSection(d.querySelector('#sectionPreview svg'));}}
 });
 const watch=(sel,items)=>{const host=document.querySelector(sel);if(!host)return;let queued=false;
  new MutationObserver(()=>{if(queued)return;queued=true;queueMicrotask(()=>{queued=false;enter([...host.querySelectorAll(items)].slice(0,40),{y:10,stagger:.04});});}).observe(host,{childList:true,subtree:true});};
 watch('#savedElements',':scope>*');watch('#quantDialog','tbody tr');watch('#pathGraph','.loadChain>*,.loadNode');
 for(const d of q('dialog'))new MutationObserver(()=>{if(d.open&&d.firstElementChild&&d.id!=='sectionDialog'&&d.id!=='memoDialog'&&!d.classList.contains('tabPane'))enter(d.firstElementChild,{y:16,duration:.26});}).observe(d,{attributes:true,attributeFilter:['open']});
}
