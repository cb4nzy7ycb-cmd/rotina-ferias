// v1.5: Treino de abdômen como missão diária (seg a sáb), nova ordem das missões e penalidade no fim (pedido do Luca, 08/12).
import { test, expect, abrirReal, fecharPainel, axe } from './base';

const regiao = (page: import('@playwright/test').Page) => page.getByRole('region', { name: 'Missões do dia' });
/** Títulos das linhas de missão, na ordem da tela (o nome acessível começa pelo título). */
async function ordem(page: import('@playwright/test').Page) {
  const nomes = await regiao(page).getByRole('button', { name: /Abrir opções$/ }).evaluateAll((els) => els.map((el) => el.getAttribute('aria-label') ?? el.textContent ?? ''));
  return nomes.map((n) => n.split(/[,·]/)[0].trim());
}

test.describe('Treino de abdômen e ordem das missões', () => {
  test('V15-H1 terça 08/12: ordem nova, matinais de 15 min, abdômen de 10 min e penalidade por último', async ({ page }) => {
    await abrirReal(page, '2026-12-08 08:00');
    await fecharPainel(page);
    // dia 1 não cumprido: há penalidade hoje
    expect(await ordem(page)).toEqual(['Despertar', 'Recolher', 'Exercícios matinais', 'Treino de força', 'Treino de abdômen', 'Direito', 'Inglês', 'Leitura', 'Penalidade: +30 min de cardio']);
    await expect(regiao(page).getByRole('button', { name: /^Treino de abdômen[,·]/ })).toHaveAccessibleName(/0 min de 10 min/);
    await expect(regiao(page).getByRole('button', { name: /^Exercícios matinais[,·]/ })).toHaveAccessibleName(/0 min de 15 min/);
    await axe(page, 'Hoje, terça');
  });

  test('V15-H2 sábado: Cardio forte depois do abdômen; domingo sem abdômen', async ({ page, context }) => {
    await abrirReal(page, '2026-12-12 08:00');
    await fecharPainel(page);
    const o = await ordem(page);
    // v1.6: de 10/12 em diante, sem Exercícios matinais
    expect(o.slice(0, 8)).toEqual(['Despertar', 'Recolher', 'Treino de força', 'Treino de abdômen', 'Cardio forte', 'Direito', 'Inglês', 'Leitura']);
    await page.close();
    const p2 = await context.newPage();
    await p2.clock.install({ time: new Date('2026-12-13T08:00:00-04:00') });
    await p2.goto('./#/hoje');
    await fecharPainel(p2);
    await expect(regiao(p2).getByRole('button', { name: /^Treino de abdômen[,·]/ })).toHaveCount(0);
  });

  test('V15-H3 bônus do dia 3 em diante sem os 100 abdominais', async ({ page }) => {
    for (const quando of ['2026-12-09 08:00']) {
      await abrirReal(page, quando);
      await fecharPainel(page);
      await expect(page.getByText('100 abdominais ao longo do dia')).toHaveCount(0);
    }
  });

  test('V15-E1 "Exercícios matinais" criada à mão antes da atualização: não duplica e vai para depois do Recolher', async ({ page }) => {
    await abrirReal(page, '2026-12-09 08:00');
    await fecharPainel(page);
    // simula um aparelho onde o Luca criou a missão à mão e a migração da matinais ainda não entrou
    await page.evaluate(async () => {
      const req = indexedDB.open('rotina-ferias');
      const db: IDBDatabase = await new Promise((ok, err) => { req.onsuccess = () => ok(req.result); req.onerror = () => err(req.error); });
      const tx = db.transaction('eventos', 'readwrite');
      const st = tx.objectStore('eventos');
      st.delete('01M9A8YC600000000000V15A01');
      st.put({ id: '01MA5Z0000000000000MATI001', tipo: 'missao_definida', em: Date.now(), dia: '2026-12-09', v: 1, origem: 'app',
        p: { missao: '01MA5Z0000000000000MATI001', titulo: 'Exercícios matinais', modo: 'cronometro', metaMin: 20,
          dias: [1, 2, 3, 4, 5, 6, 7], esforco: 'leve', atributo: 'vigor', vigenteDe: '2026-12-09' } });
      await new Promise((ok) => { tx.oncomplete = ok; });
      db.close();
    });
    await page.reload();
    await expect(page.locator('#conteudo')).toBeVisible();
    await fecharPainel(page);
    const matinais = regiao(page).getByRole('button', { name: /^Exercícios matinais[,·]/ });
    await expect(matinais).toHaveCount(1);
    await expect(matinais).toHaveAccessibleName(/0 min de 20 min/);
    expect((await ordem(page)).slice(0, 4)).toEqual(['Despertar', 'Recolher', 'Exercícios matinais', 'Treino de força']);
  });

  /** Todos os filhos de cada item ficam pelo menos 8 px para dentro das bordas do cartão. */
  async function dentroDoCartao(lista: import('@playwright/test').Locator) {
    const caixa = (await lista.boundingBox())!;
    const itens = await lista.locator('li > *').evaluateAll((els) => els.map((el) => { const r = el.getBoundingClientRect(); return [r.left, r.right]; }));
    expect(itens.length).toBeGreaterThan(0);
    for (const [l, r] of itens) { expect(l).toBeGreaterThanOrEqual(caixa.x + 8); expect(r).toBeLessThanOrEqual(caixa.x + caixa.width - 8); }
  }

  test('V15-H4 Insights e Perfil: totais por missão e banco de horas com respiro, sem estourar o cartão', async ({ page, context }) => {
    // segunda: 45 min de força (15 de excedente vão para o banco)
    await abrirReal(page, '2026-12-07 18:00');
    await fecharPainel(page);
    await regiao(page).getByRole('button', { name: /^Treino de força.*Abrir opções$/ }).click();
    await page.getByRole('button', { name: /Lançar tempo à mão/ }).click();
    const f = page.getByRole('dialog', { name: /^Lançar tempo: Treino de força/ });
    for (let i = 0; i < 9; i++) await f.getByRole('button', { name: 'Mais 5 min' }).click();
    await f.getByRole('button', { name: 'Lançar 1 h 15' }).click();
    // espera a gravação aparecer na linha antes de fechar a página (fechar no mesmo instante pode perder o registro)
    await expect(regiao(page).getByRole('button', { name: /^Treino de força.*Abrir opções$/ })).toHaveAccessibleName(/1 h 15 de 1 h/);
    await page.close();
    const p2 = await context.newPage();
    await p2.clock.install({ time: new Date('2026-12-08T08:00:00-04:00') });
    await p2.goto('./#/hoje');
    await fecharPainel(p2);
    // a medição não depende de qual tela ou aviso está por cima: vai direto às rotas
    await p2.goto('./#/insights');
    await expect(p2.locator('.a-totais')).toBeVisible();
    await dentroDoCartao(p2.locator('.a-totais'));
    await p2.goto('./#/perfil');
    await expect(p2.getByRole('region', { name: 'Banco de horas' }).locator('ul.a-hist')).toBeVisible();
    await dentroDoCartao(p2.getByRole('region', { name: 'Banco de horas' }).locator('ul.a-hist'));
  });
});
