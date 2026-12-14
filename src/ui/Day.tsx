import { Flame, Check, X, Ticket, Settings } from 'lucide-preact';
import { ProgressRing } from './Progress';

export type StreakState = 'ativa' | 'risco' | 'perdida';

export function StreakBadge({ dias, state, size = 18 }: { dias: number; state: StreakState; size?: number }) {
  const txt = state === 'perdida' ? 'Sequência perdida' : state === 'risco' ? `Sequência de ${dias} dias em risco` : `Sequência de ${dias} dias`;
  return (
    <span class="g-streak" data-state={state} role="img" aria-label={txt}>
      <Flame size={size} aria-hidden="true" />{state === 'perdida' ? 0 : dias}
    </span>
  );
}

export function DayHeader({ dia, total, semana, semanas, data, progresso, cumpridas, programadas, sequencia, hardMode, passe, onSettings }: {
  dia: number; total: number; semana: number; semanas: number; data: string;
  progresso: number; cumpridas: number; programadas: number;
  sequencia: { dias: number; state: StreakState }; hardMode?: boolean; passe?: boolean; onSettings?: () => void;
}) {
  return (
    <header class="g-stack" style={{ gap: 'var(--s-3)' }}>
      <div class="g-row" style={{ justifyContent: 'space-between' }}>
        <span class="t-label g-muted">{data}</span>
        <div class="g-row">
          {hardMode && <span class="g-tag g-tag--accent" title="Hard Mode ativo">Hard</span>}
          {passe && <span class="g-tag"><Ticket size={12} aria-hidden="true" />Passe</span>}
          <StreakBadge {...sequencia} />
          {onSettings && <button type="button" class="g-btn g-btn--ghost g-btn--icon" aria-label="Ajustes" onClick={onSettings} style={{ color: 'var(--c-text-muted)' }}><Settings size={20} aria-hidden="true" /></button>}
        </div>
      </div>
      <div class="g-hero">
        <div class="g-dayhead">
          <div>
            <span class="t-label" style={{ color: 'var(--c-accent-strong)' }} aria-hidden="true">Missão diária</span>
            <h1 class="t-display" style={{ margin: '2px 0 0' }}>
              <span class="g-sr">Dia {dia} de {total}</span>
              <span aria-hidden="true">Dia {dia}<span class="g-muted" style={{ fontWeight: 600, fontSize: '0.42em', letterSpacing: '-0.01em', marginLeft: 2 }}>/{total}</span></span>
            </h1>
          </div>
          <ProgressRing value={progresso} size={84} stroke={8} label={`${cumpridas} de ${programadas} missões cumpridas`}>
            <span class="g-num g-ring__count">{cumpridas}<span class="g-muted">/{programadas}</span></span>
          </ProgressRing>
        </div>
        <div class="g-hero__meta">
          <span class="g-chip g-dayhead__week"><span class="g-num">Semana {semana}/{semanas}</span></span>
          <span class="g-chip" aria-hidden="true">{Math.round(progresso * 100)}% do dia</span>
        </div>
      </div>
    </header>
  );
}

export type DiaEstado = 'hoje' | 'cumprido' | 'falho' | 'passe' | 'futuro' | 'antes';
export interface DiaStrip { iso: string; dow: string; num: number; estado: DiaEstado }

const MARK: Record<DiaEstado, preact.JSX.Element | null> = {
  hoje: null,
  cumprido: <Check size={14} class="s-success" aria-hidden="true" />,
  falho: <X size={14} class="s-danger" aria-hidden="true" />,
  passe: <Ticket size={13} class="g-muted" aria-hidden="true" />,
  futuro: null,
  antes: null,
};
const NOME: Record<DiaEstado, string> = {
  hoje: 'hoje', cumprido: 'cumprido', falho: 'não cumprido', passe: 'passe de descanso', futuro: 'bloqueado', antes: 'antes do programa',
};

/** Semana de segunda a domingo. Passado abre em leitura; futuro bloqueado. */
export function DayStrip({ dias, selecionado, onSelect }: { dias: DiaStrip[]; selecionado: string; onSelect: (iso: string) => void }) {
  return (
    <nav aria-label="Dias da semana" class="g-strip">
      {dias.map((d) => (
        <button key={d.iso} type="button" class="g-strip__day" disabled={d.estado === 'futuro' || d.estado === 'antes'}
          aria-current={d.estado === 'hoje' ? 'date' : undefined} aria-pressed={d.iso === selecionado}
          aria-label={`${d.dow} ${d.num}, ${NOME[d.estado]}`} onClick={() => onSelect(d.iso)}>
          <span class="g-strip__dow" aria-hidden="true">{d.dow} </span>
          <span class="g-strip__num" aria-hidden="true">{d.num}</span>
          <span class="g-strip__mark" aria-hidden="true">{d.estado === 'hoje' ? <i style={{ width: 5, height: 5, borderRadius: '50%', background: 'var(--c-accent-strong)', display: 'block' }} /> : MARK[d.estado]}</span>
        </button>
      ))}
    </nav>
  );
}
