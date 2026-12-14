import type { ComponentChildren } from 'preact';
import { useId } from 'preact/hooks';

export function ProgressRing({ value, size = 72, stroke = 7, label, children }: {
  value: number; size?: number; stroke?: number; label: string; children?: ComponentChildren;
}) {
  const v = Math.max(0, Math.min(1, value));
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  const grad = `g-ring-grad-${useId()}`;
  return (
    <div class="g-ring" data-complete={v >= 1 ? 'true' : 'false'} role="progressbar" aria-label={label}
      aria-valuenow={Math.round(v * 100)} aria-valuemin={0} aria-valuemax={100} style={{ width: size, height: size }}>
      <svg width={size} height={size} aria-hidden="true">
        <defs>
          <linearGradient id={grad} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stop-color="var(--c-accent)" />
            <stop offset="1" stop-color="var(--c-accent-strong)" />
          </linearGradient>
        </defs>
        <circle class="g-ring__track" cx={size / 2} cy={size / 2} r={r} fill="none" stroke-width={stroke} />
        <circle class="g-ring__fill" cx={size / 2} cy={size / 2} r={r} fill="none" stroke-width={stroke} stroke={`url(#${grad})`}
          stroke-linecap="round" stroke-dasharray={c} stroke-dashoffset={c * (1 - v)} />
      </svg>
      <div class="g-ring__center">{children}</div>
    </div>
  );
}

/** Barra de meta. `over` desenha o excedente listrado depois de 100%, sem teto visual acima de +100%. */
export function ProgressBar({ value, over = 0, thin, success, label }: {
  value: number; over?: number; thin?: boolean; success?: boolean; label: string;
}) {
  const v = Math.max(0, Math.min(1, value));
  const o = Math.max(0, Math.min(1, over));
  const base = o > 0 ? 1 / (1 + o) : 1;
  return (
    <div class={`g-bar${thin ? ' g-bar--thin' : ''}`} role="progressbar" aria-label={label}
      aria-valuenow={Math.round(v * 100)} aria-valuemin={0} aria-valuemax={100} style={{ display: 'flex' }}>
      <div class={`g-bar__fill${success || v >= 1 ? ' g-bar__fill--success' : ''}`} style={{ width: `${v * base * 100}%`, borderRadius: o > 0 ? '0' : undefined }} />
      {o > 0 && <div class="g-bar__over" style={{ width: `${o * base * 100}%` }} />}
    </div>
  );
}

export function EffortDots({ level }: { level: 'leve' | 'medio' | 'pesado' }) {
  const n = level === 'leve' ? 1 : level === 'medio' ? 2 : 3;
  const nome = level === 'medio' ? 'médio' : level;
  return (
    <span class="g-effort" role="img" aria-label={`Esforço ${nome}`}>
      {[1, 2, 3].map((i) => <i key={i} data-on={i <= n ? 'true' : 'false'} />)}
    </span>
  );
}
