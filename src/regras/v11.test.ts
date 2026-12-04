// Testes da v1.1: treino em casa, nível de calistenia, bônus, pontos de atributo, títulos, palavra do dia.
import { describe, expect, it } from 'vitest';
import { derivar, PONTOS_POR_NIVEL } from './derivar';
import { CALISTENIA, nivelCalistenia, treinoCasa } from './treinoCasa';
import { BONUS, bonusDoDia } from './bonus';
import { PALAVRAS, palavraDoDia } from './palavras';
import { titulos } from './titulos';
import { diaLogico, paredeParaEpoch, somaDias } from './tempo';
import { eventosSeed } from '../dados/seed';
import type { Alvo, DiaSemana, Evento } from '../dados/tipos';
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
  return { id: ulid(em + seq), tipo, em, dia: diaLogico(em, TZ, '03:00'), v: 1, origem: 'app', p } as Evento;
}
const M = (missao: string): Alvo => ({ missao });
function bloco(alvo: Alvo, ini: string, min: number, extra: Record<string, unknown> = {}): Evento[] {
  const a = ev('cronometro_iniciado', t(ini), { alvo, sessao: 'S', ...extra });
  return [a, ev('cronometro_parado', t(ini) + min * 60_000, { inicioId: a.id, motivo: 'fim' })];
}
function diaPerfeito(dia: string, opts: { casa?: boolean; leitura?: number; domingo?: boolean } = {}): Evento[] {
  const out: Evento[] = [
    ev('checkin', t(`${dia} 05:55`), { missao: 'despertar', desafio: { tipo: 'palavra', acertou: true } }),
    ...bloco(M('ingles'), `${dia} 06:30`, 180),
    ...bloco(M('direito'), `${dia} 09:40`, 180),
    ...bloco(M('leitura'), `${dia} 13:00`, opts.leitura ?? 120),
  ];
  if (!opts.domingo) out.push(...bloco(M('forca'), `${dia} 16:30`, 60, { variante: opts.casa ? 'casa' : 'academia' }), ...bloco(M('cardio'), `${dia} 17:40`, 30));
  out.push(ev('checkin', t(`${dia} 22:50`), { missao: 'recolher', desafio: { tipo: 'soma', acertou: true } }));
  return out;
}
const SEG_A_SAB: DiaSemana[] = [1, 2, 3, 4, 5, 6];

describe('treino em casa', () => {
  it('todo dia de treino soma 60 min em qualquer nível', () => {
    for (let n = 1; n <= CALISTENIA.nivelMax; n++) for (const d of SEG_A_SAB) {
      const p = treinoCasa(d, n)!;
      expect(p.minutos, `dia ${d}, nível ${n}`).toBe(60);
      expect(p.blocos.every((b) => b.exercicios.length > 0)).toBe(true);
      expect(p.blocos.flatMap((b) => b.exercicios).every((x) => x.nome && x.reps && x.series >= 1)).toBe(true);
    }
  });
  it('domingo não tem treino', () => expect(treinoCasa(7, 5)).toBeNull());
  it('nível 1 é de iniciante: flexão tradicional, 3 × 10', () => {
    const f = treinoCasa(1, 1)!.blocos.find((b) => b.titulo === 'Força')!.exercicios[0];
    expect(f).toMatchObject({ nome: 'Flexão tradicional', series: 3, reps: '10' });
  });
  it('dentro do degrau sobem as repetições; no degrau seguinte, a variação muda', () => {
    const r = (n: number) => treinoCasa(1, n)!.blocos.find((b) => b.titulo === 'Força')!.exercicios[0];
    expect(r(2).reps).toBe('12');
    expect(r(3).reps).toBe('14');
    expect(r(4).nome).toBe('Flexão com pausa de 2 s embaixo');
    expect(r(4).series).toBe(3);
    expect(r(7).series).toBe(4);
    expect(r(12).nome).toBe('Flexão arqueiro');
  });
  it('nível fora da faixa é limitado de 1 a 12', () => {
    expect(treinoCasa(2, 0)!.nivel).toBe(1);
    expect(treinoCasa(2, 99)!.nivel).toBe(12);
  });
  it('nivelCalistenia: 6 pontos por nível, teto 12, nunca abaixo de 1', () => {
    expect(nivelCalistenia(0)).toEqual({ nivel: 1, faltam: 6 });
    expect(nivelCalistenia(-5)).toEqual({ nivel: 1, faltam: 6 });
    expect(nivelCalistenia(6)).toEqual({ nivel: 2, faltam: 6 });
    expect(nivelCalistenia(11)).toEqual({ nivel: 2, faltam: 1 });
    expect(nivelCalistenia(1000)).toEqual({ nivel: 12, faltam: 0 });
  });
});

describe('nível de calistenia no motor', () => {
  it('academia conta 1 ponto por treino cumprido; o dia corrente só conta depois de fechado', () => {
    const evs = [...eventosSeed()];
    for (let i = 0; i < 6; i++) evs.push(...diaPerfeito(somaDias('2026-12-07', i)));
    const e = derivar(evs, t('2026-12-13 12:00'));
    expect(e.calistenia).toMatchObject({ pontos: 6, nivel: 2, sessoesAcademia: 6, sessoesCasa: 0 });
    expect(e.dias.get('2026-12-12')!.nivelCalistenia).toBe(1);
    expect(e.dias.get('2026-12-13')!.nivelCalistenia).toBe(2);
  });
  it('em casa: fácil +1, pesado −2, e sensação sem treino cumprido não conta', () => {
    const evs = [...eventosSeed(), ev('recesso_definido', t('2026-12-07 04:00'), { recessoId: 'R', inicio: '2026-12-07', fim: null })];
    evs.push(...diaPerfeito('2026-12-07', { casa: true }), ev('treino_registrado', t('2026-12-07 17:35'), { variante: 'casa', grupos: [], sensacao: 'facil' }));
    evs.push(...diaPerfeito('2026-12-08', { casa: true }), ev('treino_registrado', t('2026-12-08 17:35'), { variante: 'casa', grupos: [], sensacao: 'facil' }));
    evs.push(...diaPerfeito('2026-12-09', { casa: true }), ev('treino_registrado', t('2026-12-09 17:35'), { variante: 'casa', grupos: [], sensacao: 'pesado' }));
    // dia 4 sem treino de força, mas com sensação registrada: não conta
    evs.push(ev('treino_registrado', t('2026-12-10 17:35'), { variante: 'casa', grupos: [], sensacao: 'facil' }));
    const e = derivar(evs, t('2026-12-11 12:00'));
    expect(e.calistenia.pontos).toBe(2 + 2 - 1);
    expect(e.calistenia.sessoesCasa).toBe(3);
    expect(e.dias.get('2026-12-09')!.sensacao).toBe('pesado');
  });
  it('a sensação vale a última registrada no dia', () => {
    const evs = [...eventosSeed(), ev('recesso_definido', t('2026-12-07 04:00'), { recessoId: 'R', inicio: '2026-12-07', fim: null })];
    evs.push(...diaPerfeito('2026-12-07', { casa: true }));
    evs.push(ev('treino_registrado', t('2026-12-07 17:35'), { variante: 'casa', grupos: [], sensacao: 'pesado' }));
    evs.push(ev('treino_registrado', t('2026-12-07 17:40'), { variante: 'casa', grupos: [], sensacao: 'facil' }));
    expect(derivar(evs, t('2026-12-08 12:00')).calistenia.pontos).toBe(2);
  });
});

describe('missões bônus', () => {
  it('três por dia, sem repetir no mesmo dia, rodízio por todas', () => {
    const vistas = new Set<string>();
    for (let n = 1; n <= 91; n++) {
      const b = bonusDoDia(n);
      expect(new Set(b.map((x) => x.id)).size).toBe(3);
      b.forEach((x) => vistas.add(x.id));
    }
    expect(vistas.size).toBe(BONUS.length);
  });
  it('de minutos se cumpre sozinha; manual com evento; XP entra no dia e no atributo; não muda o status', () => {
    const dia = '2026-12-07'; // dia 1: ingles30, abdominais100, resumo
    expect(bonusDoDia(1).map((b) => b.id)).toEqual(['ingles30', 'abdominais100', 'resumo']);
    const evs = [...eventosSeed(), ...diaPerfeito(dia), ...bloco(M('ingles'), `${dia} 20:00`, 30), ev('bonus_concluido', t(`${dia} 21:00`), { bonus: 'resumo' })];
    const semBonus = derivar([...eventosSeed(), ...diaPerfeito(dia), ...bloco(M('ingles'), `${dia} 20:00`, 30)], t('2026-12-08 12:00'));
    const e = derivar(evs, t('2026-12-08 12:00'));
    const d = e.dias.get(dia)!;
    expect(d.bonus.map((b) => [b.def.id, b.cumprida])).toEqual([['ingles30', true], ['abdominais100', false], ['resumo', true]]);
    expect(d.xpExtras).toBe(50);
    expect(d.xp - semBonus.dias.get(dia)!.xp).toBe(25);
    expect(d.status).toBe('cumprido');
    expect(e.contagem.bonus).toBe(2);
  });
  it('bônus desfeita não conta', () => {
    const dia = '2026-12-07';
    const b = ev('bonus_concluido', t(`${dia} 21:00`), { bonus: 'resumo' });
    const evs = [...eventosSeed(), ...diaPerfeito(dia), b, ev('desfeito', t(`${dia} 21:05`), { alvoId: b.id })];
    expect(derivar(evs, t(`${dia} 22:00`)).dias.get(dia)!.bonus.find((x) => x.def.id === 'resumo')!.cumprida).toBe(false);
  });
});

describe('pontos de atributo', () => {
  it(`${PONTOS_POR_NIVEL} por nível acima do 1; o excedente é ignorado; somam ao atributo`, () => {
    const evs = [...eventosSeed()];
    for (let i = 0; i < 3; i++) evs.push(...diaPerfeito(somaDias('2026-12-07', i)));
    const base = derivar(evs, t('2026-12-10 12:00'));
    const ganhos = (base.nivel - 1) * PONTOS_POR_NIVEL;
    expect(base.pontosAtributo).toMatchObject({ ganhos, livres: ganhos });
    evs.push(ev('pontos_distribuidos', t('2026-12-10 12:01'), { atributo: 'vigor', qtd: 2 }));
    evs.push(ev('pontos_distribuidos', t('2026-12-10 12:02'), { atributo: 'forca', qtd: ganhos })); // passa do limite: ignorado
    const e = derivar(evs, t('2026-12-10 12:05'));
    expect(e.pontosAtributo.distribuidos.vigor).toBe(2);
    expect(e.pontosAtributo.distribuidos.forca).toBe(0);
    expect(e.pontosAtributo.livres).toBe(ganhos - 2);
    expect(e.atributos.vigor).toBe(e.atributosBase.vigor + 2);
  });
});

describe('títulos', () => {
  it('Madrugador e Primeira Semana com 7 dias perfeitos; progresso parcial nos outros', () => {
    const evs = [...eventosSeed()];
    for (let i = 0; i < 7; i++) evs.push(...diaPerfeito(somaDias('2026-12-07', i), { domingo: i === 6 }));
    const lista = titulos(derivar(evs, t('2026-12-14 12:00')));
    const por = Object.fromEntries(lista.map((x) => [x.id, x]));
    expect(por.madrugador.conquistado).toBe(true);
    expect(por['sono-em-dia'].conquistado).toBe(true);
    expect(por['primeira-semana'].conquistado).toBe(true);
    expect(por['semana-perfeita'].conquistado).toBe(true);
    expect(por['cem-horas']).toMatchObject({ conquistado: false, atual: 21 });
    expect(por.redencao.conquistado).toBe(false);
    expect(por['rank-s'].conquistado).toBe(false);
  });
  it('um dia sem check-in quebra a série do Madrugador', () => {
    const evs = [...eventosSeed()];
    for (let i = 0; i < 7; i++) {
      const dia = somaDias('2026-12-07', i);
      evs.push(...diaPerfeito(dia, { domingo: i === 6 }).filter((x) => !(i === 3 && x.tipo === 'checkin' && x.p.missao === 'despertar')));
    }
    const m = titulos(derivar(evs, t('2026-12-14 12:00'))).find((x) => x.id === 'madrugador')!;
    expect(m.conquistado).toBe(false);
    expect(m.atual).toBe(3);
  });
});

describe('palavra do dia', () => {
  it('100 palavras, en e pt únicos', () => {
    expect(PALAVRAS.length).toBe(100);
    expect(new Set(PALAVRAS.map((p) => p.en)).size).toBe(100);
    expect(new Set(PALAVRAS.map((p) => p.pt)).size).toBe(100);
  });
  it('4 alternativas distintas, a certa entre elas, posição variando', () => {
    const pos = new Set<number>();
    for (let n = 1; n <= 120; n++) {
      const { palavra, opcoes } = palavraDoDia(n);
      expect(opcoes).toHaveLength(4);
      expect(new Set(opcoes).size).toBe(4);
      expect(opcoes).toContain(palavra.pt);
      pos.add(opcoes.indexOf(palavra.pt));
    }
    expect(pos.size).toBe(4);
  });
});

describe('regressão da auditoria da v1.1', () => {
  it('AUD-1 recomeçar: pontos distribuídos e título do programa antigo não valem no novo', () => {
    const evs = [...eventosSeed()];
    for (let i = 0; i < 7; i++) evs.push(...diaPerfeito(somaDias('2026-12-07', i), { domingo: i === 6 }));
    evs.push(ev('pontos_distribuidos', t('2026-12-13 20:00'), { atributo: 'forca', qtd: 6 }));
    evs.push(ev('titulo_equipado', t('2026-12-13 20:01'), { titulo: 'madrugador' }));
    const antes = derivar(evs, t('2026-12-13 21:00'));
    expect(antes.pontosAtributo.distribuidos.forca).toBe(6);
    // novo programa a partir de 15/12
    evs.push(ev('programa_criado', t('2026-12-14 10:00'), { ...antes.programa, inicio: '2026-12-15', fim: '2027-01-31', viradaDesde: '2026-12-15' }));
    evs.push(...diaPerfeito('2026-12-15'));
    const e = derivar(evs, t('2026-12-16 12:00'));
    expect(e.programa.inicio).toBe('2026-12-15');
    expect(e.pontosAtributo.distribuidos.forca).toBe(0);
    expect(e.pontosAtributo.livres).toBe(e.pontosAtributo.ganhos);
    expect(e.tituloEquipado).toBeNull();
  });
  it('AUD-1b trocar a virada (mesmo início) não descarta os pontos já dados', () => {
    const evs = [...eventosSeed()];
    for (let i = 0; i < 3; i++) evs.push(...diaPerfeito(somaDias('2026-12-07', i)));
    evs.push(ev('pontos_distribuidos', t('2026-12-09 20:00'), { atributo: 'vigor', qtd: 1 }));
    const base = derivar(evs, t('2026-12-09 21:00'));
    evs.push(ev('programa_criado', t('2026-12-09 21:30'), { ...base.programa, virada: '04:00', viradaDesde: '2026-12-10' }));
    expect(derivar(evs, t('2026-12-10 12:00')).pontosAtributo.distribuidos.vigor).toBe(1);
  });
  it('AUD-6 dado malformado não vira NaN nem quebra o treino', () => {
    const evs = [...eventosSeed(), ev('recesso_definido', t('2026-12-07 04:00'), { recessoId: 'R', inicio: '2026-12-07', fim: null })];
    for (let i = 0; i < 3; i++) evs.push(...diaPerfeito(somaDias('2026-12-07', i), { casa: true }));
    evs.push({ ...ev('treino_registrado', t('2026-12-07 17:35'), { variante: 'casa', grupos: [] }), p: { variante: 'casa', grupos: [], sensacao: 'estranha' } } as unknown as Evento);
    evs.push({ ...ev('pontos_distribuidos', t('2026-12-09 20:00'), { atributo: 'vigor', qtd: 1 }), p: { atributo: 'vigor' } } as unknown as Evento);
    const e = derivar(evs, t('2026-12-10 12:00'));
    expect(Number.isFinite(e.calistenia.pontos)).toBe(true);
    expect(e.calistenia.pontos).toBe(3);
    expect(Number.isFinite(e.pontosAtributo.livres)).toBe(true);
    expect(Number.isFinite(e.atributos.vigor)).toBe(true);
    expect(treinoCasa(4, e.calistenia.nivel)).not.toBeNull();
  });
});
