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

/** Missões que, se falharem, levam a penalidade para o cardio. As outras levam a um bloco de estudo. */
export const MISSOES_DO_CORPO = new Set(['forca', 'abdomen', 'matinais', 'cardio', 'cardio_forte', 'despertar', 'recolher']);
/** Ordem de preferência da penalidade de estudo (a primeira que falhou). */
export const MISSOES_DE_ESTUDO = ['direito', 'ingles', 'leitura'];
/** Id virtual do alvo da Missão de Penalidade no cronômetro. */
export const MISSAO_PENALIDADE = 'penalidade';

export const CATEGORIAS: Record<CategoriaAvulsa, string> = {
  faculdade: 'Faculdade', pibic: 'PIBIC', legal_tech: 'Legal Tech', outra: 'Outra',
};
