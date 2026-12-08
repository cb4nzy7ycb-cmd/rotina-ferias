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

export function eventosMigracao(): Evento[] {
  return [
    ...MIGRACOES_V14.map((p, i): Evento => ({
      id: idV14(i + 1), tipo: 'missao_definida', em: 0, dia: V14_DESDE, v: 1, origem: 'seed', p,
    })),
    ...MIGRACOES_V15.map((p, i): Evento => ({
      id: idV15(i + 1), tipo: 'missao_definida', em: 0, dia: V15_DESDE, v: 1, origem: 'seed', p,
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
