import { Flame, Check, X, Ticket, Settings, Stethoscope } from 'lucide-preact';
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

export function DayHeader({ dia, total, semana, semanas, data, progresso, cumpridas, programadas, sequencia, hardMode, passe, dispensa, trilha, trilhaSel, linha, onSettings }: {
  dia: number; total: number; semana: number; semanas: number; data: string;
  progresso: number; cumpridas: number; programadas: number;
  sequencia: { dias: number; state: StreakState }; hardMode?: boolean; passe?: boolean;
  /** v1.8: dispensa médica no dia mostrado. */
  dispensa?: boolean;
  /** v1.8: estado de cada dia do programa, em ordem, para a trilha do cartão. */
  trilha?: DiaEstado[];
  /** Índice do dia mostrado na trilha (dia passado aberto em leitura). */
  trilhaSel?: number;
  /** v1.8: o que falta no dia, em uma linha (ou o desfecho de um dia passado). */
  linha?: string;
  onSettings?: () => void;
}) {
  const feitos = trilha?.filter((x) => x === 'cumprido' || x === 'passe').length ?? 0;
  const falhos = trilha?.filter((x) => x === 'falho').length ?? 0;
  return (
    <header class="g-stack" style={{ gap: 'var(--s-3)' }}>
      <div class="g-row" style={{ justifyContent: 'space-between' }}>
        <span class="g-date">{data}</span>
        <div class="g-row">
          {hardMode && <span class="g-tag" title="Hard Mode ativo">Hard</span>}
          {passe && <span class="g-tag"><Ticket size={12} aria-hidden="true" />Passe</span>}
          {dispensa && <span class="g-tag"><Stethoscope size={12} aria-hidden="true" />Dispensa</span>}
          <StreakBadge {...sequencia} />
          {onSettings && <button type="button" class="g-btn g-btn--ghost g-btn--icon" aria-label="Ajustes" onClick={onSettings} style={{ color: 'var(--c-text-muted)' }}><Settings size={20} aria-hidden="true" /></button>}
        </div>
      </div>
      <div class="g-hero">
        <div class="g-hero__top">
          <span class="g-kicker" aria-hidden="true">Missão diária</span>
          <span class="g-hero__week g-num">Semana {semana} de {semanas}</span>
        </div>
        <div class="g-dayhead">
          <h1 class="g-hero__num">
            <span class="g-sr">Dia {dia} de {total}</span>
            <span aria-hidden="true"><span class="g-hero__dia">Dia</span>{dia}<span class="g-hero__total">/{total}</span></span>
          </h1>
          <ProgressRing value={progresso} size={104} stroke={7} label={`${cumpridas} de ${programadas} missões cumpridas`}>
            <span class="g-num g-ring__count">{cumpridas}<span class="g-muted">/{programadas}</span></span>
          </ProgressRing>
        </div>
        {trilha && trilha.length > 0 && (
          <div class="g-trilha" role="img" aria-label={`Trilha do programa: ${feitos} ${feitos === 1 ? 'dia cumprido' : 'dias cumpridos'}, ${falhos} ${falhos === 1 ? 'não cumprido' : 'não cumpridos'}, dia ${dia} de ${total}`}>
            {trilha.map((x, i) => <i key={i} data-e={x} data-sel={i === trilhaSel && x !== 'hoje' ? 'true' : undefined} />)}
          </div>
        )}
        {linha && <p class="g-hero__linha">{linha}</p>}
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
          <span class="g-strip__mark" aria-hidden="true">{d.estado === 'hoje' ? <i class="g-strip__hoje" /> : MARK[d.estado]}</span>
        </button>
      ))}
    </nav>
  );
}
