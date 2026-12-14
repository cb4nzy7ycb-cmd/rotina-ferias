// v1.6 (pedido do Luca depois do uso de 09/12): Treino de abdômen com 15 min e esforço pesado, Exercícios matinais fora das diárias, a partir de 10/12.
import { test, expect, abrirReal, fecharPainel, axe, linha } from './base';

const regiao = (page: import('@playwright/test').Page) => page.getByRole('region', { name: 'Missões do dia' });
async function ordem(page: import('@playwright/test').Page) {
  const nomes = await regiao(page).getByRole('button', { name: /Abrir opções$/ }).evaluateAll((els) => els.map((el) => el.getAttribute('aria-label') ?? el.textContent ?? ''));
  return nomes.map((n) => n.split(/[,·]/)[0].trim());
}

test.describe('v1.6: abdômen de 15 min no máximo e sem Exercícios matinais', () => {
  test('V16-H1 quinta 10/12: sem matinais, abdômen de 15 min com esforço pesado, penalidade no fim', async ({ page }) => {
    await abrirReal(page, '2026-12-10 08:00');
    await fecharPainel(page);
    expect(await ordem(page)).toEqual(['Despertar', 'Recolher', 'Treino de força', 'Treino de abdômen', 'Direito', 'Inglês', 'Leitura', 'Penalidade: +30 min de cardio']);
    await expect(linha(page, 'Exercícios matinais')).toHaveCount(0);
    await expect(linha(page, 'Treino de abdômen')).toHaveAccessibleName(/0 min de 15 min/);
    await expect(linha(page, 'Treino de abdômen').getByRole('img', { name: 'Esforço pesado' })).toBeVisible();
    await axe(page, 'Hoje, quinta 10/12');
  });

  test('V16-H2 quarta 09/12 (v1.6.1): já sem matinais, abdômen ainda de 10 min médio', async ({ page }) => {
    await abrirReal(page, '2026-12-09 08:00');
    await fecharPainel(page);
    await expect(linha(page, 'Exercícios matinais')).toHaveCount(0);
    await expect(linha(page, 'Treino de abdômen')).toHaveAccessibleName(/0 min de 10 min/);
    await expect(linha(page, 'Treino de abdômen').getByRole('img', { name: 'Esforço médio' })).toBeVisible();
  });

  test('V16-H3 lançar 15 min cumpre o abdômen; o editor mostra 15 min e Pesado marcado', async ({ page }) => {
    await abrirReal(page, '2026-12-11 08:00');
    await fecharPainel(page);
    await linha(page, 'Treino de abdômen').click();
    await page.getByRole('button', { name: /Lançar tempo à mão/ }).click();
    const f = page.getByRole('dialog', { name: /^Lançar tempo: Treino de abdômen/ });
    // a folha abre em 30 min: três passos para baixo chegam a 15
    for (let i = 0; i < 3; i++) await f.getByRole('button', { name: 'Menos 5 min' }).click();
    await f.getByRole('button', { name: 'Lançar 15 min' }).click();
    await expect(linha(page, 'Treino de abdômen')).toHaveAccessibleName(/15 min de 15 min/);
    await linha(page, 'Treino de abdômen').click();
    await page.getByRole('button', { name: /Editar missão/ }).click();
    await expect(page.getByRole('radio', { name: /^Pesado/ })).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByText(/15 min/).first()).toBeVisible();
    await axe(page, 'editor do abdômen');
  });

  test('V16-E1 "Exercícios matinais" criada à mão antes da atualização também sai a partir de 10/12', async ({ page }) => {
    await abrirReal(page, '2026-12-10 08:00');
    await fecharPainel(page);
    // aparelho onde o Luca tinha criado a missão à mão em 09/12 (antes da v1.6) e a da migração não entrou
    await page.evaluate(async () => {
      const req = indexedDB.open('rotina-ferias');
      const db: IDBDatabase = await new Promise((ok, err) => { req.onsuccess = () => ok(req.result); req.onerror = () => err(req.error); });
      const tx = db.transaction('eventos', 'readwrite');
      const st = tx.objectStore('eventos');
      st.delete('01M9A8YC600000000000V15A01');
      st.delete('01M9F555400000000000V16A02');
      st.put({ id: '01M9C00000000000000MATI001', tipo: 'missao_definida', em: Date.now(), dia: '2026-12-09', v: 1, origem: 'app',
        p: { missao: '01M9C00000000000000MATI001', titulo: 'Exercícios matinais', modo: 'cronometro', metaMin: 20,
          dias: [1, 2, 3, 4, 5, 6, 7], esforco: 'leve', atributo: 'vigor', vigenteDe: '2026-12-09' } });
      await new Promise((ok) => { tx.oncomplete = ok; });
      db.close();
    });
    await page.reload();
    await expect(page.locator('#conteudo')).toBeVisible();
    await fecharPainel(page);
    await expect(linha(page, 'Exercícios matinais')).toHaveCount(0);
    // recarregar de novo não duplica nem traz de volta
    await page.reload();
    await expect(page.locator('#conteudo')).toBeVisible();
    await fecharPainel(page);
    await expect(linha(page, 'Exercícios matinais')).toHaveCount(0);
    const arquivos = await page.evaluate(async () => {
      const req = indexedDB.open('rotina-ferias');
      const db: IDBDatabase = await new Promise((ok, err) => { req.onsuccess = () => ok(req.result); req.onerror = () => err(req.error); });
      const todos: { tipo: string; p: { missao: string } }[] = await new Promise((ok) => { const r = db.transaction('eventos').objectStore('eventos').getAll(); r.onsuccess = () => ok(r.result); });
      db.close();
      return todos.filter((e) => e.tipo === 'missao_arquivada' && e.p.missao === '01M9C00000000000000MATI001').length;
    });
    expect(arquivos).toBe(1);
  });

  test('V16-H4 Regras: a penalidade não cita mais Exercícios matinais', async ({ page }) => {
    await abrirReal(page, '2026-12-10 08:00', 'ajustes');
    await fecharPainel(page);
    await page.getByRole('button', { name: /Regras do Hard Mode/ }).click();
    // v1.7: o texto da cardio extra deu lugar ao sorteio de penalidades; a regra "não cita Exercícios matinais" continua valendo
    await expect(page.getByText(/sorteia uma Missão de Penalidade/)).toBeVisible();
    await expect(page.getByText(/Exercícios matinais/)).toHaveCount(0);
  });
});
