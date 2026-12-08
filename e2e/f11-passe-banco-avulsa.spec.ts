// F11 (no clone: passes de descanso em vez de dias de descanso), banco de horas, avulsas, recesso da academia.
import { test, expect, abrirDemo, abrirReal, fecharPainel, fecharTitulos, linha, axe } from './base';

test.describe('Passe de descanso', () => {
  test('PAS-H1 usar passe dispensa o dia e conta os restantes', async ({ page }) => {
    await abrirDemo(page, 'meio');
    await linha(page, 'Leitura').click();
    await page.getByRole('button', { name: /Usar passe de descanso/ }).click();
    const dlg = page.getByRole('dialog', { name: 'Usar passe de descanso?' });
    await expect(dlg.getByText(/Restam 2 de 3/)).toBeVisible();
    await dlg.getByRole('button', { name: 'Usar passe' }).click();
    // o passe fecha a sequência de 7 dias da demonstração: o Sistema anuncia o título (v1.1)
    await expect(page.getByRole('dialog', { name: 'Título: Primeira Semana' })).toBeVisible();
    await fecharTitulos(page);
    await expect(page.getByText('Passe de descanso usado. O dia conta para a sequência.')).toBeVisible();
    await expect(linha(page, 'Leitura')).toHaveAccessibleName(/Dispensada com passe/);
    await linha(page, 'Leitura').click();
    await expect(page.getByRole('button', { name: /Usar passe de descanso/ })).toBeDisabled();
  });
});

test.describe('Banco de horas', () => {
  test('BAN-E1 déficit acima de 50% da meta: banco desativado com o motivo', async ({ page }) => {
    await abrirDemo(page, 'meio');
    await linha(page, 'Leitura').click();
    const item = page.getByRole('button', { name: /Compensar com banco/ });
    await expect(item).toBeDisabled();
    await expect(item).toContainText(/faltam 80 min, o banco cobre até 60/);
  });

  test('BAN-H1 excedente de ontem cobre o déficit de hoje e o dia conta como cumprido com banco', async ({ page, context }) => {
    // dia 1: Cardio com 45 min (15 de excedente)
    await abrirReal(page, '2026-12-07 18:00');
    await fecharPainel(page);
    await linha(page, 'Cardio').click();
    await page.getByRole('button', { name: /Lançar tempo à mão/ }).click();
    const f = page.getByRole('dialog', { name: 'Lançar tempo: Cardio' });
    for (let i = 0; i < 3; i++) await f.getByRole('button', { name: 'Mais 5 min' }).click();
    await f.getByRole('button', { name: 'Lançar 45 min' }).click();
    await expect(linha(page, 'Cardio')).toHaveAccessibleName(/45 min de 30 min/);
    await page.close();
    // dia 3 (quarta, v1.4: Cardio leve; terça não tem cardio): 20 min; o banco de segunda cobre 10
    const p2 = await context.newPage();
    await p2.clock.install({ time: new Date('2026-12-09T18:00:00-04:00') });
    await p2.goto('./#/hoje');
    await fecharPainel(p2);
    await linha(p2, 'Cardio leve').click();
    await p2.getByRole('button', { name: /Lançar tempo à mão/ }).click();
    const f2 = p2.getByRole('dialog', { name: 'Lançar tempo: Cardio leve' });
    await f2.getByRole('button', { name: 'Menos 5 min' }).click();
    await f2.getByRole('button', { name: 'Menos 5 min' }).click();
    await f2.getByRole('button', { name: 'Lançar 20 min' }).click();
    // se o XP cruzar um nível, a celebração aparece por cima
    const nivel = p2.getByRole('dialog', { name: /^Nível / });
    await nivel.waitFor({ state: 'visible', timeout: 2000 }).then(() => nivel.getByRole('button', { name: 'Continuar' }).click(), () => undefined);
    await linha(p2, 'Cardio leve').click();
    await p2.getByRole('button', { name: /Compensar com banco/ }).click();
    const fb = p2.getByRole('dialog', { name: 'Compensar Cardio leve com banco' });
    await axe(p2, 'folha do banco');
    await fb.getByRole('button', { name: 'Usar 10 min' }).click();
    await expect(linha(p2, 'Cardio leve')).toHaveAccessibleName(/20 min \+ 10 min do banco, Cumprida com banco/);
  });
});

test.describe('Avulsas', () => {
  test('AVU-H1 registrar avulsa à mão com emoji: aparece fora das metas, com XP próprio', async ({ page }) => {
    await abrirReal(page, '2026-12-07 15:00');
    await fecharPainel(page);
    await page.getByRole('region', { name: /^Avulsas/ }).getByRole('button', { name: 'Registrar' }).click();
    const f = page.getByRole('dialog', { name: 'Registrar avulsa' });
    await f.getByRole('button', { name: /Lançar 30 min à mão/ }).click();
    await expect(f.getByRole('alert').filter({ hasText: 'Dê um título à atividade.' })).toBeVisible();
    await f.getByLabel('Atividade').fill('Revisão de TGP 📚 — capítulo 3');
    await f.getByRole('radio', { name: 'PIBIC' }).click();
    await axe(page, 'folha de avulsa');
    await f.getByRole('button', { name: /Lançar 30 min à mão/ }).click();
    const sec = page.getByRole('region', { name: /^Avulsas · 30 min/ });
    await expect(sec.getByText('Revisão de TGP 📚 — capítulo 3')).toBeVisible();
    await expect(sec.getByText(/PIBIC · 30 min · manual · \+15 XP/)).toBeVisible();
    await expect(linha(page, 'Direito')).toHaveAccessibleName(/^Direito, 0 min de 3 h/);
  });
});

test.describe('Recesso da academia', () => {
  test('REC-H1 ligar o recesso troca o treino para Em casa; encerrar volta à academia', async ({ page }) => {
    await abrirReal(page, '2026-12-08 09:00');
    await fecharPainel(page);
    await expect(linha(page, 'Treino de força · Academia')).toBeVisible();
    await page.getByRole('button', { name: 'Ajustes' }).click();
    await page.getByRole('switch', { name: /Academia em recesso/ }).check();
    await page.getByRole('button', { name: 'Salvar recesso' }).click();
    await expect(page.getByText(/Em recesso desde 08\/12, sem data de fim/)).toBeVisible();
    await page.getByRole('button', { name: 'Voltar' }).click();
    await expect(linha(page, 'Treino de força · Em casa')).toBeVisible();
    await linha(page, 'Treino de força · Em casa').click();
    await page.getByRole('button', { name: /Treino do dia/ }).click();
    await expect(page.getByRole('dialog', { name: 'Treino de hoje · Em casa' })).toBeVisible();
    await axe(page, 'treino em casa');
  });
});
