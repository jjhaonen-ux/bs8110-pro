"""Phase 9 smoke in offline Chromium (software WebGL). Pass output directory."""
import json,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
 b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']);g=b.new_page(viewport={'width':412,'height':915},has_touch=True,is_mobile=True,offline=True,accept_downloads=True,reduced_motion='reduce')
 errors=[];net=[];g.on('pageerror',lambda x:errors.append(str(x)));g.on('console',lambda x:errors.append(x.text) if x.type=='error' else None);g.on('request',lambda x:net.append(x.url) if x.url.startswith(('https:','http:')) else None)
 g.goto(Path('dist/index.html').resolve().as_uri());s=lambda s:g.locator(s).first;c=lambda k:s(k).click();shot=lambda name:g.screenshot(path=out/f'{name}.png')
 c('#showToolbox');assert '4T16' in s('#pickOut').inner_text();shot('01-toolbox-picker');c('[data-p9=converter]');s('#convFrom').select_option('tonf');s('#convTo').select_option('kN');assert s('#convOut').inner_text()=='9.80665 kN';shot('02-toolbox-units');c('[data-p9=references]');s('#refKind').select_option('bond');s('#refQuery').fill('C35 type 2');assert s('#refOut').locator('tbody tr').count()==1;shot('03-toolbox-tables');c('[data-close=toolboxDialog]')
 c('[data-tab=steel]');f=s('input[type=number][data-number=nBot]');f.fill('6');f.press('Tab');c('[data-set=layerMode][data-val=single]');assert s('#beamAutoLayers').is_visible();assert s('#detailLive').is_visible();shot('04-congestion');c('#beamAutoLayers');assert '493 mm' in s('#live').inner_text();shot('05-two-layer-3d');c('#check');assert '5+1' in s('.phase9Details').inner_text();g.locator('.phase9Details').scroll_into_view_if_needed();shot('06-detail-results');c('#close');c('#showSection');shot('07-section-dxf');
 for v in ('R12','R2000'):
  s('#dxfVersion').select_option(v)
  with g.expect_download() as stream:c('#saveSectionDXF')
  stream.value.save_as(out/f'beam-{v}.dxf')
  assert stream.value.suggested_filename.endswith(f'{v}.dxf')
 c('[data-close=sectionDialog]');c('#showProjects');s('#newProjectName').fill('Phase 9 QA');c('#newProject button');s('#newElementName').fill('B9');c('#newElement button');c('#projectQuant');s('#quantScope').select_option(label='B9');s('#dt-lapMethod').select_option('code');s('#dt-lapCount').fill('1');s('#dt-anchorEnds').select_option('1');c('#detailForm button');assert 'حُفظت' in s('#quantStatus').inner_text();assert '1600' in s('#quantTables').inner_text() or '800' in s('#quantTables').inner_text();shot('08-bbs');c('[data-close=quantDialog]');c('[data-close=projectDialog]');c('#printElement');g.wait_for_function('()=>!printMemo.disabled');
 assert g.locator('#printRoot .phase9Details').count()==1
 g.emulate_media(media='print');g.pdf(path=out/'phase9-proof.pdf',prefer_css_page_size=True,print_background=True);pages=g.locator('#printRoot .memoPaper').count(); b.close()
assert not errors and not net,(errors,net)
print(json.dumps({'offline_requests':net,'console_errors':errors,'pdf_pages':pages,'checks':'Picker, units, reference search, 2 layers, same live d, DXF downloads, stored BBS settings, PDF'}))
