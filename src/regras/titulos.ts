// Títulos por feitos (v1.1). Derivados do estado, nunca gravados: o que foi conquistado pode ser
// recalculado a qualquer momento. Um título conquistado continua conquistado mesmo se um número
// cair depois (por exemplo, o rank no Hard Mode), porque o feito aconteceu.
import type { Estado } from './derivar';
import { REGRAS } from './constantes';

const XP_RANK_S = REGRAS.ranks.find((r) => r.rank === 'S')!.xp;

export interface TituloDef { id: string; nome: string; feito: string; meta: number; unidade?: string }
export interface Titulo extends TituloDef { atual: number; conquistado: boolean }

export const TITULOS: TituloDef[] = [
  { id: 'primeira-semana', nome: 'Primeira Semana', feito: 'Sequência de 7 dias', meta: 7, unidade: 'dias' },
  { id: 'madrugador', nome: 'Madrugador', feito: '7 dias seguidos acordando até as 06:00', meta: 7, unidade: 'dias' },
  { id: 'sono-em-dia', nome: 'Sono em Dia', feito: '7 noites seguidas deitando até as 23:00', meta: 7, unidade: 'noites' },
  { id: 'semana-perfeita', nome: 'Semana Perfeita', feito: '7 dias seguidos cumpridos sem banco nem passe', meta: 7, unidade: 'dias' },
  { id: 'redencao', nome: 'Redenção', feito: 'Cumprir uma Missão de Penalidade', meta: 1 },
  { id: 'ouvido-afiado', nome: 'Ouvido Afiado', feito: '30 h de inglês', meta: 30, unidade: 'h' },
  { id: 'cem-horas', nome: 'Cem Horas de Direito', feito: '100 h de Direito', meta: 100, unidade: 'h' },
  { id: 'leitor-voraz', nome: 'Leitor Voraz', feito: '50 h de leitura', meta: 50, unidade: 'h' },
  { id: 'alem-do-dever', nome: 'Além do Dever', feito: '30 missões bônus', meta: 30 },
  { id: 'quartel', nome: 'Disciplina de Quartel', feito: '50 treinos de força cumpridos', meta: 50, unidade: 'treinos' },
  { id: 'peso-do-corpo', nome: 'Peso do Corpo', feito: 'Nível 7 de calistenia', meta: 7 },
  { id: 'inabalavel', nome: 'Inabalável', feito: 'Sequência de 30 dias', meta: 30, unidade: 'dias' },
  { id: 'fluente', nome: 'Fluente em Formação', feito: '150 h de inglês', meta: 150, unidade: 'h' },
  { id: 'doutrinador', nome: 'Doutrinador', feito: '250 h de Direito', meta: 250, unidade: 'h' },
  { id: 'lenda', nome: 'Lenda das Férias', feito: 'Sequência de 60 dias', meta: 60, unidade: 'dias' },
  { id: 'rank-s', nome: 'Rank S', feito: 'Chegar ao rank S', meta: 1 },
  { id: 'guardiao', nome: 'Guardião dos Passes', feito: 'Fechar o programa com os 3 passes guardados', meta: 1 },
];

/** Maior número de dias seguidos (já fechados ou hoje cumprido) em que `ok` vale. */
function maiorSerie(e: Estado, ok: (d: NonNullable<ReturnType<Estado['dias']['get']>>) => boolean | null): number {
  let atual = 0, melhor = 0;
  for (const d of e.dias.values()) {
    const r = ok(d);
    if (r === null) continue; // dia sem a missão: não conta nem quebra
    if (r) { atual++; melhor = Math.max(melhor, atual); } else if (d.fechado) atual = 0;
  }
  return melhor;
}

export function titulos(e: Estado): Titulo[] {
  const h = (k: string) => Math.floor((e.totaisMin[k] ?? 0) / 60);
  const checkin = (id: string) => maiorSerie(e, (d) => {
    const m = d.missoes.find((x) => x.id === id);
    if (!m) return null;
    return !!m.checkin && m.checkin.pct >= 1;
  });
  const perfeita = maiorSerie(e, (d) => (d.fechado || d.status === 'cumprido' ? d.status === 'cumprido' : null));
  const xpMax = Math.max(0, ...[...e.dias.values()].map((d) => d.xpAcumulado));
  const atual: Record<string, number> = {
    'primeira-semana': e.sequencia.recorde,
    madrugador: checkin('despertar'),
    'sono-em-dia': checkin('recolher'),
    'semana-perfeita': perfeita,
    redencao: e.contagem.penalidadesCumpridas,
    'ouvido-afiado': h('ingles'),
    'cem-horas': h('direito'),
    'leitor-voraz': h('leitura'),
    'alem-do-dever': e.contagem.bonus,
    quartel: e.contagem.treinosForca,
    'peso-do-corpo': e.calistenia.maximo,
    inabalavel: e.sequencia.recorde,
    fluente: h('ingles'),
    doutrinador: h('direito'),
    lenda: e.sequencia.recorde,
    'rank-s': xpMax >= XP_RANK_S ? 1 : 0,
    guardiao: e.depoisDoFim && e.passesRestantes === e.programa.passes ? 1 : 0,
  };
  return TITULOS.map((t) => {
    const a = atual[t.id] ?? 0;
    return { ...t, atual: Math.min(a, t.meta), conquistado: a >= t.meta };
  });
}
