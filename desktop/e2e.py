"""Drive the running desktop app over CDP.  usage: e2e.py OUTDIR -- command..."""
import sys, os, time, subprocess, json, urllib.request
from playwright.sync_api import sync_playwright
out = sys.argv[1]; cmd = sys.argv[sys.argv.index('--') + 1:]
os.makedirs(out, exist_ok=True)
port = 9333
inspect = 9334
files = os.path.abspath(out + '/files'); os.makedirs(files, exist_ok=True)
for f in os.listdir(files): os.remove(os.path.join(files, f))
# A Windows app under Wine sees the Linux filesystem as drive Z:
app_files = 'Z:' + files.replace('/', '\\') if cmd[0] == 'wine' else files
def start():
    log = open(out + '/app.log', 'a')
    p = subprocess.Popen(cmd + [f'--remote-debugging-port={port}', f'--inspect={inspect}'], stdout=log, stderr=log, start_new_session=True)
    for _ in range(180):
        try:
            if any(t.get('type') == 'page' and t['url'].startswith('app:') for t in json.load(urllib.request.urlopen(f'http://127.0.0.1:{port}/json', timeout=1))): return p
        except Exception: pass
        time.sleep(0.5)
    p.kill(); raise SystemExit('app did not start')
def stop(p, page, b):
    try: page.evaluate('window.close()')
    except Exception: pass
    try: p.wait(20)
    except Exception: p.kill()
def connect(pw):
    b = pw.chromium.connect_over_cdp(f'http://127.0.0.1:{port}')
    page = next(x for x in b.contexts[0].pages if x.url.startswith('app:'))
    return b, page
with sync_playwright() as pw:
    res = {}
    p = start(); b, page = connect(pw); errs = []
    page.on('pageerror', lambda e: errs.append(str(e)))
    page.on('console', lambda m: m.type == 'error' and errs.append(m.text))
    page.reload()
    page.wait_for_selector('#splash', timeout=15000)
    t0 = time.time()
    page.wait_for_timeout(1000); page.screenshot(path=out + '/splash-early.png')
    page.wait_for_timeout(max(0, int(3400 - (time.time() - t0) * 1000))); page.screenshot(path=out + '/splash-cage.png')
    page.wait_for_selector('#splash', state='detached', timeout=30000)
    res['splashSeconds'] = round(time.time() - t0, 1)
    page.wait_for_timeout(1500)
    res['url'] = page.url
    res['userAgent'] = page.evaluate('navigator.userAgent')
    res['bridge'] = page.evaluate('window.desktop && window.desktop.platform')
    res['noNode'] = page.evaluate('typeof require === "undefined" && typeof process === "undefined"')
    res['webgl2'] = page.evaluate('!!document.createElement("canvas").getContext("webgl2")')
    res['netBlocked'] = page.evaluate('fetch("https://example.com").then(()=>false,()=>true)')
    errs[:] = [e for e in errs if 'example.com' not in e]
    page.screenshot(path=out + '/main.png')
    page.evaluate('document.querySelector("#showSettings").click()'); page.wait_for_timeout(300)
    page.evaluate('document.querySelector("#openVerification").click()'); page.wait_for_timeout(800)
    res['verification'] = page.inner_text('#verifySummary')
    page.screenshot(path=out + '/verification.png')
    res['dialogs'] = subprocess.run(['node', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'patch-dialogs.mjs'), str(inspect), app_files], capture_output=True, text=True, timeout=30).stdout.strip()
    # Playwright diverts downloads to its own folder; hand them back to the app's Save dialog.
    b.new_browser_cdp_session().send('Browser.setDownloadBehavior', {'behavior': 'default'})
    W = lambda ms=1500: page.wait_for_timeout(ms)
    K = page.keyboard.press
    def js(c): page.evaluate(c); W()
    # close settings and verification, then exports through the real buttons
    js('document.querySelectorAll("dialog[open]").forEach(d=>d.close())')
    js('document.querySelector("#beamQuickDxf").click()')
    js('document.querySelector("#beamQuickPng").click()'); W()
    for el, btn in [('column', '#labQuickPng'), ('bridge', '#bridgeQuickPng'), ('beam', None)]:
        js(f'document.querySelector("#elementBar [data-el={el}]").click()')
        if btn: js(f'document.querySelector("{btn}").click()')
    K('Control+5'); W(500); page.click('#sampleVillaBtn'); W()
    K('Control+5'); W(500); K('Control+s'); W()
    K('Control+2'); W(); js('document.querySelector("#masterCSV").click()')
    K('Control+1'); W(); K('Control+p'); W(2500)
    page.screenshot(path=out + '/memo.png')
    page.click('#printMemo'); W(800); page.screenshot(path=out + '/pdf-choice.png'); page.click('#exportDialog [data-v=pdf]'); W(5000)
    js('document.querySelectorAll("dialog[open]").forEach(d=>d.close())')
    # open the saved project file again through the import control
    saved = [f for f in os.listdir(files) if f.endswith('.json')]
    if saved:
        before = page.locator('#projectSelect option').count()
        K('Control+5'); W(500); page.set_input_files('#importFile', os.path.join(files, saved[0])); W(2000)
        res['reimported'] = page.locator('#projectSelect option').count() == before + 1
    res['files'] = {f: [os.path.getsize(os.path.join(files, f)), open(os.path.join(files, f), 'rb').read(8).decode('latin1')] for f in sorted(os.listdir(files))}
    page.evaluate('localStorage.setItem("e2e-persist","yes")'); page.wait_for_timeout(1500)
    stop(p, page, b)
    p = start(); b, page = connect(pw); page.wait_for_selector('#splash', state='detached', timeout=30000); page.wait_for_timeout(500)
    res['persisted'] = page.evaluate('localStorage.getItem("e2e-persist")') == 'yes'
    page.evaluate('localStorage.removeItem("e2e-persist")')
    stop(p, page, b)
    res['errors'] = errs
    print(json.dumps(res, ensure_ascii=False, indent=1))
    kinds = {f.rsplit('.', 1)[-1] for f, v in res.get('files', {}).items() if v[0] > 0}
    checks = {
        'benchmarks': res.get('verification', '').startswith('58 / 58') and 'PASS' in res.get('verification', ''),
        'webgl2': res.get('webgl2'), 'no node in page': res.get('noNode'), 'network blocked': res.get('netBlocked'),
        'exports': {'pdf', 'dxf', 'png', 'csv', 'json'} <= kinds, 'project reopens': res.get('reimported'),
        'data persists': res.get('persisted'), 'no page errors': not res.get('errors'),
    }
    failed = [name for name, ok in checks.items() if not ok]
    if failed: sys.exit('FAILED: ' + ', '.join(failed))
    print('ALL CHECKS PASSED')
