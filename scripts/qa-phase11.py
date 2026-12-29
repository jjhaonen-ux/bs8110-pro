"""Offline Chromium test and Android bridge stand-in. Pass out directory and v2/v3 project fixture."""
import base64,json,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True);fixture=Path(sys.argv[2]);native='--native' in sys.argv
bridge=Path('scripts/qa-android.py').read_text().split('BRIDGE = """',1)[1].split('"""',1)[0]
with sync_playwright() as p:
 b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']);ctx=b.new_context(viewport={'width':412,'height':915},has_touch=True,is_mobile=True,offline=True,accept_downloads=True,reduced_motion='reduce');
 if native:ctx.add_init_script(bridge)
 g=ctx.new_page();g.set_default_timeout(9000);errors=[];net=[]
 g.on('pageerror',lambda x:errors.append(str(x)));g.on('console',lambda x:errors.append(x.text) if x.type=='error' else None);g.on('request',lambda x:net.append(x.url) if x.url.startswith(('https:','http:')) else None)
 g.goto(Path('dist/index.html').resolve().as_uri());s=lambda x:g.locator(x).first;c=lambda k:s(k).click();shot=lambda name:g.screenshot(path=out/f'{name}.png')
 def dl(sel,how='save'):
  if native:
   n=g.evaluate('__calls.length');c(sel);c(f'#exportDialog [data-v="{how}"]');g.wait_for_function(f'()=>__calls.length>={n+2}');calls=g.evaluate(f'__calls.slice({n})');assert calls[-1][1]==how;return base64.b64decode(calls[0][2]['data'])
  with g.expect_download() as d:c(sel)
  return Path(d.value.path()).read_bytes()
 c('#showProjects');s('#importFile').set_input_files(str(fixture));g.wait_for_function('()=>projectSelect.options.length===1');c('#projectSupervision');assert g.locator('.supZone').count()==4
 s('#supInspector').fill('المهندس أحمد');c('[data-sup-tab=checks]');c('[data-item=layout-1][data-state=PASS]');c('[data-item=layout-2][data-state=FAIL]');c('[data-item=layout-3][data-state=REWORK]');assert '25.0%' in s('#supBody .supProgress').inner_text()
 c('[data-item=layout-2][data-sup-edit]');s('#supItemForm [name=notes]').fill('راجع محور B قرب الحافة.\nالقراءة تحتاج تدقيق.');c('#supItemForm [type=submit]');s('#supDialog').evaluate('(e)=>e.scrollTop=0');shot('checklist')
 c('[data-sup-tab=snags]');assert g.locator('.supCard').count()==2;shot('snags');c('[data-item=layout-2][data-state=PASS]');assert g.locator('.supCard').count()==1
 c('[data-sup-tab=overview]');shot('progress');s('#supNewZone [name=zoneName]').fill('الجناح الشرقي');c('#supNewZone button');assert g.locator('.supZone').count()==5
 g.once('dialog',lambda d:d.accept('جناح شرقي معدل'));c('.supZone:last-child [data-sup-rename]');assert 'جناح شرقي معدل' in s('.supZone:last-child').inner_text()
 c('.supZone:last-child [data-sup-go]');s('#supStage').select_option('tiling');c('#supAddItem');s('#supItemForm [name=title]').fill('ميل شرفة الدور');s('#supItemForm [name=notes]').fill('متابعة القياس بعد إعادة العمل');s('#supItemForm [name=date]').fill('2026-12-28');c('#supItemForm [type=submit]');assert g.locator('.supCard').count()==5
 c('#supReportOpen');assert s('#supReportForm [name=scopeStage]').input_value()=='tiling';s('#supReportForm [name=engineer]').fill('المهندس أحمد');s('#supReportForm [name=reportDate]').fill('2026-12-28');s('#supReportForm [name=scopeZone]').select_option('foundation');s('#supReportForm [name=scopeStage]').select_option('layout')
 csv=dl('#supCSV',how='share' if native else 'save');assert csv.startswith(b'\xef\xbb\xbf');assert 'القراءة تحتاج تدقيق' in csv.decode();assert 'PASS 2 / FAIL 0 / REWORK 1 / PENDING 1' in csv.decode();assert 'ميل شرفة الدور' not in csv.decode();(out/'inspection.csv').write_bytes(csv)
 c('#supReportForm button[type=submit]');assert g.locator('#supPages .supSign').count()==1;assert g.locator('#supPages tr').count()>=6;assert g.evaluate("[...document.querySelectorAll('#supPages .supPaper>div')].every(x=>x.scrollHeight<=x.clientHeight+2)");shot('report-preview')
 if native:
  c('#supPrint');g.wait_for_function("()=>__calls.some(c=>c[0]==='NativeFiles'&&c[1]==='print')");
 else:
  g.emulate_media(media='print');g.pdf(path=out/'inspection.pdf',prefer_css_page_size=True,print_background=True);g.emulate_media(media='screen');
 c('[data-close=supPreview]');s('#supReportForm [name=scopeZone]').select_option('');s('#supReportForm [name=scopeStage]').select_option('');c('#supReportForm button[type=submit]');assert g.locator('#supPages .supPaper').count()>8;assert g.evaluate("[...document.querySelectorAll('#supPages .supPaper>div')].every(x=>x.scrollHeight<=x.clientHeight+2)");pages=g.locator('#supPages .supPaper').count()
 if native:g.evaluate('__back({canGoBack:false});__back({canGoBack:false});__back({canGoBack:false});');assert g.locator('#projectDialog[open]').count()==1
 else:
  c('[data-close=supPreview]');c('[data-close=supReportDialog]');c('[data-close=supDialog]');
 payload=dl('#exportProject');d=json.loads(payload);assert d['version']==4;assert len(d['supervision']['zones'])==5;assert d['supervision']['zones'][0]['stages'][0]['items'][1]['state']=='PASS';assert d['supervision']['zones'][-1]['stages'][-1]['items'][-1]['title']=='ميل شرفة الدور';
 initial=json.loads(fixture.read_bytes());assert d['quantities']['items']==initial['quantities']['items'] if 'quantities' in initial else not d['quantities']['items'];(out/'project.json').write_bytes(payload)
 s('#importFile').set_input_files(str(out/'project.json'));g.wait_for_function('()=>projectSelect.options.length===2');c('#projectSupervision');assert g.locator('.supZone').count()==5;c('[data-sup-tab=snags]');assert g.locator('.supCard').count()==1
 g.reload();c('#showProjects');c('#projectSupervision');assert g.locator('.supZone').count()==5
 print(json.dumps({'full_report_pages':pages,'native_standin':native,'zones':5,'offline_requests':len(net),'errors':errors}));assert not errors and not net,(errors,net)
 b.close()
