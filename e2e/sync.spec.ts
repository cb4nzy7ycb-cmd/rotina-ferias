// Sync com o repositório privado do GitHub, contra um GitHub falso (nenhum pedido sai para a internet).
import { test, expect, abrirReal, fecharPainel, fazerCheckin, linha, fecharTitulos } from './base';
import { GitHubFalso } from './github-falso';
import { gerarDemo } from '../src/dados/demo';
import { TIPOS_DE_CONFIG, type Evento } from '../src/dados/tipos';
import { paredeParaEpoch } from '../src/regras/tempo';

const TOKEN = 'github_pat_TESTE_nao_e_real_123';

async function configurar(page: import('@playwright/test').Page, esperado: RegExp = /^Acesso ok/) {
  await page.goto('./#/ajustes');
  await page.getByLabel('Usuário do GitHub').fill('luca');
  await page.getByLabel('Repositório de dados').fill('rotina-ferias-dados');
  await page.getByLabel('Token de acesso').fill(TOKEN);
  await page.getByRole('button', { name: 'Testar e salvar' }).click();
  await expect(page.getByRole('status').filter({ hasText: esperado })).toBeVisible();
}

const semErrosDeRede = (erros: string[], re: RegExp) => { for (let i = erros.length - 1; i >= 0; i--) if (re.test(erros[i])) erros.splice(i, 1); };

test.describe('Sync com o GitHub', () => {
  // 404 (arquivo ainda não existe), 409/422 (conflito) e 401 são respostas esperadas da API; o Chrome as loga como erro
  test.afterEach(({ erros }) => semErrosDeRede(erros, /Failed to load resource: the server responded with a status of (401|404|409|422)/));
  test('SYNC-H1 configurar envia config, resumo e README; check-in sobe no dia certo; o token só vai no cabeçalho', async ({ page }) => {
    const gh = new GitHubFalso();
    await gh.instalar(page);
    await abrirReal(page, '2026-12-07 05:50');
    await fecharPainel(page);
    await configurar(page);
    // v1.8: as duas dispensas médicas do seed (16/12 e 17/12) não são de configuração e sobem como eventos do próprio dia
    await expect.poll(() => [...gh.arquivos.keys()].sort()).toEqual(['README.md', 'config/eventos.json', 'dias/2026-12-16.json', 'dias/2026-12-17.json', 'resumo.json']);
    for (const dia of ['2026-12-16', '2026-12-17']) expect(gh.json(`dias/${dia}.json`).eventos.map((e: Evento) => e.tipo)).toEqual(['dispensa_medica']);
    // seed (8) + migrações da v1.4 (Cardio leve e Cardio forte), da v1.5 (Exercícios matinais e Treino de abdômen)
    // e da v1.6 (abdômen de 15 min pesado e os dois arquivamentos da matinais, 10/12 e 09/12)
    // v1.7: mais duas definições (Treino A · Abdômen de 10 min e Treino B · Panturrilha e antebraço), 15 + 2 = 17
    // v1.8: mais quatro definições (Treino de força seg a sex, Cardio leve seg e qua, Cardio forte sex e Treino B ter e qui), 17 + 4 = 21;
    // as duas dispensas médicas do seed não são de configuração e não entram em config/eventos.json
    expect(gh.json('config/eventos.json').eventos).toHaveLength(21);

    await page.getByRole('button', { name: 'Voltar' }).click();
    await page.getByRole('button', { name: 'Acordei: check-in de Despertar' }).click();
    await fazerCheckin(page, 'Acordei');
    await page.goto('./#/ajustes');
    await page.getByRole('button', { name: 'Sincronizar agora' }).click();
    await expect.poll(() => gh.json('dias/2026-12-07.json')?.eventos?.map((e: Evento) => e.tipo)).toEqual(['checkin']);
    expect(gh.json('dias/2026-12-07.json').resumo.checkins.despertar.hora).toBe('05:50');

    for (const p of gh.pedidos) expect(new URL(p.url).host).toBe('api.github.com');
    expect(gh.pedidos.every((p) => p.auth === `Bearer ${TOKEN}`)).toBe(true);
    for (const [, a] of gh.arquivos) expect(a.texto).not.toContain(TOKEN);
  });

  test('SYNC-E1 token inválido: mensagem clara e nada salvo', async ({ page }) => {
    const gh = new GitHubFalso();
    gh.statusForcado = 401;
    await gh.instalar(page);
    await abrirReal(page, '2026-12-07 10:00');
    await fecharPainel(page);
    await configurar(page, /Falhou: token inválido ou expirado/);
    await expect(page.getByRole('button', { name: 'Sincronizar agora' })).toBeDisabled();
  });

  test('SYNC-E2 repositório público: recusa e explica', async ({ page }) => {
    const gh = new GitHubFalso();
    gh.repo.private = false;
    await gh.instalar(page);
    await abrirReal(page, '2026-12-07 10:00');
    await fecharPainel(page);
    await configurar(page, /O repositório é público: os dados não foram enviados/);
    await page.waitForTimeout(500);
    expect(gh.arquivos.size).toBe(0);
    expect(gh.pedidos.filter((p) => p.metodo === 'PUT')).toHaveLength(0);
    await expect(page.getByRole('button', { name: 'Sincronizar agora' })).toBeDisabled();
  });

  test('SYNC-E3 aparelho novo (reinstalação): ao salvar o token, o histórico volta e o resumo remoto não regride', async ({ page }) => {
    const gh = new GitHubFalso();
    // histórico de 11 dias vindo de outro aparelho
    const agora = paredeParaEpoch(2026, 12, 18, 19, 40, 'America/Cuiaba');
    const hist = gerarDemo('meio', agora).filter((e) => e.dia < '2026-12-18');
    // v1.5: o outro aparelho também fez o Treino de abdômen (seg a sáb) e os Exercícios matinais (todo dia), desde 08/12
    for (let k = 8; k < 18; k++) {
      const d = `2026-12-${String(k).padStart(2, '0')}`;
      // e os Exercícios matinais, todos os dias
      const em0 = paredeParaEpoch(2026, 12, k, 6, 5, 'America/Cuiaba');
      hist.push({ id: `${String(em0.toString(32)).toUpperCase().padStart(10, '0').slice(0, 10)}MATINAI0000${String(k).padStart(5, '0')}`.slice(0, 26), tipo: 'tempo_manual', em: em0, dia: d, v: 1, origem: 'manual', p: { alvo: { missao: 'matinais' }, minutos: 15 } } as Evento);
      if (k === 13) continue; // domingo
      const em = paredeParaEpoch(2026, 12, k, 17, 25, 'America/Cuiaba');
      // v1.7: a partir de 14/12 o treino alterna, A (abdômen, 10 min) em seg, qua e sex e B (panturrilha e antebraço, 15 min) em ter, qui e sáb;
      // sem o B de terça (15/12) e de quinta (17/12) o dia 16 fecharia com a reposição pendente e deixaria de ser cumprido
      const treino = k >= 14 ? (k % 2 === 0 ? { missao: 'abdomen', minutos: 10, marca: 'ABDOMEN0000' } : { missao: 'treino_b', minutos: 15, marca: 'TREINOB0000' })
        : { missao: 'abdomen', minutos: k >= 10 ? 15 : 10, marca: 'ABDOMEN0000' }; // v1.6: 15 min desde 10/12
      hist.push({ id: `${String(em.toString(32)).toUpperCase().padStart(10, '0').slice(0, 10)}${treino.marca}${String(k).padStart(5, '0')}`.slice(0, 26), tipo: 'tempo_manual', em, dia: d, v: 1, origem: 'manual', p: { alvo: { missao: treino.missao }, minutos: treino.minutos } } as Evento);
    }
    gh.colocar('config/eventos.json', JSON.stringify({ formato: 1, eventos: hist.filter((e) => TIPOS_DE_CONFIG.has(e.tipo)) }));
    const dias = new Set(hist.filter((e) => !TIPOS_DE_CONFIG.has(e.tipo)).map((e) => e.dia));
    for (const d of dias) gh.colocar(`dias/${d}.json`, JSON.stringify({ formato: 1, dia: d, eventos: hist.filter((e) => e.dia === d && !TIPOS_DE_CONFIG.has(e.tipo)) }));
    gh.colocar('resumo.json', JSON.stringify({ formato: 1, xpTotal: 4000, diaDoPrograma: 11 }));
    gh.colocar('README.md', 'x');
    await gh.instalar(page);

    await abrirReal(page, '2026-12-18 19:40');
    await fecharPainel(page);
    await configurar(page, /Acesso ok: repositório privado, leitura e escrita\. \d+ registros? trazidos? do GitHub\./);
    // o XP restaurado sobe de nível e de rank: uma celebração só, com o valor final
    const cel = page.getByRole('dialog', { name: /^(Nível \d+|Rank [A-S])$/ });
    await expect(cel).toHaveAccessibleName('Rank D');
    await cel.getByRole('button', { name: 'Continuar' }).click();
    // v1.1: os títulos que o histórico restaurado já tinha são anunciados uma vez, num modal só
    await expect(page.getByRole('dialog', { name: /títulos novos$|^Título: / })).toBeVisible();
    await fecharTitulos(page);
    await page.waitForTimeout(500);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.getByRole('button', { name: 'Voltar' }).click();
    await expect(page.getByRole('button', { name: 'qua 16, cumprido' })).toBeVisible();
    await page.getByRole('button', { name: 'Semana 1' }).click();
    await expect(page.getByRole('button', { name: 'sex 11, não cumprido' })).toBeVisible();
    await page.getByRole('button', { name: 'Ir para hoje' }).click();
    await expect.poll(() => gh.json('resumo.json')?.xpTotal ?? 0).toBeGreaterThan(3000);
    // nenhum dia remoto perdeu eventos
    for (const d of dias) {
      const n = hist.filter((e) => e.dia === d && !TIPOS_DE_CONFIG.has(e.tipo)).length;
      expect(gh.json(`dias/${d}.json`).eventos.length, d).toBeGreaterThanOrEqual(n);
    }
  });

  test('SYNC-E4 conflito: outro aparelho mexeu no mesmo dia; a união mantém os dois lados', async ({ page }) => {
    const gh = new GitHubFalso();
    await gh.instalar(page);
    await abrirReal(page, '2026-12-07 05:50');
    await fecharPainel(page);
    await configurar(page);
    await page.getByRole('button', { name: 'Voltar' }).click();
    await page.getByRole('button', { name: 'Acordei: check-in de Despertar' }).click();
    await fazerCheckin(page, 'Acordei');
    await page.goto('./#/ajustes');
    await page.getByRole('button', { name: 'Sincronizar agora' }).click();
    await expect.poll(() => gh.json('dias/2026-12-07.json')?.eventos?.length).toBe(1);

    // outro aparelho lança 60 min de Leitura no mesmo dia
    const remoto = gh.json('dias/2026-12-07.json');
    const em = paredeParaEpoch(2026, 12, 7, 6, 0, 'America/Cuiaba');
    remoto.eventos.push({ id: '01KCR0000000000000OUTRO001', tipo: 'tempo_manual', em, dia: '2026-12-07', v: 1, origem: 'manual', p: { alvo: { missao: 'leitura' }, minutos: 60 } });
    gh.colocar('dias/2026-12-07.json', JSON.stringify(remoto));

    await page.getByRole('button', { name: 'Voltar' }).click();
    await linha(page, 'Inglês').click();
    await page.getByRole('button', { name: /Lançar tempo à mão/ }).click();
    await page.getByRole('dialog', { name: 'Lançar tempo: Inglês' }).getByRole('button', { name: 'Lançar 30 min' }).click();
    await page.goto('./#/ajustes');
    await page.getByRole('button', { name: 'Sincronizar agora' }).click();
    await expect.poll(() => gh.json('dias/2026-12-07.json')?.eventos?.length).toBe(3);
    await page.getByRole('button', { name: 'Voltar' }).click();
    await expect(linha(page, 'Leitura')).toHaveAccessibleName(/^Leitura, 1 h de 2 h/);
  });

  test('SYNC-E5 sem rede: fica na fila e envia quando a rede volta', async ({ page, context, erros }) => {
    const gh = new GitHubFalso();
    await gh.instalar(page);
    await abrirReal(page, '2026-12-07 10:00');
    await fecharPainel(page);
    await configurar(page);
    // v1.8: o envio inicial passou de três para cinco arquivos (mais os dias das dispensas do seed); espera terminar para não cortar a rede no meio dele
    await expect.poll(() => gh.arquivos.size).toBe(5);
    await context.setOffline(true);
    await page.getByRole('button', { name: 'Voltar' }).click();
    await linha(page, 'Direito').click();
    await page.getByRole('button', { name: /Lançar tempo à mão/ }).click();
    await page.getByRole('dialog', { name: 'Lançar tempo: Direito' }).getByRole('button', { name: 'Lançar 30 min' }).click();
    await page.goto('./#/ajustes');
    await expect(page.getByText('Sem rede, na fila')).toBeVisible();
    semErrosDeRede(erros, /ERR_INTERNET_DISCONNECTED/);
    await context.setOffline(false);
    await expect.poll(() => gh.json('dias/2026-12-07.json')?.eventos?.length ?? 0, { timeout: 10_000 }).toBe(1);
  });
});
