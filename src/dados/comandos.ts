// Comandos: cada um grava eventos numa transação Dexie, marca os arquivos do sync como sujos
// e acrescenta os eventos ao estado em memória. Erros de regra viram mensagens legíveis.
import type { Alvo, Atributo, DiaLogico, Evento, GrupoTreino, MissaoDefinida, MissaoId, VarianteTreino } from './tipos';
import { TIPOS_DE_CONFIG } from './tipos';
import { db, gravarKv } from './db';
import { agora } from './relogio';
import { adicionarEventos, estadoAtual, todosEventos } from './store';
import { MISSAO_MATINAIS, TITULO_MATINAIS, MATINAIS_SAI_DE, eventosMigracao, eventosSeed, idArquivoMatinaisManual, normalizarTitulo } from './seed';
import { ulid } from '../regras/ulid';
import { somaDias } from '../regras/tempo';
import { chaveAlvo, janelaCabeNoDia, viradaPermitida } from '../regras/derivar';
import { REGRAS, MISSAO_PENALIDADE, MISSOES_FISICAS } from '../regras/constantes';
import type { Sensacao } from '../regras/treinoCasa';

export class ErroDeRegra extends Error {}

type Novo = { tipo: Evento['tipo']; p: unknown; em?: number; dia?: DiaLogico; origem?: Evento['origem'] };

function montar(n: Novo): Evento {
  const em = n.em ?? agora();
  return { id: ulid(em), tipo: n.tipo, em, dia: n.dia ?? estadoAtual().diaDe(em), v: 1, origem: n.origem ?? 'app', p: n.p } as Evento;
}

export const caminhoDoEvento = (e: Evento) => (TIPOS_DE_CONFIG.has(e.tipo) ? 'config/eventos.json' : `dias/${e.dia}.json`);

export async function marcarSujos(evs: Evento[]) {
  const paths = new Set(evs.map(caminhoDoEvento));
  paths.add('resumo.json');
  for (const path of paths) {
    const atual = await db.sync.get(path);
    await db.sync.put({ path, sha: atual?.sha ?? null, sujo: 1, enviadoEm: atual?.enviadoEm ?? null, rev: (atual?.rev ?? 0) + 1 });
  }
}

/** Grava os eventos produzidos por `fn` numa transação só. `fn` pode reler o banco antes de decidir. */
async function gravar(fn: () => Promise<Novo[]> | Novo[]): Promise<Evento[]> {
  const novos = await db.transaction('rw', db.eventos, db.sync, async () => {
    const lista = (await fn()).map(montar);
    if (!lista.length) return [];
    await db.eventos.bulkAdd(lista);
    await marcarSujos(lista);
    return lista;
  });
  adicionarEventos(novos);
  if (novos.length) window.dispatchEvent(new Event('gradus:mudou'));
  return novos;
}

/** Une eventos vindos de fora (GitHub, arquivo exportado) por id, sem duplicar. */
export async function unirEventos(externos: Evento[], origem: Evento['origem'] = 'restauracao'): Promise<number> {
  const existentes = new Set(todosEventos().map((e) => e.id));
  const novos = externos.filter((e) => e && e.id && e.tipo && !existentes.has(e.id)).map((e) => ({ ...e, origem: e.origem ?? origem })) as Evento[];
  if (!novos.length) return 0;
  await db.eventos.bulkPut(novos);
  adicionarEventos(novos);
  return novos.length;
}

export async function garantirSeed() {
  const tem = await db.eventos.where('tipo').equals('programa_criado').count();
  if (tem) return false;
  const seed = eventosSeed();
  await db.transaction('rw', db.eventos, db.sync, async () => {
    await db.eventos.bulkPut(seed);
    await marcarSujos(seed);
  });
  return true;
}

/** Grava as migrações de programa que faltam (ids fixos, idempotente). */
export async function garantirMigracoes() {
  const migr = eventosMigracao();
  const existentes = new Set((await db.eventos.bulkGet(migr.map((e) => e.id))).filter(Boolean).map((e) => e!.id));
  // v1.5: se o Luca já criou à mão uma missão "Exercícios matinais", ela fica; a da migração não entra
  const defs = await db.eventos.where('tipo').equals('missao_definida').toArray();
  const jaTemMatinais = defs.some((e) => e.tipo === 'missao_definida' && e.p.missao !== MISSAO_MATINAIS
    && normalizarTitulo(e.p.titulo) === normalizarTitulo(TITULO_MATINAIS));
  // v1.6.1: a "Exercícios matinais" sai das diárias a partir de 09/12, inclusive a criada à mão
  const arqs = await db.eventos.where('tipo').equals('missao_arquivada').toArray();
  const manuais = [...new Set(defs.filter((e) => e.tipo === 'missao_definida' && e.p.missao !== MISSAO_MATINAIS
    && normalizarTitulo(e.p.titulo) === normalizarTitulo(TITULO_MATINAIS)).map((e) => e.tipo === 'missao_definida' ? e.p.missao : ''))];
  for (const missao of manuais) {
    const id = idArquivoMatinaisManual(missao);
    // não arquiva de novo uma que o Luca já arquivou, nem uma recriada depois da migração
    const ultimaDef = defs.filter((e) => e.tipo === 'missao_definida' && e.p.missao === missao).map((e) => e.id).sort().pop()!;
    const jaArquivada = arqs.some((a) => a.tipo === 'missao_arquivada' && a.p.missao === missao && a.id > ultimaDef);
    if (!jaArquivada && id > ultimaDef && !(await db.eventos.get(id))) {
      migr.push({ id, tipo: 'missao_arquivada', em: 0, dia: MATINAIS_SAI_DE, v: 1, origem: 'seed', p: { missao, vigenteDe: MATINAIS_SAI_DE } });
    }
  }
  const faltam = migr.filter((e) => !existentes.has(e.id)
    && !(jaTemMatinais && e.tipo === 'missao_definida' && e.p.missao === MISSAO_MATINAIS));
  if (!faltam.length) return false;
  await db.transaction('rw', db.eventos, db.sync, async () => {
    await db.eventos.bulkPut(faltam);
    await marcarSujos(faltam);
  });
  return true;
}

// ---------------------------------------------------------------------------
// Cronômetro

/** Trecho aberto, relido do banco dentro da transação (protege contra dois toques rápidos). */
async function trechoAberto() {
  const evs = await db.eventos.where('tipo').anyOf('cronometro_iniciado', 'cronometro_parado', 'sessao_corrigida', 'desfeito').toArray();
  const fechados = new Set<string>();
  const desfeitos = new Set<string>();
  for (const e of evs) {
    if (e.tipo === 'cronometro_parado') fechados.add(e.p.inicioId);
    if (e.tipo === 'sessao_corrigida') fechados.add(e.p.inicioId);
    if (e.tipo === 'desfeito') desfeitos.add(e.p.alvoId);
  }
  const abertos = evs.filter((e): e is Extract<Evento, { tipo: 'cronometro_iniciado' }> =>
    e.tipo === 'cronometro_iniciado' && !fechados.has(e.id) && !desfeitos.has(e.id));
  abertos.sort((a, b) => (a.id < b.id ? -1 : 1));
  return abertos;
}

export function iniciarCronometro(alvo: Alvo, extra: { variante?: VarianteTreino; grupo?: GrupoTreino } = {}) {
  const e = estadoAtual();
  if (e.antesDoInicio) throw new ErroDeRegra('O programa ainda não começou.');
  if (e.depoisDoFim) throw new ErroDeRegra('O programa terminou.');
  return gravar(async () => {
    const t = agora();
    const abertos = await trechoAberto();
    const out: Novo[] = [];
    for (const a of abertos) {
      if (chaveAlvo(a.p.alvo) === chaveAlvo(alvo) && abertos.length === 1) return []; // já está rodando
      out.push({ tipo: 'cronometro_parado', p: { inicioId: a.id, motivo: 'troca' }, em: t });
    }
    out.push({ tipo: 'cronometro_iniciado', p: { alvo, sessao: ulid(t), ...extra }, em: t });
    return out;
  });
}

export function pararCronometro(motivo: 'pausa' | 'fim' = 'pausa') {
  return gravar(async () => {
    const t = agora();
    return (await trechoAberto()).map((a) => ({ tipo: 'cronometro_parado' as const, p: { inicioId: a.id, motivo }, em: t }));
  });
}

/** Ao abrir o app: trecho além do teto é encerrado no teto e o Painel pede confirmação. */
export async function fecharNoTeto(): Promise<string | null> {
  const c = estadoAtual().cronometro;
  if (!c?.excedeuTeto) return null;
  const fim = c.inicio + REGRAS.cronometro.tetoPorTrechoMin * 60_000;
  await gravar(() => [{ tipo: 'cronometro_parado', p: { inicioId: c.inicioId, motivo: 'teto' }, em: fim }]);
  await gravarKv('aviso.teto', c.inicioId);
  return c.inicioId;
}

export function corrigirSessao(inicioId: string, novoFim: number) {
  const ini = todosEventos().find((e) => e.id === inicioId);
  if (!ini) throw new ErroDeRegra('Trecho não encontrado.');
  if (novoFim <= ini.em) throw new ErroDeRegra('O fim precisa ser depois do início.');
  if (novoFim > agora()) throw new ErroDeRegra('O fim não pode estar no futuro.');
  if (novoFim - ini.em > REGRAS.cronometro.tetoPorTrechoMin * 60_000) throw new ErroDeRegra('Um trecho tem no máximo 4 h.');
  return gravar(() => [{ tipo: 'sessao_corrigida', p: { inicioId, novoFim } }]);
}

export function lancarTempo(alvo: Alvo, minutos: number, nota?: string) {
  const e = estadoAtual();
  if (e.antesDoInicio || e.depoisDoFim) throw new ErroDeRegra('Fora do período do programa.');
  if (!(minutos > 0) || minutos > 600) throw new ErroDeRegra('Informe de 1 a 600 minutos.');
  return gravar(() => [{ tipo: 'tempo_manual', p: { alvo, minutos, ...(nota ? { nota } : {}) }, origem: 'manual' }]);
}

/** v1.2: avulsa de Força em repetições, sem tempo. */
export function lancarRepeticoes(alvo: Alvo, reps: number) {
  const e = estadoAtual();
  if (e.antesDoInicio || e.depoisDoFim) throw new ErroDeRegra('Fora do período do programa.');
  if (!('avulsa' in alvo)) throw new ErroDeRegra('Repetições só valem para avulsas.');
  if (!Number.isInteger(reps) || reps < 1 || reps > REGRAS.avulsaRepsMax) throw new ErroDeRegra(`Informe de 1 a ${REGRAS.avulsaRepsMax} repetições.`);
  return gravar(() => [{ tipo: 'repeticoes_registradas', p: { alvo, reps }, origem: 'manual' }]);
}

// ---------------------------------------------------------------------------
// Check-in, banco, passe, desfazer

export function checkIn(missao: MissaoId, tipo: 'soma' | 'palavra' = 'soma') {
  const e = estadoAtual();
  const m = e.dias.get(e.hoje)?.missoes.find((x) => x.id === missao);
  if (!m) throw new ErroDeRegra('Esta missão não está programada para hoje.');
  if (m.checkin) throw new ErroDeRegra('Check-in já registrado hoje.');
  if (!m.janelaAberta) throw new ErroDeRegra(`Check-in fora da janela (${m.def.janela?.de} a ${m.def.janela?.ate}).`);
  return gravar(() => [{ tipo: 'checkin', p: { missao, desafio: { tipo, acertou: true } }, dia: e.hoje }]);
}

export function desfazer(alvoId: string) {
  const e = estadoAtual();
  const alvo = todosEventos().find((x) => x.id === alvoId);
  if (!alvo) throw new ErroDeRegra('Registro não encontrado.');
  if (alvo.dia !== e.hoje) throw new ErroDeRegra('Só dá para desfazer registros de hoje.');
  return gravar(() => [{ tipo: 'desfeito', p: { alvoId }, dia: e.hoje }]);
}

export function usarBanco(missao: MissaoId, minutos: number) {
  const e = estadoAtual();
  const m = e.dias.get(e.hoje)?.missoes.find((x) => x.id === missao);
  if (!m || m.def.modo !== 'cronometro') throw new ErroDeRegra('Banco só vale para missões de cronômetro de hoje.');
  const saldo = e.banco[missao]?.saldoMin ?? 0;
  const max = Math.min(saldo, Math.floor((m.def.metaMin ?? 0) * REGRAS.banco.coberturaMaxima), Math.ceil((m.def.metaMin ?? 0) - m.realMin));
  if (max <= 0) throw new ErroDeRegra('Sem saldo de banco ou déficit acima de 50% da meta.');
  if (minutos > max) throw new ErroDeRegra(`No máximo ${max} min hoje.`);
  return gravar(() => [{ tipo: 'banco_usado', p: { missao, minutos }, dia: e.hoje }]);
}

/** Minutos que o banco pode cobrir hoje para a missão, e por que não, se zero. */
export function bancoPossivel(missao: MissaoId): { max: number; motivo?: string } {
  const e = estadoAtual();
  const m = e.dias.get(e.hoje)?.missoes.find((x) => x.id === missao);
  if (!m || m.def.modo !== 'cronometro') return { max: 0, motivo: 'só para cronômetro' };
  if (m.cumprida) return { max: 0, motivo: 'já cumprida' };
  const meta = m.def.metaMin ?? 0;
  const deficit = Math.ceil(meta - m.realMin);
  const saldo = e.banco[missao]?.saldoMin ?? 0;
  if (saldo <= 0) return { max: 0, motivo: 'sem saldo' };
  if (deficit > meta * REGRAS.banco.coberturaMaxima) return { max: 0, motivo: `faltam ${deficit} min, o banco cobre até ${Math.floor(meta * REGRAS.banco.coberturaMaxima)}` };
  return { max: Math.min(saldo, deficit) };
}

export function usarPasse() {
  const e = estadoAtual();
  if (e.passesRestantes <= 0) throw new ErroDeRegra('Sem passes de descanso.');
  const d = e.dias.get(e.hoje);
  if (!d) throw new ErroDeRegra('Fora do período do programa.');
  if (d.passe) throw new ErroDeRegra('Passe já usado hoje.');
  return gravar(() => [{ tipo: 'passe_usado', p: {}, dia: e.hoje }]);
}

/** v1.8: dispensa médica do dia (só missões físicas), de segunda a sexta. Desfazível no mesmo dia. */
export function marcarDispensaMedica(motivo?: string) {
  const e = estadoAtual();
  const d = e.dias.get(e.hoje);
  if (!d) throw new ErroDeRegra('Fora do período do programa.');
  if (d.dispensa) throw new ErroDeRegra('Dispensa médica já marcada hoje.');
  if (!d.missoes.some((m) => MISSOES_FISICAS.has(m.id))) throw new ErroDeRegra('Hoje não há missão física para dispensar.');
  return gravar(() => [{ tipo: 'dispensa_medica', p: motivo ? { motivo } : {}, dia: e.hoje }]);
}

// ---------------------------------------------------------------------------
// Missões, recesso, treino, programa

export function definirMissao(p: Omit<MissaoDefinida['p'], 'vigenteDe' | 'missao'> & { missao?: MissaoId }) {
  const e = estadoAtual();
  const nova = !p.missao || !e.defAtual(p.missao);
  const missao = p.missao ?? ulid(agora());
  if (missao === MISSAO_PENALIDADE) throw new ErroDeRegra('Nome reservado.');
  if (p.modo === 'checkin' && p.janela && !janelaCabeNoDia(p.janela, e.programa.virada)) {
    throw new ErroDeRegra(`A janela precisa caber num dia só: abrir a partir das ${e.programa.virada} e fechar até a virada seguinte.`);
  }
  const base = e.antesDoInicio ? e.programa.inicio : e.hoje;
  // criada hoje vale hoje; editada vale a partir de amanhã (não desfaz o que já foi cumprido)
  const vigenteDe = nova || e.antesDoInicio ? base : somaDias(base, 1);
  return gravar(() => [{ tipo: 'missao_definida', p: { ...p, missao, vigenteDe } }]);
}

export function arquivarMissao(missao: MissaoId) {
  const e = estadoAtual();
  const vigenteDe = e.antesDoInicio ? e.programa.inicio : somaDias(e.hoje, 1);
  return gravar(() => [{ tipo: 'missao_arquivada', p: { missao, vigenteDe } }]);
}

export function definirRecesso(inicio: DiaLogico, fim: DiaLogico | null) {
  if (fim && fim < inicio) throw new ErroDeRegra('O fim do recesso precisa ser depois do início.');
  return gravar(() => [{ tipo: 'recesso_definido', p: { recessoId: ulid(agora()), inicio, fim } }]);
}

export function encerrarRecesso(recessoId: string, fim: DiaLogico) {
  return gravar(() => [{ tipo: 'recesso_encerrado', p: { recessoId, fim } }]);
}

export function registrarTreino(variante: VarianteTreino, grupos: GrupoTreino[], sensacao?: Sensacao) {
  const e = estadoAtual();
  if (!e.dias.get(e.hoje)) throw new ErroDeRegra('Fora do período do programa.');
  return gravar(() => [{ tipo: 'treino_registrado', p: { variante, grupos, ...(sensacao ? { sensacao } : {}) }, dia: e.hoje }]);
}

// ---------------------------------------------------------------------------
// v1.1: bônus, pontos de atributo, título, estender ou recomeçar

export function concluirBonus(bonus: string) {
  const e = estadoAtual();
  const b = e.dias.get(e.hoje)?.bonus.find((x) => x.def.id === bonus);
  if (!b) throw new ErroDeRegra('Esta missão bônus não é de hoje.');
  if (b.def.tipo !== 'feito') throw new ErroDeRegra('Esta bônus se cumpre sozinha pelo cronômetro.');
  if (b.cumprida) throw new ErroDeRegra('Missão bônus já concluída.');
  return gravar(() => [{ tipo: 'bonus_concluido', p: { bonus }, dia: e.hoje }]);
}

export function distribuirPontos(atributo: Atributo, qtd: number) {
  const e = estadoAtual();
  if (!Number.isInteger(qtd) || qtd <= 0) throw new ErroDeRegra('Quantidade inválida.');
  if (qtd > e.pontosAtributo.livres) throw new ErroDeRegra(`Só há ${e.pontosAtributo.livres} ponto(s) livre(s).`);
  return gravar(() => [{ tipo: 'pontos_distribuidos', p: { atributo, qtd } }]);
}

export function equiparTitulo(titulo: string | null) {
  return gravar(() => [{ tipo: 'titulo_equipado', p: { titulo } }]);
}

/** Estender vale da última semana do programa até o dia seguinte ao fim (sem dias vazios no meio). */
export function podeEstender(e = estadoAtual()) {
  return e.hoje >= somaDias(e.programa.fim, -7) && e.hoje <= somaDias(e.programa.fim, 1);
}

export function estenderPrograma(fim: DiaLogico) {
  const e = estadoAtual();
  if (!podeEstender(e)) throw new ErroDeRegra('Dá para estender na última semana do programa ou no dia seguinte ao fim.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fim) || fim <= e.programa.fim) throw new ErroDeRegra('A nova data de fim precisa ser depois da atual.');
  if (fim <= e.hoje) throw new ErroDeRegra('A nova data de fim precisa ser depois de hoje.');
  if (fim > somaDias(e.programa.fim, 365)) throw new ErroDeRegra('No máximo um ano a mais.');
  // não antecipa uma troca de virada pendente
  const amanha = somaDias(e.hoje, 1);
  const desde = e.programa.viradaDesde && e.programa.viradaDesde > amanha ? e.programa.viradaDesde : amanha;
  return gravar(() => [{ tipo: 'programa_criado', p: { ...e.programa, fim, viradaDesde: desde }, dia: e.hoje }]);
}

/** Novo programa: XP, nível, sequência e passes recomeçam; o histórico antigo fica nos arquivos. */
export function recomecarPrograma(inicio: DiaLogico, fim: DiaLogico) {
  const e = estadoAtual();
  if (!e.depoisDoFim) throw new ErroDeRegra('Só dá para recomeçar depois do fim do programa.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(inicio) || !/^\d{4}-\d{2}-\d{2}$/.test(fim)) throw new ErroDeRegra('Datas inválidas.');
  if (inicio < e.hoje) throw new ErroDeRegra('O novo programa começa hoje ou depois.');
  if (fim < somaDias(inicio, 6)) throw new ErroDeRegra('O programa precisa ter pelo menos 7 dias.');
  if (fim > somaDias(inicio, 365)) throw new ErroDeRegra('No máximo um ano.');
  const desde = e.programa.viradaDesde && e.programa.viradaDesde > inicio ? e.programa.viradaDesde : inicio;
  return gravar(() => [{ tipo: 'programa_criado', p: { ...e.programa, inicio, fim, viradaDesde: desde, passes: e.programa.passes }, dia: e.hoje }]);
}

/** A nova virada vale a partir de amanhã (ou do dia 1, antes do início): dias passados não mudam. */
export function alterarVirada(virada: string) {
  if (!/^\d{2}:\d{2}$/.test(virada)) throw new ErroDeRegra('Hora inválida.');
  const [h] = virada.split(':').map(Number);
  if (h > 6) throw new ErroDeRegra('A virada precisa ficar entre 00:00 e 06:59.');
  const e = estadoAtual();
  const desde = e.antesDoInicio ? e.programa.inicio : somaDias(e.hoje, 1);
  const motivo = viradaPermitida(virada, e.missoesAtivas(desde));
  if (motivo) throw new ErroDeRegra(motivo);
  return gravar(() => [{ tipo: 'programa_criado', p: { ...e.programa, virada, viradaDesde: desde }, dia: e.antesDoInicio ? e.programa.inicio : e.hoje }]);
}

export type { Atributo };
