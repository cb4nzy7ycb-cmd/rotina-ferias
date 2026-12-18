// Testes da v1.8 (18/12/2026, recomendação do ortopedista): atividade física só de segunda a sexta,
// dispensa médica e penalidades sem esforço físico extra.
import { describe, expect, it } from 'vitest';
import { derivar, diaDeTreinoAB, penalidadeDeEstudo, penalidadesPossiveis, sortearPenalidade } from './derivar';
import { diaLogico, diaSemana, paredeParaEpoch, somaDias } from './tempo';
import { MISSOES_FISICAS, PENALIDADES } from './constantes';
import { DISPENSAS_INICIAIS, V18_DESDE, eventosMigracao, eventosSeed } from '../dados/seed';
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
type E = ReturnType<typeof derivar>;
const ids = (e: E, dia: string) => e.dias.get(dia)!.missoes.map((m) => m.id);
const missao = (e: E, dia: string, id: string) => e.dias.get(dia)!.missoes.find((m) => m.id === id);
const lancar = (dia: string, id: string, minutos: number) => ev('tempo_manual', t(`${dia} 10:00`), { alvo: { missao: id }, minutos });
const dispensar = (dia: string) => ev('dispensa_medica', t(`${dia} 09:00`), {});
/** Cumpre num dia tudo o que não é físico (check-ins no alvo e estudo completo). */
function cumprirEstudo(dia: string): Evento[] {
  return [
    ev('checkin', t(`${dia} 06:00`), { missao: 'despertar', desafio: { tipo: 'soma', acertou: true } }),
    ev('checkin', t(`${dia} 23:00`), { missao: 'recolher', desafio: { tipo: 'soma', acertou: true } }),
    lancar(dia, 'direito', 180), lancar(dia, 'ingles', 180), lancar(dia, 'leitura', 120),
  ];
}

describe('v1.8: rotina de segunda a sexta', () => {
  it('V18-U1 a partir de sexta 18/12: força seg a sex, cardio leve seg e qua, forte na sexta, A seg/qua/sex, B ter/qui', () => {
    const e = derivar(base, t('2026-12-27 12:00'));
    const grade: Record<string, string[]> = {
      '2026-12-18': ['forca', 'abdomen', 'cardio_forte'],
      '2026-12-21': ['forca', 'abdomen', 'cardio'],
      '2026-12-22': ['forca', 'treino_b'],
      '2026-12-23': ['forca', 'abdomen', 'cardio'],
      '2026-12-24': ['forca', 'treino_b'],
      '2026-12-25': ['forca', 'abdomen', 'cardio_forte'],
    };
    for (const [dia, fisicas] of Object.entries(grade)) {
      // a grade do dia, sem as reposições (nada foi lançado, então o A e o B pendentes também voltariam)
      expect(e.missoesDoDia(dia).map((x) => x.missao).filter((x) => MISSOES_FISICAS.has(x)).sort()).toEqual([...fisicas].sort());
    }
    expect(missao(e, '2026-12-25', 'cardio_forte')!.def).toMatchObject({ titulo: 'Cardio forte', metaMin: 30, esforco: 'pesado' });
    expect(missao(e, '2026-12-21', 'cardio')!.def).toMatchObject({ titulo: 'Cardio leve', metaMin: 30 });
    expect(missao(e, '2026-12-22', 'treino_b')!.def).toMatchObject({ titulo: 'Treino B · Panturrilha e antebraço', metaMin: 15 });
  });

  it('V18-U2 sábado sem nada físico: Despertar, Recolher, Direito, inglês e leitura', () => {
    const e = derivar(base, t('2026-12-26 12:00'));
    for (const sab of ['2026-12-19', '2026-12-26']) {
      expect(ids(e, sab)).toEqual(['despertar', 'recolher', 'direito', 'ingles', 'leitura']);
    }
  });

  it('V18-U3 dias até 17/12 não mudam: sábado 12/12 com força e cardio forte, quinta 17/12 com força e Treino B', () => {
    const e = derivar(base, t('2026-12-20 12:00'));
    expect(ids(e, '2026-12-12')).toEqual(expect.arrayContaining(['forca', 'abdomen', 'cardio_forte']));
    expect(ids(e, '2026-12-17')).toEqual(expect.arrayContaining(['forca', 'treino_b']));
    expect(ids(e, '2026-12-17')).not.toContain('cardio');
  });

  it('V18-U4 Treino A não feito na sexta pula sábado e domingo e volta na segunda', () => {
    const e = derivar(base, t('2026-12-21 12:00'));
    expect(missao(e, '2026-12-18', 'abdomen')!.status).toBe('perdida');
    expect(ids(e, '2026-12-19')).not.toContain('abdomen');
    expect(ids(e, '2026-12-20')).not.toContain('abdomen');
    // segunda já tem o A da grade: a mesma missão não aparece duas vezes
    expect(ids(e, '2026-12-21').filter((x) => x === 'abdomen')).toHaveLength(1);
    expect(diaDeTreinoAB('2026-12-19')).toBe(false);
    expect(diaDeTreinoAB('2026-12-12')).toBe(true);
  });

  it('V18-U5 Treino B não feito na quinta 24/12 volta na sexta 25/12; da sexta, se faltar de novo, vai para segunda', () => {
    const e = derivar(base, t('2026-12-28 12:00'));
    expect(missao(e, '2026-12-25', 'treino_b')).toMatchObject({ reposicaoDe: '2026-12-24' });
    expect(ids(e, '2026-12-26')).not.toContain('treino_b');
    expect(missao(e, '2026-12-28', 'treino_b')).toMatchObject({ reposicaoDe: '2026-12-24' });
  });

  it('V18-U6 migração idempotente: ids fixos, ordenados depois da v1.7', () => {
    const migr = eventosMigracao();
    const v18 = migr.filter((x) => x.id.includes('V18'));
    expect(v18).toHaveLength(6);
    expect(new Set(v18.map((x) => x.id)).size).toBe(6);
    const v17 = migr.filter((x) => x.id.includes('V17'));
    for (const a of v18) for (const b of v17) expect(a.id > b.id).toBe(true);
    expect(eventosMigracao().map((x) => x.id)).toEqual(migr.map((x) => x.id));
    for (const x of v18) expect(x.id).toHaveLength(26);
  });
});

describe('v1.8: dispensa médica', () => {
  it('V18-D1 16/12 e 17/12 já vêm dispensados: físicas dispensadas, sem falha por elas', () => {
    expect(DISPENSAS_INICIAIS).toEqual(['2026-12-16', '2026-12-17']);
    const e = derivar([...base, ...cumprirEstudo('2026-12-16'), ...cumprirEstudo('2026-12-17')], t('2026-12-18 12:00'));
    for (const dia of DISPENSAS_INICIAIS) {
      const d = e.dias.get(dia)!;
      expect(d.dispensa).not.toBeNull();
      for (const m of d.missoes.filter((x) => MISSOES_FISICAS.has(x.id))) {
        expect(m.status).toBe('dispensada');
        expect(m.dispensaMedica).toBe(true);
        expect(m.xp).toBe(0);
      }
      expect(d.falhas).toEqual([]);
      expect(d.status).toBe('cumprido');
    }
  });

  it('V18-D2 sem estudo, o dia dispensado continua falho, mas só pelas missões não físicas', () => {
    const e = derivar(base, t('2026-12-17 12:00'));
    const d = e.dias.get('2026-12-16')!;
    expect(d.status).toBe('falhou');
    for (const f of d.falhas) expect(MISSOES_FISICAS.has(f)).toBe(false);
    expect(d.programadas).toBe(d.missoes.filter((m) => !MISSOES_FISICAS.has(m.id)).length);
  });

  it('V18-D3 o que ficou dispensado não vira reposição: sexta 18/12 sem A nem B de 16 e 17', () => {
    const e = derivar(base, t('2026-12-18 12:00'));
    expect(e.dias.get('2026-12-18')!.missoes.filter((m) => m.reposicaoDe)).toEqual([]);
    expect(ids(e, '2026-12-18')).not.toContain('treino_b');
  });

  it('V18-D4 física cumprida num dia dispensado segue cumprida e com XP', () => {
    const evs = [...base, dispensar('2026-12-21'), lancar('2026-12-21', 'forca', 60)];
    const e = derivar(evs, t('2026-12-21 12:00'));
    expect(missao(e, '2026-12-21', 'forca')).toMatchObject({ status: 'cumprida', cumprida: true });
    expect(missao(e, '2026-12-21', 'forca')!.dispensaMedica).toBeUndefined();
    expect(missao(e, '2026-12-21', 'forca')!.xp).toBeGreaterThan(0);
    expect(missao(e, '2026-12-21', 'cardio')).toMatchObject({ status: 'dispensada', dispensaMedica: true });
  });

  it('V18-D5 desfazer no mesmo dia devolve as físicas', () => {
    const d = dispensar('2026-12-21');
    const des = ev('desfeito', t('2026-12-21 09:05'), { alvoId: d.id });
    const e = derivar([...base, d, des], t('2026-12-21 12:00'));
    expect(e.dias.get('2026-12-21')!.dispensa).toBeNull();
    expect(missao(e, '2026-12-21', 'forca')!.status).toBe('afazer');
  });

  it('V18-D6 dispensa num dia sem física não muda nada além do registro', () => {
    const evs = [...base, ...cumprirEstudo('2026-12-19'), dispensar('2026-12-19')];
    const e = derivar(evs, t('2026-12-20 12:00'));
    expect(e.dias.get('2026-12-19')!.status).toBe('cumprido');
    expect(e.dias.get('2026-12-19')!.missoes.every((m) => !m.dispensaMedica)).toBe(true);
  });

  it('V18-D7 sequência: dias dispensados com estudo cumprido contam', () => {
    const evs = [...base, ...cumprirEstudo('2026-12-16'), ...cumprirEstudo('2026-12-17')];
    const e = derivar(evs, t('2026-12-18 12:00'));
    expect(e.dias.get('2026-12-17')!.sequenciaAntes).toBe(1);
    expect(e.sequencia.atual).toBe(2);
  });
});

describe('v1.8: penalidades', () => {
  const dias = Array.from({ length: 77 }, (_, i) => somaDias(V18_DESDE, i));

  it('V18-P1 de 18/12 em diante, nunca cardio; calistenia só de segunda a sexta', () => {
    for (const d of dias) {
      const tipos = penalidadesPossiveis(d, null).map((p) => p.tipo);
      expect(tipos).not.toContain('cardio');
      expect(tipos.includes('calistenia')).toBe(diaSemana(d) <= 5);
      for (const x of ['direito', 'ingles', 'leitura']) expect(tipos).toContain(x);
    }
  });

  it('V18-P2 sorteio determinístico, sem repetir a véspera, e fim de semana só com estudo', () => {
    for (const d of dias) {
      for (const anterior of [null, ...PENALIDADES.map((p) => p.tipo)]) {
        const a = sortearPenalidade(d, anterior);
        expect(sortearPenalidade(d, anterior)).toBe(a);
        expect(a.tipo).not.toBe(anterior);
        expect(a.tipo).not.toBe('cardio');
        if (diaSemana(d) >= 6) expect(['direito', 'ingles', 'leitura']).toContain(a.tipo);
      }
    }
  });

  it('V18-P3 com todos os dias falhos, nada físico cai em sábado e domingo', () => {
    const e = derivar(base, t('2027-01-31 12:00'));
    for (const d of dias.filter((x) => x <= '2027-01-31')) {
      const p = e.dias.get(d)!.penalidade!;
      expect(p).not.toBeNull();
      expect(p.tipo).not.toBe('cardio');
      if (diaSemana(d) >= 6) expect(p.tipo).not.toBe('calistenia');
    }
  });

  it('V18-P4 penalidade física num dia com dispensa médica vira estudo, sem repetir a véspera', () => {
    // acha um dia de semana em que o sorteio dá calistenia, com a véspera falha
    const e0 = derivar(base, t('2027-01-31 12:00'));
    const alvo = dias.find((d) => d <= '2027-01-31' && e0.dias.get(d)!.penalidade!.tipo === 'calistenia')!;
    expect(alvo).toBeTruthy();
    const e = derivar([...base, dispensar(alvo)], t(`${alvo} 12:00`));
    const p = e.dias.get(alvo)!.penalidade!;
    const anterior = e.dias.get(somaDias(alvo, -1))!.penalidade?.tipo ?? null;
    expect(['direito', 'ingles', 'leitura']).toContain(p.tipo);
    expect(p.tipo).not.toBe(anterior);
    expect(p.trocadaPorDispensa).toBe(true);
    expect(p.metaMin).toBe(30);
    expect(penalidadeDeEstudo(alvo, anterior).tipo).toBe(p.tipo);
  });

  it('V18-P5 17/12 dispensado: a penalidade herdada de 16/12 não é física', () => {
    const e = derivar(base, t('2026-12-17 12:00'));
    const p = e.dias.get('2026-12-17')!.penalidade!;
    expect(p).not.toBeNull();
    expect(['cardio', 'calistenia']).not.toContain(p.tipo);
  });
});
