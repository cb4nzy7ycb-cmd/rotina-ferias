// Base comum: falha com erro no console, exceção na página ou resposta 5xx; varredura axe por tela;
// abertura do app em modo real (relógio do Playwright) ou de demonstração.
import { test as base, expect, type Page, type Locator } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

export const test = base.extend<{ erros: string[] }>({
  erros: [async ({ page }, use) => {
    const erros: string[] = [];
    page.on('console', (m) => { if (m.type() === 'error') erros.push(`console: ${m.text()}`); });
    page.on('pageerror', (e) => erros.push(`pageerror: ${e.message}`));
    page.on('response', (r) => { if (r.status() >= 500) erros.push(`${r.status()} ${r.url()}`); });
    await use(erros);
    expect(erros, 'erros no console, exceções ou respostas 5xx').toEqual([]);
  }, { auto: true }],
});
export { expect };

/** Instante em Cuiabá (UTC-4, sem horário de verão): '2026-12-07 05:48'. */
export const cuiaba = (s: string) => new Date(`${s.replace(' ', 'T')}:00-04:00`);

/** Abre o app com os dados reais deste contexto (IndexedDB vazio) e o relógio fixado em `quando`. */
export async function abrirReal(page: Page, quando: string, hash = 'hoje') {
  await page.clock.install({ time: cuiaba(quando) });
  await page.goto(`./#/${hash}`);
  await expect(page.locator('#conteudo')).toBeVisible();
}

/** Abre um cenário de demonstração (banco separado, recriado a cada abertura). */
export async function abrirDemo(page: Page, cenario: 'meio' | 'inicio' | 'antes' | 'penalidade', opts: { agora?: string; hash?: string; extra?: string } = {}) {
  const q = new URLSearchParams({ demo: cenario });
  if (opts.agora) q.set('agora', opts.agora);
  await page.goto(`./?${q}${opts.extra ? `&${opts.extra}` : ''}#/${opts.hash ?? 'hoje'}`);
  await expect(page.locator('#conteudo')).toBeVisible();
}

/** Fecha o Painel do Sistema do dia, se aparecer. */
export async function fecharPainel(page: Page) {
  const b = page.getByRole('button', { name: 'Começar' });
  await b.waitFor({ state: 'visible', timeout: 4000 }).then(() => b.click(), () => undefined);
  await expect(b).toBeHidden();
}

export async function axe(page: Page, tela: string) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  const graves = r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(graves.map((v) => `${tela}: ${v.id} [${v.impact}] ${v.help} -> ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([]);
}

/** Segura o botão de check-in 1,7 s e resolve a soma. */
export async function fazerCheckin(page: Page, nome: 'Acordei' | 'Fui deitar', errarPrimeiro = false) {
  const hold = page.getByRole('button', { name: new RegExp(`^${nome}, segure`) });
  await hold.hover();
  await page.mouse.down();
  await page.waitForTimeout(1700);
  await page.mouse.up();
  const resolver = async (certo: boolean) => {
    const rotulo = await page.getByText(/^Quanto é \d+ mais \d+\?$/).innerText();
    const [a, b] = rotulo.match(/\d+/g)!.map(Number);
    await page.getByLabel(/^Quanto é/).fill(String(certo ? a + b : a + b + 1));
    await page.getByRole('button', { name: 'Confirmar' }).click();
  };
  if (errarPrimeiro) {
    await resolver(false);
    await expect(page.getByText('Resposta errada. Outra conta.')).toBeVisible();
  }
  await resolver(true);
}

export const linha = (page: Page, missao: string): Locator =>
  page.getByRole('region', { name: 'Missões do dia' }).getByRole('button', { name: new RegExp(`^${missao}[,·]`) }).first();
