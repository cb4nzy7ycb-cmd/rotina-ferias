// Dados de demonstração para capturas e testes (só com ?demo=<cenário>, num banco separado).
// Determinístico: o mesmo cenário gera sempre os mesmos eventos.
import type { Alvo, Evento } from './tipos';
import { eventosSeed, SEED_PROGRAMA } from './seed';
import type { Cenario } from './relogio';
import { diaLogico, diaSemana, inicioDoDia, paredeParaEpoch, somaDias } from '../regras/tempo';

const TZ = SEED_PROGRAMA.tz;

function rng(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; };
}

let contador = 0;
/** ULID determinístico: tempo real do evento + contador, para a ordem bater com o tempo. */
function idDemo(em: number) {
  const ALFA = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  let x = em, tempo = '';
  for (let i = 0; i < 10; i++) { tempo = ALFA[x % 32] + tempo; x = Math.floor(x / 32); }
  let c = ++contador, resto = '';
  for (let i = 0; i < 16; i++) { resto = ALFA[c % 32] + resto; c = Math.floor(c / 32); }
  return tempo + resto;
}

function ev(tipo: Evento['tipo'], em: number, p: unknown, extra: Partial<Evento> = {}): Evento {
  return { id: idDemo(em), tipo, em, dia: diaLogico(em, TZ, SEED_PROGRAMA.virada), v: 1, origem: 'app', p, ...extra } as Evento;
}

const local = (dia: string, hm: string) => {
  const [y, m, d] = dia.split('-').map(Number);
  const [h, mi] = hm.split(':').map(Number);
  return paredeParaEpoch(y, m, d, h, mi, TZ);
};

function bloco(out: Evento[], alvo: Alvo, inicio: number, min: number, extra: Record<string, unknown> = {}) {
  const a = ev('cronometro_iniciado', inicio, { alvo, sessao: idDemo(inicio), ...extra });
  out.push(a, ev('cronometro_parado', inicio + min * 60_000, { inicioId: a.id, motivo: 'fim' }));
}

const M = (missao: string): Alvo => ({ missao });
const AVULSAS: Alvo[] = [
  { avulsa: { titulo: 'Relatório do PIBIC', categoria: 'pibic', atributo: 'inteligencia' } },
  { avulsa: { titulo: 'Reunião da Legal Tech', categoria: 'legal_tech', atributo: 'disciplina' } },
  { avulsa: { titulo: 'Leitura para TGP', categoria: 'faculdade', atributo: 'inteligencia' } },
];

/** Um dia de rotina com variação. `falhar` deixa o Direito pela metade e acorda tarde. */
function diaDemo(out: Evento[], dia: string, r: () => number, opts: { falhar?: boolean; extraLeitura?: boolean; casa?: boolean }) {
  const dom = diaSemana(dia) === 7;
  const acordar = opts.falhar ? local(dia, '07:25') : local(dia, `05:${String(30 + Math.floor(r() * 29)).padStart(2, '0')}`);
  if (!opts.falhar) out.push(ev('checkin', acordar, { missao: 'despertar', desafio: { tipo: 'soma', acertou: true } }));
  bloco(out, M('ingles'), local(dia, '06:15'), 90);
  bloco(out, M('ingles'), local(dia, '08:00'), 90 + Math.floor(r() * 20));
  bloco(out, M('direito'), local(dia, '10:00'), opts.falhar ? 70 : 100);
  if (!opts.falhar) bloco(out, M('direito'), local(dia, '13:30'), 80 + Math.floor(r() * 25));
  if (!dom) {
    bloco(out, M('forca'), local(dia, '16:00'), 60 + Math.floor(r() * 25), { variante: opts.casa ? 'casa' : 'academia' });
    out.push(ev('treino_registrado', local(dia, '17:20'), { variante: opts.casa ? 'casa' : 'academia', grupos: opts.casa ? [] : [(['empurrar', 'puxar', 'pernas'] as const)[Math.floor(r() * 3)]] }));
    bloco(out, M('cardio'), local(dia, '17:30'), 30 + Math.floor(r() * 10));
  }
  bloco(out, M('leitura'), local(dia, '20:00'), opts.extraLeitura ? 170 : 120);
  if (r() < 0.5) out.push(ev('tempo_manual', local(dia, '19:00'), { alvo: AVULSAS[Math.floor(r() * 3)], minutos: 30 + Math.floor(r() * 4) * 15 }, { origem: 'manual' }));
  const deitar = local(dia, `22:${String(30 + Math.floor(r() * 29)).padStart(2, '0')}`);
  out.push(ev('checkin', deitar, { missao: 'recolher', desafio: { tipo: 'soma', acertou: true } }));
}

export function gerarDemo(cenario: Cenario, agora: number): Evento[] {
  contador = 0;
  const out: Evento[] = [...eventosSeed()];
  const r = rng(7);
  const hoje = diaLogico(agora, TZ, SEED_PROGRAMA.virada);
  if (cenario === 'antes' || cenario === 'inicio') return out;

  for (let d = SEED_PROGRAMA.inicio; d < hoje; d = somaDias(d, 1)) {
    const n = Math.round((inicioDoDia(d, TZ, '03:00') - inicioDoDia(SEED_PROGRAMA.inicio, TZ, '03:00')) / 86_400_000) + 1;
    if (n === 7) { out.push(ev('passe_usado', local(d, '09:00'), {})); bloco(out, M('leitura'), local(d, '15:00'), 60); continue; }
    if (n === 9) { out.push(ev('recesso_definido', local(d, '08:00'), { recessoId: idDemo(local(d, '08:00')), inicio: d, fim: null })); }
    diaDemo(out, d, r, { falhar: n === 5, extraLeitura: n === 8, casa: n >= 9 });
    if (n === 6) bloco(out, M('penalidade'), local(d, '18:10'), 30);
    if (n === 10) {
      // leu menos e usou o banco do dia 8
      const ult = out.filter((e) => e.tipo === 'cronometro_iniciado' && e.dia === d && 'missao' in e.p.alvo && e.p.alvo.missao === 'leitura').pop()!;
      const par = out.find((e) => e.tipo === 'cronometro_parado' && e.p.inicioId === ult.id)!;
      par.em = ult.em + 75 * 60_000;
      out.push(ev('banco_usado', local(d, '21:40'), { missao: 'leitura', minutos: 45 }));
    }
  }

  if (cenario === 'penalidade') {
    // dia 6 de manhã, antes de cumprir a penalidade
    return out.filter((e) => e.dia < hoje).concat(ev('checkin', local(hoje, '05:52'), { missao: 'despertar', desafio: { tipo: 'soma', acertou: true } }));
  }

  // cenário 'meio': hoje à noite, Direito em andamento
  const t = (hm: string) => local(hoje, hm);
  out.push(ev('checkin', t('05:41'), { missao: 'despertar', desafio: { tipo: 'soma', acertou: true } }));
  bloco(out, M('ingles'), t('06:10'), 95);
  out.push(ev('tempo_manual', t('09:00'), { alvo: M('ingles'), minutos: 90, nota: 'Duolingo no ônibus' }, { origem: 'manual' }));
  bloco(out, M('forca'), t('10:00'), 72, { variante: 'casa' });
  out.push(ev('treino_registrado', t('11:15'), { variante: 'casa', grupos: [] }));
  bloco(out, M('cardio'), t('11:20'), 30);
  bloco(out, M('direito'), t('14:00'), 85);
  bloco(out, M('leitura'), t('16:30'), 40);
  out.push(ev('tempo_manual', t('17:30'), { alvo: AVULSAS[0], minutos: 45 }, { origem: 'manual' }));
  out.push(ev('cronometro_iniciado', agora - 25 * 60_000, { alvo: M('direito'), sessao: idDemo(agora) }));
  return out;
}
