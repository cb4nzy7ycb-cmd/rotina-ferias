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
