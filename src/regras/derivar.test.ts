import { describe, expect, it } from 'vitest';
import { bonusDiario, derivar, nivelDe, pctCheckin, rankDe, xpCronometro } from './derivar';
import { diaLogico, inicioDoDia, paredeParaEpoch, somaDias, difDias, diaSemana } from './tempo';
import { eventosSeed } from '../dados/seed';
import type { Alvo, Evento } from '../dados/tipos';
import { ulid } from './ulid';

const TZ = 'America/Cuiaba';
/** Instante local em Cuiabá: '2026-12-07 05:40'. */
const t = (s: string) => {
  const [d, h] = s.split(' ');
  const [y, m, dd] = d.split('-').map(Number);
  const [hh, mm] = h.split(':').map(Number);
  return paredeParaEpoch(y, m, dd, hh, mm, TZ);
};

let seq = 0;
function ev<T extends Evento['tipo']>(tipo: T, em: number, p: Extract<Evento, { tipo: T }>['p'], dia?: string): Evento {
  seq++;
  return { id: ulid(em + seq), tipo, em, dia: dia ?? diaLogico(em, TZ, '03:00'), v: 1, origem: 'app', p } as Evento;
}
const M = (missao: string): Alvo => ({ missao });

/** Um bloco de cronômetro de `min` minutos começando em `ini`. */
function bloco(alvo: Alvo, ini: string, min: number): Evento[] {
  const a = ev('cronometro_iniciado', t(ini), { alvo, sessao: 'S' });
  const b = ev('cronometro_parado', t(ini) + min * 60_000, { inicioId: a.id, motivo: 'fim' });
  return [a, b];
}

/** Dia perfeito: tudo cumprido no horário. */
function diaPerfeito(dia: string, domingo = false): Evento[] {
  const out: Evento[] = [
    ev('checkin', t(`${dia} 05:55`), { missao: 'despertar', desafio: { tipo: 'soma', acertou: true } }),
    ...bloco(M('ingles'), `${dia} 06:30`, 180),
    ...bloco(M('direito'), `${dia} 09:40`, 180),
    ...bloco(M('leitura'), `${dia} 14:00`, 120),
  ];
  if (!domingo) out.push(...bloco(M('forca'), `${dia} 16:30`, 60), ...bloco(M('cardio'), `${dia} 17:40`, 30));
  out.push(ev('checkin', t(`${dia} 22:50`), { missao: 'recolher', desafio: { tipo: 'soma', acertou: true } }));
  return out;
}

describe('tempo', () => {
  it('dia lógico vira às 03:00 em Cuiabá', () => {
    expect(diaLogico(t('2026-12-08 02:59'), TZ, '03:00')).toBe('2026-12-07');
    expect(diaLogico(t('2026-12-08 03:00'), TZ, '03:00')).toBe('2026-12-08');
    expect(inicioDoDia('2026-12-08', TZ, '03:00')).toBe(t('2026-12-08 03:00'));
  });
  it('calendário do programa', () => {
    expect(difDias('2026-12-07', '2027-03-07') + 1).toBe(91);
    expect(diaSemana('2026-12-07')).toBe(1);
    expect(diaSemana('2027-03-07')).toBe(7);
  });
  it('Cuiabá é UTC-4 sem horário de verão', () => {
    expect(t('2026-12-07 00:00')).toBe(Date.UTC(2026, 11, 7, 4, 0));
    expect(t('2027-02-20 12:00')).toBe(Date.UTC(2027, 1, 20, 16, 0));
  });
});

describe('fórmulas', () => {
  it('XP de cronômetro com excedente decrescente', () => {
    expect(xpCronometro(60, 120, 60)).toBe(30);
    expect(xpCronometro(120, 120, 60)).toBe(60);
    expect(xpCronometro(180, 120, 60)).toBe(90);
    expect(xpCronometro(240, 120, 60)).toBe(105);
    expect(xpCronometro(300, 120, 60)).toBe(112.5);
    expect(xpCronometro(90, 60, 90)).toBe(90 + 45); // treino: 60 cumpre, até 90 dá bônus cheio
  });
  it('check-in por degraus', () => {
    expect(pctCheckin(0)).toBe(1);
    expect(pctCheckin(-14)).toBe(1);
    expect(pctCheckin(-15)).toBeCloseTo(1.1);
    expect(pctCheckin(-90)).toBeCloseTo(1.3);
    expect(pctCheckin(10)).toBe(0.75);
    expect(pctCheckin(16)).toBe(0.5);
    expect(pctCheckin(44)).toBe(0.25);
    expect(pctCheckin(59)).toBe(0.1);
    expect(pctCheckin(60)).toBe(0);
  });
  it('nível, rank e bônus', () => {
    expect(nivelDe(0).nivel).toBe(1);
    expect(nivelDe(99).nivel).toBe(1);
    expect(nivelDe(100).nivel).toBe(2);
    expect(nivelDe(300).nivel).toBe(3);
    expect(nivelDe(52_000).nivel).toBe(32);
    expect(rankDe(4_999).rank).toBe('E');
    expect(rankDe(5_000).rank).toBe('D');
    expect(rankDe(46_000).rank).toBe('S');
    expect(rankDe(0).proximo).toEqual({ rank: 'D', faltam: 5000 });
    expect(bonusDiario(1)).toBe(55);
    expect(bonusDiario(30)).toBe(150);
  });
});

describe('derivar', () => {
  const seed = eventosSeed();

  it('antes do início: dia 0 e nada calculado', () => {
    const e = derivar(seed, t('2026-12-03 23:00'));
    expect(e.antesDoInicio).toBe(true);
    expect(e.diaDoPrograma).toBe(0);
    expect(e.dias.size).toBe(0);
    expect(e.missoesDoDia('2026-12-07')).toHaveLength(7);
    expect(e.missoesDoDia('2026-12-13')).toHaveLength(5); // domingo sem treino e cardio
  });

  it('dia perfeito: cumprido, bônus diário, sequência 1', () => {
    const e = derivar([...seed, ...diaPerfeito('2026-12-07')], t('2026-12-08 10:00'));
    const d1 = e.dias.get('2026-12-07')!;
    expect(d1.status).toBe('cumprido');
    expect(d1.xpBonus).toBe(55);
    // despertar 30 + recolher 30 (menos de 15 min de antecedência) + inglês 90 + direito 90 + leitura 60 + força 90 + cardio 60
    expect(d1.xpMissoes).toBe(30 + 30 + 90 + 90 + 60 + 90 + 60);
    expect(e.sequencia.atual).toBe(1);
    expect(e.diaDoPrograma).toBe(2);
    expect(e.semana).toBe(1);
    expect(e.atributos.linguagem).toBe(0); // 90 XP / 100
  });

  it('dia falho gera penalidade de cardio e -100 se não cumprida', () => {
    const evs = [...seed, ...diaPerfeito('2026-12-07').filter((x) => !(x.tipo === 'checkin' && x.p.missao === 'despertar'))];
    let e = derivar(evs, t('2026-12-08 10:00'));
    expect(e.dias.get('2026-12-07')!.status).toBe('falhou');
    const pen = e.dias.get('2026-12-08')!.penalidade!;
    expect(pen.tipo).toBe('cardio');
    expect(pen.xp).toBe(0);
    e = derivar(evs, t('2026-12-09 10:00'));
    expect(e.dias.get('2026-12-08')!.penalidade!.xp).toBe(-100);
    // cumprida no dia seguinte: sem perda
    const comPen = [...evs, ...bloco(M('penalidade'), '2026-12-08 18:00', 30)];
    e = derivar(comPen, t('2026-12-09 10:00'));
    expect(e.dias.get('2026-12-08')!.penalidade!.cumprida).toBe(true);
    expect(e.dias.get('2026-12-08')!.penalidade!.xp).toBe(0);
    expect(e.totaisMin.cardio).toBe(30 + 30);
  });

  it('falha só de estudo leva a penalidade no estudo', () => {
    const evs = [...seed, ...diaPerfeito('2026-12-07').filter((x) => !(x.tipo === 'cronometro_iniciado' && 'missao' in x.p.alvo && x.p.alvo.missao === 'direito'))];
    const e = derivar(evs, t('2026-12-08 10:00'));
    expect(e.dias.get('2026-12-08')!.penalidade).toMatchObject({ tipo: 'estudo', missaoRef: 'direito' });
  });

  it('banco de horas: excedente cobre até 50% no dia seguinte e mantém a sequência sem bônus', () => {
    const d1 = diaPerfeito('2026-12-07').filter((x) => !(x.tipo === 'cronometro_iniciado' && 'missao' in x.p.alvo && x.p.alvo.missao === 'leitura'));
    const evs = [...seed, ...d1, ...bloco(M('leitura'), '2026-12-07 14:00', 180)];
    const d2 = diaPerfeito('2026-12-08').filter((x) => !(x.tipo === 'cronometro_iniciado' && 'missao' in x.p.alvo && x.p.alvo.missao === 'leitura'));
    evs.push(...d2, ...bloco(M('leitura'), '2026-12-08 14:00', 60), ev('banco_usado', t('2026-12-08 21:00'), { missao: 'leitura', minutos: 60 }));
    const e = derivar(evs, t('2026-12-09 10:00'));
    expect(e.banco.leitura.saldoMin).toBe(0);
    const dia2 = e.dias.get('2026-12-08')!;
    expect(dia2.status).toBe('cumprido_com_banco');
    expect(dia2.xpBonus).toBe(0);
    expect(e.sequencia.atual).toBe(2);
    expect(dia2.missoes.find((m) => m.id === 'leitura')!.bancoMin).toBe(60);
    expect(e.totaisMin.leitura).toBe(240); // o banco não soma aos totais
  });

  it('banco não cobre mais que 50% nem vence depois de 7 dias', () => {
    const evs = [...seed, ...bloco(M('leitura'), '2026-12-07 08:00', 150), ...bloco(M('leitura'), '2026-12-07 14:00', 150)];
    evs.push(ev('banco_usado', t('2026-12-15 10:00'), { missao: 'leitura', minutos: 60 }));
    let e = derivar(evs, t('2026-12-14 10:00'));
    expect(e.banco.leitura.saldoMin).toBe(180);
    expect(e.banco.leitura.venceEm).toBe('2026-12-14');
    e = derivar(evs, t('2026-12-15 12:00'));
    expect(e.banco.leitura?.saldoMin ?? 0).toBe(0);
    expect(e.dias.get('2026-12-15')!.missoes.find((m) => m.id === 'leitura')!.bancoMin).toBe(0);
  });

  it('passe dispensa o dia, conta na sequência, sem penalidade', () => {
    const evs = [...seed, ev('passe_usado', t('2026-12-07 12:00'), {} as Record<string, never>)];
    const e = derivar(evs, t('2026-12-08 10:00'));
    expect(e.dias.get('2026-12-07')!.status).toBe('passe');
    expect(e.dias.get('2026-12-08')!.penalidade).toBeNull();
    expect(e.sequencia.atual).toBe(1);
    expect(e.passesRestantes).toBe(2);
  });

  it('cronômetro que atravessa a virada é dividido', () => {
    const evs = [...seed, ...bloco(M('direito'), '2026-12-08 02:00', 120)];
    const e = derivar(evs, t('2026-12-08 12:00'));
    expect(e.dias.get('2026-12-07')!.minutosPorMissao.direito).toBe(60);
    expect(e.dias.get('2026-12-08')!.minutosPorMissao.direito).toBe(60);
  });

  it('cronômetro aberto respeita o teto de 4 h', () => {
    const a = ev('cronometro_iniciado', t('2026-12-07 08:00'), { alvo: M('ingles'), sessao: 'S' });
    const e = derivar([...seed, a], t('2026-12-07 14:00'));
    expect(e.cronometro?.excedeuTeto).toBe(true);
    expect(e.dias.get('2026-12-07')!.minutosPorMissao.ingles).toBe(240);
  });

  it('desfazer estorna só no mesmo dia', () => {
    const c = ev('checkin', t('2026-12-07 05:50'), { missao: 'despertar', desafio: { tipo: 'soma', acertou: true } });
    const ok = ev('desfeito', t('2026-12-07 06:00'), { alvoId: c.id });
    const tarde = ev('desfeito', t('2026-12-08 06:00'), { alvoId: c.id });
    expect(derivar([...seed, c, ok], t('2026-12-07 07:30')).dias.get('2026-12-07')!.missoes[0].status).toBe('perdida');
    expect(derivar([...seed, c, tarde], t('2026-12-08 07:30')).dias.get('2026-12-07')!.missoes[0].status).toBe('cumprida');
  });

  it('recolher depois da meia-noite conta para o dia que termina', () => {
    const c = ev('checkin', t('2026-12-08 00:20'), { missao: 'recolher', desafio: { tipo: 'soma', acertou: true } });
    expect(c.dia).toBe('2026-12-07');
    const e = derivar([...seed, c], t('2026-12-08 01:00'));
    const r = e.dias.get('2026-12-07')!.missoes.find((m) => m.id === 'recolher')!;
    expect(r.checkin?.pct).toBe(0); // 80 min de atraso: registra, mas falha
    expect(r.status).toBe('perdida');
    const c2 = ev('checkin', t('2026-12-07 23:20'), { missao: 'recolher', desafio: { tipo: 'soma', acertou: true } });
    expect(derivar([...seed, c2], t('2026-12-07 23:30')).dias.get('2026-12-07')!.missoes.find((m) => m.id === 'recolher')!.checkin?.pct).toBe(0.5);
  });

  it('editar missão vale a partir de amanhã e não desfaz hoje', () => {
    const evs = [...seed, ...bloco(M('leitura'), '2026-12-07 14:00', 120)];
    evs.push(ev('missao_definida', t('2026-12-07 20:00'), {
      missao: 'leitura', titulo: 'Leitura', modo: 'cronometro', metaMin: 150, dias: [1, 2, 3, 4, 5, 6, 7],
      esforco: 'medio', atributo: 'sabedoria', vigenteDe: '2026-12-08',
    }));
    const e = derivar(evs, t('2026-12-07 21:00'));
    expect(e.dias.get('2026-12-07')!.missoes.find((m) => m.id === 'leitura')!.status).toBe('cumprida');
    expect(e.missoesDoDia('2026-12-08').find((m) => m.missao === 'leitura')!.metaMin).toBe(150);
    expect(e.defAtual('leitura')!.metaMin).toBe(150);
  });

  it('arquivar mantém o histórico', () => {
    const evs = [...seed, ...bloco(M('cardio'), '2026-12-07 17:00', 30), ev('missao_arquivada', t('2026-12-07 20:00'), { missao: 'cardio', vigenteDe: '2026-12-08' })];
    const e = derivar(evs, t('2026-12-08 10:00'));
    expect(e.dias.get('2026-12-07')!.missoes.some((m) => m.id === 'cardio')).toBe(true);
    expect(e.dias.get('2026-12-08')!.missoes.some((m) => m.id === 'cardio')).toBe(false);
    expect(e.totaisMin.cardio).toBe(30);
  });

  it('recesso troca a variante do treino', () => {
    const evs = [...seed, ev('recesso_definido', t('2026-12-07 10:00'), { recessoId: 'R1', inicio: '2026-12-09', fim: null })];
    let e = derivar(evs, t('2026-12-10 10:00'));
    expect(e.varianteDoDia('2026-12-08')).toBe('academia');
    expect(e.varianteDoDia('2026-12-10')).toBe('casa');
    evs.push(ev('recesso_encerrado', t('2026-12-10 10:00'), { recessoId: 'R1', fim: '2026-12-10' }));
    e = derivar(evs, t('2026-12-11 10:00'));
    expect(e.varianteDoDia('2026-12-11')).toBe('academia');
  });

  it('avulsas rendem 0,5 XP/min no atributo e não cumprem metas', () => {
    const alvo: Alvo = { avulsa: { titulo: 'Fichamento', categoria: 'faculdade', atributo: 'inteligencia' } };
    const evs = [...seed, ev('tempo_manual', t('2026-12-07 10:00'), { alvo, minutos: 120 })];
    const e = derivar(evs, t('2026-12-07 12:00'));
    const d = e.dias.get('2026-12-07')!;
    expect(d.xpAvulsas).toBe(60);
    expect(d.missoes.find((m) => m.id === 'direito')!.realMin).toBe(0);
    expect(e.totaisMin.avulsas).toBe(120);
  });

  it('XP nunca abaixo de zero e 91 dias perfeitos chegam perto do nível 32', () => {
    let evs = [...seed];
    for (let i = 0; i < 91; i++) {
      const d = somaDias('2026-12-07', i);
      evs = evs.concat(diaPerfeito(d, diaSemana(d) === 7));
    }
    const e = derivar(evs, t('2027-03-08 10:00'));
    expect(e.depoisDoFim).toBe(true);
    expect(e.sequencia.atual).toBe(91);
    expect(e.dias.get('2027-03-07')!.xpPasses).toBe(600);
    expect(e.nivel).toBeGreaterThanOrEqual(31);
    expect(e.rank).toBe('S');
    // sem nada feito: penalidades não levam o XP abaixo de zero
    const vazio = derivar(seed, t('2026-12-20 10:00'));
    expect(vazio.xpTotal).toBe(0);
  });
});
