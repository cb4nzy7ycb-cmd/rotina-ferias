// Motor puro: eventos + relógio -> estado do jogo. Nada aqui grava; tudo é recalculável.
// Regras em replica/architecture.md, seção "Regras do jogo".
import type {
  Alvo, Atributo, CategoriaAvulsa, DiaLogico, Epoch, Evento, Hora, MissaoDefinida, MissaoId, ProgramaCriado,
  ResumoDia, TreinoRegistrado, VarianteTreino, CheckIn, TempoManual, RepeticoesRegistradas, BancoUsado,
} from '../dados/tipos';
import { MISSAO_ABDOMEN, MISSAO_TREINO_B, SEED_PROGRAMA, TITULO_MATINAIS, V17_DESDE, V18_DESDE, normalizarTitulo } from '../dados/seed';
import { MISSAO_PENALIDADE, MISSOES_DE_ESTUDO, MISSOES_DO_CORPO, MISSOES_FISICAS, PENALIDADES, PENALIDADES_ESTUDO, PENALIDADES_V18, PENALIDADE_V17_DESDE, PENALIDADE_V18_DESDE, REGRAS, type DefPenalidade, type Rank, type TipoPenalidade } from './constantes';
import { dataCivil, diaSemana, difDias, horaLocal, horaParaMin, inicioDoDia, minParaHora, minutoNoDia, somaDias } from './tempo';
import { CALISTENIA, nivelCalistenia, type Sensacao } from './treinoCasa';
import { bonusDoDia, type BonusDef } from './bonus';

/** Pontos de atributo para distribuir a cada nível acima do 1 (v1.1). */
export const PONTOS_POR_NIVEL = 3;

const MIN = 60_000;

export type DefMissao = MissaoDefinida['p'];
export type Programa = ProgramaCriado['p'];
export type StatusMissao = 'afazer' | 'andamento' | 'cumprida' | 'banco' | 'perdida' | 'dispensada' | 'futura';
export type StatusDia = ResumoDia['status'];

export interface Trecho {
  inicioId: string; alvo: Alvo; chave: string; inicio: Epoch; fim: Epoch; aberto: boolean;
  motivo: string | null; corrigido: boolean; minutos: number; variante?: VarianteTreino;
}
export interface MissaoDoDia {
  id: MissaoId; def: DefMissao; status: StatusMissao;
  realMin: number; bancoMin: number; manual: boolean; cumprida: boolean; andamento: boolean;
  checkin: { id: string; em: Epoch; hora: string; pct: number } | null;
  janelaAberta: boolean; janelaMotivo?: string;
  xp: number; excedenteMin: number;
  /** v1.7: treino A ou B que ficou para trás e voltou neste dia; o dia de origem. */
  reposicaoDe?: DiaLogico;
  /** v1.8: missão física não cumprida num dia com dispensa médica; fica fora do status do dia. */
  dispensaMedica?: boolean;
}
export interface AvulsaDoDia { chave: string; titulo: string; categoria: CategoriaAvulsa; atributo: Atributo; minutos: number; manual: boolean; xp: number; /** v1.2 */ reps: number }
export interface BonusDoDia { def: BonusDef; cumprida: boolean; eventoId: string | null; xp: number; feitoMin?: number; alvoMin?: number }
export interface PenalidadeDoDia {
  origem: DiaLogico; tipo: TipoPenalidade; missaoRef: MissaoId; feitoMin: number; metaMin: number;
  cumprida: boolean; xp: number; andamento: boolean;
  /** v1.7: o que fazer, em poucas palavras ("+30 min de leitura") e o detalhe. */
  titulo: string; detalhe: string;
  /** v1.8: penalidade física trocada por estudo por causa da dispensa médica do dia. */
  trocadaPorDispensa?: boolean;
}
export interface DiaDerivado {
  dia: DiaLogico; n: number; semana: number; fechado: boolean; status: StatusDia;
  missoes: MissaoDoDia[]; falhas: MissaoId[];
  avulsas: AvulsaDoDia[]; avulsasMin: number; /** v1.2 */ avulsasReps: number;
  penalidade: PenalidadeDoDia | null;
  passe: { id: string } | null;
  /** v1.8: dispensa médica do dia (missões físicas). */
  dispensa: { id: string; origem: Evento['origem'] } | null;
  variante: VarianteTreino; treinos: TreinoRegistrado[];
  trechos: Trecho[]; manuais: TempoManual[]; repeticoes: RepeticoesRegistradas[]; checkins: CheckIn[]; bancos: BancoUsado[];
  cumpridas: number; programadas: number;
  xpMissoes: number; xpAvulsas: number; xpBonus: number; xpPenalidade: number; xpPasses: number; xp: number; xpAcumulado: number;
  bonusPossivel: number; sequenciaAntes: number;
  minutosPorMissao: Record<string, number>;
  atributosGanho: Partial<Record<Atributo, number>>;
  /** v1.1: nível de calistenia no início do dia e a sensação registrada no treino em casa. */
  nivelCalistenia: number; sensacao: Sensacao | null;
  bonus: BonusDoDia[]; xpExtras: number;
}
export interface Estado {
  agora: Epoch; hoje: DiaLogico; programa: Programa;
  totalDias: number; totalSemanas: number; antesDoInicio: boolean; depoisDoFim: boolean;
  diaDoPrograma: number; semana: number;
  dias: Map<DiaLogico, DiaDerivado>;
  /** Dia lógico de um instante, com a virada vigente em cada dia. */
  diaDe: (em: Epoch) => DiaLogico;
  /** Virada que abre o dia dado (a que fecha o dia D é viradaDe(D + 1)). */
  viradaDe: (dia: DiaLogico) => Hora;
  missoesDoDia: (dia: DiaLogico) => DefMissao[];
  missoesAtivas: (dia: DiaLogico) => DefMissao[];
  defAtual: (id: MissaoId) => DefMissao | null;
  varianteDoDia: (dia: DiaLogico) => VarianteTreino;
  recessos: { id: string; inicio: DiaLogico; fim: DiaLogico | null }[];
  xpTotal: number; nivel: number; xpNoNivel: number; xpParaProximo: number;
  rank: Rank; proximoRank: { rank: Rank; faltam: number } | null;
  atributos: Record<Atributo, number>; atributosHoje: Partial<Record<Atributo, number>>;
  sequencia: { atual: number; recorde: number; estado: 'ativa' | 'risco' | 'perdida' };
  passesRestantes: number; passesUsados: number;
  banco: Record<string, { saldoMin: number; venceEm: DiaLogico | null }>;
  cronometro: { inicioId: string; alvo: Alvo; chave: string; inicio: Epoch; decorridoMs: number; excedeuTeto: boolean; totalHojeMin: number } | null;
  totaisMin: Record<string, number>;
  totaisPorSemana: Record<string, number>[];
  avulsasTotalMin: number;
  ultimoEm: Epoch;
  eventosVivos: number;
  // v1.1
  calistenia: { pontos: number; nivel: number; faltam: number; sessoesAcademia: number; sessoesCasa: number; maximo: number };
  pontosAtributo: { ganhos: number; distribuidos: Record<Atributo, number>; livres: number };
  atributosBase: Record<Atributo, number>;
  tituloEquipado: string | null;
  /** id do último programa_criado (muda ao estender, recomeçar ou trocar a virada). */
  programaId: string;
  contagem: { bonus: number; treinosForca: number; penalidadesCumpridas: number };
}

// ---------------------------------------------------------------------------
// Fórmulas isoladas (testadas uma a uma)

/** XP de uma missão de cronômetro: proporcional até a meta, excedente com rendimento decrescente. */
export function xpCronometro(minutos: number, meta: number, base: number): number {
  if (meta <= 0 || minutos <= 0) return 0;
  const porMin = base / meta;
  let xp = porMin * Math.min(minutos, meta);
  let resto = Math.max(0, minutos - meta);
  let piso = 0;
  for (const faixa of REGRAS.excedente) {
    if (resto <= 0) break;
    const largura = faixa.ateFracaoDaMeta === Infinity ? Infinity : faixa.ateFracaoDaMeta * meta - piso;
    const nesta = Math.min(resto, largura);
    xp += nesta * porMin * faixa.fator;
    resto -= nesta;
    piso += nesta;
  }
  return xp;
}

/** Fração do XP do check-in pelo atraso em minutos (negativo = antes do alvo). 0 = falhou. */
export function pctCheckin(atrasoMin: number): number {
  const c = REGRAS.checkin;
  if (atrasoMin <= 0) {
    const degraus = Math.floor(-atrasoMin / c.degrauMin);
    return 1 + Math.min(c.bonusMaximo, degraus * c.bonusPorDegrauAntecipado);
  }
  if (atrasoMin >= c.falhaComAtrasoMin) return 0;
  for (const f of c.atraso) if (atrasoMin <= f.ateMin) return f.pct;
  return 0;
}

export function nivelDe(xp: number) {
  let L = 1;
  while (REGRAS.xpParaNivel(L + 1) <= xp) L++;
  return { nivel: L, xpNoNivel: xp - REGRAS.xpParaNivel(L), xpParaProximo: REGRAS.xpParaNivel(L + 1) - REGRAS.xpParaNivel(L) };
}

export function rankDe(xp: number): { rank: Rank; proximo: { rank: Rank; faltam: number } | null } {
  let atual: Rank = 'E';
  let proximo: { rank: Rank; faltam: number } | null = null;
  for (const r of REGRAS.ranks) {
    if (xp >= r.xp) atual = r.rank;
    else { proximo = { rank: r.rank, faltam: r.xp - xp }; break; }
  }
  return { rank: atual, proximo };
}

/** Ordem das missões do dia (v1.5). A penalidade fica por último, na tela. */
export const ORDEM_MISSOES: MissaoId[] = ['despertar', 'recolher', 'matinais', 'forca', 'abdomen', 'treino_b', 'cardio', 'cardio_forte', 'direito', 'ingles', 'leitura'];
const posicaoMissao = (id: MissaoId) => { const i = ORDEM_MISSOES.indexOf(id); return i === -1 ? ORDEM_MISSOES.length : i; };

/** v1.7: treinos do revezamento A/B; o que não for feito volta no dia de treino seguinte (segunda a sábado). */
export const REPOSICAO: ReadonlySet<MissaoId> = new Set([MISSAO_ABDOMEN, MISSAO_TREINO_B]);

/** Hash FNV-1a de 32 bits: base do sorteio determinístico da penalidade. */
function hash32(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  // mistura final, para dias vizinhos não caírem sempre em índices vizinhos
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b) >>> 0; h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35) >>> 0; h ^= h >>> 16;
  return h >>> 0;
}

/** v1.7: penalidades possíveis num dia (cardio só em terça e quinta), sem repetir o tipo da véspera. */
export function penalidadesPossiveis(dia: DiaLogico, tipoAnterior: TipoPenalidade | null): DefPenalidade[] {
  const dow = diaSemana(dia);
  const base = dia >= PENALIDADE_V18_DESDE ? PENALIDADES_V18 : PENALIDADES;
  return base.filter((p) => (!p.dias || p.dias.includes(dow)) && p.tipo !== tipoAnterior);
}

/** v1.8: penalidade física num dia de dispensa médica vira bloco de estudo, também sorteado e sem repetir a véspera. */
export function penalidadeDeEstudo(dia: DiaLogico, tipoAnterior: TipoPenalidade | null): DefPenalidade {
  const lista = PENALIDADES_ESTUDO.filter((p) => p.tipo !== tipoAnterior);
  return lista[hash32(`gradus:penalidade-estudo:${dia}`) % lista.length];
}

/** v1.8: dia de treino do revezamento A/B (até 17/12, segunda a sábado; depois, segunda a sexta). */
export const diaDeTreinoAB = (dia: DiaLogico) => diaSemana(dia) <= (dia >= V18_DESDE ? 5 : 6);

/** v1.7: sorteio da Missão de Penalidade do dia. Mesmo dia, mesmo resultado, em qualquer aparelho. */
export function sortearPenalidade(dia: DiaLogico, tipoAnterior: TipoPenalidade | null): DefPenalidade {
  const lista = penalidadesPossiveis(dia, tipoAnterior);
  return lista[hash32(`gradus:penalidade:${dia}`) % lista.length];
}

export function bonusDiario(sequenciaIncluindoODia: number) {
  const b = REGRAS.missaoDiaria;
  return Math.min(b.teto, b.base + b.porDiaDeSequencia * sequenciaIncluindoODia);
}

export function chaveAlvo(a: Alvo): string {
  return 'missao' in a ? a.missao : `avulsa:${a.avulsa.categoria}:${a.avulsa.atributo}:${a.avulsa.titulo.trim().toLowerCase()}`;
}

/** Janela do check-in em minutos desde a meia-noite da data do dia; 'ate' antes de 'de' passa da meia-noite. */
export function janelaEmMin(def: DefMissao) {
  const de = horaParaMin(def.janela?.de ?? '00:00');
  let ate = horaParaMin(def.janela?.ate ?? '23:59');
  if (ate <= de) ate += 1440;
  let alvo = horaParaMin(def.alvoHora ?? '00:00');
  if (alvo < de) alvo += 1440;
  return { de, ate, alvo };
}

/** A janela de check-in cabe inteira no dia lógico que começa na virada? */
export function janelaCabeNoDia(janela: { de: Hora; ate: Hora }, virada: Hora): boolean {
  const v = horaParaMin(virada);
  const de = horaParaMin(janela.de);
  let ate = horaParaMin(janela.ate);
  if (ate <= de) ate += 1440;
  return de >= v && ate <= 1440 + v;
}

/** null se a virada serve para todas as missões de check-in; senão, o motivo. */
export function viradaPermitida(virada: Hora, defs: DefMissao[]): string | null {
  for (const d of defs) {
    if (d.modo !== 'checkin' || !d.janela) continue;
    if (!janelaCabeNoDia(d.janela, virada)) {
      const f = faixaVirada(defs);
      return `A virada às ${virada} corta a janela do ${d.titulo} (${d.janela.de} a ${d.janela.ate}).${f ? ` Escolha entre ${f.de} e ${f.ate}.` : ''}`;
    }
  }
  return null;
}

/** Faixa de viradas compatível com as janelas de check-in (null se não houver nenhuma). */
export function faixaVirada(defs: DefMissao[]): { de: Hora; ate: Hora } | null {
  let min = 0, max = 6 * 60 + 59;
  for (const d of defs) {
    if (d.modo !== 'checkin' || !d.janela) continue;
    const de = horaParaMin(d.janela.de);
    let ate = horaParaMin(d.janela.ate);
    if (ate <= de) ate += 1440;
    min = Math.max(min, ate - 1440);
    max = Math.min(max, de);
  }
  return min <= max ? { de: minParaHora(min), ate: minParaHora(max) } : null;
}

// ---------------------------------------------------------------------------

const porId = (a: { id: string }, b: { id: string }) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

export function derivar(todos: Evento[], agora: Epoch): Estado {
  // 1. ordem, duplicatas e estornos
  const unicos = new Map<string, Evento>();
  for (const e of todos) unicos.set(e.id, e);
  const evs = [...unicos.values()].sort(porId);
  const desfeitos = new Set<string>();
  for (const e of evs) {
    if (e.tipo !== 'desfeito') continue;
    const alvo = unicos.get(e.p.alvoId);
    if (alvo && alvo.dia === e.dia) desfeitos.add(alvo.id);
  }
  const vivos = evs.filter((e) => e.tipo !== 'desfeito' && !desfeitos.has(e.id));

  // 2. programa (o último programa_criado manda) e calendário
  // A virada é versionada: cada mudança vale a partir de viradaDesde, sem reescrever dias passados.
  let programa: Programa = SEED_PROGRAMA;
  /** id do programa_criado que abriu o programa atual (recomeçar muda o início); escolhas antigas não valem nele. */
  let idPrograma = '';
  let programaId = '';
  const viradas: { desde: DiaLogico; virada: Hora }[] = [];
  for (const e of vivos) {
    if (e.tipo !== 'programa_criado') continue;
    if (!idPrograma || e.p.inicio !== programa.inicio) idPrograma = e.id;
    programaId = e.id;
    programa = e.p;
    const desde = viradas.length === 0 ? '0000-01-01' : (e.p.viradaDesde ?? somaDias(e.dia, 1));
    while (viradas.length > 1 && viradas[viradas.length - 1].desde >= desde) viradas.pop();
    if (viradas.length === 1 && desde <= viradas[0].desde) viradas[0] = { desde: viradas[0].desde, virada: e.p.virada };
    else viradas.push({ desde, virada: e.p.virada });
  }
  if (!viradas.length) viradas.push({ desde: '0000-01-01', virada: programa.virada });
  const { tz, inicio, fim } = programa;
  const viradaDe = (d: DiaLogico): Hora => {
    for (let i = viradas.length - 1; i >= 0; i--) if (viradas[i].desde <= d) return viradas[i].virada;
    return viradas[0].virada;
  };
  const inicioDe = (d: DiaLogico) => inicioDoDia(d, tz, viradaDe(d));
  const diaDe = (em: Epoch): DiaLogico => { const c = dataCivil(em, tz); return em >= inicioDe(c) ? c : somaDias(c, -1); };
  const hoje = diaDe(agora);
  const totalDias = difDias(inicio, fim) + 1;
  const totalSemanas = Math.ceil(totalDias / 7);
  const nDoDia = (d: DiaLogico) => difDias(inicio, d) + 1;
  const semanaDoDia = (d: DiaLogico) => Math.floor((nDoDia(d) - 1) / 7) + 1;

  // 3. missões vigentes
  const ordemMissoes: MissaoId[] = [];
  const defs = new Map<MissaoId, Extract<Evento, { tipo: 'missao_definida' }>[]>();
  const arqs = new Map<MissaoId, Extract<Evento, { tipo: 'missao_arquivada' }>[]>();
  for (const e of vivos) {
    if (e.tipo === 'missao_definida') {
      if (!defs.has(e.p.missao)) { defs.set(e.p.missao, []); ordemMissoes.push(e.p.missao); }
      defs.get(e.p.missao)!.push(e);
    } else if (e.tipo === 'missao_arquivada') {
      if (!arqs.has(e.p.missao)) arqs.set(e.p.missao, []);
      arqs.get(e.p.missao)!.push(e);
    }
  }
  // v1.5: ordem fixa pedida pelo Luca; missões criadas por ele vêm depois, na ordem de criação
  // uma "Exercícios matinais" criada à mão (id ULID) toma o lugar da 'matinais'
  const posicao = (id: MissaoId) => {
    const lista = defs.get(id);
    const titulo = lista?.length ? lista[lista.length - 1].p.titulo : '';
    return normalizarTitulo(titulo) === normalizarTitulo(TITULO_MATINAIS) ? posicaoMissao('matinais') : posicaoMissao(id);
  };
  ordemMissoes.sort((a, b) => posicao(a) - posicao(b));
  const defVigente = (id: MissaoId, dia: DiaLogico): DefMissao | null => {
    let def: Extract<Evento, { tipo: 'missao_definida' }> | null = null;
    for (const d of defs.get(id) ?? []) if (d.p.vigenteDe <= dia) def = d;
    if (!def) return null;
    for (const a of arqs.get(id) ?? []) if (a.p.vigenteDe <= dia && a.id > def.id) return null;
    return def.p;
  };
  const missoesAtivas = (dia: DiaLogico) => ordemMissoes.map((id) => defVigente(id, dia)).filter((d): d is DefMissao => !!d);
  const missoesDoDia = (dia: DiaLogico) => missoesAtivas(dia).filter((d) => d.dias.includes(diaSemana(dia)));
  const defAtual = (id: MissaoId) => {
    // a definição mais recente, mesmo que só valha a partir de amanhã (para o editor)
    const lista = defs.get(id);
    if (!lista?.length) return null;
    const ultima = lista[lista.length - 1];
    for (const a of arqs.get(id) ?? []) if (a.id > ultima.id) return null;
    return ultima.p;
  };

  // 4. recessos e variante do treino
  const recMap = new Map<string, { id: string; inicio: DiaLogico; fim: DiaLogico | null }>();
  for (const e of vivos) {
    if (e.tipo === 'recesso_definido') recMap.set(e.p.recessoId, { id: e.p.recessoId, inicio: e.p.inicio, fim: e.p.fim });
    else if (e.tipo === 'recesso_encerrado') { const r = recMap.get(e.p.recessoId); if (r) r.fim = e.p.fim; }
  }
  const recessos = [...recMap.values()];
  const varianteDoDia = (dia: DiaLogico): VarianteTreino =>
    recessos.some((r) => r.inicio <= dia && (r.fim == null || dia <= r.fim)) ? 'casa' : 'academia';

  // 5. trechos de cronômetro, divididos na virada de cada dia
  const parados = new Map<string, Extract<Evento, { tipo: 'cronometro_parado' }>>();
  const correcoes = new Map<string, number>();
  for (const e of vivos) {
    if (e.tipo === 'cronometro_parado' && !parados.has(e.p.inicioId)) parados.set(e.p.inicioId, e);
    if (e.tipo === 'sessao_corrigida') correcoes.set(e.p.inicioId, e.p.novoFim);
  }
  const teto = REGRAS.cronometro.tetoPorTrechoMin * MIN;
  const trechosPorDia = new Map<DiaLogico, Trecho[]>();
  const minutos = new Map<DiaLogico, Map<string, number>>();
  const addMin = (dia: DiaLogico, chave: string, m: number) => {
    if (!minutos.has(dia)) minutos.set(dia, new Map());
    const mm = minutos.get(dia)!;
    mm.set(chave, (mm.get(chave) ?? 0) + m);
  };
  let cronometro: Estado['cronometro'] = null;
  for (const e of vivos) {
    if (e.tipo !== 'cronometro_iniciado') continue;
    const par = parados.get(e.id);
    const corr = correcoes.get(e.id);
    const aberto = !par && corr == null;
    let fimT = corr ?? par?.em ?? agora;
    const excedeuTeto = fimT - e.em > teto;
    fimT = Math.max(e.em, Math.min(fimT, e.em + teto));
    const chave = chaveAlvo(e.p.alvo);
    if (aberto) cronometro = { inicioId: e.id, alvo: e.p.alvo, chave, inicio: e.em, decorridoMs: fimT - e.em, excedeuTeto, totalHojeMin: 0 };
    let s = e.em;
    let d = diaDe(s);
    while (s < fimT || (s === fimT && s === e.em)) {
      const fimDia = inicioDe(somaDias(d, 1));
      const f = Math.min(fimT, fimDia);
      const m = (f - s) / MIN;
      addMin(d, chave, m);
      if (!trechosPorDia.has(d)) trechosPorDia.set(d, []);
      trechosPorDia.get(d)!.push({
        inicioId: e.id, alvo: e.p.alvo, chave, inicio: s, fim: f, aberto: aberto && f === fimT, motivo: par?.p.motivo ?? null,
        corrigido: corr != null, minutos: m, variante: e.p.variante,
      });
      if (f >= fimT) break;
      s = f; d = somaDias(d, 1);
    }
  }

  // 6. lançamentos, check-ins, banco, passes, treinos, avulsas por dia
  const agrupar = <T extends Evento>(tipo: T['tipo']) => {
    const m = new Map<DiaLogico, T[]>();
    for (const e of vivos) if (e.tipo === tipo) { if (!m.has(e.dia)) m.set(e.dia, []); m.get(e.dia)!.push(e as T); }
    return m;
  };
  const manuais = agrupar<TempoManual>('tempo_manual');
  for (const [dia, lista] of manuais) for (const e of lista) addMin(dia, chaveAlvo(e.p.alvo), e.p.minutos);
  const repeticoes = agrupar<RepeticoesRegistradas>('repeticoes_registradas');
  const checkins = agrupar<CheckIn>('checkin');
  const bancos = agrupar<BancoUsado>('banco_usado');
  const passes = agrupar<Extract<Evento, { tipo: 'passe_usado' }>>('passe_usado');
  const treinos = agrupar<TreinoRegistrado>('treino_registrado');
  const bonusFeitos = agrupar<Extract<Evento, { tipo: 'bonus_concluido' }>>('bonus_concluido');
  const dispensas = agrupar<Extract<Evento, { tipo: 'dispensa_medica' }>>('dispensa_medica');
  const ultimoEm = vivos.reduce((m, e) => (e.origem === 'seed' ? m : Math.max(m, e.em)), 0);

  // títulos das avulsas pela chave
  const avulsaInfo = new Map<string, { titulo: string; categoria: CategoriaAvulsa; atributo: Atributo }>();
  for (const e of vivos) {
    if ((e.tipo === 'cronometro_iniciado' || e.tipo === 'tempo_manual' || e.tipo === 'repeticoes_registradas') && 'avulsa' in e.p.alvo) avulsaInfo.set(chaveAlvo(e.p.alvo), e.p.alvo.avulsa);
  }
  const manualPorDia = new Map<DiaLogico, Set<string>>();
  for (const [dia, lista] of manuais) manualPorDia.set(dia, new Set(lista.map((e) => chaveAlvo(e.p.alvo))));

  // 7. dia a dia, do início até hoje (ou até o fim do programa)
  const dias = new Map<DiaLogico, DiaDerivado>();
  const atributosXp: Record<Atributo, number> = { forca: 0, vigor: 0, inteligencia: 0, linguagem: 0, sabedoria: 0, disciplina: 0 };
  const depositos = new Map<MissaoId, { dia: DiaLogico; restante: number }[]>();
  const totaisMin: Record<string, number> = {};
  const totaisPorSemana: Record<string, number>[] = Array.from({ length: totalSemanas }, () => ({}));
  let avulsasTotalMin = 0;
  let xpAcum = 0, seq = 0, recorde = 0, passesUsados = 0, houveFalha = false;
  let anterior: DiaDerivado | null = null;
  /** v1.7: treinos A/B pendentes e o dia em que deviam ter sido feitos. */
  let pendentesAB = new Map<MissaoId, DiaLogico>();
  let ptsCal = 0, maxNivelCal = 1, sessoesAcademia = 0, sessoesCasa = 0, nBonus = 0, nForca = 0, nPenCumpridas = 0;
  const ultimoCalculado = hoje < fim ? hoje : fim;
  const agoraMinHoje = minutoNoDia(agora, hoje, tz);

  for (let d = inicio; d <= ultimoCalculado; d = somaDias(d, 1)) {
    const fechado = d < hoje;
    const mins = minutos.get(d) ?? new Map<string, number>();
    const manualSet = manualPorDia.get(d) ?? new Set<string>();
    let passe: { id: string } | null = null;
    const pList = passes.get(d);
    if (pList?.length && passesUsados < programa.passes) { passe = { id: pList[0].id }; passesUsados++; }
    const dList = dispensas.get(d);
    const dispensa = dList?.length ? { id: dList[dList.length - 1].id, origem: dList[dList.length - 1].origem } : null;
    const usos = new Map<MissaoId, number>();
    for (const b of bancos.get(d) ?? []) usos.set(b.p.missao, (usos.get(b.p.missao) ?? 0) + b.p.minutos);
    const ganho: Partial<Record<Atributo, number>> = {};
    const somaAttr = (a: Atributo, xp: number) => { atributosXp[a] += xp; ganho[a] = (ganho[a] ?? 0) + xp; };

    const missoes: MissaoDoDia[] = [];
    // v1.7: o treino A ou B que ficou para trás volta hoje, junto com o do dia
    const doDia = missoesDoDia(d);
    const lista: { def: DefMissao; reposicaoDe?: DiaLogico }[] = doDia.map((def) => ({ def }));
    if (diaDeTreinoAB(d)) {
      for (const [id, origem] of pendentesAB) {
        if (doDia.some((x) => x.missao === id)) continue;
        const def = defVigente(id, d);
        if (def) lista.push({ def, reposicaoDe: origem });
      }
      lista.sort((a, b) => posicao(a.def.missao) - posicao(b.def.missao));
    }
    for (const { def, reposicaoDe } of lista) {
      const base = REGRAS.xpBase[def.esforco];
      const andamento = !fechado && cronometro?.chave === def.missao;
      if (def.modo === 'cronometro') {
        const meta = def.metaMin ?? 0;
        const real = mins.get(def.missao) ?? 0;
        let banco = 0;
        const pedido = usos.get(def.missao) ?? 0;
        if (pedido > 0) {
          const disp = (depositos.get(def.missao) ?? []).filter((x) => x.dia < d && difDias(x.dia, d) <= REGRAS.banco.validadeDias && x.restante > 0);
          const saldo = disp.reduce((s, x) => s + x.restante, 0);
          banco = Math.min(pedido, Math.max(0, meta - real), meta * REGRAS.banco.coberturaMaxima, saldo);
          let falta = banco;
          for (const x of disp) { if (falta <= 0) break; const c = Math.min(x.restante, falta); x.restante -= c; falta -= c; }
        }
        const xp = Math.round(xpCronometro(real, meta, base));
        const cumprida = real >= meta;
        const comBanco = !cumprida && banco > 0 && real + banco >= meta - 1e-9;
        const porDispensa = !!dispensa && MISSOES_FISICAS.has(def.missao) && !cumprida && !comBanco;
        let status: StatusMissao;
        if (andamento) status = 'andamento';
        else if (cumprida) status = 'cumprida';
        else if (comBanco) status = 'banco';
        else if (passe || porDispensa) status = 'dispensada';
        else status = fechado ? 'perdida' : 'afazer';
        const excedente = Math.max(0, real - meta);
        if (excedente > 0) {
          if (!depositos.has(def.missao)) depositos.set(def.missao, []);
          depositos.get(def.missao)!.push({ dia: d, restante: excedente });
        }
        somaAttr(def.atributo, xp);
        missoes.push({
          id: def.missao, def, status, realMin: real, bancoMin: comBanco ? banco : 0, manual: manualSet.has(def.missao),
          cumprida: cumprida || comBanco, andamento, checkin: null, janelaAberta: true, xp, excedenteMin: excedente,
          ...(reposicaoDe ? { reposicaoDe } : {}), ...(porDispensa ? { dispensaMedica: true } : {}),
        });
      } else {
        const j = janelaEmMin(def);
        const c = (checkins.get(d) ?? []).find((x) => x.p.missao === def.missao) ?? null;
        let ck: MissaoDoDia['checkin'] = null;
        if (c) {
          const pct = pctCheckin(minutoNoDia(c.em, d, tz) - j.alvo);
          ck = { id: c.id, em: c.em, hora: horaLocal(c.em, tz), pct };
        }
        const xp = ck ? Math.round(base * ck.pct) : 0;
        const cumprida = !!ck && ck.pct > 0;
        const passou = fechado || agoraMinHoje >= j.ate;
        const antes = !fechado && agoraMinHoje < j.de;
        let status: StatusMissao;
        if (cumprida) status = 'cumprida';
        else if (passe && !ck) status = 'dispensada';
        else if (ck || passou) status = 'perdida';
        else status = 'afazer';
        somaAttr(def.atributo, xp);
        missoes.push({
          id: def.missao, def, status, realMin: 0, bancoMin: 0, manual: false, cumprida, andamento: false, checkin: ck,
          janelaAberta: !fechado && !passou && !antes, janelaMotivo: antes ? `abre ${def.janela?.de}` : passou ? 'janela fechada' : undefined,
          xp, excedenteMin: 0,
        });
      }
    }

    // status do dia, sequência e bônus
    // v1.8: o que a dispensa médica cobriu sai da conta do dia
    const contam = missoes.filter((m) => !m.dispensaMedica);
    const programadas = contam.length;
    const cumpridas = contam.filter((m) => m.cumprida).length;
    const todasReal = contam.every((m) => m.cumprida && m.bancoMin === 0);
    const todas = contam.every((m) => m.cumprida);
    let status: StatusDia;
    if (passe) status = 'passe';
    else if (todasReal) status = 'cumprido';
    else if (todas) status = 'cumprido_com_banco';
    else status = fechado ? 'falhou' : 'em_andamento';
    const falhas = contam.filter((m) => !m.cumprida).map((m) => m.id);

    // v1.7: o que do revezamento A/B não foi cumprido passa para o próximo dia de treino (domingo não conta)
    if (d >= V17_DESDE && diaDeTreinoAB(d)) {
      const proximas = new Map<MissaoId, DiaLogico>();
      for (const m of missoes) if (REPOSICAO.has(m.id) && !m.cumprida && !m.dispensaMedica) proximas.set(m.id, m.reposicaoDe ?? d);
      pendentesAB = proximas;
    }

    const seqAntes = seq;
    if (status === 'cumprido' || status === 'cumprido_com_banco' || status === 'passe') seq++;
    else if (fechado) { seq = 0; houveFalha = true; }
    recorde = Math.max(recorde, seq);
    const xpBonus = status === 'cumprido' ? bonusDiario(seqAntes + 1) : 0;

    // penalidade herdada do dia anterior
    let penalidade: PenalidadeDoDia | null = null;
    if (anterior && anterior.status === 'falhou') {
      const feito = mins.get(MISSAO_PENALIDADE) ?? 0;
      let tipo: TipoPenalidade, missaoRef: MissaoId, meta: number, titulo: string, detalhe: string;
      let trocada = false;
      if (d >= PENALIDADE_V17_DESDE) {
        // v1.7: sorteio, sem repetir o tipo da véspera
        const tipoAnterior = anterior.penalidade?.tipo ?? null;
        let p = sortearPenalidade(d, tipoAnterior);
        // v1.8: com dispensa médica, nada físico; a penalidade vira estudo
        if (dispensa && (p.tipo === 'cardio' || p.tipo === 'calistenia')) { p = penalidadeDeEstudo(d, tipoAnterior); trocada = true; }
        ({ tipo, ref: missaoRef, minutos: meta, titulo, detalhe } = p);
      } else {
        // até a v1.6: cardio se falhou missão do corpo; senão, a primeira missão de estudo que falhou
        const corpo = anterior.falhas.some((f) => MISSOES_DO_CORPO.has(f) || posicao(f) === posicaoMissao('matinais'));
        const estudo = MISSOES_DE_ESTUDO.find((m) => anterior!.falhas.includes(m)) ?? anterior.falhas[0];
        tipo = corpo ? 'cardio' : 'estudo';
        missaoRef = corpo ? 'cardio' : estudo;
        meta = REGRAS.penalidade.minutos;
        const nome = corpo ? 'cardio' : (anterior.missoes.find((m) => m.id === estudo)?.def.titulo ?? 'estudo').toLowerCase();
        titulo = `+${meta} min de ${nome}`;
        detalhe = corpo ? 'Cardio extra, além do que o dia já pede.' : 'Bloco extra de estudo, além da meta do dia.';
      }
      const cumprida = feito >= meta;
      penalidade = {
        origem: anterior.dia, tipo, missaoRef, feitoMin: feito, metaMin: meta, cumprida,
        xp: fechado && !cumprida ? REGRAS.penalidade.xpSeFalhar : 0,
        andamento: !fechado && cronometro?.chave === MISSAO_PENALIDADE,
        titulo, detalhe, ...(trocada ? { trocadaPorDispensa: true } : {}),
      };
    }

    // avulsas
    // v1.2: repetições (só avulsas, válidas); minutos e repetições da mesma atividade somam numa linha
    const repsDia = new Map<string, number>();
    for (const r of repeticoes.get(d) ?? []) {
      if (!('avulsa' in r.p.alvo)) continue;
      const n = Number(r.p.reps);
      if (!Number.isFinite(n) || n <= 0) continue;
      const k = chaveAlvo(r.p.alvo);
      repsDia.set(k, (repsDia.get(k) ?? 0) + Math.round(n));
    }
    const avulsas: AvulsaDoDia[] = [];
    const chavesAvulsas = [...mins.keys(), ...[...repsDia.keys()].filter((k) => !mins.has(k))];
    for (const chave of chavesAvulsas) {
      if (!chave.startsWith('avulsa:')) continue;
      const info = avulsaInfo.get(chave)!;
      const m = mins.get(chave) ?? 0;
      const reps = repsDia.get(chave) ?? 0;
      const xp = Math.round(m * REGRAS.avulsaXpPorMin + reps * REGRAS.avulsaXpPorRep);
      somaAttr(info.atributo, xp);
      avulsas.push({ chave, ...info, minutos: m, manual: manualSet.has(chave), xp, reps });
    }
    const avulsasMin = avulsas.reduce((s, a) => s + a.minutos, 0);
    const avulsasReps = avulsas.reduce((s, a) => s + a.reps, 0);

    // missões bônus (v1.1): fora do status do dia; XP próprio
    const bonus: BonusDoDia[] = [];
    const feitosHoje = bonusFeitos.get(d) ?? [];
    for (const def of bonusDoDia(nDoDia(d))) {
      if (def.tipo === 'minutos') {
        const ligada = missoes.find((m) => m.id === def.missao && m.def.modo === 'cronometro');
        if (!ligada) continue;
        const alvoMin = (ligada.def.metaMin ?? 0) + (def.extraMin ?? 0);
        const cumprida = ligada.realMin >= alvoMin;
        bonus.push({ def, cumprida, eventoId: null, xp: cumprida ? def.xp : 0, feitoMin: ligada.realMin, alvoMin });
      } else {
        const ev = feitosHoje.find((x) => x.p.bonus === def.id) ?? null;
        bonus.push({ def, cumprida: !!ev, eventoId: ev?.id ?? null, xp: ev ? def.xp : 0 });
      }
    }
    for (const b of bonus) if (b.cumprida) { somaAttr(b.def.atributo, b.xp); nBonus++; }
    const xpExtras = bonus.reduce((s, b) => s + b.xp, 0);

    // calistenia (v1.1): o nível do dia vem dos dias anteriores; o dia conta depois de fechado
    const nivelCal = nivelCalistenia(ptsCal).nivel;
    const treinosDia = treinos.get(d) ?? [];
    let sensacao: Sensacao | null = null;
    for (const t of treinosDia) if (t.p.variante === 'casa' && t.p.sensacao && t.p.sensacao in CALISTENIA.ajuste) sensacao = t.p.sensacao;
    const forcaDia = missoes.find((m) => m.id === 'forca');
    if (forcaDia?.cumprida) nForca++;
    if (fechado && forcaDia?.cumprida) {
      const casa = varianteDoDia(d) === 'casa';
      if (casa) sessoesCasa++; else sessoesAcademia++;
      ptsCal = Math.max(0, ptsCal + CALISTENIA.porSessao + (casa && sensacao ? CALISTENIA.ajuste[sensacao] : 0));
      maxNivelCal = Math.max(maxNivelCal, nivelCalistenia(ptsCal).nivel);
    }

    const xpPasses = d === fim && hoje > fim ? (programa.passes - passesUsados) * REGRAS.passe.xpPorPasseNaoUsado : 0;
    const xpMissoes = missoes.reduce((s, m) => s + m.xp, 0);
    const xpAvulsas = avulsas.reduce((s, a) => s + a.xp, 0);
    const xpPen = penalidade?.xp ?? 0;
    const xpDia = xpMissoes + xpAvulsas + xpBonus + xpPen + xpPasses + xpExtras;
    if (penalidade?.cumprida) nPenCumpridas++;
    xpAcum = Math.max(0, xpAcum + xpDia);

    // totais (só minutos reais; a penalidade conta para a missão de referência)
    const minutosPorMissao: Record<string, number> = {};
    const sem = totaisPorSemana[semanaDoDia(d) - 1];
    for (const [chave, m] of mins) {
      const k = chave === MISSAO_PENALIDADE ? (penalidade?.missaoRef ?? 'cardio') : chave.startsWith('avulsa:') ? 'avulsas' : chave;
      if (k !== 'avulsas') minutosPorMissao[k] = (minutosPorMissao[k] ?? 0) + m;
      totaisMin[k] = (totaisMin[k] ?? 0) + m;
      if (sem) sem[k] = (sem[k] ?? 0) + m;
    }
    avulsasTotalMin += avulsasMin;

    const dd: DiaDerivado = {
      dia: d, n: nDoDia(d), semana: semanaDoDia(d), fechado, status, missoes, falhas, avulsas, avulsasMin, avulsasReps, penalidade, passe, dispensa,
      variante: varianteDoDia(d), treinos: treinosDia,
      trechos: trechosPorDia.get(d) ?? [], manuais: manuais.get(d) ?? [], repeticoes: repeticoes.get(d) ?? [], checkins: checkins.get(d) ?? [], bancos: bancos.get(d) ?? [],
      cumpridas, programadas, xpMissoes, xpAvulsas, xpBonus, xpPenalidade: xpPen, xpPasses, xp: xpDia, xpAcumulado: xpAcum,
      bonusPossivel: bonusDiario(seqAntes + 1), sequenciaAntes: seqAntes, minutosPorMissao, atributosGanho: ganho,
      nivelCalistenia: nivelCal, sensacao, bonus, xpExtras,
    };
    dias.set(d, dd);
    anterior = dd;
  }

  // 8. totais gerais
  const { nivel, xpNoNivel, xpParaProximo } = nivelDe(xpAcum);
  const { rank, proximo } = rankDe(xpAcum);
  const atributosBase = Object.fromEntries(
    Object.entries(atributosXp).map(([k, v]) => [k, Math.floor(v / REGRAS.atributoDivisor)]),
  ) as Record<Atributo, number>;
  // pontos de atributo (v1.1): 3 por nível acima do 1; valem na ordem em que foram dados, até o que o nível atual permite
  const ganhos = (nivel - 1) * PONTOS_POR_NIVEL;
  const distribuidos: Record<Atributo, number> = { forca: 0, vigor: 0, inteligencia: 0, linguagem: 0, sabedoria: 0, disciplina: 0 };
  let usados = 0;
  let tituloEquipado: string | null = null;
  for (const ev of vivos) {
    if (ev.id < idPrograma) continue;
    if (ev.tipo === 'titulo_equipado') tituloEquipado = typeof ev.p.titulo === 'string' ? ev.p.titulo : null;
    if (ev.tipo !== 'pontos_distribuidos') continue;
    const q = Math.floor(Number(ev.p.qtd));
    if (!Number.isFinite(q) || q <= 0 || !(ev.p.atributo in distribuidos) || usados + q > ganhos) continue;
    distribuidos[ev.p.atributo] += q; usados += q;
  }
  const atributos = Object.fromEntries(
    Object.entries(atributosBase).map(([k, v]) => [k, v + distribuidos[k as Atributo]]),
  ) as Record<Atributo, number>;
  const hojeDer = dias.get(hoje);
  const atributosHoje: Partial<Record<Atributo, number>> = {};
  if (hojeDer) for (const [k, v] of Object.entries(hojeDer.atributosGanho)) {
    const antes = Math.floor((atributosXp[k as Atributo] - v) / REGRAS.atributoDivisor);
    const g = atributosBase[k as Atributo] - antes;
    if (g > 0) atributosHoje[k as Atributo] = g;
  }

  const banco: Estado['banco'] = {};
  for (const [missao, deps] of depositos) {
    const vivosDep = deps.filter((x) => x.dia < hoje && difDias(x.dia, hoje) <= REGRAS.banco.validadeDias && x.restante > 0.5);
    const saldo = vivosDep.reduce((s, x) => s + x.restante, 0);
    banco[missao] = { saldoMin: Math.floor(saldo), venceEm: vivosDep.length ? somaDias(vivosDep[0].dia, REGRAS.banco.validadeDias) : null };
  }

  if (cronometro) {
    const c: NonNullable<Estado['cronometro']> = cronometro;
    c.totalHojeMin = minutos.get(hoje)?.get(c.chave) ?? 0;
  }

  const hojeCumprido = !!hojeDer && (hojeDer.status === 'cumprido' || hojeDer.status === 'cumprido_com_banco' || hojeDer.status === 'passe');
  const estadoSeq: Estado['sequencia']['estado'] =
    hojeCumprido ? 'ativa'
      : seq === 0 && houveFalha ? 'perdida'
        : hojeDer && agoraMinHoje >= horaParaMin(REGRAS.riscoAPartirDe) && seq > 0 ? 'risco' : 'ativa';

  const antesDoInicio = hoje < inicio;
  const depoisDoFim = hoje > fim;
  const n = antesDoInicio ? 0 : Math.min(totalDias, nDoDia(hoje));
  return {
    agora, hoje, programa, totalDias, totalSemanas, antesDoInicio, depoisDoFim,
    diaDoPrograma: n, semana: antesDoInicio ? 0 : Math.min(totalSemanas, Math.floor((n - 1) / 7) + 1),
    dias, diaDe, viradaDe, missoesDoDia, missoesAtivas, defAtual, varianteDoDia, recessos,
    xpTotal: xpAcum, nivel, xpNoNivel, xpParaProximo, rank, proximoRank: proximo,
    atributos, atributosHoje,
    sequencia: { atual: seq, recorde, estado: estadoSeq },
    passesRestantes: programa.passes - passesUsados, passesUsados,
    banco, cronometro, totaisMin, totaisPorSemana, avulsasTotalMin, ultimoEm, eventosVivos: vivos.length,
    calistenia: { pontos: ptsCal, ...nivelCalistenia(ptsCal), sessoesAcademia, sessoesCasa, maximo: maxNivelCal },
    pontosAtributo: { ganhos, distribuidos, livres: ganhos - usados },
    atributosBase, tituloEquipado, programaId,
    contagem: { bonus: nBonus, treinosForca: nForca, penalidadesCumpridas: nPenCumpridas },
  };
}
