"""Runs the built app in Chromium with a stand-in Android bridge (not a device test).
Needs Playwright. Usage: npm run build && python3 scripts/qa-android.py <project.json> <outdir>"""
import base64, json, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

project, out = Path(sys.argv[1]).resolve(), Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True)
URL = Path('dist/index.html').resolve().as_uri()
BRIDGE = """
window.__calls=[];window.__back=null;
const methods=n=>n.map(name=>({name,rtype:name==='addListener'?'callback':'promise'}));
window.androidBridge={postMessage(){}};
window.Capacitor={PluginHeaders:[
 {name:'App',methods:methods(['addListener','exitApp','removeAllListeners'])},
 {name:'Filesystem',methods:methods(['writeFile','addListener'])},
 {name:'Share',methods:methods(['share'])},
 {name:'NativeFiles',methods:methods(['save','print'])}],
 nativePromise(p,m,o){__calls.push([p,m,o]);return Promise.resolve(p==='Filesystem'?{uri:'file:///cache/'+o.path}:p==='NativeFiles'&&m==='save'?{saved:true}:{});},
 nativeCallback(p,m,o,cb){if(p==='App'&&o.eventName==='backButton')__back=cb;return 'id';}};
"""
INSETS = """(()=>{const r=document.documentElement;for(const [k,v] of Object.entries({top:48,right:0,bottom:48,left:0}))r.style.setProperty('--safe-area-inset-'+k,v+'px');
 for(const [pos,label] of [['top:0','9:41   ● camera   100%'],['bottom:0','◁   ○   □  (system bar stand-in)']]){const d=document.createElement('div');d.className='fakebar';d.textContent=label;d.style.cssText=`position:fixed;left:0;right:0;${pos};height:48px;z-index:2147483647;background:#000c;color:#fff;text-align:center;font:13px/48px sans-serif;direction:ltr;pointer-events:none`;r.append(d);}})()"""
# Visible controls that stick into either system bar.
COLLIDE = """[...document.querySelectorAll('button,select,h1,h2')].filter(e=>{const r=e.getBoundingClientRect();if(!r.width||!r.height)return false;const x=r.left+r.width/2;
 return [r.top+2,r.bottom-2].some(y=>(y<48||y>innerHeight-48)&&e.contains(document.elementFromPoint(x,y)));}).map(e=>e.id||e.textContent.slice(0,30))"""
results = {}
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    c = b.new_context(viewport={'width': 412, 'height': 915}, device_scale_factor=2, has_touch=True, is_mobile=True, offline=True)
    c.add_init_script(BRIDGE)
    g = c.new_page(); g.set_default_timeout(8000); errors = []; net = []
    g.on('pageerror', lambda e: errors.append(str(e)))
    g.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    g.on('request', lambda r: net.append(r.url) if r.url.startswith(('http:', 'https:')) else None)
    tap = lambda s: g.locator(s).first.tap()
    collisions = {}
    def shot(n):
        g.wait_for_timeout(350); collisions[n] = g.evaluate(COLLIDE); g.screenshot(path=out / (n + '.png'), scale='css')
    def back():
        g.evaluate('__back({canGoBack:false})'); g.wait_for_timeout(120)
    opened = lambda: g.evaluate("[...document.querySelectorAll('dialog[open]')].map(d=>d.id)")
    g.goto(URL); g.wait_for_timeout(500); g.evaluate(INSETS)
    assert g.evaluate('!!__back'), 'back listener not registered'
    assert g.evaluate("!importFile.hasAttribute('accept')")
    shot('01-launch')
    tap('#showProjects'); g.locator('#importFile').set_input_files(str(project)); g.wait_for_function('()=>projectSelect.options.length===1')
    shot('02-projects')
    def export(button, how='save'):
        n = g.evaluate('__calls.length'); tap(button); g.locator('#exportDialog').wait_for()
        if how == 'save' and 'csv' in button.lower(): shot('05-export-chooser')
        tap(f'#exportDialog [data-v="{how}"]')
        last = 'share' if how == 'share' else 'save'
        g.wait_for_function(f"()=>__calls.slice({n}).some(c=>c[1]==='{last}')")
        calls = g.evaluate(f'__calls.slice({n})')
        write = next(o for pl, m, o in calls if m == 'writeFile'); data = base64.b64decode(write['data'])
        assert write['directory'] == 'CACHE' and write['path'].startswith('exports/')
        (out / write['path'].split('/')[-1]).write_bytes(data)
        results[write['path'].split('/')[-1]] = {'bytes': len(data), 'via': how}
        return data
    assert json.loads(export('#exportProject'))['format'] == 'structura-project'
    export('#exportProject', 'share')
    tap('#projectQuant'); assert export('#quantCSV').startswith(b'\xef\xbb\xbf')
    back(); assert opened() == ['projectDialog'], opened()
    tap('#projectPath'); assert 'pathDialog' in opened(); back(); assert opened() == ['projectDialog']
    tap('#printProject'); g.wait_for_function('()=>!printMemo.disabled'); shot('06-report')
    tap('#printMemo'); g.wait_for_function("()=>__calls.some(c=>c[0]==='NativeFiles'&&c[1]==='print')")
    back(); assert opened() == ['projectDialog']; back(); assert opened() == []
    tap('#showToolbox'); assert opened() == ['toolboxDialog']; back(); assert opened() == []
    tap('#showSection'); shot('03-section')
    assert b'<svg' in export('#saveSectionSVG'); assert export('#saveSectionPNG')[:4] == b'\x89PNG'
    assert b'AC1015' in export('#saveSectionDXF')
    g.select_option('#dxfVersion','R12'); assert b'AC1009' in export('#saveSectionDXF','share')
    tap('#showSection') if not opened() else None
    n = g.evaluate('__calls.length'); tap('#saveSectionSVG'); back()
    assert opened() == ['sectionDialog'] and g.evaluate('__calls.length') == n, 'back must cancel only the chooser'
    back(); assert opened() == []
    # Exit needs two presses on the start screen.
    back(); shot('04-back-to-exit'); assert not g.evaluate("__calls.some(c=>c[1]==='exitApp')")
    back(); assert g.evaluate("__calls.some(c=>c[1]==='exitApp')")
    # Game mode is gone: no leftover controls, its saved progress is deleted, projects stay.
    assert g.evaluate("!document.querySelector('#toggleGame,#togglePro,#landing,#gameSummary,[data-mute]')")
    g.evaluate("localStorage.setItem('.structura.campaign.v4','{}')"); g.reload(); g.wait_for_timeout(500); g.evaluate(INSETS)
    assert g.evaluate("Object.keys(localStorage)") == ['.structura.projects.v5']
    assert g.locator('#app').is_visible() and g.evaluate("JSON.parse(localStorage.getItem('.structura.projects.v5')).projects.length") == 1
    for i, mode in enumerate(['beam','slab','flat','stairs','column','pad','bridge']):
        g.select_option('#mode', mode); g.wait_for_timeout(350); shot(f'07-{i+1}-{mode}')
    g.set_viewport_size({'width': 915, 'height': 412}); shot('08-landscape')
    b.close()
report = {'exports': results, 'bar_collisions': collisions, 'errors': errors, 'network': net}
print(json.dumps(report, ensure_ascii=False))
assert not errors and not net and not any(collisions.values()), report
