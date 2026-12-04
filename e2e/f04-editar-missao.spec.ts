// F04 Editar ou criar missão: vigência, validação, arquivar mantendo o histórico.
import { test, expect, abrirReal, fecharPainel, linha, axe } from './base';

test.describe('F04 editar ou criar missão', () => {
  test.beforeEach(async ({ page }) => {
    await abrirReal(page, '2026-12-07 10:00');
    await fecharPainel(page);
  });

  test('F04-H1 criar missão vale hoje, com emoji e acento no nome', async ({ page }) => {
    await page.getByRole('button', { name: 'Nova missão' }).click();
    await expect(page.getByRole('heading', { name: 'Nova missão' })).toBeVisible();
    await axe(page, 'editor, nova missão');
    await page.getByLabel('Nome').fill('Meditação 🧘 diária');
    await page.getByRole('button', { name: 'Menos 15 min' }).click();
    await page.getByRole('button', { name: 'Menos 15 min' }).click();
    await page.getByRole('button', { name: 'Criar missão' }).click();
    await expect(page.getByRole('heading', { name: 'Dia 1 de 91' })).toBeVisible();
    await expect(linha(page, 'Meditação 🧘 diária')).toHaveAccessibleName(/^Meditação 🧘 diária, 0 min de 30 min/);
    await expect(page.getByRole('progressbar', { name: '0 de 8 missões cumpridas' })).toBeVisible();
  });

  test('F04-H2 editar a meta vale a partir de amanhã; hoje continua igual', async ({ page }) => {
    await linha(page, 'Leitura').click();
    await page.getByRole('button', { name: /Editar missão/ }).click();
    await expect(page.getByText(/vale a partir de amanhã, 08\/12/)).toBeVisible();
    await page.getByRole('button', { name: 'Menos 15 min' }).click();
    await page.getByRole('button', { name: 'Salvar' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'mudanças valem a partir de amanhã' })).toBeVisible();
    await expect(linha(page, 'Leitura')).toHaveAccessibleName(/0 min de 2 h/);
  });

  test('F04-E1 nome vazio e nome longo', async ({ page }) => {
    await page.getByRole('button', { name: 'Nova missão' }).click();
    await page.getByRole('button', { name: 'Criar missão' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'Dê um nome à missão.' })).toBeVisible();
    await page.getByLabel('Nome').fill('x'.repeat(80));
    await expect(page.getByLabel('Nome')).toHaveValue('x'.repeat(60));
  });

  test('F04-E2 sem dia da semana marcado', async ({ page }) => {
    await page.getByRole('button', { name: 'Nova missão' }).click();
    await page.getByLabel('Nome').fill('Alongamento');
    for (const d of ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo']) await page.getByRole('button', { name: d, exact: true }).click();
    await page.getByRole('button', { name: 'Criar missão' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'Escolha pelo menos um dia.' })).toBeVisible();
  });

  test('F04-E3 janela de check-in que atravessa a virada é recusada (BUG-002)', async ({ page }) => {
    await page.getByRole('button', { name: 'Nova missão' }).click();
    await page.getByLabel('Nome').fill('Madrugada');
    await page.getByRole('radio', { name: 'Check-in com horário' }).click();
    await page.getByLabel('Horário alvo').fill('02:30');
    await page.getByLabel('Janela abre').fill('02:00');
    await page.getByLabel('Janela fecha').fill('04:00');
    await page.getByRole('button', { name: 'Criar missão' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'A janela precisa caber num dia só' })).toBeVisible();
  });

  test('F04-E4 arquivar pede confirmação, cancelar não muda nada, confirmar mantém hoje', async ({ page }) => {
    await linha(page, 'Cardio').click();
    await page.getByRole('button', { name: /Arquivar missão/ }).click();
    const dlg = page.getByRole('dialog', { name: 'Arquivar Cardio?' });
    await expect(dlg).toBeVisible();
    await expect(dlg.getByRole('button', { name: 'Cancelar' })).toBeFocused();
    await axe(page, 'confirmação destrutiva');
    await dlg.getByRole('button', { name: 'Cancelar' }).click();
    await expect(dlg).toBeHidden();
    await linha(page, 'Cardio').click();
    await page.getByRole('button', { name: /Arquivar missão/ }).click();
    await page.getByRole('dialog', { name: 'Arquivar Cardio?' }).getByRole('button', { name: 'Arquivar' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Cardio arquivada' })).toBeVisible();
    await expect(linha(page, 'Cardio')).toBeVisible();
  });

  test('F04-E5 voltar pelo botão do navegador no meio da edição não grava nada', async ({ page }) => {
    await linha(page, 'Leitura').click();
    await page.getByRole('button', { name: /Editar missão/ }).click();
    await page.getByLabel('Nome').fill('Leitura alterada');
    await page.goBack();
    await expect(page.getByRole('heading', { name: 'Dia 1 de 91' })).toBeVisible();
    await expect(linha(page, 'Leitura')).toBeVisible();
    await expect(page.getByRole('button', { name: /^Leitura alterada/ })).toHaveCount(0);
  });

  test('F04-E6 virada fora da faixa é recusada com a faixa permitida (BUG-002)', async ({ page }) => {
    await page.getByRole('button', { name: 'Ajustes' }).click();
    await page.getByLabel('Virada do dia').fill('05:30');
    await page.getByRole('button', { name: 'Salvar virada' }).click();
    await expect(page.getByRole('status').filter({ hasText: /corta a janela do Despertar.*Escolha entre 00:30 e 05:00/ })).toBeVisible();
    await page.getByLabel('Virada do dia').fill('04:00');
    await page.getByRole('button', { name: 'Salvar virada' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Virada às 04:00' })).toBeVisible();
  });
});
