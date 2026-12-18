// Executa um comando e avisa o resultado: XP ganho ou perdido, Desfazer quando cabe, erro legível.
import { avisar } from './estado-ui';
import { estadoAtual } from '../dados/store';
import { ErroDeRegra } from '../dados/comandos';
import type { Evento } from '../dados/tipos';

const DESFAZIVEIS = new Set<Evento['tipo']>(['checkin', 'tempo_manual', 'repeticoes_registradas', 'banco_usado', 'passe_usado', 'treino_registrado', 'dispensa_medica']);

export async function executar(fn: () => Promise<Evento[] | unknown>, texto?: string | ((evs: Evento[]) => string)): Promise<boolean> {
  const antes = estadoAtual().xpTotal;
  try {
    const r = await fn();
    const evs = Array.isArray(r) ? (r as Evento[]) : [];
    const xp = Math.round(estadoAtual().xpTotal - antes);
    const msg = typeof texto === 'function' ? texto(evs) : texto;
    const desfazivel = evs.length === 1 && DESFAZIVEIS.has(evs[0].tipo) ? evs[0].id : undefined;
    if (msg) avisar({ texto: msg, xp: xp !== 0 ? xp : undefined, desfazerId: desfazivel });
    return true;
  } catch (e) {
    const m = e instanceof ErroDeRegra ? e.message : 'Não deu certo. Tente de novo.';
    if (!(e instanceof ErroDeRegra)) console.warn(e);
    avisar({ texto: m, erro: true });
    return false;
  }
}
