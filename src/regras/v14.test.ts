// Testes da v1.4: Cardio leve (seg, qua, sex) e Cardio forte (sáb), a partir de 08/12/2026.
import { describe, expect, it } from 'vitest';
import { derivar } from './derivar';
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
const titulos = (e: ReturnType<typeof derivar>, dia: string) => e.dias.get(dia)!.missoes.map((m) => m.def.titulo);

describe('cardio leve e forte (v1.4)', () => {
  it('V14-U1 dias da semana: leve seg/qua/sex, forte sáb, nenhum ter/qui/dom', () => {
    const e = derivar(base, t('2026-12-20 10:00'));
    for (const d of ['2026-12-09', '2026-12-11', '2026-12-14']) {
      expect(titulos(e, d)).toContain('Cardio leve');
      expect(titulos(e, d)).not.toContain('Cardio forte');
    }
    expect(titulos(e, '2026-12-12')).toContain('Cardio forte');
    expect(titulos(e, '2026-12-12')).not.toContain('Cardio leve');
    for (const d of ['2026-12-08', '2026-12-10', '2026-12-13']) {
      expect(titulos(e, d).some((x) => x.startsWith('Cardio'))).toBe(false);
    }
  });

  it('V14-U2 segunda 07/12 continua como foi: Cardio de 30 min, cumprido com o tempo lançado', () => {
    const evs = [...base, ev('tempo_manual', t('2026-12-07 18:00'), { alvo: { missao: 'cardio' }, minutos: 30 })];
    const e = derivar(evs, t('2026-12-08 10:00'));
    const c = e.dias.get('2026-12-07')!.missoes.find((m) => m.id === 'cardio')!;
    expect(c.def.titulo).toBe('Cardio');
    expect(c.cumprida).toBe(true);
  });

  it('V14-U3 ordem: no sábado o Cardio forte fica onde o cardio ficava (depois dos treinos; v1.5: depois do abdômen)', () => {
    const e = derivar(base, t('2026-12-12 10:00'));
    const ids = e.dias.get('2026-12-12')!.missoes.map((m) => m.id);
    expect(ids.indexOf('cardio_forte')).toBe(ids.indexOf('abdomen') + 1);
  });

  it('V14-U4 Cardio forte cumprido com 30 min e falhado leva à penalidade de cardio', () => {
    const ok = derivar([...base, ev('tempo_manual', t('2026-12-12 09:00'), { alvo: { missao: 'cardio_forte' }, minutos: 30 })], t('2026-12-12 10:00'));
    expect(ok.dias.get('2026-12-12')!.missoes.find((m) => m.id === 'cardio_forte')!.cumprida).toBe(true);
    const falhou = derivar(base, t('2026-12-13 10:00'));
    const sab = falhou.dias.get('2026-12-12')!;
    expect(sab.falhas).toContain('cardio_forte');
    expect(falhou.dias.get('2026-12-13')!.penalidade?.tipo).toBe('cardio');
  });

  it('V14-U5 migração idempotente: eventos repetidos (restauração) não duplicam missões', () => {
    const e = derivar([...base, ...eventosMigracao(), ...eventosMigracao()], t('2026-12-12 10:00'));
    expect(titulos(e, '2026-12-12').filter((x) => x === 'Cardio forte')).toHaveLength(1);
    // os ids da migração ordenam depois do seed
    const [m1] = eventosMigracao();
    expect(eventosSeed().every((s) => s.id < m1.id)).toBe(true);
  });
});
