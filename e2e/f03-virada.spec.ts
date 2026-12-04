// F03 Virada do dia: fechamento, Painel do Sistema, penalidade, dias com o app fechado, cronômetro atravessando a virada.
import { test, expect, abrirReal, abrirDemo, fecharPainel, linha, axe, cuiaba } from './base';

test.describe('F03 virada do dia', () => {
  test('F03-H1 com o app aberto, a virada das 03:00 fecha o dia 1 e anuncia a penalidade', async ({ page }) => {
    await abrirReal(page, '2026-12-08 02:50');
    await fecharPainel(page);
    await expect(page.getByRole('heading', { name: 'Dia 1 de 91' })).toBeVisible();
    await page.clock.fastForward('00:11:00');
    await page.clock.runFor(61_000); // dois ciclos do recálculo de 30 s
    const painel = page.getByRole('dialog', { name: 'Dia 2 aberto' });
    await expect(painel).toBeVisible();
    await expect(painel.getByRole('region', { name: 'Sistema: Dia 1 não cumprido' })).toBeVisible();
    await expect(painel.getByRole('region', { name: 'Hard Mode: Missão de Penalidade' })).toBeVisible();
    await axe(page, 'painel de fechamento');
    await fecharPainel(page);
    await expect(page.getByRole('heading', { name: 'Dia 2 de 91' })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Penalidade: \+30 min de cardio/ })).toBeVisible();
  });

  test('F03-E1 app fechado por 3 dias: o Painel lista os dias fechados', async ({ page, context }) => {
    await abrirReal(page, '2026-12-07 05:30');
    await fecharPainel(page);
    await page.close();
    const p2 = await context.newPage();
    await p2.clock.install({ time: cuiaba('2026-12-10 08:00') });
    await p2.goto('./#/hoje');
    const painel = p2.getByRole('dialog', { name: 'Dia 4 aberto' });
    await expect(painel).toBeVisible();
    await expect(painel.getByRole('region', { name: 'Sistema: 3 dias fechados' })).toBeVisible();
    for (const n of [1, 2, 3]) await expect(painel.getByText(new RegExp(`^Dia ${n} · `))).toBeVisible();
  });

  test('F03-E2 cronômetro rodando atravessa a virada: o tempo é dividido entre os dois dias', async ({ page }) => {
    await abrirReal(page, '2026-12-08 02:30');
    await fecharPainel(page);
    await page.getByRole('button', { name: 'Iniciar Direito' }).click();
    await page.clock.runFor(60 * 60_000);
    await fecharPainel(page);
    await expect(page.getByRole('heading', { name: 'Dia 2 de 91' })).toBeVisible();
    await expect(page.getByRole('timer', { name: 'Direito em andamento' })).toBeVisible();
    await expect(linha(page, 'Direito')).toHaveAccessibleName(/^Direito, 30 min de 3 h/);
    await page.getByRole('button', { name: 'seg 7, não cumprido' }).click();
    await expect(page.getByText(/Dia 1, seg, 07 dez · só leitura/)).toBeVisible();
    await expect(linha(page, 'Direito')).toHaveAccessibleName(/^Direito, 30 min de 3 h/);
  });

  test('F03-H2 Missão de Penalidade cumprida no cronômetro', async ({ page }) => {
    await abrirDemo(page, 'penalidade');
    const pen = page.getByRole('button', { name: /^Penalidade: \+30 min de cardio/ });
    await expect(pen).toBeVisible();
    await page.getByRole('button', { name: 'Iniciar Penalidade: +30 min de cardio' }).click();
    await page.waitForTimeout(300);
    // o relógio da demo anda em tempo real; lança à mão para não esperar 30 min
    await page.getByRole('timer').getByRole('button', { name: 'Encerrar' }).click();
    await pen.click();
    await page.getByRole('button', { name: /Lançar tempo à mão/ }).click();
    await page.getByRole('dialog', { name: 'Lançar tempo: Penalidade' }).getByRole('button', { name: 'Lançar 30 min' }).click();
    await expect(pen).toHaveAccessibleName(/Cumprida/);
    // a penalidade não conta para a meta do Cardio
    await expect(linha(page, 'Cardio')).toHaveAccessibleName(/^Cardio, 0 min de 30 min/);
  });

  test('F03-E3 trecho que atravessou a virada: o histórico de hoje não oferece um desfazer que falha', async ({ page, erros }) => {
    await abrirReal(page, '2026-12-08 02:30');
    await fecharPainel(page);
    await page.getByRole('button', { name: 'Iniciar Direito' }).click();
    await page.clock.runFor(60 * 60_000);
    await fecharPainel(page);
    await page.getByRole('timer').getByRole('button', { name: 'Encerrar' }).click();
    await linha(page, 'Direito').click();
    await page.getByRole('button', { name: /Histórico do dia/ }).click();
    const hist = page.getByRole('dialog', { name: 'Histórico: Direito' });
    await expect(hist.getByText(/^03:00 a 03:30 · 30 min/)).toBeVisible();
    await expect(hist.getByText(/começou no dia anterior/)).toBeVisible();
    await expect(hist.getByRole('button', { name: /^Desfazer/ })).toHaveCount(0);
    void erros;
  });

  test('F03-E4 cronômetro esquecido por mais de 4 h: encerrado no teto e o Painel pede o horário real', async ({ page, context }) => {
    await abrirReal(page, '2026-12-07 08:00');
    await fecharPainel(page);
    await page.getByRole('button', { name: 'Iniciar Leitura' }).click();
    await expect(page.getByRole('timer', { name: 'Leitura em andamento' })).toBeVisible();
    await page.close();
    const p2 = await context.newPage();
    await p2.clock.install({ time: cuiaba('2026-12-07 13:30') });
    await p2.goto('./#/hoje');
    const dlg = p2.getByRole('dialog', { name: 'Cronômetro além do teto' });
    await expect(dlg).toBeVisible();
    await expect(dlg.getByText(/começou às 08:00 e foi encerrado no teto, às 12:00/)).toBeVisible();
    await dlg.getByLabel('Horário de fim').fill('09:30');
    await dlg.getByRole('button', { name: 'Confirmar' }).click();
    await expect(p2.getByRole('timer')).toHaveCount(0);
    await expect(linha(p2, 'Leitura')).toHaveAccessibleName(/^Leitura, 1 h 30 de 2 h/);
  });
});
