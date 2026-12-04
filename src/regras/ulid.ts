// ULID monotônico: 48 bits de tempo + 80 bits aleatórios, em Crockford base32.
// Ordena pelo tempo e evita duplicatas na fusão com o GitHub.
const ALFA = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

let ultimoT = -1;
let ultimoRand: number[] = [];

function aleatorio(): number[] {
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => x % 32);
}

export function ulid(t: number = Date.now()): string {
  let rand: number[];
  if (t <= ultimoT) {
    // mesmo milissegundo (ou relógio para trás): incrementa o anterior para manter a ordem
    t = ultimoT;
    rand = ultimoRand.slice();
    for (let i = rand.length - 1; i >= 0; i--) {
      if (rand[i] < 31) { rand[i]++; break; }
      rand[i] = 0;
    }
  } else {
    rand = aleatorio();
  }
  ultimoT = t;
  ultimoRand = rand;
  let tempo = '';
  let x = t;
  for (let i = 0; i < 10; i++) { tempo = ALFA[x % 32] + tempo; x = Math.floor(x / 32); }
  return tempo + rand.map((r) => ALFA[r]).join('');
}
