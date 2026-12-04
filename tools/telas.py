"""Capturas das telas do clone para replica/clone-screens/ (etapa diff) e checagem do console.

Uso: python3 tools/telas.py http://localhost:4173/rotina-ferias/ ../replica/clone-screens [filtro]
Cada captura abre o app em modo demonstração (?demo=<cenário>), num banco separado.
"""
import sys
from playwright.sync_api import sync_playwright

base, saida = sys.argv[1], sys.argv[2]
filtro = sys.argv[3] if len(sys.argv) > 3 else ''

# (id, cenário, hash, ação opcional, largura)
CASOS = [
    ('S11-hoje', 'meio', '#/hoje', None),
    ('S11-hoje-dia1', 'inicio', '#/hoje', None),
    ('S11-antes', 'antes', '#/hoje', None),
    ('S11-penalidade', 'penalidade', '#/hoje', None),
    ('S12-opcoes', 'meio', '#/hoje', 'opcoes'),
    ('S12-historico', 'meio', '#/hoje', 'historico'),
    ('S12-banco', 'meio', '#/hoje', 'banco'),
    ('S12-treino', 'meio', '#/hoje', 'treino'),
    ('S13-editor', 'meio', '#/missao/leitura', None),
    ('S13-nova', 'meio', '#/missao/nova', 'erro-editor'),
    ('S14-nivel', 'meio', '#/hoje', 'nivel'),
    ('S15-passado', 'meio', '#/hoje/2026-12-11', None),
    ('S16-perfil', 'meio', '#/perfil', None),
    ('S17-insights', 'meio', '#/insights', None),
    ('S17-vazio', 'inicio', '#/insights', None),
    ('S18-painel', 'penalidade', '#/hoje', 'painel'),
    ('S19-regras', 'meio', '#/regras', None),
    ('S23-ajustes', 'meio', '#/ajustes', None),
    ('checkin', 'inicio', '#/hoje', 'checkin'),
    ('avulsa', 'meio', '#/hoje', 'avulsa'),
]

erros_total = 0
with sync_playwright() as p:
    b = p.chromium.launch()
    for largura in (390, 1440):
        for (nome, cen, hash_, acao) in CASOS:
            if filtro and filtro not in nome:
                continue
            if largura == 1440 and nome not in ('S11-hoje', 'S16-perfil', 'S17-insights', 'S23-ajustes'):
                continue
            ctx = b.new_context(viewport={'width': largura, 'height': 844}, device_scale_factor=2, timezone_id='America/Cuiaba', locale='pt-BR')
            pg = ctx.new_page()
            errs = []
            pg.on('console', lambda m: errs.append(f'{m.type}: {m.text}') if m.type in ('error', 'warning') else None)
            pg.on('pageerror', lambda e: errs.append(f'pageerror: {e}'))
            extra = '&painel=1' if acao == 'painel' else '&nivel=1' if acao == 'nivel' else ''
            if acao == 'checkin':
                extra = '&agora=2026-12-07T05:48'
            pg.goto(f'{base}?demo={cen}{extra}{hash_}', wait_until='networkidle')
            pg.wait_for_timeout(500)
            if acao == 'opcoes':
                pg.get_by_role('button', name='Leitura,', exact=False).first.click()
            elif acao == 'historico':
                pg.get_by_role('button', name='Inglês,', exact=False).first.click()
                pg.get_by_role('button', name='Histórico do dia').click()
            elif acao == 'banco':
                pg.get_by_role('button', name='Leitura,', exact=False).first.click()
            elif acao == 'treino':
                pg.get_by_role('button', name='Treino de força', exact=False).first.click()
                pg.get_by_role('button', name='Treino do dia').click()
            elif acao == 'erro-editor':
                pg.get_by_role('button', name='Criar missão').click()
            elif acao == 'checkin':
                pg.get_by_role('button', name='Acordei: check-in de Despertar').click()
                pg.wait_for_timeout(200)
                hold = pg.get_by_role('button', name='Acordei, segure', exact=False)
                hold.hover(); pg.mouse.down(); pg.wait_for_timeout(1700); pg.mouse.up()
            elif acao == 'avulsa':
                pg.get_by_role('button', name='Registrar').click()
            pg.wait_for_timeout(450)
            sufixo = '' if largura == 390 else '-1440'
            pg.screenshot(path=f'{saida}/{nome}{sufixo}.png', full_page=acao is None)
            erros_total += len(errs)
            print(f'{nome}{sufixo}:', '; '.join(errs) or 'ok')
            ctx.close()
    b.close()
print('erros no console:', erros_total)
