// Estado em memória: todos os eventos (menos de 4 mil em 91 dias) e o estado derivado.
// Cada comando acrescenta eventos aqui e no IndexedDB; o derivado é recalculado por inteiro.
import { useEffect, useState } from 'preact/hooks';
import { derivar, type Estado } from '../regras/derivar';
import type { Evento } from './tipos';
import { db } from './db';
import { agora } from './relogio';

let eventos: Evento[] = [];
let estado: Estado | null = null;
const ouvintes = new Set<() => void>();
let ticker: number | null = null;
let ritmo = 0;

export function recalcular() {
  estado = derivar(eventos, agora());
  ouvintes.forEach((f) => f());
  ajustarRitmo();
}

/** Com cronômetro aberto, recalcula a cada segundo; sem, a cada 30 s. */
function ajustarRitmo() {
  const novo = estado?.cronometro ? 1000 : 30_000;
  if (novo === ritmo && ticker != null) return;
  if (ticker != null) clearInterval(ticker);
  ritmo = novo;
  ticker = window.setInterval(recalcular, novo);
}

export async function carregarEventos() {
  eventos = await db.eventos.toArray();
  recalcular();
}

export function adicionarEventos(novos: Evento[]) {
  if (!novos.length) return;
  eventos = eventos.concat(novos);
  recalcular();
}

export const todosEventos = () => eventos;
export const estadoAtual = () => {
  if (!estado) throw new Error('Estado ainda não carregado');
  return estado;
};

export function useEstado(): Estado {
  const [, setV] = useState(0);
  useEffect(() => {
    const f = () => setV((v) => v + 1);
    ouvintes.add(f);
    return () => { ouvintes.delete(f); };
  }, []);
  return estadoAtual();
}

export function ouvir(f: () => void) { ouvintes.add(f); return () => { ouvintes.delete(f); }; }
