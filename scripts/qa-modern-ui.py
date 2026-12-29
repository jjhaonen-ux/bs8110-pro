"""Comprehensive 390px mobile UI/UX QA for BS8110 Pro modern shell.
Tests all 5 bottom nav tabs, all 10 modes, Light & Dark themes, 3D/2D/Charts switcher,
Quick Presets, Accordions, invalid-input toast, zero horizontal overflow, zero console errors,
and white-background PDF print emulation in dark mode."""
import json, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
uri = Path('dist/index.html').resolve().as_uri()
errors = []
net = []
overflows = {}

with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True, is_mobile=True, offline=True)
    g = ctx.new_page()
    g.set_default_timeout(10000)
    g.on('pageerror', lambda e: errors.append(f'PAGEERROR: {e}'))
    g.on('console', lambda m: errors.append(f'CONSOLE: {m.text}') if m.type == 'error' else None)
    g.on('request', lambda r: net.append(r.url) if r.url.startswith(('http:', 'https:')) else None)

    def check_overflow(label):
        ov = g.evaluate("() => document.documentElement.scrollWidth - window.innerWidth")
        if ov > 1:
            overflows[label] = ov

    g.goto(uri)
    g.locator('#bottomNav button').first.wait_for()
    g.wait_for_timeout(400)

    # 1. Light mode Design beam 3D / 2D / Charts + preset + invalid input toast
    g.evaluate("document.documentElement.dataset.theme='light'; document.dispatchEvent(new CustomEvent('themechange',{detail:'light'}))")
    g.wait_for_timeout(300)
    assert g.locator('#beamHud .hudBadge').is_visible(), 'HUD badge missing'
    g.screenshot(path=out / '01-design-beam-light-3d.png')
    check_overflow('beam-light-3d')

    g.locator('[data-bvp="2d"]').click()
    g.wait_for_timeout(250)
    assert g.locator('#beamInline2d .inlineSvgWrap svg').is_visible(), 'Inline 2D beam missing'
    g.screenshot(path=out / '02-design-beam-light-2d.png')
    check_overflow('beam-light-2d')

    g.locator('[data-bvp="charts"]').click()
    g.wait_for_timeout(250)
    assert g.locator('#beamChart svg').count() >= 2, 'Inline charts beam missing'
    g.screenshot(path=out / '03-design-beam-light-charts.png')
    check_overflow('beam-light-charts')

    g.locator('[data-bvp="3d"]').click()
    g.locator('[data-bpreset="1"]').click()  # T-Beam (1200x600) preset
    g.wait_for_timeout(300)
    assert 'قالب' in g.locator('#nativeToast').inner_text(), 'Preset toast missing'
    g.screenshot(path=out / '03b-tbeam-light-3d.png')
    g.locator('[data-bvp="2d"]').click()
    g.wait_for_timeout(200)
    assert 'T-beam' in g.locator('#beamInline2d').inner_text() or 'T-' in g.locator('#beamInline2d').inner_html()
    g.screenshot(path=out / '03c-tbeam-light-2d.png')
    g.locator('[data-bvp="3d"]').click()

    # Test Auto-Design & Section Compare modals
    g.locator('#beamAutoDesign').click()
    g.wait_for_timeout(250)
    assert g.locator('#optDialog[open]').is_visible(), 'Auto-design dialog missing'
    g.screenshot(path=out / '03d-autodesign-modal.png')
    g.locator('[data-opt-close]').click()

    g.locator('#beamCompare').click()
    g.wait_for_timeout(250)
    assert g.locator('.cmpCard').count() == 3, 'Expected 3 compare cards'
    g.screenshot(path=out / '03e-compare-modal.png')
    g.locator('[data-opt-close]').click()

    # Test invalid numeric input toast feedback
    num_in = g.locator('#fields input[type=number][data-number=b]').first
    num_in.fill('99999')
    num_in.press('Tab')
    g.wait_for_timeout(200)
    assert g.locator('#nativeToast').is_visible() and 'بين' in g.locator('#nativeToast').inner_text(), 'Validation toast missing'

    # 2. Dark mode Design beam + all 11 modes incl. ribbed slab
    g.locator('#themeToggle').click()
    g.wait_for_timeout(300)
    assert g.locator('html').get_attribute('data-theme') == 'dark'
    g.screenshot(path=out / '04-design-beam-dark-3d.png')
    check_overflow('beam-dark-3d')

    modes = ['beam', 'slab', 'ribbed', 'flat', 'stairs', 'column', 'pad', 'bridge', 'continuous', 'combined', 'wall']
    for m in modes:
        g.locator(f'#elementBar [data-el="{m}"]').click()
        g.wait_for_timeout(320)
        check_overflow(f'mode-{m}-dark')
        if m == 'ribbed':
            g.screenshot(path=out / '04b-ribbed-dark-3d.png')
            g.locator('[data-lvp="2d"]').click()
            g.wait_for_timeout(220)
            g.screenshot(path=out / '04c-ribbed-dark-2d.png')
            g.locator('[data-lvp="3d"]').click()
        if m == 'continuous':
            g.locator('[data-lvp="charts"]').click()
            g.wait_for_timeout(250)
            g.screenshot(path=out / '05-continuous-dark-charts.png')
            g.locator('[data-lvp="3d"]').click()
        if m == 'column':
            g.locator('[data-ltab="3"]').click()
            g.locator('[data-lset="biax"][data-lval="true"]').click()
            g.wait_for_timeout(200)
            g.locator('[data-lvp="charts"]').click()
            g.wait_for_timeout(250)
            g.screenshot(path=out / '06-column-nm-dark.png')
            g.locator('[data-lvp="3d"]').click()
        if m == 'bridge':
            g.screenshot(path=out / '07-bridge-dark.png')
        if m == 'wall':
            g.screenshot(path=out / '08-wall-dark.png')

    # 3. Test all 5 Bottom Navigation Tabs (empty project first, then with project)
    g.locator('#bottomNav [data-nav="tools"]').click()
    g.wait_for_timeout(250)
    assert g.locator('#toolboxDialog.tabPane[open]').is_visible()
    g.screenshot(path=out / '09-tab-tools-dark.png')
    check_overflow('tab-tools')

    g.locator('#bottomNav [data-nav="quantities"]').click()
    g.wait_for_timeout(250)
    assert g.locator('#projectDialog.tabPane[open]').is_visible(), 'Should prompt to create project'

    # Create project inside Project tab with Beam + Ribbed slab
    g.fill('#newProjectName', 'مشروع فيلا حديثة')
    g.locator('#newProject button').click()
    g.wait_for_timeout(250)
    g.fill('#newElementName', 'B1')
    g.select_option('#newElementType', 'beam')
    g.locator('#newElement button').click()
    g.wait_for_timeout(250)
    g.fill('#newElementName', 'RS1')
    g.select_option('#newElementType', 'ribbed')
    g.locator('#newElement button').click()
    g.wait_for_timeout(250)
    g.screenshot(path=out / '10-tab-project-dark.png')
    check_overflow('tab-project')

    # Verify BBS (BS 8666 SVGs), 1D Cutting Stock SVG, and Project DXF button
    g.locator('#projectQuant').click()
    g.wait_for_timeout(300)
    assert g.locator('#quantDialog[open]').is_visible()
    assert g.locator('.bbsShapeSvg').count() >= 3, 'BS 8666 SVG shapes missing'
    assert g.locator('.cutPlanSvg').is_visible(), 'Cutting stock SVG missing'
    assert g.locator('#projectDXFBtn').is_visible(), 'Project DXF button missing'
    g.screenshot(path=out / '10b-bbs-cutting-stock-dark.png')
    g.locator('#cuttingStockBox').scroll_into_view_if_needed()
    g.wait_for_timeout(150)
    g.screenshot(path=out / '10c-cutting-stock-dark.png')
    g.locator('[data-close="quantDialog"]').click()

    g.locator('#bottomNav [data-nav="quantities"]').click()
    g.wait_for_timeout(300)
    assert g.locator('#masterDialog.tabPane[open]').is_visible()
    g.screenshot(path=out / '11-tab-quantities-dark.png')
    check_overflow('tab-quantities')

    g.locator('#bottomNav [data-nav="supervision"]').click()
    g.wait_for_timeout(300)
    assert g.locator('#supDialog.tabPane[open]').is_visible()
    g.screenshot(path=out / '12-tab-supervision-dark.png')
    check_overflow('tab-supervision')

    # Return to Design and verify PDF white paper in dark mode
    g.locator('#bottomNav [data-nav="design"]').click()
    g.wait_for_timeout(250)
    assert not g.locator('dialog.tabPane[open]').count()

    # Check white background on PDF memo while dark mode is ON
    g.locator('#headPdf').click()
    g.wait_for_function("() => !printMemo.disabled")
    g.wait_for_timeout(200)
    bg = g.locator('#memoPages .memoPaper').first.evaluate("e => getComputedStyle(e).backgroundColor")
    assert bg == 'rgb(255, 255, 255)', f'Memo bg in dark mode was {bg}'
    g.screenshot(path=out / '13-memo-white-in-dark.png')
    g.locator('[data-close="memoDialog"]').click()

    # Also test light mode project & supervision tab
    g.locator('#themeToggle').click()
    g.wait_for_timeout(200)
    g.locator('#bottomNav [data-nav="supervision"]').click()
    g.wait_for_timeout(250)
    g.screenshot(path=out / '14-tab-supervision-light.png')
    g.locator('#bottomNav [data-nav="design"]').click()
    g.locator('#elementBar [data-el="beam"]').click()
    g.wait_for_timeout(300)
    g.screenshot(path=out / '15-design-beam-light-final.png')

    b.close()

report = {
    'viewport': '390x844',
    'modes_tested': 11,
    'tabs_tested': 5,
    'memo_bg_in_dark': bg,
    'overflows': overflows,
    'errors': errors,
    'network': net,
}
print(json.dumps(report, ensure_ascii=False, indent=2))
assert not errors, f'JS errors: {errors}'
assert not net, f'External requests: {net}'
assert not overflows, f'Horizontal overflows: {overflows}'
