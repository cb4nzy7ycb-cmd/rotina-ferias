// Missões bônus (v1.1): opcionais, três por dia em rodízio, com XP próprio.
// Não entram no status do dia, na sequência nem na penalidade. As de minutos se cumprem sozinhas
// quando a missão ligada passa da meta pelo extra; as outras, com um toque em "concluí".
import type { Atributo, MissaoId } from '../dados/tipos';

export interface BonusDef {
  id: string; titulo: string; tipo: 'feito' | 'minutos'; xp: number; atributo: Atributo;
  missao?: MissaoId; extraMin?: number;
}

export const BONUS_XP = 25;
export const BONUS_POR_DIA = 3;

export const BONUS: BonusDef[] = [
  { id: 'ingles30', titulo: '+30 min de inglês além da meta', tipo: 'minutos', missao: 'ingles', extraMin: 30, xp: BONUS_XP, atributo: 'linguagem' },
  { id: 'abdominais100', titulo: '100 abdominais ao longo do dia', tipo: 'feito', xp: BONUS_XP, atributo: 'forca' },
  { id: 'resumo', titulo: 'Resumo de uma página do Direito estudado hoje', tipo: 'feito', xp: BONUS_XP, atributo: 'inteligencia' },
  { id: 'leitura30', titulo: 'Um capítulo a mais (+30 min de leitura)', tipo: 'minutos', missao: 'leitura', extraMin: 30, xp: BONUS_XP, atributo: 'sabedoria' },
  { id: 'semtela', titulo: '1 h sem celular antes de dormir', tipo: 'feito', xp: BONUS_XP, atributo: 'disciplina' },
  { id: 'vocab', titulo: '10 palavras novas de inglês anotadas', tipo: 'feito', xp: BONUS_XP, atributo: 'linguagem' },
  { id: 'direito30', titulo: '+30 min de Direito além da meta', tipo: 'minutos', missao: 'direito', extraMin: 30, xp: BONUS_XP, atributo: 'inteligencia' },
  { id: 'flexoes50', titulo: '50 flexões ao longo do dia', tipo: 'feito', xp: BONUS_XP, atributo: 'forca' },
  { id: 'caminhada', titulo: 'Caminhada de 20 min ao ar livre', tipo: 'feito', xp: BONUS_XP, atributo: 'vigor' },
  { id: 'questoes', titulo: '10 questões objetivas de Direito', tipo: 'feito', xp: BONUS_XP, atributo: 'inteligencia' },
  { id: 'mobilidade', titulo: '15 min de alongamento ou mobilidade', tipo: 'feito', xp: BONUS_XP, atributo: 'vigor' },
];

/**
 * v1.5: os abdominais viraram missão diária (Treino de abdômen) e saem do rodízio a partir do dia 3
 * (09/12). Os dias 1 e 2 mantêm o rodízio antigo, para não mudar o que já foi cumprido.
 */
export const BONUS_V15_DESDE_DIA = 3;
export const BONUS_V15: BonusDef[] = BONUS.filter((b) => b.id !== 'abdominais100');

/** As três bônus do dia n do programa (1, 2, 3...), em rodízio fixo, sem repetir no mesmo dia. */
export function bonusDoDia(n: number): BonusDef[] {
  const lista = n >= BONUS_V15_DESDE_DIA ? BONUS_V15 : BONUS;
  const k = Math.max(0, n - 1) * BONUS_POR_DIA;
  return Array.from({ length: BONUS_POR_DIA }, (_, i) => lista[(k + i) % lista.length]);
}
