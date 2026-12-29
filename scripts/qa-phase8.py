"""Offline browser smoke; Chromium with software WebGL, not Android hardware."""
import sys,json
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True)
uri=(Path('dist/index.html').resolve()).as_uri()
r={}
with sync_playwright() as p:
 b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']);g=b.new_page(viewport={'width':412,'height':915},has_touch=True,is_mobile=True,offline=True,accept_downloads=True)
 g.set_default_timeout(12000);errors=[];net=[];watch=lambda m:errors.append(m.text) if m.type=='error' else None
 g.on('pageerror',lambda e:errors.append(str(e)));g.on('console',watch);g.on('request',lambda q:net.append(q.url) if q.url.startswith(('http:', 'https:')) else None)
 g.goto(uri);g.locator('#elementBar button').last.wait_for(); click=lambda s:g.locator(s).first.click(); shot=lambda name:g.screenshot(path=out/f'{name}.png')
 def dl(s):
  with g.expect_download() as cap:click(s)
  return cap.value.path()
 click('#showProjects');g.fill('#newProjectName','Phase 8 QA');click('#newProject button');click('[data-close=projectDialog]')
 for mode,name in [('continuous','CB1'),('column','C1'),('combined','CF1'),('wall','RW1')]:
  click(f'[data-el={mode}]');assert g.locator('#mode').input_value()==mode
  if mode=='column':
   click('[data-ltab="3"]');click('[data-lset="biax"][data-lval="true"]');f=g.locator('input[type=number][data-number=My]');f.fill('40');f.press('Tab')
  g.wait_for_timeout(900);shot(mode+'-3d');click('#labCheck');assert g.locator('#labBody .labrow').count()>8;g.wait_for_timeout(1100);shot(mode+'-checks');click('#labSheetHead button:last-child')
  if mode in ['continuous','column']:
   click('#labChartToggle');g.wait_for_timeout(850);assert g.locator('#labChart svg').count()>=1;shot(mode+'-chart');click('#labChartToggle')
  if mode=='combined':
   click('[data-ltab="0"]');click('[data-lset="strap"][data-lval="true"]');g.wait_for_timeout(750);shot('strap-3d');click('#labCheck');assert g.locator('#labBody .labrow').count()>7;click('#labSheetHead button:last-child');click('[data-lset="strap"][data-lval="false"]')
  click('#showSection');g.wait_for_timeout(1400);shot(mode+'-section');svg=Path(dl('#saveSectionSVG')).read_text();assert '<svg ' in svg;click('[data-close=sectionDialog]')
  click('#showProjects');g.fill('#newElementName',name);click('#newElement button');g.locator('#savedElements bdi').get_by_text(name,exact=True).wait_for();click('[data-close=projectDialog]')
 click('#showProjects');j=json.loads(Path(dl('#exportProject')).read_text());assert len(j['elements'])==4;r['modes']=[x['mode'] for x in j['elements']]
 click('#projectQuant');c=Path(dl('#quantCSV')).read_text(); assert all(x in c for x in ['CB1-','CF1-','RW1-']);shot('bbs');click('[data-close=quantDialog]')
 click('#printProject');g.wait_for_function('()=>!printMemo.disabled');assert g.locator('#printRoot .phaseChart svg').count()==3
 g.emulate_media(media='print');g.pdf(path=out/'phase8-proof.pdf',prefer_css_page_size=True,print_background=True);r['pages']=g.locator('#printRoot .memoPaper').count();r['errors']=errors;r['network']=net
 assert not errors and not net,r
 b.close()
print(json.dumps(r,ensure_ascii=False))
