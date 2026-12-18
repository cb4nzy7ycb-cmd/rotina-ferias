// v1.7 (pedido do Luca, 14/12): revezamento Treino A (abdômen) e Treino B (panturrilha e antebraço) com reposição,
// e Missão de Penalidade sorteada entre cinco tipos. Valem para dias a partir de 14/12/2026 (fuso de Cuiabá, o dia vira às 03:00).
// Com o IndexedDB vazio todos os dias anteriores falham, então todo dia a partir de 08/12 tem penalidade; os tipos abaixo
// foram lidos do próprio motor (derivar) e não chutados: 14/12 inglês, 15/12 Direito, 16/12 inglês, 20/12 calistenia, 23/12 calistenia,
// 29/12 cardio (terça). v1.8: a partir de 18/12 valem outras regras (sem cardio de penalidade, treino só de segunda a sexta), ver e2e/v18.spec.ts;
// os testes abaixo que olhavam datas desde 18/12 foram ajustados e marcados com "v1.8:".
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

  test('V17-H4 sexta 25/12, sábado 26/12, domingo 27/12 e segunda 28/12: fim de semana sem treino e o B de quinta volta na segunda como reposição', async ({ page, context }) => {
    // v1.8: o fim de semana não tem mais treino (antes, sábado era dia de B e a reposição pulava só o domingo). A intenção continua:
    // o treino pendente atravessa o intervalo sem treino e volta uma vez só. Aqui, o B de quinta 24/12 falha na sexta (reposição de quinta)
    // e volta na segunda 28/12 (v18.test.ts V18-U5 confere o motor).
    await abrirReal(page, '2026-12-25 08:00');
    await fecharPainel(page);
    // sexta é dia de A e de Cardio forte; o B de quinta, não feito, vem de reposição
    await expect(linhaV17(page, A)).toHaveAccessibleName(/^Treino A · Abdômen, 0 min de 10 min/);
    await expect(linhaV17(page, A)).not.toHaveAccessibleName(/Reposição/);
    await expect(linhaV17(page, B)).toHaveAccessibleName(/^Treino B · Panturrilha e antebraço, Reposição de quinta, 0 min de 15 min/);
    const sab = await irPara(page, context, '2026-12-26 08:00');
    expect(await ordem(sab)).toEqual(['Despertar', 'Recolher', 'Direito', 'Inglês', 'Leitura', 'Penalidade: +30 min de Direito']);
    const dom = await irPara(sab, context, '2026-12-27 08:00');
    // domingo: nenhum treino, nem do dia nem reposição
    expect(await ordem(dom)).toEqual(['Despertar', 'Recolher', 'Direito', 'Inglês', 'Leitura', 'Penalidade: +30 min de inglês']);
    await expect(linhaV17(dom, A)).toHaveCount(0);
    await expect(linhaV17(dom, B)).toHaveCount(0);
    await axe(dom, 'Hoje, domingo 27/12');
    const seg = await irPara(dom, context, '2026-12-28 08:00');
    // segunda: o A é o do dia (sem etiqueta) e o B de quinta volta uma vez só
    await expect(seg.getByRole('button', { name: new RegExp(`^${esc(A)},`) })).toHaveCount(1);
    await expect(seg.getByRole('button', { name: new RegExp(`^${esc(B)},`) })).toHaveCount(1);
    await expect(linhaV17(seg, A)).not.toHaveAccessibleName(/Reposição/);
    await expect(linhaV17(seg, B)).toHaveAccessibleName(/^Treino B · Panturrilha e antebraço, Reposição de quinta, 0 min de 15 min/);
  });

  test('V17-H5 Regras: cita o sorteio, as quatro penalidades sem cardio, a calistenia só de segunda a sexta e a reposição do A/B', async ({ page }) => {
    // v1.8: o cardio saiu das penalidades (e com ele o item "Cardio extra só cai em terça e quinta"); o A/B passou a ser de segunda a sexta
    await abrirReal(page, '2026-12-14 08:00', 'ajustes');
    await fecharPainel(page);
    await page.getByRole('button', { name: /Regras do Hard Mode/ }).click();
    const sorteio = page.getByRole('listitem').filter({ hasText: /sorteia uma Missão de Penalidade/ });
    await expect(sorteio).toContainText('sem repetir a da véspera');
    for (const tipo of ['+30 min de Direito', '+30 min de inglês', '+30 min de leitura', '15 min de calistenia (só de segunda a sexta)']) {
      await expect(sorteio).toContainText(tipo);
    }
    await expect(sorteio).not.toContainText('cardio');
    await expect(page.getByRole('listitem').filter({ hasText: /^Cardio extra só cai em terça e quinta/ })).toHaveCount(0);
    const reposicao = page.getByRole('listitem').filter({ hasText: /^Treino A \(abdômen\) e Treino B/ });
    await expect(reposicao).toContainText('se revezam de segunda a sexta');
    await expect(reposicao).toContainText('O que não for feito volta no próximo dia de treino, junto com o do dia; sábado e domingo não contam.');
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

  test('V17-H7 terça 29/12 e quinta 31/12: a penalidade não é mais cardio, nem nos dias que a v1.7 reservava a ele', async ({ page, context }) => {
    // v1.8: a v1.7 sorteava o cardio só em terça e quinta (29/12 era cardio); desde 18/12 ele saiu do sorteio.
    // O comportamento antigo segue coberto em V17-H8 (13/12). Sorteios lidos do motor: 29/12 Direito, 31/12 calistenia.
    await abrirReal(page, '2026-12-29 08:00');
    await fecharPainel(page);
    await expect(linhaV17(page, 'Penalidade: +30 min de Direito')).toHaveAccessibleName(/^Penalidade: \+30 min de Direito, 0 min de 30 min/);
    await expect(page.getByRole('button', { name: /^Penalidade: .*cardio/ })).toHaveCount(0);
    const qui = await irPara(page, context, '2026-12-31 08:00');
    await expect(linhaV17(qui, 'Penalidade: 15 min de calistenia')).toHaveAccessibleName(/^Penalidade: 15 min de calistenia, 0 min de 15 min/);
    await expect(qui.getByRole('button', { name: /^Penalidade: .*cardio/ })).toHaveCount(0);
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
    // v1.8: o Treino B ganhou nova definição (terça e quinta), então há duas, a da v1.7 e a da v1.8; o que importa é que recarregar não acrescente outra
    expect(antes).toEqual({ v17: 2, treinoB: 2, treinoA: 1 });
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
