// Testes da v1.7 (14/12/2026, pedido do Luca): revezamento A/B com reposição e penalidade sorteada.
import { describe, expect, it } from 'vitest';
import { derivar, penalidadesPossiveis, sortearPenalidade, REPOSICAO } from './derivar';
import { diaLogico, diaSemana, paredeParaEpoch, somaDias } from './tempo';
import { PENALIDADES, PENALIDADE_V17_DESDE } from './constantes';
import { eventosMigracao, eventosSeed, MISSAO_TREINO_B } from '../dados/seed';
import type { Evento } from '../dados/tipos';
import { ulid } from './ulid';

const TZ = 'America/Cuiaba';
const t = (s: string) => {
  const [d, h] = s.split(' ');
  const [y, m, dd] = d.split('-').map(Number);
  const [hh, mm] = h.split(':').map(Number);
  return paredeParaEpoch(y, m, dd, hh, mm, TZ);
};
let seq = 0;
function ev<T extends Evento['tipo']>(tipo: T, em: number, p: Extract<Evento, { tipo: T }>['p']): Evento {
  seq++;
  return { id: ulid(em + seq), tipo, em, dia: diaLogico(em, TZ, '03:00'), v: 1, origem: 'manual', p } as Evento;
}
const base = [...eventosSeed(), ...eventosMigracao()];
const ids = (e: ReturnType<typeof derivar>, dia: string) => e.dias.get(dia)!.missoes.map((m) => m.id);
const missao = (e: ReturnType<typeof derivar>, dia: string, id: string) => e.dias.get(dia)!.missoes.find((m) => m.id === id);
/** Lança minutos de uma missão num dia, às 10:00. */
const lancar = (dia: string, id: string, minutos: number) => ev('tempo_manual', t(`${dia} 10:00`), { alvo: { missao: id }, minutos });

describe('v1.7: revezamento A/B', () => {
  it('V17-U1 segunda, quarta e sexta: Treino A de 10 min; terça, quinta e sábado: Treino B de 15 min; domingo nenhum', () => {
    // tudo feito: sem reposições, só a grade
    const feitos = ['14', '16', '18'].map((d) => lancar(`2026-12-${d}`, 'abdomen', 10))
      .concat(['15', '17', '19'].map((d) => lancar(`2026-12-${d}`, 'treino_b', 15)));
    const e = derivar([...base, ...feitos], t('2026-12-20 10:00'));
    for (const d of ['2026-12-14', '2026-12-16', '2026-12-18']) {
      expect(missao(e, d, 'abdomen')!.def).toMatchObject({ titulo: 'Treino A · Abdômen', metaMin: 10, esforco: 'pesado', atributo: 'forca' });
      expect(ids(e, d)).not.toContain(MISSAO_TREINO_B);
    }
    for (const d of ['2026-12-15', '2026-12-17', '2026-12-19']) {
      expect(missao(e, d, MISSAO_TREINO_B)!.def).toMatchObject({ titulo: 'Treino B · Panturrilha e antebraço', metaMin: 15, esforco: 'pesado', atributo: 'forca' });
      expect(ids(e, d)).not.toContain('abdomen');
    }
    expect(ids(e, '2026-12-20')).not.toContain('abdomen');
    expect(ids(e, '2026-12-20')).not.toContain(MISSAO_TREINO_B);
  });

  it('V17-U2 dias anteriores a 14/12 não mudam: sábado 12/12 segue com o abdômen de 15 min', () => {
    const e = derivar(base, t('2026-12-20 10:00'));
    expect(missao(e, '2026-12-12', 'abdomen')!.def).toMatchObject({ titulo: 'Treino de abdômen', metaMin: 15 });
    expect(ids(e, '2026-12-12')).not.toContain(MISSAO_TREINO_B);
  });

  it('V17-U3 abdômen perdido no sábado 12/12 (antes da v1.7) não vira reposição na segunda 14/12', () => {
    const e = derivar(base, t('2026-12-14 10:00'));
    expect(e.dias.get('2026-12-14')!.missoes.filter((m) => m.reposicaoDe)).toEqual([]);
  });

  it('V17-U4 Treino A não feito na segunda volta na terça, junto com o Treino B, e a terça só fecha com os dois', () => {
    const e = derivar(base, t('2026-12-15 12:00'));
    expect(missao(e, '2026-12-14', 'abdomen')!.status).toBe('perdida');
    const ter = e.dias.get('2026-12-15')!;
    expect(ter.missoes.map((m) => m.id)).toEqual(['despertar', 'recolher', 'forca', 'abdomen', 'treino_b', 'direito', 'ingles', 'leitura']);
    expect(missao(e, '2026-12-15', 'abdomen')!.reposicaoDe).toBe('2026-12-14');
    expect(missao(e, '2026-12-15', 'treino_b')!.reposicaoDe).toBeUndefined();
  });

  it('V17-U5 Treino A feito na segunda: a terça tem só o Treino B', () => {
    const e = derivar([...base, lancar('2026-12-14', 'abdomen', 10)], t('2026-12-15 12:00'));
    expect(missao(e, '2026-12-14', 'abdomen')!.cumprida).toBe(true);
    expect(ids(e, '2026-12-15')).not.toContain('abdomen');
    expect(ids(e, '2026-12-15')).toContain('treino_b');
  });

  it('V17-U6 a reposição feita na terça cumpre e não volta na quarta; a quarta tem o A do dia', () => {
    const evs = [...base, lancar('2026-12-15', 'abdomen', 10), lancar('2026-12-15', 'treino_b', 15)];
    const e = derivar(evs, t('2026-12-16 12:00'));
    expect(missao(e, '2026-12-15', 'abdomen')).toMatchObject({ cumprida: true, reposicaoDe: '2026-12-14' });
    const qua = missao(e, '2026-12-16', 'abdomen')!;
    expect(qua.reposicaoDe).toBeUndefined();
    expect(ids(e, '2026-12-16')).not.toContain('treino_b');
  });

  it('V17-U7 só o B da terça não feito: a quarta tem A do dia e B de reposição, com a origem na terça', () => {
    const evs = [...base, lancar('2026-12-14', 'abdomen', 10)];
    const e = derivar(evs, t('2026-12-16 12:00'));
    const qua = e.dias.get('2026-12-16')!;
    expect(qua.missoes.filter((m) => REPOSICAO.has(m.id)).map((m) => [m.id, m.reposicaoDe ?? null]))
      .toEqual([['abdomen', null], ['treino_b', '2026-12-15']]);
  });

  it('V17-U8 nada feito dois dias seguidos: a reposição guarda o dia de origem e nunca duplica a mesma missão', () => {
    const e = derivar(base, t('2026-12-16 12:00'));
    // segunda: A perdido. terça: A (de segunda) e B perdidos. quarta: A do dia + B de terça; o A não aparece duas vezes
    const qua = e.dias.get('2026-12-16')!.missoes.filter((m) => REPOSICAO.has(m.id));
    expect(qua.map((m) => [m.id, m.reposicaoDe ?? null])).toEqual([['abdomen', null], ['treino_b', '2026-12-15']]);
  });

  it('V17-U9 sábado não feito pula o domingo e volta na segunda', () => {
    const evs = [...base, lancar('2026-12-14', 'abdomen', 10), lancar('2026-12-15', 'treino_b', 15),
      lancar('2026-12-16', 'abdomen', 10), lancar('2026-12-17', 'treino_b', 15), lancar('2026-12-18', 'abdomen', 10)];
    const e = derivar(evs, t('2026-12-21 12:00'));
    expect(ids(e, '2026-12-20')).not.toContain('treino_b');
    expect(missao(e, '2026-12-21', 'treino_b')).toMatchObject({ reposicaoDe: '2026-12-19' });
    expect(missao(e, '2026-12-21', 'abdomen')!.reposicaoDe).toBeUndefined();
  });

  it('V17-U10 reposição conta como missão do dia: sem ela o dia não é cumprido', () => {
    const e = derivar(base, t('2026-12-16 12:00'));
    expect(e.dias.get('2026-12-15')!.falhas).toEqual(expect.arrayContaining(['abdomen', 'treino_b']));
  });

  it('V17-U11 migração idempotente: ids fixos, sem duplicar', () => {
    const migr = eventosMigracao();
    const v17 = migr.filter((x) => x.id.includes('V17'));
    expect(v17).toHaveLength(2);
    expect(new Set(migr.map((x) => x.id)).size).toBe(migr.length);
    for (const x of v17) expect(x.id > '01M9F55540').toBe(true);
    const e = derivar([...base, ...migr], t('2026-12-15 12:00'));
    expect(ids(e, '2026-12-15').filter((i) => i === 'treino_b')).toHaveLength(1);
  });
});

describe('v1.7: penalidade sorteada', () => {
  const dias = Array.from({ length: 84 }, (_, i) => somaDias(PENALIDADE_V17_DESDE, i));

  it('V17-P1 cardio só pode cair em terça e quinta', () => {
    for (const d of dias) {
      const possiveis = penalidadesPossiveis(d, null).map((p) => p.tipo);
      expect(possiveis.includes('cardio')).toBe([2, 4].includes(diaSemana(d)));
      for (const tipo of ['direito', 'ingles', 'leitura', 'calistenia']) expect(possiveis).toContain(tipo);
    }
  });

  it('V17-P2 o sorteio é determinístico e nunca repete o tipo da véspera', () => {
    for (const d of dias) {
      for (const anterior of [null, ...PENALIDADES.map((p) => p.tipo)]) {
        const a = sortearPenalidade(d, anterior);
        expect(sortearPenalidade(d, anterior)).toBe(a);
        expect(a.tipo).not.toBe(anterior);
        if (![2, 4].includes(diaSemana(d))) expect(a.tipo).not.toBe('cardio');
      }
    }
  });

  it('V17-P3 o sorteio varia: em 12 semanas aparecem todos os tipos e nenhum passa de metade dos dias', () => {
    const contagem: Record<string, number> = {};
    let anterior: ReturnType<typeof sortearPenalidade>['tipo'] | null = null;
    for (const d of dias) { const p = sortearPenalidade(d, anterior); contagem[p.tipo] = (contagem[p.tipo] ?? 0) + 1; anterior = p.tipo; }
    expect(Object.keys(contagem).sort()).toEqual(['calistenia', 'cardio', 'direito', 'ingles', 'leitura']);
    for (const n of Object.values(contagem)) expect(n).toBeLessThan(dias.length / 2);
  });

  it('V17-P4 com todos os dias falhos, nenhuma penalidade de cardio cai fora de terça e quinta, e nenhuma repete a da véspera', () => {
    const e = derivar(base, t('2027-01-31 12:00'));
    let anterior: string | null = null;
    for (const d of dias.filter((x) => x <= '2027-01-31')) {
      const p = e.dias.get(d)!.penalidade!;
      expect(p).not.toBeNull();
      if (p.tipo === 'cardio') expect([2, 4]).toContain(diaSemana(d));
      expect(p.tipo).not.toBe(anterior);
      anterior = p.tipo;
    }
  });

  it('V17-P5 penalidades antes de 14/12 não mudam (regra antiga: cardio por missão do corpo)', () => {
    const e = derivar(base, t('2026-12-14 12:00'));
    expect(e.dias.get('2026-12-13')!.penalidade).toMatchObject({ tipo: 'cardio', missaoRef: 'cardio', metaMin: 30, titulo: '+30 min de cardio' });
  });

  it('V17-P6 meta e referência seguem o tipo sorteado; calistenia é de 15 min e conta em Treino de força', () => {
    const cal = PENALIDADES.find((p) => p.tipo === 'calistenia')!;
    expect(cal).toMatchObject({ minutos: 15, ref: 'forca' });
    const e = derivar(base, t('2027-01-31 12:00'));
    for (const d of dias.filter((x) => x <= '2027-01-31')) {
      const p = e.dias.get(d)!.penalidade!;
      const def = PENALIDADES.find((x) => x.tipo === p.tipo)!;
      expect(p).toMatchObject({ metaMin: def.minutos, missaoRef: def.ref, titulo: def.titulo });
    }
  });

  it('V17-P7 cumprir a penalidade sorteada: minutos no alvo virtual fecham a meta do tipo', () => {
    const e0 = derivar(base, t('2026-12-14 12:00'));
    const p = e0.dias.get('2026-12-14')!.penalidade!;
    const evs = [...base, ev('tempo_manual', t('2026-12-14 11:00'), { alvo: { missao: 'penalidade' }, minutos: p.metaMin })];
    const e = derivar(evs, t('2026-12-14 12:00'));
    expect(e.dias.get('2026-12-14')!.penalidade).toMatchObject({ cumprida: true, feitoMin: p.metaMin });
    expect(e.dias.get('2026-12-14')!.minutosPorMissao[p.missaoRef]).toBe(p.metaMin);
  });
});
