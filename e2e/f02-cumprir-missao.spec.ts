// F02 Cumprir uma missão: check-in com desafio, cronômetro, lançamento manual, desfazer.
import { test, expect, abrirReal, fecharPainel, fazerCheckin, linha, axe } from './base';

test.describe('F02 cumprir uma missão', () => {
  test('F02-H1 check-in do Despertar às 05:48: segurar, resolver a soma, XP cheio (12 min antes do alvo, sem bônus)', async ({ page }) => {
    await abrirReal(page, '2026-12-07 05:48');
    await fecharPainel(page);
    await page.getByRole('button', { name: 'Acordei: check-in de Despertar' }).click();
    const dlg = page.getByRole('dialog', { name: 'Despertar' });
    await expect(dlg).toBeVisible();
    await axe(page, 'modal de check-in');
    await fazerCheckin(page, 'Acordei');
    await expect(linha(page, 'Despertar')).toHaveAccessibleName(/^Despertar, 05:48 · alvo 06:00 · 100%, Cumprida/);
    await expect(page.getByRole('status').filter({ hasText: 'Despertar às 05:48' })).toBeVisible();
    await expect(page.getByRole('progressbar', { name: '1 de 7 missões cumpridas' })).toBeVisible();
  });

  test('F02-E1 resposta errada troca a conta e não registra nada', async ({ page }) => {
    await abrirReal(page, '2026-12-07 05:48');
    await fecharPainel(page);
    await page.getByRole('button', { name: 'Acordei: check-in de Despertar' }).click();
    await fazerCheckin(page, 'Acordei', true);
    await expect(linha(page, 'Despertar')).toHaveAccessibleName(/Cumprida/);
  });

  test('F02-E2 soltar o botão antes de 1,5 s não avança', async ({ page }) => {
    await abrirReal(page, '2026-12-07 05:48');
    await fecharPainel(page);
    await page.getByRole('button', { name: 'Acordei: check-in de Despertar' }).click();
    const hold = page.getByRole('button', { name: /^Acordei, segure/ });
    await hold.hover(); await page.mouse.down(); await page.waitForTimeout(600); await page.mouse.up();
    await page.waitForTimeout(1200);
    await expect(page.getByText(/^Quanto é/)).toHaveCount(0);
  });

  test('F02-E3 fora da janela o check-in fica bloqueado com o motivo', async ({ page }) => {
    await abrirReal(page, '2026-12-07 04:30');
    await fecharPainel(page);
    await expect(page.getByRole('button', { name: 'Despertar: abre 05:00' })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Recolher: abre 22:00' })).toBeDisabled();
  });

  test('F02-E4 Recolher às 00:20 ainda conta para o dia que termina', async ({ page }) => {
    await abrirReal(page, '2026-12-08 00:20');
    await fecharPainel(page);
    await expect(page.getByRole('heading', { name: 'Dia 1 de 91' })).toBeVisible();
    await page.getByRole('button', { name: 'Fui deitar: check-in de Recolher' }).click();
    await fazerCheckin(page, 'Fui deitar');
    // 80 min depois do alvo das 23:00: falha, mas fica registrado
    await expect(linha(page, 'Recolher')).toHaveAccessibleName(/^Recolher, 00:20 · alvo 23:00 · 0%, Perdida/);
  });

  test('F02-H2 cronômetro: iniciar, trocar de missão pausa a anterior, encerrar', async ({ page }) => {
    await abrirReal(page, '2026-12-07 06:00');
    await fecharPainel(page);
    await page.getByRole('button', { name: 'Iniciar Inglês' }).click();
    const timer = page.getByRole('timer', { name: 'Inglês em andamento' });
    await expect(timer).toBeVisible();
    await page.clock.runFor(45 * 60_000);
    await expect(linha(page, 'Inglês')).toHaveAccessibleName(/^Inglês, 45 min de 3 h · faltam 2 h 15/);
    await page.getByRole('button', { name: 'Iniciar Direito' }).click();
    await expect(page.getByRole('timer', { name: 'Direito em andamento' })).toBeVisible();
    await expect(timer).toHaveCount(0);
    await page.clock.runFor(10 * 60_000);
    await page.getByRole('timer').getByRole('button', { name: 'Encerrar' }).click();
    await expect(page.getByRole('timer')).toHaveCount(0);
    await expect(linha(page, 'Direito')).toHaveAccessibleName(/^Direito, 10 min de 3 h/);
    await axe(page, 'hoje com tempo registrado');
  });

  test('F02-E5 toque duplo em Iniciar abre um trecho só', async ({ page }) => {
    await abrirReal(page, '2026-12-07 06:00');
    await fecharPainel(page);
    const b = page.getByRole('button', { name: 'Iniciar Leitura' });
    await b.dblclick();
    await page.clock.runFor(20 * 60_000);
    await expect(linha(page, 'Leitura')).toHaveAccessibleName(/^Leitura, 20 min de 2 h/);
    await linha(page, 'Leitura').click();
    await page.getByRole('menuitem', { name: /Histórico do dia/ }).or(page.getByRole('button', { name: /Histórico do dia/ })).click();
    await expect(page.getByRole('dialog', { name: 'Histórico: Leitura' }).getByRole('listitem')).toHaveCount(1);
  });

  test('F02-E6 o cronômetro sobrevive a fechar e reabrir o app', async ({ page, context }) => {
    await abrirReal(page, '2026-12-07 06:00');
    await fecharPainel(page);
    await page.getByRole('button', { name: 'Iniciar Direito' }).click();
    await expect(page.getByRole('timer', { name: 'Direito em andamento' })).toBeVisible();
    await page.close();
    const p2 = await context.newPage();
    await p2.clock.install({ time: new Date('2026-12-07T07:30:00-04:00') });
    await p2.goto('./#/hoje');
    await expect(p2.getByRole('timer', { name: 'Direito em andamento' })).toBeVisible();
    await expect(linha(p2, 'Direito')).toHaveAccessibleName(/^Direito, 1 h 30 de 3 h/);
  });

  test('F02-H3 lançar tempo à mão e desfazer pelo aviso', async ({ page }) => {
    await abrirReal(page, '2026-12-07 10:00');
    await fecharPainel(page);
    await linha(page, 'Inglês').click();
    await page.getByRole('button', { name: /Lançar tempo à mão/ }).click();
    const folha = page.getByRole('dialog', { name: 'Lançar tempo: Inglês' });
    await folha.getByRole('button', { name: 'Mais 5 min' }).click();
    await folha.getByLabel('Nota (opcional)').fill('Duolingo no ônibus 🚌 com acentuação');
    await axe(page, 'folha de lançar tempo');
    await folha.getByRole('button', { name: 'Lançar 35 min' }).click();
    await expect(linha(page, 'Inglês')).toHaveAccessibleName(/^Inglês, 35 min de 3 h/);
    await page.getByRole('status').getByRole('button', { name: 'Desfazer' }).click();
    await expect(linha(page, 'Inglês')).toHaveAccessibleName(/^Inglês, 0 min de 3 h/);
  });

  test('F02-H4 meta cumprida com excedente: missão cumprida e XP do dia sobe', async ({ page }) => {
    await abrirReal(page, '2026-12-07 10:00');
    await fecharPainel(page);
    await linha(page, 'Cardio').click();
    await page.getByRole('button', { name: /Lançar tempo à mão/ }).click();
    const folha = page.getByRole('dialog', { name: 'Lançar tempo: Cardio' });
    for (let i = 0; i < 4; i++) await folha.getByRole('button', { name: 'Mais 5 min' }).click();
    await folha.getByRole('button', { name: 'Lançar 50 min' }).click();
    await expect(linha(page, 'Cardio')).toHaveAccessibleName(/^Cardio, 50 min de 30 min · \+20 min, Cumprida/);
  });
});
