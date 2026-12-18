// v1.8 (18/12/2026, recomendação do ortopedista): atividade física só de segunda a sexta, dispensa médica e penalidades sem cardio.
// Datas (fuso de Cuiabá, o dia vira às 03:00), todas lidas do próprio motor (derivar) com o IndexedDB vazio, não chutadas.
// Com o banco vazio todo dia anterior falha, então todo dia a partir de 08/12 tem penalidade; as sorteadas são:
//   17/12 Direito, 18/12 inglês, 19/12 leitura, 20/12 inglês, 21/12 calistenia (segunda), 23/12 calistenia (quarta).
// Com a dispensa médica marcada, a calistenia de 21/12 vira leitura e a de 23/12 vira Direito (v18.test.ts V18-P4 acha a primeira, 21/12).
// 16/12 e 17/12 já vêm dispensados no seed (DISPENSAS_INICIAIS, src/dados/seed.ts).
import type { Page, BrowserContext } from '@playwright/test';
import { test, expect, abrirReal, fecharPainel, axe, cuiaba } from './base';

const regiao = (page: Page) => page.getByRole('region', { name: 'Missões do dia' });
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Linha de missão pelo título (que termina na primeira vírgula do nome acessível). */
const linhaV18 = (page: Page, titulo: string) => regiao(page).getByRole('button', { name: new RegExp(`^${esc(titulo)},`) });
/** O Treino de força leva a variante no título ('Treino de força · Academia'); aqui só interessa o começo. */
const forca = (page: Page) => regiao(page).getByRole('button', { name: /^Treino de força(?: · (?:Academia|Casa))?,/ });
const faixa = (page: Page) => page.getByRole('note').filter({ hasText: /Dispensa médica: as missões físicas de hoje estão dispensadas/ });
const contador = (page: Page, cumpridas: number, total: number) => page.getByRole('progressbar', { name: `${cumpridas} de ${total} missões cumpridas` });

const A = 'Treino A · Abdômen';
const B = 'Treino B · Panturrilha e antebraço';
const FISICAS = [/^Treino de força/, /^Treino A/, /^Treino B/, /^Cardio/, /^Treino de abdômen/, /^Exercícios matinais/, /^Penalidade: .*(cardio|calistenia)/];

/** Títulos das linhas na ordem da tela: o nome acessível começa pelo título, que termina na primeira vírgula. */
async function ordem(page: Page) {
  const nomes = await regiao(page).getByRole('button', { name: /Abrir opções$/ }).evaluateAll((els) => els.map((el) => el.getAttribute('aria-label') ?? el.textContent ?? ''));
  return nomes.map((n) => n.split(',')[0].trim().replace(/ · (Academia|Casa)$/, ''));
}

/** Troca o relógio mantendo o IndexedDB: fecha a página e abre outra no mesmo contexto (como em v15, v17 e sync). */
async function irPara(page: Page, context: BrowserContext, quando: string, hash = 'hoje') {
  await page.close();
  const p = await context.newPage();
  await p.clock.install({ time: cuiaba(quando) });
  await p.goto(`./#/${hash}`);
  await expect(p.locator('#conteudo')).toBeVisible();
  await fecharPainel(p);
  return p;
}

/** Abre as opções de uma missão física de hoje e marca a dispensa médica, confirmando a pergunta. */
async function marcarDispensa(page: Page, linha: ReturnType<typeof forca>) {
  await linha.click();
  const opcoes = page.getByRole('dialog', { name: /^Treino de força/ });
  await opcoes.getByRole('button', { name: /^Dispensa médica/ }).click();
  const confirmar = page.getByRole('dialog', { name: 'Marcar dispensa médica?' });
  await expect(confirmar).toContainText('não falham, não voltam como reposição e não dão XP');
  await confirmar.getByRole('button', { name: 'Marcar dispensa', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Dispensa médica marcada' })).toBeVisible();
}

test.describe('v1.8: rotina de segunda a sexta, dispensa médica e penalidades sem cardio', () => {
  test('V18-H1 sexta 18/12: Treino de força, Treino A e Cardio forte; sem Cardio leve, sem Treino B e sem reposição', async ({ page }) => {
    await abrirReal(page, '2026-12-18 08:00');
    await fecharPainel(page);
    expect(await ordem(page)).toEqual(['Despertar', 'Recolher', 'Treino de força', A, 'Cardio forte', 'Direito', 'Inglês', 'Leitura', 'Penalidade: +30 min de inglês']);
    await expect(linhaV18(page, A)).toHaveAccessibleName(/^Treino A · Abdômen, 0 min de 10 min · faltam 10 min/);
    await expect(linhaV18(page, 'Cardio forte')).toHaveAccessibleName(/^Cardio forte, 0 min de 30 min · faltam 30 min/);
    await expect(linhaV18(page, 'Cardio forte').getByRole('img', { name: 'Esforço pesado' })).toBeVisible();
    await expect(linhaV18(page, 'Cardio leve')).toHaveCount(0);
    await expect(linhaV18(page, B)).toHaveCount(0);
    // 16/12 e 17/12 foram dispensados, então nada voltou como reposição
    await expect(regiao(page).getByRole('button', { name: /Reposição/ })).toHaveCount(0);
    await expect(faixa(page)).toHaveCount(0);
    await expect(contador(page, 0, 8)).toBeVisible();
    await axe(page, 'Hoje, sexta 18/12');
  });

  test('V18-H2 sábado 19/12: nenhuma missão física, só Despertar, Recolher, Direito, inglês e leitura (penalidade de estudo)', async ({ page }) => {
    await abrirReal(page, '2026-12-19 08:00');
    await fecharPainel(page);
    expect(await ordem(page)).toEqual(['Despertar', 'Recolher', 'Direito', 'Inglês', 'Leitura', 'Penalidade: +30 min de leitura']);
    for (const re of FISICAS) await expect(regiao(page).getByRole('button', { name: re })).toHaveCount(0);
    await expect(regiao(page).getByRole('button', { name: /Reposição/ })).toHaveCount(0);
    await expect(contador(page, 0, 5)).toBeVisible();
    await axe(page, 'Hoje, sábado 19/12');
  });

  test('V18-H3 sexta 18/12 a segunda 21/12: o Treino A perdido na sexta não duplica na segunda e o Treino B de 17/12 (dispensado) não volta', async ({ page, context }) => {
    await abrirReal(page, '2026-12-19 08:00');
    await fecharPainel(page);
    // sábado e domingo: o A de sexta, não feito, não aparece (a reposição pula o fim de semana)
    await expect(linhaV18(page, A)).toHaveCount(0);
    const dom = await irPara(page, context, '2026-12-20 08:00');
    await expect(linhaV18(dom, A)).toHaveCount(0);
    expect(await ordem(dom)).toEqual(['Despertar', 'Recolher', 'Direito', 'Inglês', 'Leitura', 'Penalidade: +30 min de inglês']);
    const seg = await irPara(dom, context, '2026-12-21 08:00');
    // segunda: o A é o do dia, uma vez só e sem etiqueta; o B (terça e quinta) não existe, nem de reposição
    expect(await ordem(seg)).toEqual(['Despertar', 'Recolher', 'Treino de força', A, 'Cardio leve', 'Direito', 'Inglês', 'Leitura', 'Penalidade: 15 min de calistenia']);
    await expect(seg.getByRole('button', { name: new RegExp(`^${esc(A)},`) })).toHaveCount(1);
    await expect(linhaV18(seg, A)).not.toHaveAccessibleName(/Reposição/);
    await expect(linhaV18(seg, B)).toHaveCount(0);
    await expect(linhaV18(seg, 'Cardio leve')).toHaveAccessibleName(/^Cardio leve, 0 min de 30 min/);
    await expect(seg.getByRole('button', { name: /Reposição/ })).toHaveCount(0);
  });

  test('V18-H4 quinta 17/12 (dispensa do seed): força e Treino B dispensados, com a faixa, sem botão de play e sem contar no n de m', async ({ page }) => {
    await abrirReal(page, '2026-12-17 08:00');
    // o Painel do dia abre mostrando o dia anterior (16/12, também dispensado) sem tratar a dispensa como falha de tempo
    const painel = page.getByRole('dialog', { name: /^Dia \d+ aberto$/ });
    await expect(painel).toContainText('dispensa médica');
    await fecharPainel(page);
    expect(await ordem(page)).toEqual(['Despertar', 'Recolher', 'Treino de força', B, 'Direito', 'Inglês', 'Leitura', 'Penalidade: +30 min de Direito']);
    await expect(forca(page)).toHaveAccessibleName(/^Treino de força.*, Dispensa médica\. Abrir opções$/);
    await expect(linhaV18(page, B)).toHaveAccessibleName(/^Treino B · Panturrilha e antebraço, .*Dispensa médica\. Abrir opções$/);
    await expect(forca(page)).not.toHaveAccessibleName(/Perdida|Cumprida|faltam/);
    await expect(faixa(page)).toBeVisible();
    await expect(faixa(page)).toContainText('Estudo, leitura e check-ins seguem valendo.');
    // sem play nas dispensadas; o estudo continua com o seu
    await expect(page.getByRole('button', { name: /^Iniciar Treino de força/ })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^Iniciar Treino B/ })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Iniciar Direito' })).toBeVisible();
    // 7 missões na tela, 2 dispensadas: o contador conta 5
    await expect(contador(page, 0, 5)).toBeVisible();
    await expect(contador(page, 0, 7)).toHaveCount(0);
    await axe(page, 'Hoje, quinta 17/12 com dispensa médica');
  });

  test('V18-H5 segunda 21/12: marcar a dispensa nas opções do Treino de força dispensa as físicas, muda o contador, persiste e se desfaz', async ({ page }) => {
    await abrirReal(page, '2026-12-21 08:00');
    await fecharPainel(page);
    await expect(contador(page, 0, 8)).toBeVisible();
    await expect(faixa(page)).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^Iniciar Treino de força/ })).toBeVisible();

    await marcarDispensa(page, forca(page));
    const dispensadas = async () => {
      await expect(forca(page)).toHaveAccessibleName(/Dispensa médica\. Abrir opções$/);
      await expect(linhaV18(page, A)).toHaveAccessibleName(/Dispensa médica\. Abrir opções$/);
      await expect(linhaV18(page, 'Cardio leve')).toHaveAccessibleName(/Dispensa médica\. Abrir opções$/);
      // as de estudo e os check-ins seguem valendo
      await expect(linhaV18(page, 'Direito')).not.toHaveAccessibleName(/Dispensa médica/);
      await expect(page.getByRole('button', { name: 'Iniciar Direito' })).toBeVisible();
      await expect(page.getByRole('button', { name: /^Iniciar (Treino de força|Treino A|Cardio leve)/ })).toHaveCount(0);
      await expect(faixa(page)).toBeVisible();
      await expect(contador(page, 0, 5)).toBeVisible();
    };
    await dispensadas();
    await axe(page, 'Hoje, segunda 21/12 com dispensa médica');

    // recarregar mantém (o evento ficou gravado)
    await page.reload();
    await expect(page.locator('#conteudo')).toBeVisible();
    await fecharPainel(page);
    await dispensadas();

    // outra missão física oferece só o desfazer, nunca marcar de novo
    await linhaV18(page, 'Cardio leve').click();
    const opcoes = page.getByRole('dialog', { name: /^Cardio leve/ });
    await expect(opcoes.getByRole('button', { name: /^Dispensa médica/ })).toHaveCount(0);
    await opcoes.getByRole('button', { name: /^Desfazer dispensa médica/ }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Dispensa médica desfeita' })).toBeVisible();

    await expect(faixa(page)).toHaveCount(0);
    await expect(contador(page, 0, 8)).toBeVisible();
    await expect(forca(page)).not.toHaveAccessibleName(/Dispensa médica/);
    await expect(linhaV18(page, A)).toHaveAccessibleName(/^Treino A · Abdômen, 0 min de 10 min · faltam 10 min/);
    await expect(page.getByRole('button', { name: /^Iniciar Treino de força/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Iniciar Cardio leve/ })).toBeVisible();
  });

  test('V18-H6 quarta 23/12 (sorteio dá calistenia): marcar a dispensa troca a penalidade por estudo e a folha explica', async ({ page }) => {
    await abrirReal(page, '2026-12-23 08:00');
    await fecharPainel(page);
    await expect(linhaV18(page, 'Penalidade: 15 min de calistenia')).toHaveAccessibleName(/^Penalidade: 15 min de calistenia, 0 min de 15 min/);
    // antes da dispensa a folha da penalidade não traz o aviso
    await linhaV18(page, 'Penalidade: 15 min de calistenia').click();
    const folha = page.getByRole('dialog', { name: 'Missão de Penalidade' });
    await expect(folha).toContainText('Sorteio do Sistema: 15 min de calistenia');
    await expect(folha).not.toContainText('Era uma penalidade física');
    await page.keyboard.press('Escape');
    await expect(folha).toBeHidden();

    await marcarDispensa(page, forca(page));
    await expect(linhaV18(page, 'Penalidade: 15 min de calistenia')).toHaveCount(0);
    const pen = linhaV18(page, 'Penalidade: +30 min de Direito');
    await expect(pen).toHaveAccessibleName(/^Penalidade: \+30 min de Direito, 0 min de 30 min/);
    await pen.click();
    await expect(folha).toContainText('Sorteio do Sistema: +30 min de Direito');
    await expect(folha).toContainText('Era uma penalidade física; com a dispensa médica de hoje, virou estudo.');
    // estudo: sem a ficha da calistenia
    await expect(folha.getByRole('button', { name: /Ver a ficha da calistenia/ })).toHaveCount(0);
    await axe(page, 'folha da penalidade trocada por estudo');
    await page.keyboard.press('Escape');

    // desfazer devolve a calistenia sorteada
    await linhaV18(page, A).click();
    await page.getByRole('dialog', { name: /^Treino A/ }).getByRole('button', { name: /^Desfazer dispensa médica/ }).click();
    await expect(linhaV18(page, 'Penalidade: 15 min de calistenia')).toBeVisible();
    await expect(linhaV18(page, 'Penalidade: +30 min de Direito')).toHaveCount(0);
  });

  test('V18-H7 Regras: sem cardio de penalidade, calistenia só de segunda a sexta, A/B de segunda a sexta e dispensa médica', async ({ page }) => {
    await abrirReal(page, '2026-12-18 08:00', 'ajustes');
    await fecharPainel(page);
    await page.getByRole('button', { name: /Regras do Hard Mode/ }).click();
    const sorteio = page.getByRole('listitem').filter({ hasText: /sorteia uma Missão de Penalidade/ });
    await expect(sorteio).toContainText('sem repetir a da véspera');
    for (const tipo of ['+30 min de Direito', '+30 min de inglês', '+30 min de leitura', '15 min de calistenia (só de segunda a sexta)']) {
      await expect(sorteio).toContainText(tipo);
    }
    await expect(sorteio).not.toContainText(/cardio/i);
    await expect(page.getByRole('listitem').filter({ hasText: /^Desde 18\/12, por recomendação médica/ }))
      .toContainText('não há cardio extra de penalidade e nada físico no sábado e no domingo');
    const reposicao = page.getByRole('listitem').filter({ hasText: /^Treino A \(abdômen\) e Treino B/ });
    await expect(reposicao).toContainText('se revezam de segunda a sexta');
    await expect(reposicao).toContainText('O que não for feito volta no próximo dia de treino, junto com o do dia; sábado e domingo não contam.');
    const dispensa = page.getByRole('listitem').filter({ hasText: /^Dispensa médica: nas opções de uma missão física/ });
    await expect(dispensa).toContainText('de segunda a sexta');
    await expect(dispensa).toContainText('sem falha, reposição nem XP');
    await expect(dispensa).toContainText('uma penalidade de calistenia vira estudo');
    await expect(dispensa).toContainText('Não gasta passe e pode ser desfeita até a virada.');
    // o texto da v1.7 saiu
    await expect(page.getByText(/^Cardio extra só cai em terça e quinta/)).toHaveCount(0);
    await expect(page.getByText(/de segunda a sábado/)).toHaveCount(0);
    await axe(page, 'Regras do jogo');
  });

  test('V18-E1 recarregar o app não duplica a migração da v1.8 nem as dispensas do seed', async ({ page }) => {
    await abrirReal(page, '2026-12-17 08:00');
    await fecharPainel(page);
    const contar = () => page.evaluate(async () => {
      const req = indexedDB.open('rotina-ferias');
      const db: IDBDatabase = await new Promise((ok, err) => { req.onsuccess = () => ok(req.result); req.onerror = () => err(req.error); });
      const todos: { id: string; dia: string; tipo: string; p: { missao?: string } }[] = await new Promise((ok) => { const r = db.transaction('eventos').objectStore('eventos').getAll(); r.onsuccess = () => ok(r.result); });
      db.close();
      const v18 = todos.filter((e) => e.id.includes('V18'));
      return {
        v18: v18.length,
        definicoes: v18.filter((e) => e.tipo === 'missao_definida').map((e) => e.p.missao).sort(),
        dispensas: todos.filter((e) => e.tipo === 'dispensa_medica').map((e) => e.dia).sort(),
      };
    });
    const antes = await contar();
    expect(antes).toEqual({ v18: 6, definicoes: ['cardio', 'cardio_forte', 'forca', 'treino_b'], dispensas: ['2026-12-16', '2026-12-17'] });
    for (let i = 0; i < 2; i++) {
      await page.reload();
      await expect(page.locator('#conteudo')).toBeVisible();
      await fecharPainel(page);
      // a tela segue igual: uma faixa, uma linha de força e uma de Treino B, as duas dispensadas
      await expect(faixa(page)).toHaveCount(1);
      await expect(forca(page)).toHaveCount(1);
      await expect(forca(page)).toHaveAccessibleName(/Dispensa médica\. Abrir opções$/);
      await expect(page.getByRole('button', { name: new RegExp(`^${esc(B)},`) })).toHaveCount(1);
      await expect(contador(page, 0, 5)).toBeVisible();
    }
    expect(await contar()).toEqual(antes);
  });
});
