"""Offline browser/Android bridge checks; use --native for the bridge stand-in."""
import base64,json,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True);fixture=Path(sys.argv[2]);native='--native' in sys.argv
bridge=Path('scripts/qa-android.py').read_text().split('BRIDGE = """',1)[1].split('"""',1)[0]
with sync_playwright() as p:
 b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']);ctx=b.new_context(viewport={'width':412,'height':915},has_touch=True,is_mobile=True,offline=True,accept_downloads=True,reduced_motion='reduce',color_scheme='dark')
 if native:ctx.add_init_script(bridge)
 g=ctx.new_page();g.set_default_timeout(8000);errors=[];net=[]
 g.on('pageerror',lambda x:errors.append(str(x)));g.on('console',lambda x:errors.append(x.text) if x.type=='error' else None);g.on('request',lambda x:net.append(x.url) if x.url.startswith(('https:','http:')) else None)
 g.goto(Path('dist/index.html').resolve().as_uri());s=lambda x:g.locator(x).first;c=lambda k:s(k).click();shot=lambda name:g.screenshot(path=out/f'{name}.png',animations='disabled')
 def close(id):
  if native: g.evaluate('__back({canGoBack:false})')
  else:c('[data-close="'+id+'"]')
  assert not s('#'+id).evaluate('(e)=>e.open'),id
 def theme():return g.locator('html').get_attribute('data-theme')
 def save(sel,kind):
  if native:
   n=g.evaluate('__calls.length');c(sel);c(f'#exportDialog [data-v="{kind}"]');g.wait_for_function(f'()=>__calls.length>={n+2}');calls=g.evaluate(f'__calls.slice({n})');assert calls[-1][1]==kind;return base64.b64decode(calls[0][2]['data'])
  with g.expect_download() as d:c(sel)
  return Path(d.value.path()).read_bytes()
 def pdf(root,button,name,body):
  g.wait_for_function(f'()=>document.querySelectorAll("{root} .memoPaper").length>0')
  assert g.locator(f'{root} .brandHead img').count()==g.locator(f'{root} .memoPaper').count()
  assert g.locator(f'{root} .brandFooter').count()==g.locator(f'{root} .memoPaper').count()
  measure=s(f'{root} .brandHead').evaluate('(e)=>[e.parentElement.scrollHeight,e.parentElement.clientHeight,e.parentElement.outerHTML.slice(0,450),getComputedStyle(e.closest(".memoPaper")).gridTemplateRows]');shot(name+'-preview');assert measure[0]<=measure[1]+2,measure
  heights=g.locator(f'{root} {body}').evaluate_all('(a)=>a.map(x=>[x.scrollHeight,x.clientHeight])');assert all(x-y<=2 for x,y in heights),heights
  assert s(f'{root} .memoPaper').evaluate('(e)=>getComputedStyle(e).backgroundColor')=='rgb(255, 255, 255)'
  if native:
   j=g.evaluate('__calls.length');c(button);g.wait_for_function(f'()=>__calls.slice({j}).some(c=>c[0]==="NativeFiles"&&c[1]==="print")')
  else:
   g.emulate_media(media='print');g.pdf(path=out/f'{name}.pdf',prefer_css_page_size=True,print_background=True);g.emulate_media(media='screen')
  return g.locator(f'{root} .memoPaper').count()
 assert theme()=='dark';g.wait_for_function('()=>document.querySelector("#view canvas")!==null');shot('dark')
 c('#themeToggle');assert theme()=='light';shot('light');g.reload();assert theme()=='light'
 c('#showSection');assert s('#sectionPreview svg').is_visible();shot('section-light');assert b'AC1015' in save('#saveSectionDXF','save');close('sectionDialog')
 c('#showSettings');s('#themeSelect').select_option('system');assert theme()=='dark';g.emulate_media(color_scheme='light');g.wait_for_function('()=>document.documentElement.dataset.theme==="light"');s('#themeSelect').select_option('dark')
 for k,v in {'engineer':'المهندسة سارة علي','office':'مكتب البنيان للاستشارات الهندسية','classification':'ENG-1025','phone':'+967 700 000 000'}.items():s(f'#brandForm [name={k}]').fill(v)
 s('#brandUpload').set_input_files({'name':'mark.svg','mimeType':'image/svg+xml','buffer':b'<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400"><rect fill="#076668" width="600" height="400"/><path d="M80 300L300 65L520 300Z" stroke="white" fill="none" stroke-width="22"/></svg>'});g.wait_for_function('()=>!brandImage.hidden&&brandImage.naturalWidth>0');assert s('#brandImage').get_attribute('src').startswith('data:image/');c('#brandSave');assert 'حُفظت' in s('#brandStatus').inner_text();shot('settings')
 c('#openVerification');assert g.locator('#verifyRows tbody tr').count()==58;assert not g.locator('#verifyRows .failtext').count();c('#runVerification');assert '58 / 58' in s('#verifySummary').inner_text();shot('verification');close('verifyDialog');close('settingsDialog');g.reload();assert theme()=='dark'
 c('#showSection');shot('section-dark');close('sectionDialog');c('#results');shot('charts-dark');g.evaluate('document.querySelector("#sheet").hidden=true')
 c('#showProjects');s('#importFile').set_input_files(str(fixture));g.wait_for_function('()=>projectSelect.options.length===1');payload=save('#exportProject','share');assert json.loads(payload)['version']==4 and b'ENG-1025' not in payload
 c('[data-print-element]');memo=pdf('#memoPages','#printMemo','memo','.memoBody');close('memoDialog')
 c('#openMaster');c('#masterPDF');mq=pdf('#masterPages','#masterPrint','quantities','.mqPrint>div');close('masterPreview');assert save('#masterCSV','share').startswith(b'\xef\xbb\xbf');close('masterDialog')
 c('#projectSupervision');c('#supReportOpen');assert s('#supReportForm [name=engineer]').input_value()=='المهندسة سارة علي';s('#supReportForm [name=scopeZone]').select_option('foundation');s('#supReportForm [name=scopeStage]').select_option('layout');c('#supReportForm button[type=submit]');sup=pdf('#supPages','#supPrint','supervision','.supPaper>div');close('supPreview');assert save('#supCSV','save').startswith(b'\xef\xbb\xbf');close('supReportDialog');close('supDialog');close('projectDialog')
 c('#showSettings');assert not s('#brandImage').is_hidden();c('#brandRemove');c('#brandSave');close('settingsDialog');c('#showSettings');assert s('#brandImage').is_hidden();close('settingsDialog')
 report={'native_standin':native,'pages':[memo,mq,sup],'errors':errors,'network_requests':net};print(json.dumps(report));assert not errors and not net,report
