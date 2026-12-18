import type { ComponentType } from 'preact';
import { useRef } from 'preact/hooks';
import { Play, Pause, Check, X, PiggyBank, Ticket, Lock, TriangleAlert, Sunrise, Moon, PenLine, RotateCcw, Stethoscope } from 'lucide-preact';
import { EffortDots, ProgressBar } from './Progress';
import type { Esforco } from './icons';

export type TaskStatus =
  | 'afazer' | 'andamento' | 'cumprida' | 'banco' | 'perdida' | 'dispensada' | 'futura' | 'penalidade';

export interface TaskRowProps {
  titulo: string;
  icon: ComponentType<{ size?: number }>;
  esforco: Esforco;
  status: TaskStatus;
  /** Cronômetro: minutos feitos e meta. Check-in: omitir. */
  feitoMin?: number;
  metaMin?: number;
  /** Check-in: horário alvo e horário registrado. */
  alvoHora?: string;
  checkinHora?: string;
  /** Pontuação do check-in em %, para a linha de meta. */
  checkinPct?: number;
  manual?: boolean;
  /** Minutos cobertos pelo banco de horas (status 'banco'). */
  bancoMin?: number;
  /** Dia passado ou futuro: sem ação à direita. */
  somenteLeitura?: boolean;
  /** v1.7: treino A/B que voltou de outro dia ("reposição de segunda"). */
  reposicao?: string;
  /** v1.8: dispensada por dispensa médica, não por passe. */
  dispensaMedica?: boolean;
  /** Check-in fora da janela: botão desativado com o motivo. */
  janelaFechada?: string;
  onOpen?: () => void;
  onAction?: () => void;
}

const fmt = (m: number) => {
  const h = Math.floor(m / 60), mm = Math.round(m % 60);
  return h ? `${h} h${mm ? ` ${String(mm).padStart(2, '0')}` : ''}` : `${mm} min`;
};

/** Texto visível do status, repetido no nome acessível (WCAG 2.5.3, rótulo no nome). */
const STATUS_VISIVEL: Partial<Record<TaskStatus, string>> = {
  cumprida: 'Cumprida', banco: 'Cumprida com banco', perdida: 'Perdida', dispensada: 'Dispensada com passe', futura: 'Ainda não', penalidade: 'Penalidade',
};

function StatusLine({ s, medica }: { s: TaskStatus; medica?: boolean }) {
  if (s === 'dispensada' && medica) return <span class="g-task__status g-muted"><Stethoscope size={14} aria-hidden="true" />Dispensa médica</span>;
  switch (s) {
    case 'cumprida': return <span class="g-task__status s-success"><Check size={14} aria-hidden="true" />Cumprida</span>;
    case 'banco': return <span class="g-task__status s-success"><PiggyBank size={14} aria-hidden="true" />Cumprida com banco</span>;
    case 'perdida': return <span class="g-task__status s-danger"><X size={14} aria-hidden="true" />Perdida</span>;
    case 'dispensada': return <span class="g-task__status g-muted"><Ticket size={14} aria-hidden="true" />Dispensada com passe</span>;
    case 'futura': return <span class="g-task__status g-muted"><Lock size={14} aria-hidden="true" />Ainda não</span>;
    case 'penalidade': return <span class="g-task__status s-warning"><TriangleAlert size={14} aria-hidden="true" />Penalidade</span>;
    default: return null;
  }
}

export function TaskRow(p: TaskRowProps) {
  const { titulo, icon: Icon, esforco, status } = p;
  const timer = p.metaMin != null;
  const feito = p.feitoMin ?? 0;
  const meta = p.metaMin ?? 0;
  const prog = timer ? feito / meta : status === 'cumprida' ? 1 : 0;
  const over = timer && feito > meta ? (feito - meta) / meta : 0;
  const longPress = useRef<number | null>(null);

  const startLP = () => { longPress.current = window.setTimeout(() => { longPress.current = null; navigator.vibrate?.(15); p.onOpen?.(); }, 450); };
  const cancelLP = () => { if (longPress.current) { clearTimeout(longPress.current); longPress.current = null; } };

  let meta1: string;
  const semFaltam = p.somenteLeitura || status === 'perdida' || status === 'dispensada';
  if (timer && (status === 'futura' || status === 'dispensada')) {
    meta1 = `meta ${fmt(meta)}`;
  } else if (timer && status === 'banco') {
    meta1 = `${fmt(feito)} + ${fmt(p.bancoMin ?? Math.max(0, meta - feito))} do banco`;
  } else if (timer && semFaltam && feito < meta) {
    meta1 = `${fmt(feito)} de ${fmt(meta)}`;
  } else if (timer) {
    meta1 = feito >= meta ? `${fmt(feito)} de ${fmt(meta)}${over > 0 ? ` · +${fmt(feito - meta)}` : ''}` : `${fmt(feito)} de ${fmt(meta)} · faltam ${fmt(meta - feito)}`;
  } else {
    meta1 = p.checkinHora ? `${p.checkinHora} · alvo ${p.alvoHora}${p.checkinPct != null ? ` · ${p.checkinPct}%` : ''}` : `alvo ${p.alvoHora}`;
  }

  const showAction = !p.somenteLeitura && (status === 'afazer' || status === 'andamento' || status === 'penalidade' || (timer && (status === 'cumprida')));

  return (
    <div class="g-task" data-status={status}>
      <div class="g-task__icon" aria-hidden="true"><Icon size={22} /></div>
      <button type="button" class="g-task__body" style={{ background: 'none', border: 0, padding: 0, textAlign: 'left', cursor: 'pointer' }}
        onClick={p.onOpen} onPointerDown={startLP} onPointerUp={cancelLP} onPointerLeave={cancelLP} onPointerCancel={cancelLP}
        aria-label={`${[titulo, p.reposicao, meta1, status === 'dispensada' && p.dispensaMedica ? 'Dispensa médica' : STATUS_VISIVEL[status], p.manual ? 'inclui lançamento manual' : null].filter(Boolean).join(', ')}. Abrir opções`} aria-haspopup="dialog">
        <span class="g-task__title">{titulo}<EffortDots level={esforco} /></span>{' '}
        {p.reposicao && <span class="g-task__tag" aria-hidden="true"><RotateCcw size={12} />{p.reposicao}</span>}{' '}
        <span class="g-task__meta">
          {p.manual && <PenLine size={12} aria-label="inclui lançamento manual" />}
          <span>{meta1}</span>
        </span>{' '}
        <StatusLine s={status} medica={p.dispensaMedica} />
      </button>
      {showAction && timer && (
        <button type="button" class={`g-btn g-btn--icon ${status === 'andamento' ? 'g-btn--primary' : 'g-btn--secondary'}`}
          aria-label={status === 'andamento' ? `Pausar ${titulo}` : `Iniciar ${titulo}`} aria-pressed={status === 'andamento'} onClick={p.onAction}>
          {status === 'andamento' ? <Pause size={20} aria-hidden="true" /> : <Play size={20} aria-hidden="true" />}
        </button>
      )}
      {showAction && !timer && (
        <button type="button" class="g-btn g-btn--secondary g-btn--sm" disabled={!!p.janelaFechada} onClick={p.onAction}
          aria-label={p.janelaFechada ? `${titulo}: ${p.janelaFechada}` : `${titulo === 'Recolher' ? 'Fui deitar' : 'Acordei'}: check-in de ${titulo}`}>
          {titulo === 'Recolher' ? <Moon size={16} aria-hidden="true" /> : <Sunrise size={16} aria-hidden="true" />}
          {p.janelaFechada ?? (titulo === 'Recolher' ? 'Fui deitar' : 'Acordei')}
        </button>
      )}
      {timer && (
        <div class="g-task__bar"><ProgressBar thin value={prog} over={over} success={status === 'cumprida' || status === 'banco'} label={`Progresso de ${titulo}`} /></div>
      )}
    </div>
  );
}

/** Cronômetro em curso, preso acima da TabBar em qualquer aba. */
export function LiveTimer({ titulo, decorrido, feitoMin, metaMin, onPause, onStop, inline }: {
  titulo: string; decorrido: string; feitoMin: number; metaMin?: number; onPause?: () => void; onStop?: () => void; inline?: boolean;
}) {
  return (
    <div class={`g-live${inline ? ' g-live--static' : ''}`} role="timer" aria-label={`${titulo} em andamento`}>
      <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        <span class="t-xs g-muted" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}><i class="g-live__dot" aria-hidden="true" />{titulo}</span>
        <span class="g-live__time">{decorrido}</span>
        <span class="t-xs g-muted g-num">{metaMin ? `${fmt(feitoMin)} de ${fmt(metaMin)} hoje` : `${fmt(feitoMin)} hoje`}</span>
      </div>
      <button type="button" class="g-btn g-btn--secondary g-btn--icon" aria-label={`Pausar ${titulo}`} onClick={onPause}><Pause size={20} aria-hidden="true" /></button>
      <button type="button" class="g-btn g-btn--primary g-btn--sm" onClick={onStop}>Encerrar</button>
    </div>
  );
}
