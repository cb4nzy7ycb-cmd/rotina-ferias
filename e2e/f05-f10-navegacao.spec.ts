// F05 subir de nível, F06 regras do Hard Mode, F07 ver a evolução, F10 rever um dia passado, teclado.
import { test, expect, abrirDemo, abrirReal, fecharPainel, linha, axe } from './base';
import { PALAVRAS } from '../src/regras/palavras';

test.describe('F05 subir de nível', () => {
  test('F05-H1 modal de nível aparece uma vez e fecha com um toque', async ({ page }) => {
    await abrirDemo(page, 'meio', { extra: 'nivel' });
    const dlg = page.getByRole('dialog', { name: /^(Nível \d+|Rank [A-S])$/ });
    await expect(dlg).toBeVisible();
    await axe(page, 'modal de nível');
    await dlg.getByRole('button', { name: 'Continuar' }).click();
    await expect(dlg).toBeHidden();
    await page.getByRole('button', { name: 'Perfil' }).click();
    await page.getByRole('navigation', { name: 'Principal' }).getByRole('button', { name: 'Hoje' }).click();
    await page.waitForTimeout(500);
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });
});

test.describe('F06 regras do Hard Mode', () => {
  test('F06-H1 regras em leitura a partir dos Ajustes, com a virada vigente', async ({ page }) => {
    await abrirDemo(page, 'meio', { hash: 'ajustes' });
    await axe(page, 'ajustes');
    await page.getByRole('button', { name: /Regras do Hard Mode/ }).click();
    await expect(page.getByText(/O dia vira às 03:00/)).toBeVisible();
    await axe(page, 'regras');
    await page.getByRole('button', { name: 'Voltar' }).click();
    await expect(page.getByRole('heading', { name: 'Ajustes' })).toBeVisible();
  });
});

test.describe('F07 ver a evolução', () => {
  test('F07-H1 Perfil e Insights com dados', async ({ page }) => {
    await abrirDemo(page, 'meio');
    await page.getByRole('button', { name: 'Perfil' }).click();
    await expect(page.getByRole('button', { name: 'Perfil' })).toHaveAttribute('aria-current', 'page');
    await axe(page, 'perfil');
    await page.getByRole('button', { name: 'Insights' }).click();
    await expect(page.getByRole('img').first()).toBeVisible();
    await axe(page, 'insights');
  });

  test('F07-E1 dia 1 sem dados: Insights e Perfil com estado vazio, sem erro', async ({ page }) => {
    await abrirDemo(page, 'inicio', { hash: 'insights' });
    await expect(page.locator('.g-empty').first()).toBeVisible();
    await axe(page, 'insights vazio');
    await page.getByRole('button', { name: 'Perfil' }).click();
    await expect(page.getByText(/Sem saldo/)).toBeVisible();
  });
});

test.describe('F10 rever um dia passado', () => {
  test('F10-H1 dia passado em leitura, sem ações; futuro bloqueado; volta para hoje', async ({ page }) => {
    await abrirDemo(page, 'meio');
    await expect(page.getByRole('button', { name: 'sáb 19, bloqueado' })).toBeDisabled();
    await page.getByRole('button', { name: 'qua 16, cumprido' }).click();
    await expect(page.getByText(/Dia 10, qua, 16 dez · só leitura/)).toBeVisible();
    await expect(page.getByRole('region', { name: 'Missões do dia' }).getByRole('button', { name: /^Iniciar / })).toHaveCount(0);
    await expect(linha(page, 'Leitura')).toHaveAccessibleName(/Cumprida com banco/);
    await linha(page, 'Leitura').click();
    const folha = page.getByRole('dialog', { name: /^Leitura · / });
    await expect(folha.getByRole('button', { name: /Iniciar cronômetro|Lançar tempo|Compensar|passe/ })).toHaveCount(0);
    await folha.getByRole('button', { name: /Histórico do dia/ }).click();
    const hist = page.getByRole('dialog', { name: 'Histórico: Leitura' });
    await expect(hist.getByText('só leitura', { exact: false })).toBeVisible();
    await expect(hist.getByRole('button', { name: /^Desfazer/ })).toHaveCount(0);
    await axe(page, 'histórico em leitura');
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Ir para hoje' }).click();
    await expect(page.getByRole('heading', { name: 'Dia 12 de 91' })).toBeVisible();
  });

  test('F10-E1 semana anterior pelas setas e link direto para um dia futuro cai em hoje', async ({ page }) => {
    await abrirDemo(page, 'meio');
    await page.getByRole('button', { name: 'Semana 1' }).click();
    await expect(page.getByText(/· só leitura/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Semana 0' })).toBeDisabled();
    await page.goto('./?demo=meio#/hoje/2027-01-20');
    await expect(page.getByRole('heading', { name: 'Dia 12 de 91' })).toBeVisible();
    await expect(page.getByText(/só leitura/)).toHaveCount(0);
  });
});

test.describe('Teclado e leitor de tela', () => {
  test('TEC-H1 check-in e cronômetro só com teclado', async ({ page }) => {
    await abrirReal(page, '2026-12-07 05:48');
    await fecharPainel(page);
    const tabAte = async (nome: string) => {
      for (let i = 0; i < 60; i++) {
        await page.keyboard.press('Tab');
        const atual = await page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent ?? '');
        if (atual.includes(nome)) return;
      }
      throw new Error(`Tab não chegou em ${nome}`);
    };
    await tabAte('Acordei: check-in de Despertar');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(200);
    await page.keyboard.down('Space'); await page.waitForTimeout(1700); await page.keyboard.up('Space');
    // v1.1: palavra do dia; o foco vai para a primeira alternativa. Erra de propósito com Enter e cai na conta.
    await expect(page.getByRole('group', { name: /^O que significa / }).getByRole('button').first()).toBeFocused();
    const en = (await page.getByRole('group', { name: /^O que significa / }).getAttribute('aria-label'))!.replace(/^O que significa /, '').replace(/\?$/, '');
    const primeira = await page.evaluate(() => document.activeElement?.textContent ?? '');
    await page.waitForTimeout(450);
    if (primeira === PALAVRAS.find((p) => p.en === en)!.pt) await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    const rot = await page.getByText(/^Quanto é \d+ mais \d+\?$/).innerText();
    const [a, b] = rot.match(/\d+/g)!.map(Number);
    await page.keyboard.type(String(a + b));
    await page.keyboard.press('Enter');
    await expect(linha(page, 'Despertar')).toHaveAccessibleName(/Cumprida/);
    await page.locator('body').focus();
    await tabAte('Iniciar Inglês');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('timer', { name: 'Inglês em andamento' })).toBeVisible();
  });

  test('TEC-E1 Escape fecha a folha e devolve o foco à linha', async ({ page }) => {
    await abrirReal(page, '2026-12-07 10:00');
    await fecharPainel(page);
    await linha(page, 'Direito').focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog', { name: /^Direito · / })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(linha(page, 'Direito')).toBeFocused();
  });
});
