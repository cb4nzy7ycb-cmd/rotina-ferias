// Resumos legíveis para o repositório de dados (conveniência para o Claude e para o Luca).
// A fonte da verdade continua nos eventos; ao restaurar, o app ignora estes resumos.
import type { Atributo, DiaLogico, ResumoDia, ResumoGeral } from '../dados/tipos';
import type { Estado } from './derivar';
import { titulos } from './titulos';

export function resumoDia(e: Estado, dia: DiaLogico): ResumoDia | null {
  const d = e.dias.get(dia);
  if (!d) return null;
  const bancoUsado: Record<string, number> = {};
  const checkins: ResumoDia['checkins'] = {};
  for (const m of d.missoes) {
    if (m.bancoMin) bancoUsado[m.id] = Math.round(m.bancoMin);
    if (m.id === 'despertar' || m.id === 'recolher') checkins[m.id as 'despertar' | 'recolher'] = m.checkin ? { hora: m.checkin.hora, pct: Math.round(m.checkin.pct * 100) } : null;
  }
  const minutosPorMissao = Object.fromEntries(Object.entries(d.minutosPorMissao).map(([k, v]) => [k, Math.round(v)]));
  return {
    diaDoPrograma: d.n, semana: d.semana, status: d.status, ...(d.dispensa ? { dispensaMedica: true } : {}), minutosPorMissao, bancoUsado, checkins,
    avulsasMin: Math.round(d.avulsasMin), ...(d.avulsasReps ? { avulsasReps: d.avulsasReps } : {}), xp: d.xp,
    penalidade: d.penalidade ? { missao: d.penalidade.missaoRef, minutos: Math.round(d.penalidade.feitoMin), cumprida: d.penalidade.cumprida } : null,
    bonusCumpridas: d.bonus.filter((b) => b.cumprida).map((b) => b.def.id),
    calistenia: { nivel: d.nivelCalistenia, sensacao: d.sensacao },
  };
}

export function resumoGeral(e: Estado): ResumoGeral {
  const r = (o: Record<string, number>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Math.round(v)]));
  return {
    formato: 1,
    geradoEm: e.agora,
    hoje: e.hoje,
    diaDoPrograma: e.diaDoPrograma,
    xpTotal: e.xpTotal,
    nivel: e.nivel,
    rank: e.rank,
    atributos: e.atributos as Record<Atributo, number>,
    sequencia: { atual: e.sequencia.atual, recorde: e.sequencia.recorde },
    passesRestantes: e.passesRestantes,
    banco: e.banco,
    totaisMin: r(e.totaisMin),
    totaisPorSemana: e.totaisPorSemana.map(r),
    dias: Object.fromEntries([...e.dias.values()].map((d) => [d.dia, d.status])),
    calistenia: { nivel: e.calistenia.nivel, pontos: e.calistenia.pontos },
    titulos: titulos(e).filter((t) => t.conquistado).map((t) => t.id),
  };
}

export const README_DADOS = `# Dados do Gradus (rotina de férias)

Gerado pelo app Gradus. Cada ação no app é um evento imutável; o estado (XP, nível, sequência,
banco de horas, penalidades) é recalculado a partir dos eventos.

- \`config/eventos.json\`: programa, missões e recessos.
- \`dias/AAAA-MM-DD.json\`: eventos do dia lógico (vira às 03:00, fuso America/Cuiaba) e um resumo.
- \`resumo.json\`: retrato geral, sobrescrito a cada sincronização.

Formato dos eventos: \`{ id (ULID), tipo, em (epoch ms UTC), dia, v, origem, p }\`.
Tipos: programa_criado, missao_definida, missao_arquivada, cronometro_iniciado, cronometro_parado,
tempo_manual, checkin, banco_usado, passe_usado, recesso_definido, recesso_encerrado,
treino_registrado, sessao_corrigida, desfeito; na v1.1, bonus_concluido, pontos_distribuidos e
titulo_equipado (e o campo opcional sensacao em treino_registrado); na v1.2, repeticoes_registradas
(avulsa de Força contada em repetições, campo reps).

Os resumos são conveniência para leitura; a fonte da verdade são os eventos.
`;
