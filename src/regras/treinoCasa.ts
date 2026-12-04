// Biblioteca própria de treino em casa (calistenia e abdominal), um treino fixo por dia da semana.
// v1: séries e repetições fixas. v1.1: sobem quando o Luca marca o treino como fácil.
import type { DiaSemana } from '../dados/tipos';

export interface Exercicio { nome: string; series: number; reps: string; nota?: string }
export interface TreinoDoDia { foco: string; aquecimento: string; blocos: Exercicio[]; descanso: string }

const AQUECER = '8 min: polichinelo, rotação de ombros e quadril, 10 agachamentos lentos';

export const TREINO_CASA: Record<Exclude<DiaSemana, 7>, TreinoDoDia> = {
  1: {
    foco: 'Empurrar e core',
    aquecimento: AQUECER,
    blocos: [
      { nome: 'Flexão tradicional', series: 4, reps: '12' },
      { nome: 'Flexão declinada (pés na cadeira)', series: 3, reps: '10' },
      { nome: 'Mergulho no banco', series: 3, reps: '12' },
      { nome: 'Flexão fechada (diamante)', series: 3, reps: '8' },
      { nome: 'Prancha frontal', series: 3, reps: '45 s' },
      { nome: 'Abdominal remador', series: 3, reps: '15' },
    ],
    descanso: '60 a 90 s entre séries',
  },
  2: {
    foco: 'Pernas e core',
    aquecimento: AQUECER,
    blocos: [
      { nome: 'Agachamento livre', series: 4, reps: '20' },
      { nome: 'Afundo alternado', series: 3, reps: '12 por perna' },
      { nome: 'Ponte de glúteo', series: 3, reps: '15', nota: 'segure 2 s no alto' },
      { nome: 'Agachamento isométrico na parede', series: 3, reps: '45 s' },
      { nome: 'Panturrilha em pé', series: 3, reps: '20' },
      { nome: 'Elevação de pernas deitado', series: 3, reps: '12' },
    ],
    descanso: '60 s entre séries',
  },
  3: {
    foco: 'Puxar e core',
    aquecimento: AQUECER,
    blocos: [
      { nome: 'Barra fixa (ou remada sob a mesa)', series: 4, reps: 'máximo com boa forma', nota: 'sem barra: remada invertida na mesa firme' },
      { nome: 'Remada com toalha na porta', series: 3, reps: '12' },
      { nome: 'Superman', series: 3, reps: '15' },
      { nome: 'Prancha lateral', series: 3, reps: '30 s por lado' },
      { nome: 'Abdominal bicicleta', series: 3, reps: '20' },
    ],
    descanso: '90 s entre séries',
  },
  4: {
    foco: 'Empurrar (variações) e core',
    aquecimento: AQUECER,
    blocos: [
      { nome: 'Flexão aberta', series: 4, reps: '12' },
      { nome: 'Flexão pike (ombros)', series: 3, reps: '8' },
      { nome: 'Flexão com pausa embaixo', series: 3, reps: '8', nota: 'pausa de 2 s' },
      { nome: 'Mergulho no banco', series: 3, reps: '15' },
      { nome: 'Prancha com toque no ombro', series: 3, reps: '20' },
      { nome: 'Abdominal canivete', series: 3, reps: '12' },
    ],
    descanso: '60 a 90 s entre séries',
  },
  5: {
    foco: 'Pernas unilaterais e core',
    aquecimento: AQUECER,
    blocos: [
      { nome: 'Agachamento búlgaro (pé na cadeira)', series: 4, reps: '10 por perna' },
      { nome: 'Afundo reverso', series: 3, reps: '12 por perna' },
      { nome: 'Ponte com uma perna', series: 3, reps: '12 por perna' },
      { nome: 'Subida no degrau', series: 3, reps: '12 por perna' },
      { nome: 'Prancha frontal', series: 3, reps: '60 s' },
      { nome: 'Abdominal infra no chão', series: 3, reps: '15' },
    ],
    descanso: '60 s entre séries',
  },
  6: {
    foco: 'Corpo inteiro em circuito',
    aquecimento: AQUECER,
    blocos: [
      { nome: 'Burpee', series: 4, reps: '10' },
      { nome: 'Flexão tradicional', series: 4, reps: '12' },
      { nome: 'Agachamento com salto', series: 4, reps: '12' },
      { nome: 'Barra ou remada sob a mesa', series: 4, reps: '8' },
      { nome: 'Escalador', series: 4, reps: '30 s' },
      { nome: 'Abdominal completo', series: 4, reps: '15' },
    ],
    descanso: 'circuito: 30 s entre exercícios, 2 min entre voltas',
  },
};

export const GRUPOS: { valor: 'empurrar' | 'puxar' | 'pernas' | 'livre'; nome: string }[] = [
  { valor: 'empurrar', nome: 'Empurrar' }, { valor: 'puxar', nome: 'Puxar' }, { valor: 'pernas', nome: 'Pernas' }, { valor: 'livre', nome: 'Livre' },
];
