import { describe, expect, it } from 'vitest';
import { gerarDemo } from './demo';
import { derivar } from '../regras/derivar';
import { paredeParaEpoch } from '../regras/tempo';

describe('dados de demonstração', () => {
  it('cenário meio: dia 12 com histórico variado e cronômetro aberto', () => {
    const agora = paredeParaEpoch(2026, 12, 18, 19, 40, 'America/Cuiaba');
    const e = derivar(gerarDemo('meio', agora), agora);
    expect(e.diaDoPrograma).toBe(12);
    expect(e.dias.get('2026-12-11')!.status).toBe('falhou');
    expect(e.dias.get('2026-12-12')!.penalidade?.cumprida).toBe(true);
    expect(e.dias.get('2026-12-13')!.status).toBe('passe');
    expect(e.dias.get('2026-12-16')!.status).toBe('cumprido_com_banco');
    expect(e.cronometro?.chave).toBe('direito');
    expect(e.varianteDoDia('2026-12-18')).toBe('casa');
    expect(e.passesRestantes).toBe(2);
    expect(e.xpTotal).toBeGreaterThan(3000);
  });
  it('cenário penalidade: missão de penalidade pendente', () => {
    const agora = paredeParaEpoch(2026, 12, 12, 7, 10, 'America/Cuiaba');
    const e = derivar(gerarDemo('penalidade', agora), agora);
    expect(e.dias.get('2026-12-12')!.penalidade).toMatchObject({ tipo: 'cardio', cumprida: false });
  });
});
