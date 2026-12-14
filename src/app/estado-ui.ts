// Estado da interface que não é dado do jogo: rota (hash, para o GitHub Pages), folha ou modal
// aberto e a fila de toasts. Lojinhas mínimas com ganchos, sem biblioteca.
import { useEffect, useState } from 'preact/hooks';
import type { Alvo, Atributo, CategoriaAvulsa, MissaoId } from '../dados/tipos';

function loja<T>(inicial: T) {
  let v = inicial;
  const ouv = new Set<() => void>();
  return {
    get: () => v,
    set: (n: T) => { v = n; ouv.forEach((f) => f()); },
    use(): T {
      const [, s] = useState(0);
      useEffect(() => { const f = () => s((x) => x + 1); ouv.add(f); return () => { ouv.delete(f); }; }, []);
      return v;
    },
  };
}

// ---------------------------------------------------------------------------
// Rotas: #/hoje, #/hoje/2026-12-10, #/insights, #/perfil, #/ajustes, #/regras, #/missao/nova, #/missao/<id>

export interface Rota { tela: 'hoje' | 'insights' | 'perfil' | 'ajustes' | 'regras' | 'missao' | 'titulos'; param?: string }

function lerRota(): Rota {
  const [, tela = 'hoje', param] = location.hash.replace(/^#/, '').split('/');
  const telas = ['hoje', 'insights', 'perfil', 'ajustes', 'regras', 'missao', 'titulos'];
  return { tela: (telas.includes(tela) ? tela : 'hoje') as Rota['tela'], param: param ? decodeURIComponent(param) : undefined };
}
const rota = loja<Rota>(typeof location !== 'undefined' ? lerRota() : { tela: 'hoje' });
if (typeof window !== 'undefined') window.addEventListener('hashchange', () => { rota.set(lerRota()); window.scrollTo(0, 0); });

export const useRota = rota.use;
export function ir(caminho: string) {
  const h = `#/${caminho}`;
  if (location.hash === h) return;
  location.hash = h;
}
export const voltar = (padrao = 'hoje') => (history.length > 1 ? history.back() : ir(padrao));

// ---------------------------------------------------------------------------
// Camada sobreposta: no máximo uma por vez (folha de opções, check-in, lançar tempo...)

export type Camada =
  | { tipo: 'opcoes'; missao: MissaoId; dia: string }
  | { tipo: 'penalidade'; dia: string }
  | { tipo: 'checkin'; missao: MissaoId }
  | { tipo: 'lancar'; alvo: Alvo; titulo: string }
  | { tipo: 'banco'; missao: MissaoId }
  | { tipo: 'historico'; missao: string; dia: string; titulo: string }
  | { tipo: 'treino' }
  | { tipo: 'ficha'; ficha: 'A' | 'B' | 'calistenia' }
  | { tipo: 'avulsa'; inicial?: { titulo: string; categoria: CategoriaAvulsa; atributo: Atributo } }
  | { tipo: 'confirmar'; titulo: string; texto: string; acao: string; perigo?: boolean; onSim: () => void | Promise<unknown> }
  | null;

const camada = loja<Camada>(null);
export const useCamada = camada.use;
export const abrir = (c: Camada) => camada.set(c);
export const fechar = () => camada.set(null);

// ---------------------------------------------------------------------------
// Toasts

export interface Aviso { id: number; texto: string; xp?: number; desfazerId?: string; erro?: boolean }
const avisos = loja<Aviso[]>([]);
let nAviso = 0;
export const useAvisos = avisos.use;

export function avisar(a: Omit<Aviso, 'id'>) {
  const id = ++nAviso;
  avisos.set([...avisos.get().slice(-1), { ...a, id }]);
  setTimeout(() => avisos.set(avisos.get().filter((x) => x.id !== id)), a.desfazerId ? 6000 : 4000);
}
export const tirarAviso = (id: number) => avisos.set(avisos.get().filter((x) => x.id !== id));
