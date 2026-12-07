// v1.3: avulsas concluídas ficam verdes, como as missões diárias e as bônus (pedido do Luca, 07/12).
import { test, expect, abrirReal, fecharPainel } from './base';

const linha = (page: import('@playwright/test').Page, titulo: string) =>
  page.getByRole('region', { name: /^Avulsas/ }).locator('.a-avulsa', { hasText: titulo });

test.describe('Avulsas concluídas em verde', () => {
  test('VERDE-1 avulsa de repetições lançada fica verde', async ({ page }) => {
    await abrirReal(page, '2026-12-07 17:30');
    await fecharPainel(page);
    await page.getByRole('region', { name: /^Avulsas/ }).getByRole('button', { name: 'Registrar' }).click();
    const f = page.getByRole('dialog', { name: 'Registrar avulsa' });
    await f.getByLabel('Atividade').fill('Antebraço');
    await f.getByRole('radio', { name: 'Força' }).click();
    await f.getByRole('textbox', { name: 'Repetições' }).fill('120');
    await f.getByRole('button', { name: 'Lançar 120 repetições' }).click();
    const l = linha(page, 'Antebraço');
    await expect(l).toHaveAttribute('data-feita', 'true');
    await expect(l).toHaveCSS('border-top-color', 'rgb(95, 191, 138)');
    await expect(l.locator('.a-avulsa__icone')).toHaveCSS('color', 'rgb(95, 191, 138)');
  });

  test('VERDE-2 avulsa de tempo: em andamento não é verde; pausada fica verde', async ({ page }) => {
    await abrirReal(page, '2026-12-07 15:00');
    await fecharPainel(page);
    await page.getByRole('region', { name: /^Avulsas/ }).getByRole('button', { name: 'Registrar' }).click();
    const f = page.getByRole('dialog', { name: 'Registrar avulsa' });
    await f.getByLabel('Atividade').fill('Leitura do PIBIC');
    await f.getByRole('radio', { name: 'PIBIC' }).click();
    await f.getByRole('button', { name: /Lançar 30 min à mão/ }).click();
    const l = linha(page, 'Leitura do PIBIC');
    await expect(l).toHaveAttribute('data-feita', 'true');
    await l.getByRole('button', { name: 'Continuar Leitura do PIBIC' }).click();
    await expect(l).toHaveAttribute('data-ativa', 'true');
    await expect(l).toHaveAttribute('data-feita', 'false');
    await l.getByRole('button', { name: 'Pausar Leitura do PIBIC' }).click();
    await expect(l).toHaveAttribute('data-feita', 'true');
  });
});
