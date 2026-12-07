// Testes da v1.2: avulsas de Força contadas em repetições.
import { describe, expect, it } from 'vitest';
import { derivar, chaveAlvo } from './derivar';
import { REGRAS } from './constantes';
import { resumoDia } from './resumo';
import { diaLogico, paredeParaEpoch } from './tempo';
import { eventosSeed } from '../dados/seed';
import type { Alvo, Evento } from '../dados/tipos';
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
const seed = eventosSeed();
const ANTEBRACO: Alvo = { avulsa: { titulo: 'Antebraço', categoria: 'outra', atributo: 'forca' } };

describe('avulsas em repetições (v1.2)', () => {
  it('REP-U1 120 repetições de antebraço: uma linha, 12 XP em Força, sem minutos', () => {
    const evs = [...seed, ev('repeticoes_registradas', t('2026-12-07 17:30'), { alvo: ANTEBRACO, reps: 120 })];
    const e = derivar(evs, t('2026-12-07 18:00'));
    const d = e.dias.get('2026-12-07')!;
    expect(d.avulsas).toHaveLength(1);
    expect(d.avulsas[0]).toMatchObject({ titulo: 'Antebraço', reps: 120, minutos: 0, xp: 12, manual: false });
    expect(d.avulsasReps).toBe(120);
    expect(d.avulsasMin).toBe(0);
    expect(d.xpAvulsas).toBe(120 * REGRAS.avulsaXpPorRep);
    expect(d.atributosGanho.forca).toBe(12);
    expect(e.totaisMin.avulsas ?? 0).toBe(0);
    // não cumpre a missão de força
    expect(d.missoes.find((m) => m.id === 'forca')!.cumprida).toBe(false);
  });

  it('REP-U2 lançamentos do mesmo exercício somam; exercícios diferentes ficam separados', () => {
    const rosca: Alvo = { avulsa: { titulo: 'Rosca', categoria: 'outra', atributo: 'forca' } };
    const evs = [
      ...seed,
      ev('repeticoes_registradas', t('2026-12-07 17:00'), { alvo: ANTEBRACO, reps: 60 }),
      ev('repeticoes_registradas', t('2026-12-07 17:10'), { alvo: { avulsa: { titulo: '  antebraço ', categoria: 'outra', atributo: 'forca' } }, reps: 60 }),
      ev('repeticoes_registradas', t('2026-12-07 17:20'), { alvo: rosca, reps: 35 }),
    ];
    const d = derivar(evs, t('2026-12-07 18:00')).dias.get('2026-12-07')!;
    expect(d.avulsas.map((a) => [a.chave, a.reps, a.xp])).toEqual([
      [chaveAlvo(ANTEBRACO), 120, 12],
      [chaveAlvo(rosca), 35, 4],
    ]);
    expect(d.avulsasReps).toBe(155);
  });

  it('REP-U3 desfazer tira as repetições e o XP', () => {
    const r = ev('repeticoes_registradas', t('2026-12-07 17:30'), { alvo: ANTEBRACO, reps: 120 });
    const evs = [...seed, r, ev('desfeito', t('2026-12-07 17:31'), { alvoId: r.id })];
    const d = derivar(evs, t('2026-12-07 18:00')).dias.get('2026-12-07')!;
    expect(d.avulsas).toHaveLength(0);
    expect(d.xpAvulsas).toBe(0);
  });

  it('REP-U4 minutos antigos e repetições da mesma atividade somam o XP dos dois', () => {
    const evs = [
      ...seed,
      ev('tempo_manual', t('2026-12-07 10:00'), { alvo: ANTEBRACO, minutos: 20 }),
      ev('repeticoes_registradas', t('2026-12-07 17:30'), { alvo: ANTEBRACO, reps: 50 }),
    ];
    const d = derivar(evs, t('2026-12-07 18:00')).dias.get('2026-12-07')!;
    expect(d.avulsas).toHaveLength(1);
    expect(d.avulsas[0]).toMatchObject({ minutos: 20, reps: 50, xp: 15, manual: true });
  });

  it('REP-U5 dado inválido (só por JSON editado) não vira NaN nem quebra o dia', () => {
    const evs = [
      ...seed,
      ev('repeticoes_registradas', t('2026-12-07 17:00'), { alvo: ANTEBRACO, reps: Number.NaN }),
      ev('repeticoes_registradas', t('2026-12-07 17:01'), { alvo: ANTEBRACO, reps: -5 }),
      ev('repeticoes_registradas', t('2026-12-07 17:02'), { alvo: { missao: 'forca' }, reps: 30 }),
    ];
    const e = derivar(evs, t('2026-12-07 18:00'));
    const d = e.dias.get('2026-12-07')!;
    expect(d.avulsas).toHaveLength(0);
    expect(Number.isNaN(e.xpTotal)).toBe(false);
  });

  it('REP-U6 resumo do dia leva avulsasReps só quando há repetições', () => {
    const evs = [...seed, ev('repeticoes_registradas', t('2026-12-07 17:30'), { alvo: ANTEBRACO, reps: 120 })];
    const e = derivar(evs, t('2026-12-07 18:00'));
    expect(resumoDia(e, '2026-12-07')).toMatchObject({ avulsasMin: 0, avulsasReps: 120 });
    const vazio = derivar([...seed], t('2026-12-07 18:00'));
    expect(resumoDia(vazio, '2026-12-07')).not.toHaveProperty('avulsasReps');
  });
});
