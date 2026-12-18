import { Cloud, CloudOff, CloudAlert, RefreshCw, Check } from 'lucide-preact';
import { ProgressBar } from './Progress';
import { ATRIBUTOS, type Atributo } from './icons';

export type Rank = 'E' | 'D' | 'C' | 'B' | 'A' | 'S';

/** Hexágono próprio do Gradus; S em carmim cheio, A com contorno carmim. */
export function RankBadge({ rank, large }: { rank: Rank; large?: boolean }) {
  return (
    <span class={`g-rank${large ? ' g-rank--lg' : ''}`} data-rank={rank} role="img" aria-label={`Rank ${rank}`}>
      <svg viewBox="0 0 44 44" aria-hidden="true"><path class="g-rank__shape" d="M22 2 40 12.5v19L22 42 4 31.5v-19Z" /></svg>
      <span aria-hidden="true">{rank}</span>
    </span>
  );
}

export function LevelBlock({ nivel, xpNoNivel, xpParaProximo, xpTotal, rank, proximoRank }: {
  nivel: number; xpNoNivel: number; xpParaProximo: number; xpTotal: number; rank: Rank; proximoRank?: { rank: Rank; faltam: number };
}) {
  const n = (x: number) => x.toLocaleString('pt-BR');
  return (
    <div class="g-row" style={{ gap: 'var(--s-4)', alignItems: 'center' }}>
      <RankBadge rank={rank} large />
      <div class="g-level" style={{ flex: 1 }}>
        <div class="g-row" style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
          <span class="t-xl">Nível <span class="g-num">{nivel}</span></span>
          <span class="t-xs g-muted g-num">{n(xpTotal)} XP</span>
        </div>
        <ProgressBar value={xpNoNivel / xpParaProximo} label={`XP no nível ${nivel}`} />
        <span class="t-xs g-muted g-num">{n(xpNoNivel)} / {n(xpParaProximo)} para o nível {nivel + 1}{proximoRank ? ` · rank ${proximoRank.rank} em ${n(proximoRank.faltam)}\u00a0XP` : ''}</span>
      </div>
    </div>
  );
}

export function AttributeBar({ atributo, valor, max, ganho }: { atributo: Atributo; valor: number; max: number; ganho?: number }) {
  const { nome, icon: Icon } = ATRIBUTOS[atributo];
  return (
    <div class="g-attr">
      <Icon size={18} aria-hidden="true" />
      <span class="g-attr__name">{nome}{ganho ? <span class="g-attr__gain">+{ganho} hoje</span> : null}</span>
      <span class="g-attr__val">{valor}</span>
      <ProgressBar thin neutral value={max ? valor / max : 0} label={`${nome}: ${valor}`} />
    </div>
  );
}

export function StatTile({ value, label, tone }: { value: string; label: string; tone?: 'success' | 'danger' | 'warning' | 'accent' }) {
  return (
    <div class="g-stat">
      <span class={`g-stat__value${tone ? ` s-${tone}` : ''}`}>{value}</span>
      <span class="g-stat__label">{label}</span>
    </div>
  );
}

export type SyncState = 'ok' | 'pendente' | 'enviando' | 'offline' | 'erro' | 'desligado';

export function SyncIndicator({ state, detalhe }: { state: SyncState; detalhe?: string }) {
  const map: Record<SyncState, [preact.JSX.Element, string]> = {
    ok: [<Check size={14} aria-hidden="true" />, 'Sincronizado'],
    pendente: [<Cloud size={14} aria-hidden="true" />, 'Na fila'],
    enviando: [<RefreshCw size={14} class="g-spin" aria-hidden="true" />, 'Enviando'],
    offline: [<CloudOff size={14} aria-hidden="true" />, 'Sem rede, na fila'],
    erro: [<CloudAlert size={14} aria-hidden="true" />, 'Erro no sync'],
    desligado: [<CloudOff size={14} aria-hidden="true" />, 'Sync não configurado'],
  };
  const [icon, txt] = map[state];
  return <span class="g-sync" data-state={state} role="status">{icon}{txt}{detalhe ? <span class="g-muted" style={{ fontWeight: 400 }}> · {detalhe}</span> : null}</span>;
}
