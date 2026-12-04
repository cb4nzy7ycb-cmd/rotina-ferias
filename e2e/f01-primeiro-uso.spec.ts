// F01 Novo usuário chega ao programa (no clone: programa pré-carregado, sem questionário).
import { test, expect, abrirReal, fecharPainel, axe } from './base';

test.describe('F01 primeiro uso', () => {
  test('F01-H1 antes do início: contagem, checklist e prévia das 7 missões do dia 1', async ({ page }) => {
    await abrirReal(page, '2026-12-05 21:00');
    await expect(page.getByText('O programa começa em 2 dias')).toBeVisible();
    await expect(page.getByText(/Dia 1 de 91: segunda, 07\/12\. Fim em 07\/03\./)).toBeVisible();
    const previa = page.getByRole('region', { name: 'Missões do dia 1' });
    for (const m of ['Despertar', 'Recolher', 'Treino de força', 'Cardio', 'Inglês', 'Direito', 'Leitura']) {
      await expect(previa.getByRole('button', { name: new RegExp(`^${m}`) }).first()).toBeVisible();
    }
    await axe(page, 'antes do início');
  });

  test('F01-H2 dia 1 às 05:30: Painel do Sistema abre o dia, um toque leva à lista', async ({ page }) => {
    await abrirReal(page, '2026-12-07 05:30');
    const painel = page.getByRole('dialog', { name: 'Dia 1 aberto' });
    await expect(painel).toBeVisible();
    await expect(painel.getByText('Dia 1/91 · Semana 1/13')).toBeVisible();
    await axe(page, 'painel do dia 1');
    await fecharPainel(page);
    await expect(page.getByRole('heading', { name: 'Dia 1 de 91' })).toBeVisible();
    await expect(page.getByRole('progressbar', { name: '0 de 7 missões cumpridas' })).toBeVisible();
    await axe(page, 'hoje, dia 1');
  });

  test('F01-E1 recarregar no meio do dia não mostra o Painel de novo nem duplica o programa', async ({ page }) => {
    await abrirReal(page, '2026-12-07 05:30');
    await fecharPainel(page);
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Dia 1 de 91' })).toBeVisible();
    await page.waitForTimeout(800);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByRole('progressbar', { name: '0 de 7 missões cumpridas' })).toBeVisible();
  });

  test('F01-E2 aparelho em outro fuso: o app segue o fuso de Cuiabá', async ({ browser }) => {
    const ctx = await browser.newContext({ timezoneId: 'Europe/Lisbon', locale: 'pt-BR', viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    // 09:30 em Lisboa = 05:30 em Cuiabá: dia 1 já começou (em Lisboa ainda seria 07/12 também, mas a janela é a de Cuiabá)
    await page.clock.install({ time: new Date('2026-12-07T09:30:00Z') });
    await page.goto('./#/hoje');
    await fecharPainel(page);
    await expect(page.getByRole('heading', { name: 'Dia 1 de 91' })).toBeVisible();
    // 06:59 UTC = 02:59 em Cuiabá: ainda é 06/12, antes do início
    const p2 = await ctx.newPage();
    await p2.clock.install({ time: new Date('2026-12-07T06:59:00Z') });
    await p2.goto('./#/hoje');
    await expect(p2.getByText('O programa começa amanhã')).toBeVisible();
    await ctx.close();
  });

  test('F01-E3 largura de celular pequeno (320 px) sem rolagem horizontal', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await abrirReal(page, '2026-12-07 05:30');
    await fecharPainel(page);
    const larg = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(larg).toBeLessThanOrEqual(320);
  });
});
