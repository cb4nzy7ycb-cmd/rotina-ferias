// v1.2: avulsas de Força contadas em repetições (pedido do Luca na academia, 120 de antebraço).
import { test, expect, abrirReal, fecharPainel, axe } from './base';

test.describe('Avulsas de Força em repetições', () => {
  test('REP-H1 Força troca o tempo por repetições; 120 de antebraço rendem 12 XP', async ({ page }) => {
    await abrirReal(page, '2026-12-07 17:30');
    await fecharPainel(page);
    await page.getByRole('region', { name: /^Avulsas/ }).getByRole('button', { name: 'Registrar' }).click();
    const f = page.getByRole('dialog', { name: 'Registrar avulsa' });
    // fora de Força, continua o tempo
    await expect(f.getByRole('button', { name: 'Iniciar cronômetro' })).toBeVisible();
    await f.getByLabel('Atividade').fill('Antebraço');
    await f.getByRole('radio', { name: 'Outra' }).click();
    await f.getByRole('radio', { name: 'Força' }).click();
    // em Força, some o cronômetro e entram as repetições
    await expect(f.getByRole('button', { name: 'Iniciar cronômetro' })).toHaveCount(0);
    await expect(f.getByRole('group', { name: 'Minutos para lançar' })).toHaveCount(0);
    await expect(f.getByRole('textbox', { name: 'Repetições' })).toBeVisible();
    await axe(page, 'avulsa de força');
    // sem número: erro legível, nada gravado
    await f.getByRole('button', { name: 'Lançar repetições' }).click();
    await expect(f.getByRole('alert').filter({ hasText: 'Informe de 1 a 2000 repetições.' })).toBeVisible();
    // letras são ignoradas; atalhos somam
    await f.getByRole('textbox', { name: 'Repetições' }).fill('1a0');
    await expect(f.getByRole('textbox', { name: 'Repetições' })).toHaveValue('10');
    await f.getByRole('button', { name: 'Somar 100 repetições' }).click();
    await f.getByRole('button', { name: 'Somar 10 repetições' }).click();
    await expect(f.getByRole('textbox', { name: 'Repetições' })).toHaveValue('120');
    await expect(f.getByText('+12 XP por 120 repetições, em Força.')).toBeVisible();
    await f.getByRole('button', { name: 'Lançar 120 repetições' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Antebraço: 120 repetições' }).first()).toBeVisible();
    const sec = page.getByRole('region', { name: /^Avulsas · 120 repetições/ });
    await expect(sec.getByText('Antebraço')).toBeVisible();
    await expect(sec.getByText('Outra · 120 repetições · +12 XP')).toBeVisible();
    // a linha de Força não oferece cronômetro, e sim lançar mais
    await expect(sec.getByRole('button', { name: 'Continuar Antebraço' })).toHaveCount(0);
    await sec.getByRole('button', { name: 'Lançar mais repetições de Antebraço' }).click();
    const f2 = page.getByRole('dialog', { name: 'Registrar avulsa' });
    await expect(f2.getByLabel('Atividade')).toHaveValue('Antebraço');
    await expect(f2.getByRole('radio', { name: 'Força' })).toHaveAttribute('aria-checked', 'true');
    await expect(f2.getByRole('list', { name: 'Lançadas hoje' }).getByText('120 repetições')).toBeVisible();
    await f2.getByRole('textbox', { name: 'Repetições' }).fill('30');
    await f2.getByRole('button', { name: 'Lançar 30 repetições' }).click();
    await expect(page.getByRole('region', { name: /^Avulsas · 150 repetições/ }).getByText('Outra · 150 repetições · +15 XP')).toBeVisible();
  });

  test('REP-E1 desfazer um lançamento errado pela folha da atividade', async ({ page }) => {
    await abrirReal(page, '2026-12-07 17:30');
    await fecharPainel(page);
    await page.getByRole('region', { name: /^Avulsas/ }).getByRole('button', { name: 'Registrar' }).click();
    const f = page.getByRole('dialog', { name: 'Registrar avulsa' });
    await f.getByLabel('Atividade').fill('Antebraço');
    await f.getByRole('radio', { name: 'Força' }).click();
    await f.getByRole('textbox', { name: 'Repetições' }).fill('500');
    await f.getByRole('button', { name: 'Lançar 500 repetições' }).click();
    const sec = page.getByRole('region', { name: /^Avulsas/ });
    await expect(sec.getByText(/500 repetições · \+50 XP/)).toBeVisible();
    await sec.getByRole('button', { name: 'Lançar mais repetições de Antebraço' }).click();
    const f2 = page.getByRole('dialog', { name: 'Registrar avulsa' });
    await f2.getByRole('button', { name: /^Desfazer: 500 repetições às 17:30/ }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Registro desfeito' }).first()).toBeVisible();
    await expect(page.getByRole('region', { name: /^Avulsas/ }).getByText('Antebraço')).toHaveCount(0);
  });

  test('REP-E2 voltar de Força para outro atributo devolve o tempo', async ({ page }) => {
    await abrirReal(page, '2026-12-07 15:00');
    await fecharPainel(page);
    await page.getByRole('region', { name: /^Avulsas/ }).getByRole('button', { name: 'Registrar' }).click();
    const f = page.getByRole('dialog', { name: 'Registrar avulsa' });
    await f.getByRole('radio', { name: 'Força' }).click();
    await expect(f.getByRole('textbox', { name: 'Repetições' })).toBeVisible();
    await f.getByRole('radio', { name: 'PIBIC' }).click(); // categoria volta o atributo padrão (Inteligência)
    await expect(f.getByRole('textbox', { name: 'Repetições' })).toHaveCount(0);
    await expect(f.getByRole('button', { name: /Lançar 30 min à mão/ })).toBeVisible();
  });
});
