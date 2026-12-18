// Seed do programa de férias (replica/personalizacao.md). Gravado no primeiro uso, origem 'seed'.
// Os ids são fixos: reinstalar e restaurar do GitHub não duplica o programa nem as missões.
import type { DiaLogico, DiaSemana, Evento, MissaoDefinida, ProgramaCriado } from './tipos';

const TODOS: DiaSemana[] = [1, 2, 3, 4, 5, 6, 7];
const SEG_A_SAB: DiaSemana[] = [1, 2, 3, 4, 5, 6];
export const INICIO: DiaLogico = '2026-12-07';

export const SEED_PROGRAMA: ProgramaCriado['p'] = {
  inicio: INICIO, fim: '2027-03-07', tz: 'America/Cuiaba', virada: '03:00', passes: 3, hardMode: true,
};

export const SEED_MISSOES: MissaoDefinida['p'][] = [
  { missao: 'despertar', titulo: 'Despertar', modo: 'checkin', alvoHora: '06:00', janela: { de: '05:00', ate: '07:00' },
    dias: TODOS, esforco: 'leve', atributo: 'disciplina', vigenteDe: INICIO },
  { missao: 'recolher', titulo: 'Recolher', modo: 'checkin', alvoHora: '23:00', janela: { de: '22:00', ate: '00:30' },
    dias: TODOS, esforco: 'leve', atributo: 'disciplina', vigenteDe: INICIO },
  { missao: 'forca', titulo: 'Treino de força', modo: 'cronometro', metaMin: 60,
    dias: SEG_A_SAB, esforco: 'pesado', atributo: 'forca', vigenteDe: INICIO },
  { missao: 'cardio', titulo: 'Cardio', modo: 'cronometro', metaMin: 30,
    dias: SEG_A_SAB, esforco: 'medio', atributo: 'vigor', vigenteDe: INICIO },
  { missao: 'ingles', titulo: 'Inglês', modo: 'cronometro', metaMin: 180,
    dias: TODOS, esforco: 'pesado', atributo: 'linguagem', vigenteDe: INICIO },
  { missao: 'direito', titulo: 'Direito', modo: 'cronometro', metaMin: 180,
    dias: TODOS, esforco: 'pesado', atributo: 'inteligencia', vigenteDe: INICIO },
  { missao: 'leitura', titulo: 'Leitura', modo: 'cronometro', metaMin: 120,
    dias: TODOS, esforco: 'medio', atributo: 'sabedoria', vigenteDe: INICIO },
];

/**
 * v1.4 (08/12/2026): o cardio vira duas missões. Cardio leve (seg, qua, sex), na missão 'cardio' de sempre,
 * e Cardio forte (sáb), missão nova 'cardio_forte'. Vale a partir de terça, 08/12; segunda, 07/12, fica como foi.
 * Ids fixos com o tempo de 08/12/2026 07:30 UTC: ordenam depois do seed e de edições anteriores, e não
 * duplicam ao restaurar do GitHub. Origem 'seed', para um aparelho novo ainda restaurar antes de enviar.
 */
export const V14_DESDE: DiaLogico = '2026-12-08';
export const MISSAO_CARDIO_FORTE = 'cardio_forte';
export const MIGRACOES_V14: MissaoDefinida['p'][] = [
  { missao: 'cardio', titulo: 'Cardio leve', modo: 'cronometro', metaMin: 30,
    dias: [1, 3, 5], esforco: 'medio', atributo: 'vigor', vigenteDe: V14_DESDE },
  { missao: MISSAO_CARDIO_FORTE, titulo: 'Cardio forte', modo: 'cronometro', metaMin: 30,
    dias: [6], esforco: 'pesado', atributo: 'vigor', vigenteDe: V14_DESDE },
];
const idV14 = (i: number) => `01M9A8YC600000000000V14C${String(i).padStart(2, '0')}`;

/**
 * v1.5 (08/12/2026): Treino de abdômen vira missão diária, de segunda a sábado, a partir de terça, 08/12.
 * Ids ordenam depois dos da v1.4.
 */
/** Título sem acento e em minúsculas, para achar uma missão criada à mão com o mesmo nome. */
export const normalizarTitulo = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();

export const V15_DESDE: DiaLogico = '2026-12-08';
export const MISSAO_ABDOMEN = 'abdomen';
export const MISSAO_MATINAIS = 'matinais';
export const TITULO_MATINAIS = 'Exercícios matinais';
export const MIGRACOES_V15: MissaoDefinida['p'][] = [
  { missao: MISSAO_MATINAIS, titulo: TITULO_MATINAIS, modo: 'cronometro', metaMin: 15,
    dias: TODOS, esforco: 'leve', atributo: 'vigor', vigenteDe: V15_DESDE },
  { missao: MISSAO_ABDOMEN, titulo: 'Treino de abdômen', modo: 'cronometro', metaMin: 10,
    dias: SEG_A_SAB, esforco: 'medio', atributo: 'forca', vigenteDe: V15_DESDE },
];
const idV15 = (i: number) => `01M9A8YC600000000000V15A${String(i).padStart(2, '0')}`;

/**
 * v1.6 (10/12/2026, pedido do Luca depois do uso de 09/12): a partir de quinta, 10/12,
 * - Treino de abdômen passa a 15 min, com esforço pesado (o máximo da escala);
 * - Exercícios matinais sai das diárias (arquivada; 08/12 e 09/12 ficam como foram).
 * Ids com o tempo de 10/12/2026 05:00 UTC: ordenam depois da v1.5 e de qualquer edição feita até ali.
 */
export const V16_DESDE: DiaLogico = '2026-12-10';
/** v1.6.1 (10/12, 01:32): a pedido do Luca, a Exercícios matinais sai já do dia 09/12, para não gerar falha nem penalidade. */
export const MATINAIS_SAI_DE: DiaLogico = '2026-12-09';
export const MIGRACOES_V16: MissaoDefinida['p'][] = [
  { missao: MISSAO_ABDOMEN, titulo: 'Treino de abdômen', modo: 'cronometro', metaMin: 15,
    dias: SEG_A_SAB, esforco: 'pesado', atributo: 'forca', vigenteDe: V16_DESDE },
];
const TEMPO_V16 = '01M9F55540';
const idV16 = (i: number) => `${TEMPO_V16}0000000000V16A${String(i).padStart(2, '0')}`;
/** Arquivamento de uma "Exercícios matinais" criada à mão: id fixo derivado do id dela, para não duplicar entre aparelhos. */
export const idArquivoMatinaisManual = (missao: string) => `${TEMPO_V16}00000000V16M${missao.slice(-4).toUpperCase()}`;

/**
 * v1.7 (14/12/2026, pedido do Luca): o Treino de abdômen diário vira o revezamento A/B, de segunda a sábado, a partir de
 * segunda, 14/12:
 * - Treino A, abdômen (a missão 'abdomen' de sempre, para o histórico seguir junto): segunda, quarta e sexta, 10 min;
 * - Treino B, panturrilha e antebraço (missão nova 'treino_b'): terça, quinta e sábado, 15 min.
 * Treino que não for feito no dia volta no dia de treino seguinte, junto com o do dia (regra em derivar.ts, REPOSICAO).
 * Ids com o tempo de 14/12/2026 20:00 UTC: ordenam depois da v1.6 e de qualquer edição feita até ali.
 */
export const V17_DESDE: DiaLogico = '2026-12-14';
export const MISSAO_TREINO_B = 'treino_b';
export const MIGRACOES_V17: MissaoDefinida['p'][] = [
  { missao: MISSAO_ABDOMEN, titulo: 'Treino A · Abdômen', modo: 'cronometro', metaMin: 10,
    dias: [1, 3, 5], esforco: 'pesado', atributo: 'forca', vigenteDe: V17_DESDE },
  { missao: MISSAO_TREINO_B, titulo: 'Treino B · Panturrilha e antebraço', modo: 'cronometro', metaMin: 15,
    dias: [2, 4, 6], esforco: 'pesado', atributo: 'forca', vigenteDe: V17_DESDE },
];
const idV17 = (i: number) => `01M9V27ZG00000000000V17A${String(i).padStart(2, '0')}`;

/**
 * v1.8 (18/12/2026, recomendação do ortopedista): atividade física só de segunda a sexta, a partir de sexta, 18/12.
 * - Treino de força (academia): segunda a sexta;
 * - Treino A · Abdômen segue seg, qua e sex; Treino B · Panturrilha e antebraço passa a ter e qui;
 * - Cardio leve: seg e qua; Cardio forte: sex (sai do sábado).
 * Sábado fica com Despertar, Recolher, Direito, inglês e leitura. Ids com o tempo de 18/12/2026 04:00 UTC.
 * Dispensa médica (evento 'dispensa_medica'): 16/12 e 17/12 já lançados, por ordem do ortopedista.
 */
export const V18_DESDE: DiaLogico = '2026-12-18';
export const DISPENSAS_INICIAIS: DiaLogico[] = ['2026-12-16', '2026-12-17'];
export const MIGRACOES_V18: MissaoDefinida['p'][] = [
  { missao: 'forca', titulo: 'Treino de força', modo: 'cronometro', metaMin: 60,
    dias: [1, 2, 3, 4, 5], esforco: 'pesado', atributo: 'forca', vigenteDe: V18_DESDE },
  { missao: 'cardio', titulo: 'Cardio leve', modo: 'cronometro', metaMin: 30,
    dias: [1, 3], esforco: 'medio', atributo: 'vigor', vigenteDe: V18_DESDE },
  { missao: MISSAO_CARDIO_FORTE, titulo: 'Cardio forte', modo: 'cronometro', metaMin: 30,
    dias: [5], esforco: 'pesado', atributo: 'vigor', vigenteDe: V18_DESDE },
  { missao: MISSAO_TREINO_B, titulo: 'Treino B · Panturrilha e antebraço', modo: 'cronometro', metaMin: 15,
    dias: [2, 4], esforco: 'pesado', atributo: 'forca', vigenteDe: V18_DESDE },
];
const TEMPO_V18 = '01MA3MX1G0';
const idV18 = (i: number) => `${TEMPO_V18}0000000000V18A${String(i).padStart(2, '0')}`;
const idDispensaInicial = (i: number) => `${TEMPO_V18}0000000000V18D${String(i).padStart(2, '0')}`;

export function eventosMigracao(): Evento[] {
  return [
    ...MIGRACOES_V14.map((p, i): Evento => ({
      id: idV14(i + 1), tipo: 'missao_definida', em: 0, dia: V14_DESDE, v: 1, origem: 'seed', p,
    })),
    ...MIGRACOES_V15.map((p, i): Evento => ({
      id: idV15(i + 1), tipo: 'missao_definida', em: 0, dia: V15_DESDE, v: 1, origem: 'seed', p,
    })),
    ...MIGRACOES_V16.map((p, i): Evento => ({
      id: idV16(i + 1), tipo: 'missao_definida', em: 0, dia: V16_DESDE, v: 1, origem: 'seed', p,
    })),
    { id: idV16(2), tipo: 'missao_arquivada', em: 0, dia: V16_DESDE, v: 1, origem: 'seed',
      p: { missao: MISSAO_MATINAIS, vigenteDe: V16_DESDE } },
    // v1.6.1: evento novo (os eventos nunca mudam; o V16A02 pode já estar gravado no aparelho com 10/12)
    { id: idV16(3), tipo: 'missao_arquivada', em: 0, dia: MATINAIS_SAI_DE, v: 1, origem: 'seed',
      p: { missao: MISSAO_MATINAIS, vigenteDe: MATINAIS_SAI_DE } },
    ...MIGRACOES_V17.map((p, i): Evento => ({
      id: idV17(i + 1), tipo: 'missao_definida', em: 0, dia: V17_DESDE, v: 1, origem: 'seed', p,
    })),
    ...MIGRACOES_V18.map((p, i): Evento => ({
      id: idV18(i + 1), tipo: 'missao_definida', em: 0, dia: V18_DESDE, v: 1, origem: 'seed', p,
    })),
    ...DISPENSAS_INICIAIS.map((dia, i): Evento => ({
      id: idDispensaInicial(i + 1), tipo: 'dispensa_medica', em: 0, dia, v: 1, origem: 'seed',
      p: { motivo: 'Ortopedista: repouso pelas dores no cotovelo e no tendão de Aquiles' },
    })),
  ];
}

/** ULID fixo de 26 caracteres, que ordena antes de qualquer evento real. */
const idSeed = (i: number) => `00000000000000SEED000000${String(i).padStart(2, '0')}`;

/** `em` do seed: o instante de criação real não importa; usa-se zero para ordenar primeiro. */
export function eventosSeed(): Evento[] {
  const prog: Evento = { id: idSeed(0), tipo: 'programa_criado', em: 0, dia: INICIO, v: 1, origem: 'seed', p: SEED_PROGRAMA };
  const missoes: Evento[] = SEED_MISSOES.map((p, i) => ({
    id: idSeed(i + 1), tipo: 'missao_definida', em: 0, dia: INICIO, v: 1, origem: 'seed', p,
  }));
  return [prog, ...missoes];
}
