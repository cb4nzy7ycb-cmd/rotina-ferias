// v1.1: treino em casa com nível, palavra do dia, missões bônus, pontos de atributo, títulos,
// gráfico de despertar e recolher, fechamento do programa com estender e recomeçar.
import { test, expect, abrirDemo, abrirReal, fecharPainel, fecharTitulos, fazerCheckin, linha, axe } from './base';

test.describe('Treino em casa (v1.1)', () => {
  test('CAL-H1 recesso: plano de calistenia no nível 1, 60 min em blocos, sensação registrada', async ({ page }) => {
    await abrirReal(page, '2026-12-08 08:00');
    await fecharPainel(page);
    await page.goto('./#/ajustes');
    await page.getByRole('switch', { name: /Academia em recesso/ }).check();
    await page.getByRole('button', { name: 'Salvar recesso' }).click();
    await page.getByRole('button', { name: 'Voltar' }).click();
    await linha(page, 'Treino de força · Em casa').click();
    await page.getByRole('button', { name: /Treino do dia/ }).click();
    const dlg = page.getByRole('dialog', { name: 'Treino de hoje · Em casa' });
    await expect(dlg.getByText('Pernas e condicionamento')).toBeVisible();
    await expect(dlg.getByText(/Calistenia nível 1 de 12 · Base · 60 min/)).toBeVisible();
    for (const b of ['Aquecimento, 10 minutos', 'Força, 20 minutos', 'Circuito militar, 15 minutos', 'Core, 8 minutos', 'Alongamento, 7 minutos']) {
      await expect(dlg.getByRole('region', { name: b })).toBeVisible();
    }
    await expect(dlg.getByText('Agachamento livre').first()).toBeVisible();
    await axe(page, 'treino em casa v1.1');
    await dlg.getByRole('button', { name: 'Fácil' }).click();
    await expect(page.getByText('Treino em casa: fácil')).toBeVisible();
    await linha(page, 'Treino de força · Em casa').click();
    await page.getByRole('button', { name: /Treino do dia/ }).click();
    await expect(dlg.getByRole('button', { name: 'Fácil' })).toHaveAttribute('aria-pressed', 'true');
    await expect(dlg.getByText(/Registrado: treino em casa \(fácil\)/)).toBeVisible();
  });

  test('CAL-E1 academia: o treino de academia mostra o nível de calistenia que vai contando', async ({ page }) => {
    await abrirDemo(page, 'penalidade', { hash: 'perfil' });
    await fecharPainel(page);
    await fecharTitulos(page);
    await expect(page.getByRole('heading', { name: 'Calistenia' })).toBeVisible();
    await expect(page.getByText(/treino\(s\) na academia e \d+ em casa já contam/)).toBeVisible();
  });
});

test.describe('Palavra do dia (v1.1)', () => {
  test('PAL-H1 acertar a palavra registra o check-in sem conta', async ({ page }) => {
    await abrirReal(page, '2026-12-07 05:48');
    await fecharPainel(page);
    await page.getByRole('button', { name: 'Acordei: check-in de Despertar' }).click();
    await fazerCheckin(page, 'Acordei', false, 'palavra');
    await expect(page.getByText(/^Quanto é/)).toHaveCount(0);
    await expect(linha(page, 'Despertar')).toHaveAccessibleName(/Cumprida/);
  });

  test('PAL-E1 errar a palavra mostra a resposta e pede a conta', async ({ page }) => {
    await abrirReal(page, '2026-12-07 22:30');
    await fecharPainel(page);
    await page.getByRole('button', { name: 'Fui deitar: check-in de Recolher' }).click();
    await fazerCheckin(page, 'Fui deitar');
    await expect(linha(page, 'Recolher')).toHaveAccessibleName(/Cumprida/);
  });
});

test.describe('Missões bônus (v1.1)', () => {
  test('BON-H1 concluir e desfazer uma bônus manual; a de minutos mostra o progresso', async ({ page }) => {
    await abrirReal(page, '2026-12-07 10:00');
    await fecharPainel(page);
    const sec = page.getByRole('region', { name: /^Missões bônus/ });
    await expect(sec.getByText('+30 min de inglês além da meta')).toBeVisible();
    await expect(sec.getByText(/0 min de 3 h 30, conta sozinha/)).toBeVisible();
    await axe(page, 'hoje com bônus');
    await sec.getByRole('listitem').filter({ hasText: '100 abdominais' }).getByRole('button', { name: 'Concluí' }).click();
    await expect(page.getByRole('heading', { name: /Missões bônus · 1\/3 · \+25 XP/ })).toBeVisible();
    await sec.getByRole('button', { name: 'Desfazer: 100 abdominais ao longo do dia' }).click();
    await expect(page.getByRole('heading', { name: /Missões bônus · 0\/3/ })).toBeVisible();
  });
});

test.describe('Perfil, pontos e títulos (v1.1)', () => {
  test('TIT-H1 pontos de atributo, títulos e título exibido no perfil', async ({ page }) => {
    await abrirDemo(page, 'meio', { hash: 'perfil' });
    await fecharPainel(page);
    await fecharTitulos(page);
    const livres = page.getByText(/pontos? livres? para distribuir/);
    await expect(livres).toBeVisible();
    const antes = Number((await livres.innerText()).match(/\d+/)![0]);
    await page.getByRole('group', { name: 'Dar 1 ponto a um atributo' }).getByRole('button', { name: '+1 Vigor' }).click();
    if (antes > 1) await expect(page.getByText(new RegExp(`^${antes - 1} pontos? livres?`))).toBeVisible();
    else await expect(livres).toHaveCount(0);
    await axe(page, 'perfil v1.1');
    await page.getByRole('button', { name: /^Títulos/ }).click();
    await expect(page.getByRole('heading', { name: 'Títulos', level: 1 })).toBeVisible();
    await axe(page, 'títulos');
    const ok = page.getByRole('region', { name: 'Conquistados' });
    await expect(ok.getByText('Ouvido Afiado')).toBeVisible();
    await ok.getByRole('listitem').filter({ hasText: 'Ouvido Afiado' }).getByRole('button', { name: 'Exibir' }).click();
    await expect(ok.getByRole('button', { name: 'Exibindo' })).toBeVisible();
    await page.getByRole('button', { name: 'Voltar' }).click();
    await expect(page.locator('.a-titulo-equipado')).toHaveText(/Ouvido Afiado/);
  });
});

test.describe('Insights (v1.1)', () => {
  test('INS-H1 gráfico de despertar e recolher com a tabela para leitor de tela', async ({ page }) => {
    await abrirDemo(page, 'meio', { hash: 'insights' });
    await fecharPainel(page);
    await fecharTitulos(page);
    await expect(page.getByRole('heading', { name: 'Despertar e recolher' })).toBeVisible();
    await expect(page.getByRole('img', { name: 'Horário do check-in de Despertar por dia' })).toBeVisible();
    await expect(page.getByRole('img', { name: 'Horário do check-in de Recolher por dia' })).toBeVisible();
    await axe(page, 'insights v1.1');
  });
});

test.describe('Fim do programa (v1.1)', () => {
  test('FIM-H1 depois do fim: fechamento; estender no dia seguinte reabre o programa', async ({ page }) => {
    await abrirReal(page, '2027-03-08 10:00');
    await fecharPainel(page);
    await fecharTitulos(page);
    await expect(page.getByText('Programa encerrado em 07/03')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Horas por missão' })).toBeVisible();
    await axe(page, 'fechamento');
    await page.getByRole('button', { name: 'Estender' }).click();
    await page.getByLabel('Nova data de fim').fill('2027-03-14');
    await page.getByRole('button', { name: 'Salvar nova data' }).click();
    const conf = page.getByRole('dialog', { name: 'Estender o programa?' });
    await expect(conf.getByText(/Os 600 XP dos passes guardados saem agora e voltam no novo último dia/)).toBeVisible();
    await conf.getByRole('button', { name: 'Estender' }).click();
    // a saída do XP dos passes não é atribuída ao Hard Mode
    await expect(page.getByText(/o Hard Mode tirou XP/)).toHaveCount(0);
    await expect(page.getByText('Programa encerrado em 07/03')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: /Dia 92 de 98/ })).toBeVisible();
  });

  test('FIM-E1 dois dias depois do fim: só recomeçar; o novo programa começa do zero', async ({ page }) => {
    await abrirReal(page, '2027-03-09 10:00');
    await fecharPainel(page);
    await fecharTitulos(page);
    await expect(page.getByRole('button', { name: 'Estender' })).toHaveCount(0);
    await page.goto('./#/ajustes');
    await expect(page.getByText('O programa terminou: dá para recomeçar com um programa novo.')).toBeVisible();
    await expect(page.getByText(/Reta final/)).toHaveCount(0);
    await page.getByRole('button', { name: 'Voltar' }).click();
    await page.getByRole('button', { name: 'Recomeçar' }).click();
    await page.getByLabel('Início do novo programa').fill('2027-03-15');
    await page.getByLabel('Fim do novo programa').fill('2027-06-30');
    await page.getByRole('button', { name: 'Criar novo programa' }).click();
    await page.getByRole('dialog', { name: 'Recomeçar do zero?' }).getByRole('button', { name: 'Recomeçar' }).click();
    await expect(page.getByText('O programa começa em 6 dias')).toBeVisible();
  });

  test('FIM-E2 antes da reta final, estender não aparece nos Ajustes', async ({ page }) => {
    await abrirReal(page, '2026-12-20 10:00', 'ajustes');
    await expect(page.getByText(/Estender a data de fim fica disponível a partir de 28\/02/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Estender' })).toHaveCount(0);
  });
});
