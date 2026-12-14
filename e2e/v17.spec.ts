// v1.7 (pedido do Luca, 14/12): revezamento Treino A (abdômen) e Treino B (panturrilha e antebraço) com reposição,
// e Missão de Penalidade sorteada entre cinco tipos. Valem para dias a partir de 14/12/2026 (fuso de Cuiabá, o dia vira às 03:00).
// Com o IndexedDB vazio todos os dias anteriores falham, então todo dia a partir de 08/12 tem penalidade; os tipos abaixo
// foram lidos do próprio motor (derivar) e não chutados: 14/12 inglês, 15/12 Direito, 16/12 inglês, 20/12 calistenia, 23/12 calistenia,
// 29/12 cardio (terça).
import type { Page, BrowserContext } from '@playwright/test';
import { test, expect, abrirReal, fecharPainel, axe, cuiaba } from './base';

const regiao = (page: Page) => page.getByRole('region', { name: 'Missões do dia' });
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Linha de missão pelo título (com escape, porque os títulos novos têm "·" e "+"). */
const linhaV17 = (page: Page, titulo: string) => regiao(page).getByRole('button', { name: new RegExp(`^${esc(titulo)},`) });

const A = 'Treino A · Abdômen';
const B = 'Treino B · Panturrilha e antebraço';

/** Títulos das linhas na ordem da tela: o nome acessível começa pelo título, que termina na primeira vírgula. */
async function ordem(page: Page) {
  const nomes = await regiao(page).getByRole('button', { name: /Abrir opções$/ }).evaluateAll((els) => els.map((el) => el.getAttribute('aria-label') ?? el.textContent ?? ''));
  // o Treino de força leva a variante no título ('Treino de força · Academia'); aqui só interessa a posição
  return nomes.map((n) => n.split(',')[0].trim().replace(/ · (Academia|Casa)$/, ''));
}

/** Troca o relógio mantendo o IndexedDB: fecha a página e abre outra no mesmo contexto (como em v15 e sync). */
async function irPara(page: Page, context: BrowserContext, quando: string, hash = 'hoje') {
  await page.close();
  const p = await context.newPage();
  await p.clock.install({ time: cuiaba(quando) });
  await p.goto(`./#/${hash}`);
  await expect(p.locator('#conteudo')).toBeVisible();
  await fecharPainel(p);
  return p;
}

test.describe('v1.7: revezamento A/B com reposição e penalidade sorteada', () => {
  test('V17-H1 segunda 14/12: Treino A de 10 min pesado depois do Treino de força, sem Treino B nem reposição, penalidade sorteada no fim', async ({ page }) => {
    await abrirReal(page, '2026-12-14 08:00');
    await fecharPainel(page);
    expect(await ordem(page)).toEqual(['Despertar', 'Recolher', 'Treino de força', A, 'Cardio leve', 'Direito', 'Inglês', 'Leitura', 'Penalidade: +30 min de inglês']);
    const a = linhaV17(page, A);
    await expect(a).toHaveAccessibleName(/^Treino A · Abdômen, 0 min de 10 min · faltam 10 min/);
    await expect(a).not.toHaveAccessibleName(/Reposição/);
    await expect(a.getByRole('img', { name: 'Esforço pesado' })).toBeVisible();
    await expect(linhaV17(page, B)).toHaveCount(0);
    await expect(linhaV17(page, 'Treino de abdômen')).toHaveCount(0);
    await expect(linhaV17(page, 'Penalidade: +30 min de inglês')).toHaveAccessibleName(/^Penalidade: \+30 min de inglês, 0 min de 30 min/);
    await axe(page, 'Hoje, segunda 14/12');
  });

  test('V17-H2 terça 15/12 sem nada feito: o Treino A de segunda volta como reposição e o Treino B do dia vem sem etiqueta', async ({ page }) => {
    await abrirReal(page, '2026-12-15 08:00');
    await fecharPainel(page);
    // sem cardio na terça; o A de reposição vem antes do B do dia
    expect(await ordem(page)).toEqual(['Despertar', 'Recolher', 'Treino de força', A, B, 'Direito', 'Inglês', 'Leitura', 'Penalidade: +30 min de Direito']);
    await expect(regiao(page).getByRole('button', { name: new RegExp(`^${esc(A)},`) })).toHaveCount(1);
    await expect(linhaV17(page, A)).toHaveAccessibleName(/^Treino A · Abdômen, Reposição de segunda, 0 min de 10 min/);
    await expect(linhaV17(page, B)).toHaveAccessibleName(/^Treino B · Panturrilha e antebraço, 0 min de 15 min · faltam 15 min/);
    await expect(linhaV17(page, B)).not.toHaveAccessibleName(/Reposição/);
    await expect(linhaV17(page, B).getByRole('img', { name: 'Esforço pesado' })).toBeVisible();
    await axe(page, 'Hoje, terça 15/12');
  });

  test('V17-H3 Treino A lançado na segunda não volta na terça; a terça tem só o Treino B', async ({ page, context }) => {
    await abrirReal(page, '2026-12-14 08:00');
    await fecharPainel(page);
    await linhaV17(page, A).click();
    await page.getByRole('button', { name: /Lançar tempo à mão/ }).click();
    const f = page.getByRole('dialog', { name: /^Lançar tempo: Treino A · Abdômen/ });
    // a folha abre em 30 min: quatro passos para baixo chegam a 10
    for (let i = 0; i < 4; i++) await f.getByRole('button', { name: 'Menos 5 min' }).click();
    await f.getByRole('button', { name: 'Lançar 10 min' }).click();
    // espera a gravação aparecer na linha antes de trocar o relógio (fechar a página no mesmo instante pode perder o registro)
    await expect(linhaV17(page, A)).toHaveAccessibleName(/^Treino A · Abdômen, 10 min de 10 min.*Cumprida/);
    const terca = await irPara(page, context, '2026-12-15 08:00');
    await expect(linhaV17(terca, A)).toHaveCount(0);
    await expect(linhaV17(terca, B)).toHaveAccessibleName(/^Treino B · Panturrilha e antebraço, 0 min de 15 min/);
    await expect(linhaV17(terca, B)).not.toHaveAccessibleName(/Reposição/);
  });

  test('V17-H4 sábado 19/12, domingo 20/12 e segunda 21/12: domingo sem treino e o B de sábado volta na segunda como reposição', async ({ page, context }) => {
    await abrirReal(page, '2026-12-19 08:00');
    await fecharPainel(page);
    // sábado é dia de B; o A de sexta, não feito, vem de reposição
    await expect(linhaV17(page, B)).toHaveAccessibleName(/^Treino B · Panturrilha e antebraço, 0 min de 15 min/);
    await expect(linhaV17(page, B)).not.toHaveAccessibleName(/Reposição/);
    await expect(linhaV17(page, A)).toHaveAccessibleName(/^Treino A · Abdômen, Reposição de sexta, 0 min de 10 min/);
    const dom = await irPara(page, context, '2026-12-20 08:00');
    // domingo: nenhum treino, nem do dia nem reposição
    expect(await ordem(dom)).toEqual(['Despertar', 'Recolher', 'Direito', 'Inglês', 'Leitura', 'Penalidade: 15 min de calistenia']);
    await expect(linhaV17(dom, A)).toHaveCount(0);
    await expect(linhaV17(dom, B)).toHaveCount(0);
    await axe(dom, 'Hoje, domingo 20/12');
    const seg = await irPara(dom, context, '2026-12-21 08:00');
    // segunda: o A é o do dia (sem etiqueta) e o B de sábado volta uma vez só
    await expect(seg.getByRole('button', { name: new RegExp(`^${esc(A)},`) })).toHaveCount(1);
    await expect(seg.getByRole('button', { name: new RegExp(`^${esc(B)},`) })).toHaveCount(1);
    await expect(linhaV17(seg, A)).not.toHaveAccessibleName(/Reposição/);
    await expect(linhaV17(seg, B)).toHaveAccessibleName(/^Treino B · Panturrilha e antebraço, Reposição de sábado, 0 min de 15 min/);
  });

  test('V17-H5 Regras: cita o sorteio, as cinco penalidades, o cardio só em terça e quinta e a reposição do A/B', async ({ page }) => {
    await abrirReal(page, '2026-12-14 08:00', 'ajustes');
    await fecharPainel(page);
    await page.getByRole('button', { name: /Regras do Hard Mode/ }).click();
    const sorteio = page.getByRole('listitem').filter({ hasText: /sorteia uma Missão de Penalidade/ });
    await expect(sorteio).toContainText('sem repetir a da véspera');
    for (const tipo of ['+30 min de cardio (só terça e quinta)', '+30 min de Direito', '+30 min de inglês', '+30 min de leitura', '15 min de calistenia']) {
      await expect(sorteio).toContainText(tipo);
    }
    await expect(page.getByRole('listitem').filter({ hasText: /^Cardio extra só cai em terça e quinta/ })).toBeVisible();
    const reposicao = page.getByRole('listitem').filter({ hasText: /^Treino A \(abdômen\) e Treino B/ });
    await expect(reposicao).toContainText('se revezam de segunda a sábado');
    await expect(reposicao).toContainText('O que não for feito volta no próximo dia de treino, junto com o do dia; domingo não conta.');
    await expect(page.getByText(/Exercícios matinais/)).toHaveCount(0);
    await axe(page, 'Regras do jogo');
  });

  test('V17-H6 quarta 23/12: a penalidade de calistenia tem meta de 15 min e se cumpre com 15 min lançados', async ({ page }) => {
    await abrirReal(page, '2026-12-23 08:00');
    await fecharPainel(page);
    const pen = linhaV17(page, 'Penalidade: 15 min de calistenia');
    await expect(pen).toHaveAccessibleName(/^Penalidade: 15 min de calistenia, 0 min de 15 min · faltam 15 min, Penalidade\./);
    await expect(page.getByRole('button', { name: 'Iniciar Penalidade: 15 min de calistenia' })).toBeVisible();
    await pen.click();
    await page.getByRole('button', { name: /Lançar tempo à mão/ }).click();
    const f = page.getByRole('dialog', { name: /^Lançar tempo: Penalidade/ });
    // a folha abre em 30 min: três passos para baixo chegam a 15
    for (let i = 0; i < 3; i++) await f.getByRole('button', { name: 'Menos 5 min' }).click();
    await f.getByRole('button', { name: 'Lançar 15 min' }).click();
    await expect(linhaV17(page, 'Penalidade: 15 min de calistenia')).toHaveAccessibleName(/^Penalidade: 15 min de calistenia, 15 min de 15 min.*Cumprida/);
  });

  test('V17-H7 terça 29/12: o cardio só cai na penalidade em terça e quinta', async ({ page }) => {
    await abrirReal(page, '2026-12-29 08:00');
    await fecharPainel(page);
    await expect(linhaV17(page, 'Penalidade: +30 min de cardio')).toHaveAccessibleName(/^Penalidade: \+30 min de cardio, 0 min de 30 min/);
  });

  test('V17-H8 domingo 13/12 (antes da v1.7): a penalidade segue a regra antiga, cardio por missão do corpo', async ({ page }) => {
    await abrirReal(page, '2026-12-13 08:00');
    await fecharPainel(page);
    await expect(linhaV17(page, 'Penalidade: +30 min de cardio')).toHaveAccessibleName(/^Penalidade: \+30 min de cardio, 0 min de 30 min/);
    await expect(linhaV17(page, A)).toHaveCount(0);
    await expect(linhaV17(page, B)).toHaveCount(0);
  });

  test('V17-H9 sábado 12/12 (antes da v1.7): segue o Treino de abdômen de 15 min, sem Treino A nem B', async ({ page }) => {
    await abrirReal(page, '2026-12-12 08:00');
    await fecharPainel(page);
    await expect(linhaV17(page, 'Treino de abdômen')).toHaveAccessibleName(/^Treino de abdômen, 0 min de 15 min/);
    await expect(linhaV17(page, A)).toHaveCount(0);
    await expect(linhaV17(page, B)).toHaveCount(0);
  });

  test('V17-E1 recarregar o app não duplica o Treino B nem a reposição (migração idempotente)', async ({ page }) => {
    await abrirReal(page, '2026-12-15 08:00');
    await fecharPainel(page);
    const contar = () => page.evaluate(async () => {
      const req = indexedDB.open('rotina-ferias');
      const db: IDBDatabase = await new Promise((ok, err) => { req.onsuccess = () => ok(req.result); req.onerror = () => err(req.error); });
      const todos: { id: string; tipo: string; p: { missao?: string; titulo?: string } }[] = await new Promise((ok) => { const r = db.transaction('eventos').objectStore('eventos').getAll(); r.onsuccess = () => ok(r.result); });
      db.close();
      return {
        v17: todos.filter((e) => e.id.includes('V17')).length,
        treinoB: todos.filter((e) => e.tipo === 'missao_definida' && e.p.missao === 'treino_b').length,
        treinoA: todos.filter((e) => e.tipo === 'missao_definida' && e.p.titulo === 'Treino A · Abdômen').length,
      };
    });
    const antes = await contar();
    expect(antes).toEqual({ v17: 2, treinoB: 1, treinoA: 1 });
    for (let i = 0; i < 2; i++) {
      await page.reload();
      await expect(page.locator('#conteudo')).toBeVisible();
      await fecharPainel(page);
      await expect(page.getByRole('button', { name: new RegExp(`^${esc(B)},`) })).toHaveCount(1);
      await expect(page.getByRole('button', { name: new RegExp(`^${esc(A)},`) })).toHaveCount(1);
      await expect(linhaV17(page, A)).toHaveAccessibleName(/Reposição de segunda/);
    }
    expect(await contar()).toEqual(antes);
  });
});
