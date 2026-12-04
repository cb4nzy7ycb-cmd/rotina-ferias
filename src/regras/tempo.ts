// Tempo do programa: fuso fixo (America/Cuiaba), dia lógico que vira às 03:00.
// Tudo calculado com Intl, nunca com o fuso do aparelho.
import type { DiaLogico, DiaSemana, Epoch, Hora } from '../dados/tipos';

const MIN = 60_000;
const DIA_MS = 86_400_000;

const fmtCache = new Map<string, Intl.DateTimeFormat>();
function fmt(tz: string) {
  let f = fmtCache.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-CA', {
      timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
    });
    fmtCache.set(tz, f);
  }
  return f;
}

/** Partes da hora de parede no fuso. */
export function partes(em: Epoch, tz: string) {
  const o: Record<string, number> = {};
  for (const p of fmt(tz).formatToParts(new Date(em))) if (p.type !== 'literal') o[p.type] = Number(p.value);
  return { y: o.year, m: o.month, d: o.day, h: o.hour === 24 ? 0 : o.hour, min: o.minute, s: o.second };
}

/** Deslocamento do fuso em ms (hora de parede - UTC) no instante dado. */
function offset(em: Epoch, tz: string) {
  const p = partes(em, tz);
  return Date.UTC(p.y, p.m - 1, p.d, p.h, p.min, p.s) - Math.floor(em / 1000) * 1000;
}

/** Instante da hora de parede (y-m-d h:min) no fuso. */
export function paredeParaEpoch(y: number, m: number, d: number, h: number, min: number, tz: string): Epoch {
  const guess = Date.UTC(y, m - 1, d, h, min);
  let t = guess - offset(guess, tz);
  t = guess - offset(t, tz); // segunda passada cobre mudança de horário de verão
  return t;
}

export const horaParaMin = (h: Hora) => { const [a, b] = h.split(':').map(Number); return a * 60 + b; };
export const minParaHora = (m: number) => {
  const x = ((Math.round(m) % 1440) + 1440) % 1440;
  return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`;
};

const iso = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const parse = (dia: DiaLogico) => { const [y, m, d] = dia.split('-').map(Number); return { y, m, d }; };

/** Data civil (AAAA-MM-DD) do instante no fuso. */
export function dataCivil(em: Epoch, tz: string): DiaLogico {
  const p = partes(em, tz);
  return iso(p.y, p.m, p.d);
}

/** Dia lógico do instante: a data local de (instante - virada). */
export function diaLogico(em: Epoch, tz: string, virada: Hora): DiaLogico {
  const p = partes(em, tz);
  const minutoDoDia = p.h * 60 + p.min;
  const base = Date.UTC(p.y, p.m - 1, p.d);
  const t = minutoDoDia < horaParaMin(virada) ? base - DIA_MS : base;
  const dt = new Date(t);
  return iso(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

/** Instante em que o dia lógico começa (dia às 'virada', hora local). */
export function inicioDoDia(dia: DiaLogico, tz: string, virada: Hora): Epoch {
  const { y, m, d } = parse(dia);
  const v = horaParaMin(virada);
  return paredeParaEpoch(y, m, d, Math.floor(v / 60), v % 60, tz);
}

/** Meia-noite local da data do dia lógico. Base para pontuar check-ins (00:20 do dia seguinte = 1460). */
export function meiaNoiteDoDia(dia: DiaLogico, tz: string): Epoch {
  const { y, m, d } = parse(dia);
  return paredeParaEpoch(y, m, d, 0, 0, tz);
}

/** Minutos desde a meia-noite local da data do dia lógico. Pode passar de 1440. */
export function minutoNoDia(em: Epoch, dia: DiaLogico, tz: string) {
  return (em - meiaNoiteDoDia(dia, tz)) / MIN;
}

export function somaDias(dia: DiaLogico, n: number): DiaLogico {
  const { y, m, d } = parse(dia);
  const dt = new Date(Date.UTC(y, m - 1, d) + n * DIA_MS);
  return iso(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

export function difDias(de: DiaLogico, ate: DiaLogico) {
  const a = parse(de), b = parse(ate);
  return Math.round((Date.UTC(b.y, b.m - 1, b.d) - Date.UTC(a.y, a.m - 1, a.d)) / DIA_MS);
}

export function diaSemana(dia: DiaLogico): DiaSemana {
  const { y, m, d } = parse(dia);
  const w = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return (w === 0 ? 7 : w) as DiaSemana;
}

/** Segunda-feira da semana do dia. */
export const segundaDaSemana = (dia: DiaLogico) => somaDias(dia, 1 - diaSemana(dia));

export function intervaloDias(de: DiaLogico, ate: DiaLogico): DiaLogico[] {
  const out: DiaLogico[] = [];
  for (let d = de; d <= ate; d = somaDias(d, 1)) out.push(d);
  return out;
}

export function horaLocal(em: Epoch, tz: string): Hora {
  const p = partes(em, tz);
  return `${String(p.h).padStart(2, '0')}:${String(p.min).padStart(2, '0')}`;
}

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const SEMANA = ['', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];
const SEMANA_LONGA = ['', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo'];

export const nomeDiaSemana = (dia: DiaLogico, longo = false) => (longo ? SEMANA_LONGA : SEMANA)[diaSemana(dia)];
/** "seg, 07 dez" */
export function dataCurta(dia: DiaLogico) {
  const { m, d } = parse(dia);
  return `${nomeDiaSemana(dia)}, ${String(d).padStart(2, '0')} ${MESES[m - 1]}`;
}
/** "07/12" */
export const dataNumerica = (dia: DiaLogico) => { const { m, d } = parse(dia); return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`; };
export const numDia = (dia: DiaLogico) => parse(dia).d;

/** "1 h 25", "45 min", "3 h" */
export function fmtMin(m: number) {
  const t = Math.max(0, Math.round(m));
  const h = Math.floor(t / 60), mm = t % 60;
  return h ? `${h} h${mm ? ` ${String(mm).padStart(2, '0')}` : ''}` : `${mm} min`;
}

/** "1:05:09" ou "05:09" */
export function fmtCronometro(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60;
  const p2 = (n: number) => String(n).padStart(2, '0');
  return h ? `${h}:${p2(m)}:${p2(ss)}` : `${p2(m)}:${p2(ss)}`;
}
