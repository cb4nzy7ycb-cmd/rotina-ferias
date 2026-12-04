// Cópia de segurança (exportar e importar) e funcionamento offline do PWA.
import { test, expect, abrirReal, fecharPainel, linha } from './base';
import { readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test.describe('Dados', () => {
  test('DAD-H1 exportar e importar num aparelho limpo restaura os registros, sem token no arquivo', async ({ page, browser }, info) => {
    await abrirReal(page, '2026-12-07 10:00');
    await fecharPainel(page);
    await linha(page, 'Direito').click();
    await page.getByRole('button', { name: /Lançar tempo à mão/ }).click();
    await page.getByRole('dialog', { name: 'Lançar tempo: Direito' }).getByRole('button', { name: 'Lançar 30 min' }).click();
    await page.goto('./#/ajustes');
    const baixando = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Exportar' }).click();
    const arq = await baixando;
    expect(arq.suggestedFilename()).toBe('gradus-2026-12-07.json');
    const caminho = info.outputPath('copia.json');
    await arq.saveAs(caminho);
    const texto = await readFile(caminho, 'utf8');
    expect(texto).not.toMatch(/github_pat|token/i);

    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const p2 = await ctx.newPage();
    await p2.clock.install({ time: new Date('2026-12-07T10:05:00-04:00') });
    await p2.goto('./#/hoje');
    await fecharPainel(p2);
    await p2.goto('./#/ajustes');
    await p2.locator('input[type=file]').setInputFiles(caminho);
    await p2.getByRole('dialog', { name: 'Importar registros?' }).getByRole('button', { name: 'Importar' }).click();
    await expect(p2.getByRole('status').filter({ hasText: /registro\(s\) importados/ })).toBeVisible();
    await p2.goto('./#/hoje');
    await expect(linha(p2, 'Direito')).toHaveAccessibleName(/^Direito, 30 min de 3 h/);
    // importar de novo não duplica
    await p2.goto('./#/ajustes');
    await p2.locator('input[type=file]').setInputFiles(caminho);
    await p2.getByRole('dialog', { name: 'Importar registros?' }).getByRole('button', { name: 'Importar' }).click();
    await expect(p2.getByRole('status').filter({ hasText: 'Nada novo no arquivo' })).toBeVisible();
    await ctx.close();
  });

  test('DAD-N1 arquivo que não é do Gradus é recusado com mensagem', async ({ page }) => {
    await abrirReal(page, '2026-12-07 10:00');
    await fecharPainel(page);
    await page.goto('./#/ajustes');
    const ruim = join(tmpdir(), `gradus-ruim-${Date.now()}.json`);
    await writeFile(ruim, '{"qualquer": 1}');
    await page.locator('input[type=file]').setInputFiles(ruim);
    await page.getByRole('dialog', { name: 'Importar registros?' }).getByRole('button', { name: 'Importar' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'O arquivo não tem a lista de eventos do Gradus.' })).toBeVisible();
  });
});

test.describe('PWA', () => {
  test('PWA-H1 depois da primeira visita, abre sem rede e grava offline', async ({ page, context }, info) => {
    await abrirReal(page, '2026-12-07 10:00');
    await fecharPainel(page);
    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await page.reload();
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    await context.setOffline(true);
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Dia 1 de 91' })).toBeVisible();
    await page.getByRole('button', { name: 'Iniciar Leitura' }).click();
    await expect(page.getByRole('timer', { name: 'Leitura em andamento' })).toBeVisible();
    await context.setOffline(false);
    void info;
  });

  test('PWA-H2 manifesto instalável com ícones e escopo do GitHub Pages', async ({ page, request }) => {
    await page.goto('./');
    const href = await page.locator('link[rel=manifest]').getAttribute('href');
    const r = await request.get(new URL(href!, page.url()).toString());
    expect(r.ok()).toBe(true);
    const m = await r.json();
    expect(m).toMatchObject({ name: 'Gradus', display: 'standalone', lang: 'pt-BR' });
    for (const i of m.icons) expect((await request.get(new URL(i.src, r.url()).toString())).ok(), i.src).toBe(true);
    expect(await page.locator('link[rel=apple-touch-icon]').count()).toBeGreaterThan(0);
  });
});
