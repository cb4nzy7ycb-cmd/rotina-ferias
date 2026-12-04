"""Fluxo principal só com teclado (dia 1, 05:48): check-in com desafio, cronômetro, lançamento manual, desfazer.

Uso: python3 tools/fluxo.py http://localhost:4173/rotina-ferias/
"""
import re
import sys
from playwright.sync_api import sync_playwright, expect

base = sys.argv[1]
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={'width': 390, 'height': 844}, timezone_id='America/Cuiaba', locale='pt-BR')
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.goto(f'{base}?demo=inicio&agora=2026-12-07T05:48#/hoje', wait_until='networkidle')

    def tab_ate(nome, limite=60):
        for _ in range(limite):
            pg.keyboard.press('Tab')
            r = pg.evaluate("document.activeElement?.getAttribute('aria-label') || document.activeElement?.textContent || ''")
            if nome in r:
                return
        raise AssertionError(f'não chegou em {nome!r} com Tab')

    # 1. check-in do Despertar: segurar Espaço 1,6 s, palavra do dia e, se errar, a soma
    tab_ate('Acordei: check-in de Despertar')
    pg.keyboard.press('Enter')
    pg.wait_for_timeout(200)
    pg.keyboard.down('Space'); pg.wait_for_timeout(1700); pg.keyboard.up('Space')
    # v1.1: palavra do dia; o foco está na primeira alternativa. Enter nela: se errar, cai na soma.
    pg.wait_for_timeout(450)
    pg.keyboard.press('Enter')
    pg.wait_for_timeout(300)
    if pg.get_by_label(re.compile(r'^Quanto é')).count():
        conta = pg.locator('.a-desafio').inner_text()
        a, b_ = [int(x) for x in re.findall(r'\d+', conta)]
        pg.keyboard.type(str(a + b_))
        pg.keyboard.press('Enter')
    expect(pg.get_by_role('button', name=re.compile(r'^Despertar, 05:48'))).to_be_visible()
    print('check-in ok')

    # 2. iniciar Inglês pelo teclado e pausar no cronômetro fixo
    pg.locator('body').focus()
    tab_ate('Iniciar Inglês')
    pg.keyboard.press('Enter')
    expect(pg.get_by_role('timer')).to_be_visible()
    tab_ate('Pausar Inglês')
    pg.keyboard.press('Enter')
    expect(pg.get_by_role('timer')).to_have_count(0)
    print('cronômetro ok')

    # 3. lançar 45 min de Direito pela folha de opções
    pg.locator('body').focus()
    tab_ate('Direito, 0 min de 3 h')
    pg.keyboard.press('Enter')
    tab_ate('Lançar tempo à mão')
    pg.keyboard.press('Enter')
    pg.wait_for_timeout(150)
    for _ in range(3):
        pg.get_by_role('button', name='Mais 5 min').press('Enter')
    pg.get_by_role('button', name='Lançar 45 min').press('Enter')
    expect(pg.get_by_role('button', name=re.compile(r'^Direito, 45 min de 3 h'))).to_be_visible()
    print('lançamento ok')

    # 4. desfazer pelo toast
    pg.get_by_role('button', name='Desfazer').click()
    expect(pg.get_by_role('button', name=re.compile(r'^Direito, 0 min de 3 h'))).to_be_visible()
    print('desfazer ok')

    # 5. Esc fecha folha e devolve o foco
    pg.get_by_role('button', name=re.compile(r'^Leitura,')).click()
    pg.wait_for_timeout(300)
    print('abertos:', [d.get_attribute('aria-label') or d.get_attribute('aria-labelledby') for d in pg.get_by_role('dialog').all()])
    pg.keyboard.press('Escape')
    pg.wait_for_timeout(300)
    print('depois do Esc:', [d.get_attribute('aria-label') or d.get_attribute('aria-labelledby') for d in pg.get_by_role('dialog').all()])
    expect(pg.get_by_role('dialog')).to_have_count(0)
    print('esc ok')

    print('erros:', errs or 'nenhum')
    b.close()
