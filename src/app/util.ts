import type { ComponentType } from 'preact';
import { TriangleAlert } from 'lucide-preact';
import type { Alvo } from '../dados/tipos';
import type { Estado, MissaoDoDia } from '../regras/derivar';
import { ATRIBUTOS, ICONE_MISSAO } from '../ui/icons';
import { MISSAO_PENALIDADE } from '../regras/constantes';
import { nomeDiaSemana } from '../regras/tempo';
import type { TaskRowProps } from '../ui/TaskRow';

type Icon = ComponentType<{ size?: number }>;

export function iconeMissao(e: Estado, id: string): Icon {
  if (id === MISSAO_PENALIDADE) return TriangleAlert as Icon;
  if (ICONE_MISSAO[id]) return ICONE_MISSAO[id] as Icon;
  const def = e.defAtual(id) ?? e.missoesAtivas(e.hoje).find((m) => m.missao === id);
  return (def ? ATRIBUTOS[def.atributo].icon : ICONE_MISSAO.avulsa) as Icon;
}

export function tituloMissao(e: Estado, id: string, dia?: string): string {
  if (id === MISSAO_PENALIDADE) return 'Missão de Penalidade';
  const d = dia ? e.dias.get(dia)?.missoes.find((m) => m.id === id)?.def : null;
  return d?.titulo ?? e.defAtual(id)?.titulo ?? e.missoesAtivas(e.hoje).find((m) => m.missao === id)?.titulo ?? 'Missão';
}

export function tituloAlvo(e: Estado, a: Alvo): string {
  return 'missao' in a ? tituloMissao(e, a.missao) : a.avulsa.titulo;
}

export const NOME_VARIANTE = { academia: 'Academia', casa: 'Em casa' } as const;

/** Converte a missão derivada nas props do TaskRow da etapa design. */
export function propsTaskRow(e: Estado, m: MissaoDoDia, dia: string, leitura: boolean): Omit<TaskRowProps, 'onOpen' | 'onAction'> {
  const d = e.dias.get(dia);
  const titulo = m.id === 'forca' && d ? `${m.def.titulo} · ${NOME_VARIANTE[d.variante]}` : m.def.titulo;
  const futura = dia > e.hoje;
  return {
    titulo,
    icon: iconeMissao(e, m.id),
    esforco: m.def.esforco,
    status: futura ? 'futura' : m.status,
    feitoMin: m.def.modo === 'cronometro' ? m.realMin : undefined,
    metaMin: m.def.modo === 'cronometro' ? m.def.metaMin : undefined,
    alvoHora: m.def.alvoHora,
    checkinHora: m.checkin?.hora,
    checkinPct: m.checkin ? Math.round(m.checkin.pct * 100) : undefined,
    manual: m.manual,
    bancoMin: m.bancoMin || undefined,
    somenteLeitura: leitura || futura,
    dispensaMedica: m.dispensaMedica,
    reposicao: m.reposicaoDe ? `Reposição de ${nomeDiaSemana(m.reposicaoDe, true).toLowerCase()}` : undefined,
    janelaFechada: m.def.modo === 'checkin' && m.status === 'afazer' && !m.janelaAberta ? m.janelaMotivo : undefined,
  };
}

/** v1.2: '1 repetição', '120 repetições'. */
export const fmtReps = (n: number) => `${n.toLocaleString('pt-BR')} ${n === 1 ? 'repetição' : 'repetições'}`;
export const fmtXp = (n: number) => `${n > 0 ? '+' : ''}${Math.round(n).toLocaleString('pt-BR')} XP`;
