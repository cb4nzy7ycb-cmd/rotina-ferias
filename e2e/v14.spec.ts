// v1.4: Cardio leve (seg, qua, sex) e Cardio forte (sáb), a partir de 08/12/2026 (pedido do Luca, 08/12).
import { test, expect, abrirReal, fecharPainel, axe } from './base';

const missoes = (page: import('@playwright/test').Page) => page.getByRole('region', { name: 'Missões do dia' });
const cardio = (page: import('@playwright/test').Page, nome: string) =>
  missoes(page).getByRole('button', { name: new RegExp(`^${nome}[,·]`) });

test.describe('Cardio leve e Cardio forte', () => {
  test('V14-H1 sábado: Cardio forte de 30 min, sem Cardio leve; tela sem falhas de acessibilidade', async ({ page }) => {
    await abrirReal(page, '2026-12-12 08:00');
    await fecharPainel(page);
    await expect(cardio(page, 'Cardio forte').first()).toHaveAccessibleName(/^Cardio forte, 0 min de 30 min/);
    await expect(cardio(page, 'Cardio leve')).toHaveCount(0);
    await axe(page, 'Hoje, sábado');
  });

  test('V14-H2 quarta: Cardio leve, sem Cardio forte', async ({ page }) => {
    await abrirReal(page, '2026-12-09 08:00');
    await fecharPainel(page);
    await expect(cardio(page, 'Cardio leve').first()).toHaveAccessibleName(/^Cardio leve, 0 min de 30 min/);
    await expect(cardio(page, 'Cardio forte')).toHaveCount(0);
  });

  test('V14-H3 terça 08/12: nenhuma missão de cardio', async ({ page }) => {
    await abrirReal(page, '2026-12-08 08:00');
    await fecharPainel(page);
    await expect(missoes(page).getByRole('button', { name: /^Cardio/ })).toHaveCount(0);
  });

  test('V14-E1 reabrir o app não duplica a missão (migração idempotente)', async ({ page }) => {
    await abrirReal(page, '2026-12-11 08:00');
    await fecharPainel(page);
    await expect(cardio(page, 'Cardio leve')).toHaveCount(1);
    await page.reload();
    await expect(page.locator('#conteudo')).toBeVisible();
    await fecharPainel(page);
    await expect(cardio(page, 'Cardio leve')).toHaveCount(1);
    const n = await page.evaluate(async () => {
      const req = indexedDB.open('rotina-ferias');
      const db: IDBDatabase = await new Promise((ok, err) => { req.onsuccess = () => ok(req.result); req.onerror = () => err(req.error); });
      const tx = db.transaction('eventos');
      const todos: { tipo: string; p: { missao?: string } }[] = await new Promise((ok) => { const r = tx.objectStore('eventos').getAll(); r.onsuccess = () => ok(r.result); });
      return todos.filter((e) => e.tipo === 'missao_definida' && e.p.missao === 'cardio_forte').length;
    });
    // v1.8: a v1.8 redefine o Cardio forte (só na sexta), então são duas definições, a da v1.4 e a da v1.8; o que importa é que reabrir não acrescente outra
    expect(n).toBe(2);
  });
});
