// Testes da v1.6 (pedido do Luca depois do uso de 09/12): abdômen de 15 min com esforço pesado e sem Exercícios matinais, a partir de 10/12.
import { describe, expect, it } from 'vitest';
import { derivar } from './derivar';
import { diaLogico, paredeParaEpoch } from './tempo';
import { REGRAS } from './constantes';
import { eventosMigracao, eventosSeed, idArquivoMatinaisManual } from '../dados/seed';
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
const abd = (e: ReturnType<typeof derivar>, dia: string) => e.dias.get(dia)!.missoes.find((m) => m.id === 'abdomen')!;

describe('v1.6: abdômen de 15 min no esforço máximo, sem Exercícios matinais', () => {
  it('V16-U1 de quinta 10/12 em diante: abdômen 15 min, esforço pesado, seg a sáb; 08/12 e 09/12 seguem com 10 min médio', () => {
    const e = derivar(base, t('2026-12-20 10:00'));
    for (const d of ['2026-12-10', '2026-12-11', '2026-12-12', '2026-12-14', '2026-12-19']) {
      expect(abd(e, d).def).toMatchObject({ titulo: 'Treino de abdômen', metaMin: 15, esforco: 'pesado', atributo: 'forca' });
    }
    for (const d of ['2026-12-08', '2026-12-09']) expect(abd(e, d).def).toMatchObject({ metaMin: 10, esforco: 'medio' });
    for (const d of ['2026-12-13', '2026-12-20']) expect(ids(e, d)).not.toContain('abdomen');
  });

  it('V16-U2 pesado é o máximo da escala de esforço e rende o XP base mais alto', () => {
    const maximo = Object.entries(REGRAS.xpBase).sort((a, b) => b[1] - a[1])[0][0];
    expect(maximo).toBe('pesado');
  });

  it('V16-U3 Exercícios matinais some de 10/12 em diante e continua no histórico de 08/12 e 09/12', () => {
    const e = derivar(base, t('2026-12-20 10:00'));
    for (const d of ['2026-12-08', '2026-12-09']) expect(ids(e, d)).toContain('matinais');
    for (const d of ['2026-12-10', '2026-12-12', '2026-12-13', '2026-12-20']) expect(ids(e, d)).not.toContain('matinais');
  });

  it('V16-U4 ordem nova de quinta, sexta, sábado e domingo', () => {
    const e = derivar(base, t('2026-12-20 10:00'));
    expect(ids(e, '2026-12-10')).toEqual(['despertar', 'recolher', 'forca', 'abdomen', 'direito', 'ingles', 'leitura']);
    expect(ids(e, '2026-12-11')).toEqual(['despertar', 'recolher', 'forca', 'abdomen', 'cardio', 'direito', 'ingles', 'leitura']);
    expect(ids(e, '2026-12-12')).toEqual(['despertar', 'recolher', 'forca', 'abdomen', 'cardio_forte', 'direito', 'ingles', 'leitura']);
    expect(ids(e, '2026-12-13')).toEqual(['despertar', 'recolher', 'direito', 'ingles', 'leitura']);
  });

  it('V16-U5 em 10/12, 10 min de abdômen não bastam e 15 min cumprem', () => {
    const dez = derivar([...base, ev('tempo_manual', t('2026-12-10 08:00'), { alvo: { missao: 'abdomen' }, minutos: 10 })], t('2026-12-10 09:00'));
    expect(abd(dez, '2026-12-10').cumprida).toBe(false);
    const quinze = derivar([...base, ev('tempo_manual', t('2026-12-10 08:00'), { alvo: { missao: 'abdomen' }, minutos: 15 })], t('2026-12-10 09:00'));
    expect(abd(quinze, '2026-12-10').cumprida).toBe(true);
  });

  it('V16-U6 matinais não feita em 10/12 não conta como falha; falhar abdômen ainda leva à penalidade de cardio', () => {
    const e = derivar(base, t('2026-12-11 10:00'));
    expect(e.dias.get('2026-12-10')!.falhas).not.toContain('matinais');
    expect(e.dias.get('2026-12-10')!.falhas).toContain('abdomen');
    expect(e.dias.get('2026-12-11')!.penalidade?.tipo).toBe('cardio');
  });

  it('V16-U7 dia 09/12 fica como foi: matinais em falta ainda conta lá', () => {
    const e = derivar(base, t('2026-12-10 10:00'));
    expect(e.dias.get('2026-12-09')!.falhas).toContain('matinais');
  });

  it('V16-U8 ids da v1.6 ordenam depois da v1.5, são fixos e não duplicam', () => {
    const m = eventosMigracao();
    const v15 = m.filter((x) => x.id.includes('V15'));
    const v16 = m.filter((x) => x.id.includes('V16'));
    expect(v16).toHaveLength(2);
    expect(v16.every((a) => a.id.length === 26 && v15.every((b) => a.id > b.id))).toBe(true);
    expect(eventosMigracao().map((x) => x.id)).toEqual(m.map((x) => x.id));
    const e = derivar([...base, ...eventosMigracao()], t('2026-12-10 10:00'));
    expect(ids(e, '2026-12-10').filter((x) => x === 'abdomen')).toHaveLength(1);
    expect(idArquivoMatinaisManual('01MA0000000000000000MATI01')).toHaveLength(26);
  });

  it('V16-U9 uma edição do abdômen feita pelo Luca depois da migração vale por cima dela', () => {
    const editado = ev('missao_definida', t('2026-12-11 09:00'), {
      missao: 'abdomen', titulo: 'Treino de abdômen', modo: 'cronometro', metaMin: 20,
      dias: [1, 2, 3, 4, 5, 6], esforco: 'pesado', atributo: 'forca', vigenteDe: '2026-12-12' });
    const e = derivar([...base, editado], t('2026-12-20 10:00'));
    expect(abd(e, '2026-12-11').def.metaMin).toBe(15);
    expect(abd(e, '2026-12-12').def.metaMin).toBe(20);
  });
});
