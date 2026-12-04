// Relógio do app e modo de demonstração.
// No uso real, agora() é Date.now(). Com ?demo=<cenário>, o app abre um banco separado,
// gerado do zero, e o relógio parte de um instante fixo e anda em tempo real (para capturas e testes).
import { paredeParaEpoch } from '../regras/tempo';

export type Cenario = 'meio' | 'inicio' | 'antes' | 'penalidade';

const CENARIOS: Record<Cenario, string> = {
  meio: '2026-12-18T19:40',      // dia 12, noite, cronômetro de Direito aberto
  inicio: '2026-12-07T05:20',    // dia 1, antes de acordar
  antes: '2026-12-05T21:00',     // sábado antes do programa
  penalidade: '2026-12-12T07:10', // dia 6, com Missão de Penalidade do dia 5
};

const params = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
const demoParam = params.get('demo');

export const MODO = {
  demo: demoParam != null ? ((demoParam in CENARIOS ? demoParam : 'meio') as Cenario) : null,
};

function parseLocal(s: string) {
  const [d, h = '12:00'] = s.split('T');
  const [y, m, dd] = d.split('-').map(Number);
  const [hh, mm] = h.split(':').map(Number);
  return paredeParaEpoch(y, m, dd, hh, mm, 'America/Cuiaba');
}

const carregadoEm = Date.now();
const inicioFalso = MODO.demo ? parseLocal(params.get('agora') ?? CENARIOS[MODO.demo]) : null;

export function agora(): number {
  return inicioFalso == null ? Date.now() : inicioFalso + (Date.now() - carregadoEm);
}

export const nomeDoBanco = MODO.demo ? `rotina-ferias-demo-${MODO.demo}` : 'rotina-ferias';
