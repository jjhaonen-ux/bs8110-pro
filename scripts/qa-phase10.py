"""Offline Chromium smoke; optional Android bridge stand-in. No Android device involved."""
import base64,json,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True);fixture=Path(sys.argv[2]);native='--native' in sys.argv
bridge=Path('scripts/qa-android.py').read_text().split('BRIDGE = """',1)[1].split('"""',1)[0]
with sync_playwright() as p:
 b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
 ctx=b.new_context(viewport={'width':412,'height':915},has_touch=True,is_mobile=True,offline=True,accept_downloads=True,reduced_motion='reduce');
 if native:ctx.add_init_script(bridge)
 g=ctx.new_page();g.set_default_timeout(8500);errors=[];net=[];g.on('pageerror',lambda x:errors.append(str(x)));g.on('console',lambda x:errors.append(x.text) if x.type=='error' else None);g.on('request',lambda x:net.append(x.url) if x.url.startswith(('https:','http:')) else None)
 g.goto(Path('dist/index.html').resolve().as_uri());s=lambda x:g.locator(x).first;c=lambda k:s(k).click();shot=lambda name:g.screenshot(path=out/f'{name}.png');fld=lambda n:s(f'#masterForm [name="{n}"]')
 def dl(sel,how='save'):
  if native:
   n=g.evaluate('__calls.length');c(sel);c(f'#exportDialog [data-v="{how}"]');g.wait_for_function(f'()=>__calls.length>={n+2}');calls=g.evaluate(f'__calls.slice({n})');assert calls[-1][1]==how,calls[-1][1];return base64.b64decode(calls[0][2]['data'])
  with g.expect_download() as d:c(sel)
  return Path(d.value.path()).read_bytes()
 def add(group,kind,name):
  c(f'[data-mqt={group}]');s('#masterNewKind').select_option(kind);c('#masterAdd');fld('name').fill(name)
 def save():
  c('#masterForm button[type=submit]');assert 'حُفظ البند' in s('#masterStatus').inner_text(),s('#masterStatus').inner_text()
 c('#showProjects');s('#importFile').set_input_files(str(fixture));g.wait_for_function('()=>projectSelect.options.length===1');c('#openMaster');assert 'حديد' in s('#masterResult').inner_text()
 add('earth','earth','حفر قاعدة F1');k=fld('source').locator('option').nth(1).get_attribute('value');fld('source').select_option(k);save();assert 'ردم مدموك' in s('#masterResult').inner_text();shot('earthworks')
 add('masonry','masonry','جدار الدرج');fld('location').fill('الدور الأول');c('#mqAddOpening');fld('ol0').fill('1');fld('oh0').fill('2');fld('waste').fill('10');save();assert '10' in s('#masterResult').inner_text();shot('masonry')
 add('finishes','plaster','لياسة الدرج');k=fld('source').locator('option').nth(1).get_attribute('value');fld('source').select_option(k);fld('faces').select_option('2') if fld('faces').evaluate('(e)=>e.tagName')=='SELECT' else fld('faces').fill('2');save();assert '20' in s('#masterResult').inner_text()
 add('finishes','tile','بلاط الدرج');fld('method').select_option('mortar');s('#masterForm [name=fill]').wait_for();save()
 add('insulation','roll','عزل السطح');save();fld('waste').fill('12');fld('waste').press('Tab');assert ('حُفظ' in s('#masterStatus').inner_text());
 c('[data-mqt=master]');shot('master'); csv=dl('#masterCSV',how='share' if native else 'save');assert csv.startswith(b'\xef\xbb\xbf');assert 'جدار الدرج' in csv.decode('utf-8-sig');assert 'NaN' not in csv.decode('utf-8-sig');(out/'quantities.csv').write_bytes(csv)
 c('#masterPDF');g.locator('#masterPreview[open]').wait_for();shot('pdf-preview'); pages=g.locator('#printRoot .mqPrint').count();assert pages>2;assert g.evaluate("[...document.querySelectorAll('#masterPages .mqPrint>div')].every(x=>x.scrollHeight<=x.clientHeight+2)")
 if native:
  c('#masterPrint');g.wait_for_function("()=>__calls.some(c=>c[0]==='NativeFiles'&&c[1]==='print')");g.evaluate('__back({canGoBack:false});__back({canGoBack:false});');assert g.locator('#projectDialog[open]').count()==1
 else:
  g.emulate_media(media='print');g.pdf(path=out/'quantities.pdf',prefer_css_page_size=True,print_background=True);g.emulate_media(media='screen');c('[data-close=masterPreview]');c('[data-close=masterDialog]');
 payload=dl('#exportProject');d=json.loads(payload);assert d['version']==4;assert len(d['quantities']['items'])==5;assert d['quantities']['items'][-1]['waste']==12;assert d['quantities']['items'][1]['location']=='الدور الأول';assert d['quantities']['items'][1]['openings'][0]['H']==2
 (out/'project.json').write_bytes(payload)
 s('#importFile').set_input_files(str(out/'project.json'));g.wait_for_function('()=>projectSelect.options.length===2');c('#openMaster');assert '20' in s('#masterResult').inner_text();c('[data-close=masterDialog]');g.reload();c('#showProjects');assert s('#projectSelect').locator('option').count()==2;c('#openMaster');assert 'حديد' in s('#masterResult').inner_text()
 print(json.dumps({'pages':pages,'native_standin':native,'items':len(d['quantities']['items']),'offline_requests':len(net),'errors':errors}));assert not errors and not net,(errors,net)
 b.close()
