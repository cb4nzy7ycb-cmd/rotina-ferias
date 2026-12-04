// Regressões da etapa test (replica/bugs.md). Cada teste nasceu falhando antes da correção.
import { describe, expect, it } from 'vitest';
import { derivar, janelaCabeNoDia, viradaPermitida } from './derivar';
import { diaLogico, paredeParaEpoch } from './tempo';
import { eventosSeed, SEED_MISSOES, SEED_PROGRAMA } from '../dados/seed';
import type { Alvo, Evento } from '../dados/tipos';
import { ulid } from './ulid';

const TZ = 'America/Cuiaba';
const t = (s: string) => {
  const [d, h] = s.split(' ');
  const [y, m, dd] = d.split('-').map(Number);
  const [hh, mm] = h.split(':').map(Number);
  return paredeParaEpoch(y, m, dd, hh, mm, TZ);
};
let n = 0;
function ev<T extends Evento['tipo']>(tipo: T, em: number, p: Extract<Evento, { tipo: T }>['p'], dia?: string): Evento {
  n++;
  return { id: ulid(em + n), tipo, em, dia: dia ?? diaLogico(em, TZ, '03:00'), v: 1, origem: 'app', p } as Evento;
}
const M = (missao: string): Alvo => ({ missao });
function bloco(alvo: Alvo, ini: string, min: number): Evento[] {
  const a = ev('cronometro_iniciado', t(ini), { alvo, sessao: 'S' });
  return [a, ev('cronometro_parado', t(ini) + min * 60_000, { inicioId: a.id, motivo: 'fim' })];
}

/** Dia cumprido, com 1 h de Direito na madrugada seguinte (01:30 a 02:30, ainda do dia pela virada das 03:00). */
function diaComMadrugada(dia: string, madrugada: string): Evento[] {
  return [
    ev('checkin', t(`${dia} 05:55`), { missao: 'despertar', desafio: { tipo: 'soma', acertou: true } }),
    ...bloco(M('ingles'), `${dia} 06:30`, 180),
    ...bloco(M('direito'), `${dia} 10:00`, 120),
    ...bloco(M('leitura'), `${dia} 14:00`, 120),
    ...bloco(M('forca'), `${dia} 16:30`, 60),
    ...bloco(M('cardio'), `${dia} 17:40`, 30),
    ev('checkin', t(`${dia} 22:50`), { missao: 'recolher', desafio: { tipo: 'soma', acertou: true } }),
    ...bloco(M('direito'), `${madrugada} 01:30`, 60),
  ];
}

describe('BUG-001: mudar a virada não reescreve dias já fechados', () => {
  const base = [...eventosSeed(), ...diaComMadrugada('2026-12-07', '2026-12-08')];

  it('sem mudança, a madrugada conta para o dia 1', () => {
    const e = derivar(base, t('2026-12-09 12:00'));
    expect(e.dias.get('2026-12-07')!.status).toBe('cumprido');
  });

  it('virada mudada para 01:00 no dia 3 mantém o dia 1 cumprido e vale só a partir do dia 4', () => {
    const mudanca = ev('programa_criado', t('2026-12-09 12:00'), { ...SEED_PROGRAMA, virada: '01:00', viradaDesde: '2026-12-10' });
    const e = derivar([...base, mudanca], t('2026-12-09 12:30'));
    expect(e.dias.get('2026-12-07')!.minutosPorMissao.direito).toBe(180);
    expect(e.dias.get('2026-12-07')!.status).toBe('cumprido');
    expect(e.dias.get('2026-12-08')!.minutosPorMissao.direito ?? 0).toBe(0);
    // o dia 4 (10/12) já começa às 01:00; o dia 3 termina nesse instante
    expect(e.diaDe(t('2026-12-10 00:59'))).toBe('2026-12-09');
    expect(e.diaDe(t('2026-12-10 01:00'))).toBe('2026-12-10');
    expect(e.diaDe(t('2026-12-11 01:30'))).toBe('2026-12-11');
    // e o dia 2 (08/12) continua tendo começado às 03:00
    expect(e.diaDe(t('2026-12-08 02:59'))).toBe('2026-12-07');
  });

  it('mudança antes do início vale desde o dia 1', () => {
    const mudanca = ev('programa_criado', t('2026-12-05 12:00'), { ...SEED_PROGRAMA, virada: '02:00', viradaDesde: '2026-12-07' });
    const e = derivar([...eventosSeed(), mudanca], t('2026-12-08 02:30'));
    expect(e.hoje).toBe('2026-12-08');
  });

  it('evento antigo sem viradaDesde passa a valer no dia seguinte ao registro', () => {
    const mudanca = ev('programa_criado', t('2026-12-09 12:00'), { ...SEED_PROGRAMA, virada: '01:00' });
    const e = derivar([...base, mudanca], t('2026-12-09 12:30'));
    expect(e.dias.get('2026-12-07')!.status).toBe('cumprido');
  });
});

describe('BUG-002: a virada não pode cair dentro da janela de um check-in', () => {
  const defs = SEED_MISSOES;
  it('aceita de 00:30 a 05:00 com as janelas do programa', () => {
    expect(viradaPermitida('03:00', defs)).toBeNull();
    expect(viradaPermitida('00:30', defs)).toBeNull();
    expect(viradaPermitida('05:00', defs)).toBeNull();
  });
  it('recusa 00:00 (o Recolher de 00:10 iria para o dia novo) e 05:30 (o Despertar das 05:20 iria para o dia anterior)', () => {
    expect(viradaPermitida('00:00', defs)).toMatch(/Recolher/);
    expect(viradaPermitida('05:30', defs)).toMatch(/Despertar/);
    expect(viradaPermitida('06:30', defs)).toMatch(/Despertar/);
  });
  it('com virada às 05:30, o Despertar das 05:20 hoje ficaria impossível (prova do defeito)', () => {
    const mudanca = ev('programa_criado', t('2026-12-05 12:00'), { ...SEED_PROGRAMA, virada: '05:30', viradaDesde: '2026-12-07' });
    const e = derivar([...eventosSeed(), mudanca], t('2026-12-08 05:20'));
    // 05:20 de 08/12 ainda é o dia 07/12, cuja janela de Despertar já passou
    expect(e.hoje).toBe('2026-12-07');
    expect(e.dias.get('2026-12-07')!.missoes.find((m) => m.id === 'despertar')!.janelaAberta).toBe(false);
  });
  it('janela de uma missão nova precisa caber no dia lógico', () => {
    expect(janelaCabeNoDia({ de: '05:00', ate: '07:00' }, '03:00')).toBe(true);
    expect(janelaCabeNoDia({ de: '22:00', ate: '00:30' }, '03:00')).toBe(true);
    expect(janelaCabeNoDia({ de: '02:00', ate: '04:00' }, '03:00')).toBe(false);
    expect(janelaCabeNoDia({ de: '23:00', ate: '03:30' }, '03:00')).toBe(false);
  });
});
