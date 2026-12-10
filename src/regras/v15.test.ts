// Testes da v1.5: Treino de abdômen como missão diária (seg a sáb), ordem das missões e bônus sem abdominais.
import { describe, expect, it } from 'vitest';
import { derivar } from './derivar';
import { bonusDoDia } from './bonus';
import { diaLogico, paredeParaEpoch } from './tempo';
import { eventosMigracao, eventosSeed } from '../dados/seed';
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

describe('treino de abdômen e ordem (v1.5)', () => {
  it('V15-U1 ordem de terça: despertar, recolher, matinais, força, abdômen, Direito, inglês, leitura', () => {
    const e = derivar(base, t('2026-12-08 10:00'));
    expect(ids(e, '2026-12-08')).toEqual(['despertar', 'recolher', 'matinais', 'forca', 'abdomen', 'direito', 'ingles', 'leitura']);
  });

  it('V15-U2 ordem de quarta e de sábado (sábado já na v1.6), com o cardio depois do abdômen', () => {
    const e = derivar(base, t('2026-12-20 10:00'));
    // v1.6.1: matinais já sai em 09/12
    expect(ids(e, '2026-12-09')).toEqual(['despertar', 'recolher', 'forca', 'abdomen', 'cardio', 'direito', 'ingles', 'leitura']);
    // v1.6: de 10/12 em diante, sem Exercícios matinais (ver v16.test.ts)
    expect(ids(e, '2026-12-12')).toEqual(['despertar', 'recolher', 'forca', 'abdomen', 'cardio_forte', 'direito', 'ingles', 'leitura']);
    // domingo: sem força, abdômen e cardio
    expect(ids(e, '2026-12-13')).toEqual(['despertar', 'recolher', 'direito', 'ingles', 'leitura']);
  });

  it('V15-U3 abdômen de segunda a sábado a partir de 08/12; domingo e segunda 07/12 sem ele', () => {
    const e = derivar(base, t('2026-12-20 10:00'));
    for (const d of ['2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-14']) expect(ids(e, d)).toContain('abdomen');
    for (const d of ['2026-12-07', '2026-12-13', '2026-12-20']) expect(ids(e, d)).not.toContain('abdomen');
    const def = e.dias.get('2026-12-08')!.missoes.find((m) => m.id === 'abdomen')!.def;
    expect(def).toMatchObject({ titulo: 'Treino de abdômen', metaMin: 10, atributo: 'forca' });
  });

  it('V15-U4 10 min cumprem; sem fazer, o dia falha e a penalidade é de cardio', () => {
    const ok = derivar([...base, ev('tempo_manual', t('2026-12-08 08:00'), { alvo: { missao: 'abdomen' }, minutos: 10 })], t('2026-12-08 09:00'));
    expect(ok.dias.get('2026-12-08')!.missoes.find((m) => m.id === 'abdomen')!.cumprida).toBe(true);
    const falhou = derivar(base, t('2026-12-09 10:00'));
    expect(falhou.dias.get('2026-12-08')!.falhas).toContain('abdomen');
    expect(falhou.dias.get('2026-12-09')!.penalidade?.tipo).toBe('cardio');
  });

  it('V15-U5 bônus: dias 1 e 2 como eram; do dia 3 em diante, sem os 100 abdominais', () => {
    expect(bonusDoDia(1).map((b) => b.id)).toEqual(['ingles30', 'abdominais100', 'resumo']);
    expect(bonusDoDia(2).map((b) => b.id)).toEqual(['leitura30', 'semtela', 'vocab']);
    for (let n = 3; n <= 91; n++) expect(bonusDoDia(n).map((b) => b.id)).not.toContain('abdominais100');
    for (let n = 3; n <= 91; n++) expect(new Set(bonusDoDia(n).map((b) => b.id)).size).toBe(3);
  });

  it('V15-U6 bônus de abdominais concluído no dia 1 continua valendo', () => {
    const evs = [...base, ev('bonus_concluido', t('2026-12-07 20:00'), { bonus: 'abdominais100' })];
    const e = derivar(evs, t('2026-12-08 10:00'));
    const b = e.dias.get('2026-12-07')!.bonus.find((x) => x.def.id === 'abdominais100')!;
    expect(b.cumprida).toBe(true);
    expect(b.xp).toBe(25);
  });

  it('V15-U7 ids da migração v1.5 ordenam depois da v1.4 e não duplicam', () => {
    const m = eventosMigracao();
    const v14 = m.filter((x) => x.id.includes('V14'));
    const v15 = m.filter((x) => x.id.includes('V15'));
    expect(v15.every((a) => v14.every((b) => a.id > b.id))).toBe(true);
    const e = derivar([...base, ...eventosMigracao()], t('2026-12-08 10:00'));
    expect(ids(e, '2026-12-08').filter((x) => x === 'abdomen')).toHaveLength(1);
  });

  it('V15-U8 Exercícios matinais: 15 min todos os dias desde 08/12; falhar leva à penalidade de cardio', () => {
    const e = derivar(base, t('2026-12-09 10:00'));
    const def = e.dias.get('2026-12-08')!.missoes.find((m) => m.id === 'matinais')!.def;
    expect(def).toMatchObject({ titulo: 'Exercícios matinais', metaMin: 15, dias: [1, 2, 3, 4, 5, 6, 7] });
    expect(ids(e, '2026-12-07')).not.toContain('matinais');
    const so = derivar([...base,
      ev('tempo_manual', t('2026-12-08 07:00'), { alvo: { missao: 'forca' }, minutos: 60 }),
      ev('tempo_manual', t('2026-12-08 08:00'), { alvo: { missao: 'abdomen' }, minutos: 10 }),
    ], t('2026-12-09 10:00'));
    expect(so.dias.get('2026-12-08')!.falhas).toContain('matinais');
    expect(so.dias.get('2026-12-09')!.penalidade?.tipo).toBe('cardio');
  });

  it('V15-U9 "Exercícios matinais" criada à mão (id próprio) fica logo depois do Recolher', () => {
    const semMigr = [...eventosSeed(), ...eventosMigracao().filter((x) => !(x.tipo === 'missao_definida' && x.p.missao === 'matinais'))];
    const criada = ev('missao_definida', t('2026-12-08 04:00'), {
      missao: '01MA0000000000000000MATI01', titulo: 'Exercicios Matinais', modo: 'cronometro', metaMin: 15,
      dias: [1, 2, 3, 4, 5, 6, 7], esforco: 'leve', atributo: 'vigor', vigenteDe: '2026-12-08' });
    const e = derivar([...semMigr, criada], t('2026-12-09 10:00'));
    expect(ids(e, '2026-12-09').slice(0, 4)).toEqual(['despertar', 'recolher', '01MA0000000000000000MATI01', 'forca']);
  });
});
