"""Exercise the installed Windows EXE through real Windows windows and file dialogs."""
from _ctypes import COMError
import json
import os
import re
import subprocess
import sys
import time
from pathlib import Path

import pymupdf
from PIL import Image, ImageGrab
from pywinauto import Desktop, keyboard, mouse
from pywinauto.timings import TimeoutError as UIATimeout

exe = Path(sys.argv[1])
work = Path('tauri-test').resolve()
visuals = work / 'visuals'
visuals.mkdir(parents=True, exist_ok=True)
uia = Desktop(backend='uia')
win32 = Desktop(backend='win32')
title = 'BS8110 Pro · Tauri'
env = os.environ | {
    'WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS': '--force-renderer-accessibility --use-angle=swiftshader --enable-unsafe-swiftshader',
    'WEBVIEW2_USER_DATA_FOLDER': str(work / 'webview2-profile'),
}


def eventually(fn, label, seconds=20):
    end = time.monotonic() + seconds
    while time.monotonic() < end:
        try:
            result = fn()
        except COMError:
            # Opening or closing a Chromium dialog invalidates UIA elements mid-enumeration.
            result = None
        if result is not None and result is not False:
            return result
        time.sleep(.35)
    raise RuntimeError(f'Timed out: {label}')


def start(name):
    p = subprocess.Popen([str(exe)], env=env)
    native = win32.window(title=title)
    native.wait('visible', timeout=25)
    native.set_focus()
    native.maximize()
    time.sleep(2.35)
    ImageGrab.grab().save(visuals / name)
    return p, uia.window(title=title).wrapper_object()


def stop(p):
    try:
        win32.window(title=title).close()
        p.wait(12)
    except Exception:
        p.kill()
        p.wait(10)


def button(root, pattern, control='Button'):
    def match():
        return next((x for x in root.descendants(control_type=control)
                     if x.is_enabled() and x.is_visible() and re.search(pattern, x.window_text())), None)
    return eventually(match, pattern)


def activate(root, pattern):
    b = button(root, pattern)
    try:
        b.invoke()
    except (COMError, AttributeError):
        button(root, pattern).click_input()
    time.sleep(.4)


def keys(keys_string):
    keyboard.send_keys(keys_string, pause=.03)
    time.sleep(.35)


def filename_dialog(save=True):
    dlg = win32.window(title='BS8110 Pro: Save file' if save else 'Open', class_name='#32770')
    dlg.wait('visible', timeout=25)
    return dlg


def commit_name(dlg, path):
    edits = [e for e in dlg.descendants(class_name='Edit') if e.is_visible() and e.is_enabled()]
    eligible = [e for e in edits if e.window_text().lower().endswith(path.suffix)]
    if not eligible and len(edits) == 1:
        eligible = edits
    if len(eligible) == 1:
        eligible[0].set_edit_text(str(path))
        dlg.child_window(control_id=1).click()
    else:
        dlg.set_focus()
        keys('%n')
        keys('^a')
        keys(str(path))
        keys('{ENTER}')
    try:
        dlg.wait_not('visible', timeout=2)
    except UIATimeout:
        # Shell dialogs can discard the first synthetic click while still populating.
        if dlg.exists(timeout=.5) and dlg.is_visible():
            dlg.child_window(control_id=1).click_input()
        dlg.wait_not('visible', timeout=10)


def export(action, filename, cancel=False):
    print('Testing native export:', filename, flush=True)
    path = work / filename
    path.unlink(missing_ok=True)
    action()
    dlg = filename_dialog()
    if cancel:
        dlg.child_window(control_id=2).click()
        dlg.wait_not('visible', timeout=10)
        return
    commit_name(dlg, path)
    eventually(lambda: path.is_file() and path.stat().st_size > 0, path.name)
    return path


p, root = start('splash.png')
try:
    time.sleep(8)
    mouse.click(coords=(340, 230))
    time.sleep(1)
    button(root, '^تصدير المذكرة الحسابية PDF$')
    ImageGrab.grab().save(visuals / 'main.png')
    activate(root, '^تصدير المذكرة الحسابية PDF$')
    button(root, '^طباعة / PDF$')
    ImageGrab.grab().save(visuals / 'memo.png')
    def choose_pdf():
        activate(root, '^طباعة / PDF$')
        button(root, '^حفظ ملف PDF$')
        ImageGrab.grab().save(visuals / 'pdf-choice.png')
        activate(root, '^حفظ ملف PDF$')
    pdf = export(choose_pdf, 'memo.pdf')
    eventually(lambda: pdf.read_bytes().rstrip().endswith(b'%%EOF'), 'complete PDF')
    print('Native PDF saved with complete trailer.', flush=True)
    with pymupdf.open(pdf) as doc:
        assert len(doc) > 0
        assert len(doc[0].get_text().strip()) > 40, 'Blank PDF or missing text'
        assert 590 <= doc[0].rect.width <= 600 and 835 <= doc[0].rect.height <= 850, doc[0].rect
        doc[0].get_pixmap().save(visuals / 'pdf-page.png')
    print('Verified A4 PDF with readable text.', flush=True)
    memo = button(root, 'المذكرة الحسابية', 'Window')
    activate(memo, '^إغلاق$')
    export(lambda: activate(root, '^تصدير DXF$'), 'cancel.dxf', cancel=True)
    dxf = export(lambda: activate(root, '^تصدير DXF$'), 'beam.dxf')
    assert b'SECTION' in dxf.read_bytes()
    for el, select in [('beam', None), ('column', '^الأعمدة الخرسانية$'), ('bridge', '^الجسر المعدني$')]:
        if select:
            activate(root, select)
            time.sleep(1)
        png = export(lambda: activate(root, '^حفظ صورة$'), f'{el}.png')
        with Image.open(png) as picture:
            assert picture.format == 'PNG' and min(picture.size) > 50
            assert picture.convert('RGB').getextrema() != ((0, 0), (0, 0), (0, 0))
    activate(root, '^المشروع$')
    activate(root, 'مشروع فيلا تجريبي')
    time.sleep(1)
    # The workspace remains open in the current app; Ctrl+S is the common shortcut.
    project = export(lambda: activate(root, 'تصدير المشروع'), 'project.json')
    saved = json.loads(project.read_text(encoding='utf-8-sig'))
    assert saved['format'] == 'structura-project' and len(saved['elements']) == 5
    activate(root, '^دفتر الكميات الموحّد$')
    csv = export(lambda: activate(root, '^تصدير CSV$'), 'quantities.csv')
    assert len(csv.read_text(encoding='utf-8-sig').splitlines()) > 2
    print('Native CSV saved.', flush=True)
    qty = button(root, '^حاسبة الكميات$', 'Window')
    activate(qty, '^إغلاق$')
    activate(root, '^المشروع$')
    # Give the web view real focus, then use the app's Ctrl+O shortcut.
    # The import button may be below the scroll viewport on the CI screen.
    mouse.click(coords=(630, 98))
    keys('^o')
    print('Opening exported JSON from the Windows file picker.', flush=True)
    path = filename_dialog(save=False)
    commit_name(path, project)
    imported = saved['name'] + ' (2)'
    def imported_visible(r):
        return next((x.window_text() for x in r.descendants() if imported in x.window_text()), None)
    eventually(lambda: imported_visible(root), 'independent reimport')
    ImageGrab.grab().save(visuals / 'project-reopened.png')
    print('PASS: benchmarks, native save/cancel, three PNGs, DXF/CSV/JSON, A4 PDF, project reopened.', flush=True)
except Exception:
    ImageGrab.grab().save(visuals / 'test-failure.png')
    print('Accessible UI at failure:', [(x.element_info.control_type, x.window_text()) for x in root.descendants()[:80]], flush=True)
    print('Native windows at failure:', [w.window_text() for w in win32.windows() if w.window_text()][:20], flush=True)
    raise
finally:
    stop(p)

p, root = start('splash-after-restart.png')
try:
    mouse.click(coords=(340, 230))
    time.sleep(.8)
    button(root, '^تصدير المذكرة الحسابية PDF$')
    activate(root, '^المشروع$')
    eventually(lambda: imported_visible(root), 'project persists after restart')
    print('PASS: project persists after restart and splash can be dismissed.', flush=True)
    activate(root, '^التصميم$')
    activate(root, '^الإعدادات$')
    activate(root, 'Verification')
    summary = eventually(lambda: next((x.window_text() for x in root.descendants(control_type='Text') if re.search(r'58\s*/\s*58.*PASS|PASS.*58\s*/\s*58', x.window_text())), None), '58 / 58 PASS')
    print('Benchmarks:', summary, flush=True)
    ImageGrab.grab().save(visuals / 'verification.png')
finally:
    stop(p)
