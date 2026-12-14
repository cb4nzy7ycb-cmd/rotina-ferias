// v1.7: fichas do revezamento A/B, transcritas do PDF do treino feito com o Luca em 12/12/2026 (números redondos,
// sempre arredondados para cima). E a calistenia de chão da Missão de Penalidade.
export interface Exercicio { nome: string; dose: string; dica: string }
export interface Ficha { titulo: string; resumo: string; exercicios: Exercicio[]; notas: string[] }

export const FICHA_A: Ficha = {
  titulo: 'Treino A · Abdômen',
  resumo: 'Circuito de 5 exercícios, 3 voltas, cerca de 10 min. Descanso de 20 s só entre as voltas.',
  exercicios: [
    { nome: 'Abdominal supra no banco declinado', dose: '15 rep.', dica: 'Tire só as escápulas do banco e volte devagar, sem sentar.' },
    { nome: 'Elevação de joelhos na cadeira romana', dose: '10 rep.', dica: 'No topo, enrole o quadril para a frente, sem balançar.' },
    { nome: 'Abdominal bicicleta', dose: '20 rep. (10/lado)', dica: 'Lombar colada no chão; quem gira é o tronco.' },
    { nome: 'Prancha frontal', dose: '20 s', dica: 'Tensão máxima: aperte glúteos e puxe os cotovelos para os pés.' },
    { nome: 'Prancha lateral', dose: '15 s/lado', dica: 'Quadril alto, corpo em linha, troque de lado sem descanso.' },
  ],
  notas: ['Fechou as 3 voltas sem chegar à falha: sobe um degrau num exercício por vez.'],
};

export const FICHA_B: Ficha = {
  titulo: 'Treino B · Panturrilha e antebraço',
  resumo: '5 exercícios em duplas, cerca de 15 min: enquanto a panturrilha descansa, o antebraço trabalha. Descanso de 45 s.',
  exercicios: [
    { nome: 'Panturrilha em pé', dose: '2 × 10 a 15', dica: 'Desça fundo e pause 1 s embaixo, joelho estendido.' },
    { nome: 'Rosca de punho', dose: '2 × 15 a 20', dica: 'Flexores: antebraço apoiado, só o punho se move.' },
    { nome: 'Panturrilha burrinho', dose: '2 × 10 a 15', dica: 'Alongue bem no fundo, sem quicar.' },
    { nome: 'Rosca de punho inversa', dose: '2 × 15 a 20', dica: 'Extensores: suba só o dorso da mão.' },
    { nome: 'Rosca inversa com barra W', dose: '2 × 10 a 15', dica: 'Palmas para baixo, cotovelos colados, desça em 2 s.' },
  ],
  notas: [
    'Na última série de cada panturrilha, ao não subir mais, meias repetições só na metade de baixo.',
    'Chegou ao topo da faixa em todas as séries: +5 kg na panturrilha, +1 a 2 kg no antebraço.',
  ],
};

export const FICHA_CALISTENIA: Ficha = {
  titulo: 'Calistenia de penalidade',
  resumo: 'No chão, sem cardio: circuito por 15 min no cronômetro, descanso de 30 s entre as voltas.',
  exercicios: [
    { nome: 'Flexões', dose: '15 rep.', dica: 'Corpo reto, peito perto do chão.' },
    { nome: 'Agachamento livre', dose: '20 rep.', dica: 'Calcanhar no chão, desça até a coxa paralela.' },
    { nome: 'Prancha frontal', dose: '30 s', dica: 'Glúteos contraídos, sem deixar o quadril cair.' },
    { nome: 'Afundo alternado', dose: '20 rep. (10/perna)', dica: 'Passo longo, joelho de trás quase no chão.' },
  ],
  notas: ['Ritmo constante, sem pressa: é penalidade, não cardio.'],
};

/** Ficha da missão, se houver. */
export function fichaDaMissao(missao: string): Ficha | null {
  if (missao === 'abdomen') return FICHA_A;
  if (missao === 'treino_b') return FICHA_B;
  return null;
}
