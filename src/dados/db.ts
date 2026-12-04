// Banco local (IndexedDB via Dexie 4). Esquema da etapa architect (replica/schema.ts).
import Dexie, { type Table } from 'dexie';
import type { ArquivoSync, Evento, Kv, Ulid } from './tipos';
import { nomeDoBanco } from './relogio';

export class BancoRotina extends Dexie {
  eventos!: Table<Evento, Ulid>;
  kv!: Table<Kv, string>;
  sync!: Table<ArquivoSync, string>;

  constructor(nome: string) {
    super(nome);
    this.version(1).stores({
      eventos: 'id, dia, tipo, em, [dia+tipo]',
      kv: 'k',
      sync: 'path, sujo',
    });
    // v1.1: só suba para version(2) se precisar de índice novo; eventos novos não exigem migração.
  }
}

export const db = new BancoRotina(nomeDoBanco);

export async function lerKv<T>(k: string, padrao: T): Promise<T> {
  const r = await db.kv.get(k);
  return r ? (r.v as T) : padrao;
}
export const gravarKv = (k: string, v: unknown) => db.kv.put({ k, v });
