// Constantes das regras do jogo. Ajustáveis na v1.1 sem migração: o estado é recalculado
// a partir dos eventos. Origem: replica/schema.ts e replica/architecture.md.
import type { Atributo, CategoriaAvulsa, Esforco } from '../dados/tipos';

export const REGRAS = {
  xpBase: { leve: 30, medio: 60, pesado: 90 } as Record<Esforco, number>,
  /** Excedente: fator sobre base/meta por minuto, por faixa acima da meta. */
  excedente: [
    { ateFracaoDaMeta: 0.5, fator: 1 },
    { ateFracaoDaMeta: 1.0, fator: 0.5 },
    { ateFracaoDaMeta: Infinity, fator: 0.25 },
  ],
  checkin: {
    degrauMin: 15,
    bonusPorDegrauAntecipado: 0.10,
    bonusMaximo: 0.30,
    /** atraso máximo em minutos -> fração do XP; de 60 min em diante a missão falha. */
    atraso: [
      { ateMin: 15, pct: 0.75 },
      { ateMin: 30, pct: 0.50 },
      { ateMin: 45, pct: 0.25 },
      { ateMin: 59.999, pct: 0.10 },
    ],
    falhaComAtrasoMin: 60,
    seguraMs: 1500,
  },
  missaoDiaria: { base: 50, porDiaDeSequencia: 5, teto: 150 },
  avulsaXpPorMin: 0.5,
  /** v1.2: avulsa de Força em repetições; 10 repetições = 1 XP. */
  avulsaXpPorRep: 0.1,
  avulsaRepsMax: 2000,
  banco: { coberturaMaxima: 0.5, validadeDias: 7 },
  penalidade: { minutos: 30, xpSeFalhar: -100 },
  passe: { xpPorPasseNaoUsado: 200 },
  cronometro: { tetoPorTrechoMin: 240 },
  /** Sequência em risco a partir desta hora local, se o dia ainda não está cumprido. */
  riscoAPartirDe: '20:00',
  /** XP acumulado para atingir o nível L. */
  xpParaNivel: (L: number) => 50 * L * (L - 1),
  ranks: [
    { rank: 'E', xp: 0 }, { rank: 'D', xp: 5_000 }, { rank: 'C', xp: 12_000 },
    { rank: 'B', xp: 22_000 }, { rank: 'A', xp: 34_000 }, { rank: 'S', xp: 46_000 },
  ] as const,
  /** Pontos de atributo = XP das missões ligadas / divisor. */
  atributoDivisor: 100,
  /** Categoria de avulsa -> atributo padrão (editável por registro). */
  atributoAvulsa: { faculdade: 'inteligencia', pibic: 'inteligencia', legal_tech: 'disciplina', outra: 'disciplina' } as Record<CategoriaAvulsa, Atributo>,
} as const;

export type Rank = (typeof REGRAS.ranks)[number]['rank'];

/** Até a v1.6: missões que, se falharem, levam a penalidade para o cardio. As outras levam a um bloco de estudo. */
export const MISSOES_DO_CORPO = new Set(['forca', 'abdomen', 'matinais', 'cardio', 'cardio_forte', 'despertar', 'recolher']);
/** Ordem de preferência da penalidade de estudo (a primeira que falhou). */
export const MISSOES_DE_ESTUDO = ['direito', 'ingles', 'leitura'];
/** Id virtual do alvo da Missão de Penalidade no cronômetro. */
export const MISSAO_PENALIDADE = 'penalidade';

/**
 * v1.7 (14/12/2026): a Missão de Penalidade deixa de ser quase sempre cardio. A partir de PENALIDADE_V17_DESDE ela é
 * sorteada desta lista, sem repetir o tipo do dia anterior. O sorteio é determinístico (hash do dia): todo aparelho chega
 * ao mesmo resultado e o dia não muda ao reabrir o app. Cardio extra só entra em terça e quinta, os dias sem cardio.
 */
export type TipoPenalidade = 'cardio' | 'estudo' | 'direito' | 'ingles' | 'leitura' | 'calistenia';
export interface DefPenalidade {
  tipo: Exclude<TipoPenalidade, 'estudo'>;
  /** Nome curto da tarefa, para "Penalidade: <titulo>". */
  titulo: string;
  minutos: number;
  /** Missão em cujo total os minutos entram (Insights). */
  ref: string;
  /** Detalhe mostrado no painel e na folha de opções. */
  detalhe: string;
  /** 1 = segunda ... 7 = domingo; ausente, todos os dias. */
  dias?: number[];
}
export const PENALIDADE_V17_DESDE = '2026-12-14';
export const PENALIDADES: DefPenalidade[] = [
  { tipo: 'cardio', titulo: '+30 min de cardio', minutos: 30, ref: 'cardio', detalhe: 'Esteira, além do que o dia já pede. Só cai em terça e quinta, os dias sem cardio.', dias: [2, 4] },
  { tipo: 'direito', titulo: '+30 min de Direito', minutos: 30, ref: 'direito', detalhe: 'Bloco extra de estudo, além das 3 h do dia.' },
  { tipo: 'ingles', titulo: '+30 min de inglês', minutos: 30, ref: 'ingles', detalhe: 'Bloco extra de inglês, além das 3 h do dia.' },
  { tipo: 'leitura', titulo: '+30 min de leitura', minutos: 30, ref: 'leitura', detalhe: 'Leitura extra, além das 2 h do dia.' },
  { tipo: 'calistenia', titulo: '15 min de calistenia', minutos: 15, ref: 'forca', detalhe: 'No chão, sem cardio: flexões, prancha e agachamento em circuito.' },
];

/**
 * v1.8 (18/12/2026, recomendação do ortopedista): sai o +30 min de cardio; a calistenia só cai de segunda a sexta.
 * Num dia com dispensa médica, penalidade física vira um bloco de estudo sorteado (PENALIDADES_ESTUDO).
 */
export const PENALIDADE_V18_DESDE = '2026-12-18';
export const PENALIDADES_V18: DefPenalidade[] = PENALIDADES
  .filter((p) => p.tipo !== 'cardio')
  .map((p) => (p.tipo === 'calistenia'
    ? { ...p, dias: [1, 2, 3, 4, 5], detalhe: 'No chão, sem cardio: flexões, prancha e agachamento em circuito. Só cai de segunda a sexta.' }
    : p));
export const PENALIDADES_ESTUDO: DefPenalidade[] = PENALIDADES.filter((p) => p.tipo === 'direito' || p.tipo === 'ingles' || p.tipo === 'leitura');
/** v1.8: missões que a dispensa médica cobre. */
export const MISSOES_FISICAS = new Set(['forca', 'abdomen', 'treino_b', 'matinais', 'cardio', 'cardio_forte']);

export const CATEGORIAS: Record<CategoriaAvulsa, string> = {
  faculdade: 'Faculdade', pibic: 'PIBIC', legal_tech: 'Legal Tech', outra: 'Outra',
};
