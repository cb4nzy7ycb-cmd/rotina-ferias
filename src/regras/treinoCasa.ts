// Treino em casa (v1.1): calistenia de estilo militar, só no chão, 60 min por sessão.
// Cada dia tem blocos com tempo fixo (aquecimento 10, força 20, circuito 15, core 8, alongamento 7),
// então a sessão fecha a meta de 60 min em qualquer nível. O nível (1 a 12) escolhe a variação
// de cada exercício e as repetições: dentro de um degrau, sobem as repetições; a cada 3 níveis,
// o exercício passa para uma variação mais difícil e as repetições recomeçam mais baixas.
// Conteúdo escrito para o Gradus, sem relação com o treino do app original.
import type { DiaSemana } from '../dados/tipos';

export type Sensacao = 'facil' | 'certo' | 'pesado';

/** Progressão: cada treino de força cumprido (academia ou casa) vale 1 ponto; a sensação ajusta. */
export const CALISTENIA = {
  nivelMax: 12,
  pontosPorNivel: 6,
  porSessao: 1,
  ajuste: { facil: 1, certo: 0, pesado: -2 } as Record<Sensacao, number>,
} as const;

export const NOME_SENSACAO: Record<Sensacao, string> = { facil: 'Fácil', certo: 'Na medida', pesado: 'Pesado' };

export function nivelCalistenia(pontos: number) {
  const p = Math.max(0, pontos);
  const nivel = Math.min(CALISTENIA.nivelMax, 1 + Math.floor(p / CALISTENIA.pontosPorNivel));
  const faltam = nivel >= CALISTENIA.nivelMax ? 0 : CALISTENIA.pontosPorNivel * nivel - p;
  return { nivel, faltam };
}

export const DEGRAUS = ['Base', 'Controle', 'Potência', 'Avançado'] as const;
export const degrauDo = (nivel: number) => Math.min(3, Math.floor((Math.max(1, nivel) - 1) / 3));

// ---------------------------------------------------------------------------
// Escadas de variação: [nome, repetições no início do degrau, quanto sobe por nível, unidade]

type Degrau = [nome: string, base: number, passo: number, unidade?: string];
type Escada = [Degrau, Degrau, Degrau, Degrau];

const EMPURRAR: Escada = [['Flexão tradicional', 10, 2], ['Flexão com pausa de 2 s embaixo', 8, 2], ['Flexão arqueiro assistida', 5, 1, 'por lado'], ['Flexão arqueiro', 4, 1, 'por lado']];
const EMPURRAR_2: Escada = [['Flexão aberta', 10, 2], ['Flexão hindu', 8, 2], ['Flexão explosiva (mãos saem do chão)', 6, 2], ['Flexão pseudo-planche (mãos na altura da cintura)', 6, 1]];
const OMBRO: Escada = [['Flexão pike', 6, 2], ['Flexão pike com pausa de 2 s embaixo', 6, 2], ['Flexão hindu', 8, 2], ['Flexão pike com pés próximos, descida em 4 s', 6, 2]];
const TRICEPS: Escada = [['Mergulho no chão (mãos atrás do corpo, quadril elevado)', 10, 2], ['Flexão fechada (diamante)', 8, 2], ['Flexão fechada com pausa de 2 s', 8, 2], ['Extensão de tríceps no chão (esfinge)', 8, 2]];
const AGACHAMENTO: Escada = [['Agachamento livre', 15, 3], ['Agachamento com pausa de 3 s embaixo', 12, 3], ['Agachamento com salto', 10, 2], ['Agachamento com salto e descida em 3 s', 10, 2]];
const AFUNDO: Escada = [['Afundo alternado', 10, 2, 'por perna'], ['Afundo reverso com pausa', 10, 2, 'por perna'], ['Afundo com salto, alternado', 8, 2, 'por perna'], ['Afundo com salto e pausa embaixo', 8, 2, 'por perna']];
const UNILATERAL: Escada = [['Afundo lateral', 8, 2, 'por perna'], ['Agachamento cossaco', 6, 2, 'por perna'], ['Agachamento camarão assistido (mão no chão)', 5, 1, 'por perna'], ['Agachamento camarão (shrimp)', 4, 1, 'por perna']];
const PONTE: Escada = [['Ponte de glúteo', 15, 3], ['Ponte de glúteo com pausa de 3 s no alto', 12, 3], ['Ponte com uma perna', 10, 2, 'por perna'], ['Ponte com uma perna e pausa de 3 s', 10, 2, 'por perna']];
const COSTAS_A: Escada = [['Superman', 12, 3], ['Superman com pausa de 3 s no alto', 10, 2], ['Nado no chão (swimmers)', 20, 4, 'toques'], ['Superman em Y com pausa de 3 s', 12, 2]];
const COSTAS_B: Escada = [['Y-T-W deitado de bruços', 6, 1, 'ciclos'], ['Anjo reverso no chão', 10, 2], ['Y-T-W com pausa de 2 s em cada letra', 6, 1, 'ciclos'], ['Anjo reverso lento (4 s por repetição)', 10, 2]];

const PRANCHA: Escada = [['Prancha frontal', 30, 5, 's'], ['Prancha frontal', 45, 5, 's'], ['Prancha com elevação alternada de perna', 40, 5, 's'], ['Prancha com contração máxima (RKC)', 30, 5, 's']];
const PRANCHA_LATERAL: Escada = [['Prancha lateral', 20, 5, 's por lado'], ['Prancha lateral', 30, 5, 's por lado'], ['Prancha lateral com elevação de quadril', 10, 2, 'por lado'], ['Prancha lateral com a perna de cima elevada', 25, 5, 's por lado']];
const ABDOMINAL: Escada = [['Abdominal remador', 15, 3], ['Abdominal militar completo (sit-up)', 15, 3], ['Abdominal canivete (V-up)', 10, 2], ['Abdominal canivete lento (3 s na descida)', 10, 2]];
const TESOURA: Escada = [['Tesoura (flutter kick)', 12, 3, 'contagens de 4 tempos'], ['Tesoura (flutter kick)', 20, 3, 'contagens de 4 tempos'], ['Tesoura cruzada', 16, 3, 'contagens de 4 tempos'], ['Tesoura com os ombros fora do chão', 20, 3, 'contagens de 4 tempos']];
const CANOA: Escada = [['Canoa (hollow hold) com joelhos dobrados', 20, 5, 's'], ['Canoa (hollow hold)', 20, 5, 's'], ['Canoa (hollow hold)', 35, 5, 's'], ['Canoa com balanço (hollow rock)', 15, 3]];

const BURPEE: Escada = [['Burpee sem flexão', 6, 1], ['Burpee', 6, 1], ['Burpee militar de 8 tempos', 6, 1], ['Burpee com salto grupado', 6, 1]];
const ESCALADOR: Escada = [['Escalador', 20, 4, 'toques'], ['Escalador', 28, 4, 'toques'], ['Escalador cruzado', 24, 4, 'toques'], ['Escalador rápido', 40, 4, 'toques']];
const POLICHINELO: Escada = [['Polichinelo', 30, 5], ['Polichinelo', 40, 5], ['Polichinelo militar', 20, 3, 'contagens de 4 tempos'], ['Polichinelo com agachamento', 20, 3]];
const AGACH_SALTO: Escada = [['Agachamento livre', 15, 2], ['Agachamento com salto', 8, 2], ['Agachamento com salto', 12, 2], ['Agachamento com salto grupado', 8, 2]];
const FLEXAO_CIRC: Escada = [['Flexão tradicional', 6, 2], ['Flexão tradicional', 10, 2], ['Flexão com pausa de 2 s', 8, 2], ['Flexão hindu', 8, 2]];
const AFUNDO_CIRC: Escada = [['Afundo alternado', 8, 2, 'por perna'], ['Afundo alternado', 12, 2, 'por perna'], ['Afundo com salto, alternado', 6, 2, 'por perna'], ['Afundo com salto, alternado', 10, 2, 'por perna']];

// ---------------------------------------------------------------------------
// Tipos do plano

export interface Exercicio { nome: string; series: number; reps: string; nota?: string }
export interface Bloco { titulo: string; minutos: number; formato: string; exercicios: Exercicio[] }
export interface TreinoDoDia { foco: string; nivel: number; degrau: string; blocos: Bloco[]; minutos: number }

function prescrever(e: Escada, nivel: number, series: number, nota?: string): Exercicio {
  const t = degrauDo(nivel);
  const s = (Math.max(1, nivel) - 1) % 3;
  const [nome, base, passo, unidade] = e[t];
  const n = base + passo * s;
  const reps = unidade === 's' ? `${n} s` : unidade ? `${n} ${unidade}` : `${n}`;
  return { nome, series, reps, ...(nota ? { nota } : {}) };
}

const seriesForca = (nivel: number) => (degrauDo(nivel) < 2 ? 3 : 4);

const AQUECIMENTO: Bloco = {
  titulo: 'Aquecimento', minutos: 10, formato: 'em sequência, sem pausa longa',
  exercicios: [
    { nome: 'Polichinelo', series: 1, reps: '2 min' },
    { nome: 'Corrida parada com joelho alto', series: 1, reps: '1 min' },
    { nome: 'Rotação de braços, ombros e quadril', series: 1, reps: '2 min' },
    { nome: 'Agachamento lento', series: 1, reps: '15' },
    { nome: 'Caminhada com as mãos (inchworm)', series: 1, reps: '6' },
    { nome: 'Flexão leve, sem ir à falha', series: 1, reps: '8' },
  ],
};

const ALONGAMENTO: Bloco = {
  titulo: 'Alongamento', minutos: 7, formato: 'respiração lenta, sem balanço',
  exercicios: [
    { nome: 'Peitoral no chão (braço aberto, corpo de lado)', series: 1, reps: '45 s por lado' },
    { nome: 'Posterior de coxa, sentado', series: 1, reps: '60 s' },
    { nome: 'Quadríceps, deitado de lado', series: 1, reps: '45 s por perna' },
    { nome: 'Postura da criança', series: 1, reps: '60 s' },
    { nome: 'Cobra (extensão do abdômen)', series: 1, reps: '45 s' },
  ],
};

const forca = (nivel: number, ex: Escada[], descanso = '60 a 90 s entre séries'): Bloco => ({
  titulo: 'Força', minutos: 20, formato: `séries; ${descanso}`,
  exercicios: ex.map((x) => prescrever(x, nivel, seriesForca(nivel))),
});

const core = (nivel: number, ex: Escada[]): Bloco => ({
  titulo: 'Core', minutos: 8, formato: '3 séries de cada; 30 s entre séries',
  exercicios: ex.map((x) => prescrever(x, nivel, 3)),
});

const amrap = (nivel: number, ex: Escada[]): Bloco => ({
  titulo: 'Circuito militar', minutos: 15,
  formato: 'AMRAP: quantas voltas der em 15 min, descanso só quando precisar; anote as voltas',
  exercicios: ex.map((x) => prescrever(x, nivel, 1)),
});

const emom = (nivel: number, ex: Escada[]): Bloco => ({
  titulo: 'Circuito militar', minutos: 15,
  formato: `EMOM: a cada minuto, um exercício, em rodízio (${ex.length === 2 ? 'minuto ímpar, o primeiro; minuto par, o segundo' : 'um por minuto, na ordem'}); o resto do minuto é descanso`,
  exercicios: ex.map((x) => prescrever(x, nivel, 1)),
});

type DiaTreino = Exclude<DiaSemana, 7>;

const MODELOS: Record<DiaTreino, { foco: string; blocos: (n: number) => Bloco[] }> = {
  1: {
    foco: 'Empurrar e core',
    blocos: (n) => [forca(n, [EMPURRAR, OMBRO, TRICEPS]), amrap(n, [POLICHINELO, FLEXAO_CIRC, ESCALADOR, ABDOMINAL]), core(n, [PRANCHA, TESOURA, PRANCHA_LATERAL])],
  },
  2: {
    foco: 'Pernas e condicionamento',
    blocos: (n) => [forca(n, [AGACHAMENTO, AFUNDO, PONTE]), emom(n, [AGACH_SALTO, BURPEE]), core(n, [ABDOMINAL, CANOA, COSTAS_A])],
  },
  3: {
    foco: 'Costas, postura e core',
    blocos: (n) => [forca(n, [COSTAS_A, COSTAS_B, PONTE], '45 a 60 s entre séries'), amrap(n, [BURPEE, AGACH_SALTO, COSTAS_A, ESCALADOR]), core(n, [PRANCHA, ABDOMINAL, TESOURA])],
  },
  4: {
    foco: 'Empurrar (variações) e core',
    blocos: (n) => [forca(n, [EMPURRAR_2, TRICEPS, OMBRO]), emom(n, [FLEXAO_CIRC, ESCALADOR, POLICHINELO]), core(n, [CANOA, PRANCHA_LATERAL, ABDOMINAL])],
  },
  5: {
    foco: 'Pernas unilaterais e core',
    blocos: (n) => [forca(n, [UNILATERAL, AGACHAMENTO, PONTE]), amrap(n, [AFUNDO_CIRC, AGACH_SALTO, ESCALADOR, BURPEE]), core(n, [TESOURA, PRANCHA, COSTAS_A])],
  },
  6: {
    foco: 'Prova militar e escada',
    blocos: (n) => {
      const topo = 5 + Math.max(1, n);
      const burpee = BURPEE[degrauDo(n)][0];
      return [
        {
          titulo: 'Prova', minutos: 15, formato: '3 min de descanso entre as provas; anote os números para ver a evolução',
          exercicios: [
            { nome: 'Flexões em 2 min', series: 1, reps: 'máximo', nota: 'corpo reto; joelho no chão encerra a prova' },
            { nome: 'Abdominais militares em 2 min', series: 1, reps: 'máximo', nota: 'pés no chão, mãos atrás da cabeça' },
            { nome: 'Prancha frontal', series: 1, reps: 'máximo', nota: 'acabou quando o quadril cair' },
          ],
        },
        {
          titulo: 'Escada', minutos: 20,
          formato: `de 1 a ${topo}: no degrau X, faça X burpees e 2X agachamentos; limite de 20 min, parou no tempo, anote o degrau`,
          exercicios: [
            { nome: burpee, series: 1, reps: `1 a ${topo}` },
            { nome: 'Agachamento livre', series: 1, reps: `2 a ${topo * 2}` },
          ],
        },
        core(n, [CANOA, PRANCHA_LATERAL, TESOURA]),
      ];
    },
  },
};

/** Plano do dia (segunda a sábado) no nível dado; domingo não tem treino. */
export function treinoCasa(dia: DiaSemana, nivel: number): TreinoDoDia | null {
  if (dia === 7) return null;
  const n = Math.min(CALISTENIA.nivelMax, Math.max(1, Math.round(nivel)));
  const m = MODELOS[dia];
  const blocos = [AQUECIMENTO, ...m.blocos(n), ALONGAMENTO];
  return { foco: m.foco, nivel: n, degrau: DEGRAUS[degrauDo(n)], blocos, minutos: blocos.reduce((s, b) => s + b.minutos, 0) };
}

export const GRUPOS: { valor: 'empurrar' | 'puxar' | 'pernas' | 'livre'; nome: string }[] = [
  { valor: 'empurrar', nome: 'Empurrar' }, { valor: 'puxar', nome: 'Puxar' }, { valor: 'pernas', nome: 'Pernas' }, { valor: 'livre', nome: 'Livre' },
];
