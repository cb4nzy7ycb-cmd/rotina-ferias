import sys
from playwright.sync_api import sync_playwright
url, out = sys.argv[1], sys.argv[2]
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={'width': 390, 'height': 844}, device_scale_factor=2)
    errs = []
    pg.on('console', lambda m: errs.append(f'{m.type}: {m.text}') if m.type in ('error', 'warning') else None)
    pg.on('pageerror', lambda e: errs.append(f'pageerror: {e}'))
    pg.goto(url, wait_until='networkidle')
    pg.wait_for_timeout(600)
    pg.screenshot(path=out, full_page=True)
    h = pg.evaluate('document.body.scrollHeight')
    print('altura', h); print('\n'.join(errs) or 'sem erros no console')
    b.close()
