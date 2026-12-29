"""UI walk-through of the desktop layer in Chromium.  usage: shots.py OUTDIR"""
import sys, os, json
from playwright.sync_api import sync_playwright
out = sys.argv[1]; os.makedirs(out, exist_ok=True)
page_url = 'file://' + os.path.abspath(os.path.join(os.path.dirname(__file__), 'app/index.html'))
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    errs = []; report = {}
    for w, h, tag in [(1440, 900, 'lg'), (960, 640, 'min')]:
        pg = b.new_page(viewport={'width': w, 'height': h})
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(page_url); pg.wait_for_selector('#splash', state='detached', timeout=30000); pg.wait_for_timeout(1500)
        shot = lambda n: (pg.wait_for_timeout(1200), pg.screenshot(path=f'{out}/{tag}-{n}.png'))
        shot('design')
        # nothing interactive in the shell may be clipped or covered
        report[tag] = pg.evaluate('''[...document.querySelectorAll('#elementBar button,#bottomNav button,#edition button,.proCmd button,#check')]
          .filter(e=>e.getClientRects().length).filter(e=>{const r=e.getBoundingClientRect(),t=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return !(t&&(e===t||e.contains(t)))})
          .map(e=>e.id||e.textContent.trim().slice(0,20))''')
        pg.keyboard.press('Control+k'); pg.keyboard.type('عمود'); shot('palette'); pg.keyboard.press('Enter'); shot('column')
        for key, n in [('Control+5', 'projects'), ('Control+4', 'tools')]:
            pg.keyboard.press(key); shot(n)
        pg.keyboard.press('Escape')
        if tag == 'lg':
            pg.keyboard.press('Control+5'); pg.click('#sampleVillaBtn'); pg.wait_for_timeout(800)
            pg.keyboard.press('Control+2'); shot('quantities'); pg.keyboard.press('Control+3'); shot('supervision')
            pg.keyboard.press('Control+1'); pg.keyboard.press('Control+Shift+D'); shot('dark')
            pg.keyboard.press('Alt+ArrowUp'); shot('dark-prev')
            pg.keyboard.press('Control+Enter'); shot('dark-results')
        pg.close()
    b.close()
    print(json.dumps({'covered': report, 'errors': errs}, ensure_ascii=False))
