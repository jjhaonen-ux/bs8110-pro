"""Tests the installed Windows executable. No test code or debug flags ship in it."""
import json
import os
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

import pymupdf as fitz
from PIL import ImageGrab
from playwright.sync_api import sync_playwright
from pywinauto import Desktop

exe = Path(sys.argv[1])
work = Path('tauri-test').resolve()
visuals = work / 'visuals'
visuals.mkdir(parents=True, exist_ok=True)
endpoint = 'http://127.0.0.1:9335'
app = 'http://tauri.localhost/'
env = os.environ | {
    'WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS': '--remote-debugging-port=9335 --use-angle=swiftshader --enable-unsafe-swiftshader',
    'WEBVIEW2_USER_DATA_FOLDER': str(work / 'webview2-profile'),
    'NO_PROXY': '127.0.0.1,localhost',
}
opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))


def start(playwright):
    process = subprocess.Popen([str(exe)], env=env)
    last = None
    for attempt in range(80):
        try:
            with opener.open(endpoint + '/json/list', timeout=0.5) as response:
                targets = json.load(response)
                last = [(t.get('type'), t.get('url')) for t in targets]
                if any((url or '').startswith(app) for _, url in last):
                    browser = playwright.chromium.connect_over_cdp(endpoint, timeout=8000)
                    page = next(p for c in browser.contexts for p in c.pages if p.url.startswith(app))
                    print('WebView2 target:', page.url, flush=True)
                    return process, page
        except (OSError, ValueError) as exc:
            last = str(exc)
        if attempt == 0 or attempt % 10 == 9:
            print('WebView2 startup:', last, flush=True)
        if process.poll() is not None:
            raise RuntimeError(f'App exited {process.returncode}')
        time.sleep(0.5)
    print('Window titles:', [w.window_text() for w in Desktop(backend='win32').windows() if w.window_text()], flush=True)
    try:
        ImageGrab.grab().save(visuals / 'startup-failure.png')
    finally:
        process.kill()
    raise RuntimeError(f'No app WebView2 target. Last result: {last}')


def stop(process, page):
    try:
        page.close(run_before_unload=True)
        process.wait(10)
    except Exception:
        process.kill()
        process.wait(10)


def export(click, filename, cancel=False):
    path = work / filename
    path.unlink(missing_ok=True)
    click()
    dialog = Desktop(backend='win32').window(title='BS8110 Pro: Save file', class_name='#32770')
    dialog.wait('visible', timeout=18)
    if cancel:
        dialog.child_window(control_id=2).click()
        dialog.wait_not('visible', timeout=10)
        assert not path.exists()
        return
    edits = [e for e in dialog.descendants(class_name='Edit') if e.is_visible() and e.is_enabled()]
    ext = path.suffix
    name_edit = next((e for e in edits if e.window_text().lower().endswith(ext)), None)
    if name_edit is None and len(edits) == 1:
        name_edit = edits[0]
    if name_edit is None:
        raise RuntimeError(f'Could not locate Save dialog file name for {ext}: {[e.window_text() for e in edits]}')
    name_edit.set_edit_text(str(path))
    dialog.child_window(control_id=1).click()
    dialog.wait_not('visible', timeout=10)
    for _ in range(100):
        if path.is_file() and path.stat().st_size > 0:
            break
        time.sleep(.1)
    assert path.is_file() and path.stat().st_size > 0, f'Missing {filename}'
    return path


with sync_playwright() as pw:
    p, page = start(pw)
    errs = []
    page.on('pageerror', lambda e: errs.append(str(e)))
    try:
        page.reload()
        page.wait_for_selector('#splash', timeout=15000)
        page.wait_for_timeout(2750)
        page.screenshot(path=visuals / 'splash.png')
        page.wait_for_selector('#splash', state='detached', timeout=30000)
        page.wait_for_timeout(500)
        assert page.evaluate('window.desktop?.platform') == 'win32'
        assert page.evaluate('typeof require === "undefined" && typeof process === "undefined"')
        assert page.evaluate('!!document.createElement("canvas").getContext("webgl2")')
        assert page.evaluate('fetch("https://example.com").then(()=>false,()=>true)')
        page.screenshot(path=visuals / 'main.png')
        page.evaluate('document.querySelector("#showSettings").click()')
        page.evaluate('document.querySelector("#openVerification").click()')
        summary = page.locator('#verifySummary').inner_text(timeout=10000)
        assert summary.startswith('58 / 58') and 'PASS' in summary, summary
        page.evaluate('document.querySelectorAll("dialog[open]").forEach(d=>d.close())')
        page.keyboard.press('Control+k')
        assert page.locator('#cmdk').is_visible()
        page.keyboard.press('Escape')
        def js_click(selector):
            page.evaluate('(s)=>document.querySelector(s).click()', selector)
        export(lambda: js_click('#beamQuickDxf'), 'cancel.dxf', cancel=True)
        dxf = export(lambda: js_click('#beamQuickDxf'), 'beam.dxf')
        assert b'SECTION' in dxf.read_bytes()
        for el, selector in [('beam','#beamQuickPng'),('column','#labQuickPng'),('bridge','#bridgeQuickPng')]:
            js_click(f'#elementBar [data-el={el}]')
            page.wait_for_timeout(950)
            png = export(lambda: js_click(selector), f'{el}.png')
            assert png.read_bytes().startswith(b'\x89PNG\r\n\x1a\n')
        js_click('#elementBar [data-el=beam]')
        page.keyboard.press('Control+5')
        page.click('#sampleVillaBtn')
        page.wait_for_timeout(1000)
        page.keyboard.press('Control+5')
        project = export(lambda: page.keyboard.press('Control+s'), 'project.json')
        assert isinstance(json.loads(project.read_text(encoding='utf-8-sig')), dict)
        page.keyboard.press('Control+2')
        page.wait_for_timeout(600)
        export(lambda: js_click('#masterCSV'), 'quantities.csv')
        page.keyboard.press('Control+1')
        page.keyboard.press('Control+p')
        page.locator('#printMemo').wait_for(timeout=12000)
        page.screenshot(path=visuals / 'memo.png')
        page.click('#printMemo')
        page.screenshot(path=visuals / 'pdf-choice.png')
        pdf = export(lambda: page.locator('#exportDialog [data-v=pdf]').click(), 'memo.pdf')
        # Wait for the native print completion, not just creation of an empty file.
        for _ in range(100):
            if pdf.read_bytes().rstrip().endswith(b'%%EOF'):
                break
            time.sleep(.1)
        with fitz.open(pdf) as doc:
            assert len(doc) > 0
            assert len(doc[0].get_text().strip()) > 40, 'Blank PDF or missing text'
            assert 590 <= doc[0].rect.width <= 600 and 835 <= doc[0].rect.height <= 850, doc[0].rect
            doc[0].get_pixmap().save(visuals / 'pdf-page.png')
        page.evaluate('document.querySelectorAll("dialog[open]").forEach(d=>d.close())')
        page.keyboard.press('Control+5')
        before = page.locator('#projectSelect option').count()
        page.set_input_files('#importFile', project)
        page.wait_for_function('(n)=>document.querySelector("#projectSelect").options.length===n+1', arg=before)
        page.evaluate('localStorage.setItem("e2e-persist", "yes")')
        page.wait_for_timeout(1000)
        assert not errs, errs
    finally:
        stop(p, page)
    time.sleep(3)
    p, page = start(pw)
    try:
        page.wait_for_selector('#splash', timeout=15000)
        page.locator('#splash canvas').click(position={'x':15, 'y':15})
        page.wait_for_selector('#splash', state='detached', timeout=5000)
        assert page.evaluate('localStorage.getItem("e2e-persist")') == 'yes'
    finally:
        stop(p, page)
    print(f'PASS: {summary}; splash, WebGL2, network containment, native save/cancel, three PNGs, DXF/CSV/JSON, A4 PDF, project reopen, local storage across restart')
