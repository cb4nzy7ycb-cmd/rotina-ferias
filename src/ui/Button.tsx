import type { ComponentChildren, ButtonHTMLAttributes } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { LoaderCircle } from 'lucide-preact';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'lg';

export interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'size' | 'loading' | 'label'> {
  variant?: Variant;
  size?: Size;
  block?: boolean;
  loading?: boolean;
  disabled?: boolean;
  /** Botão só com ícone: exige label para leitor de tela. */
  iconOnly?: boolean;
  label?: string;
  children?: ComponentChildren;
}

export function Button({ variant = 'primary', size = 'md', block, loading, disabled, iconOnly, label, children, class: cls, ...rest }: ButtonProps) {
  const c = ['g-btn', `g-btn--${variant}`, size !== 'md' && `g-btn--${size}`, block && 'g-btn--block', iconOnly && 'g-btn--icon', cls]
    .filter(Boolean).join(' ');
  return (
    <button type="button" class={c} disabled={disabled || loading} aria-busy={loading ? 'true' : undefined}
      aria-label={iconOnly ? label : undefined} {...rest}>
      <span class="g-btn__label" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>{children}</span>
      {loading && <span class="g-btn__spin" aria-hidden="true"><LoaderCircle size={18} class="g-spin" /></span>}
    </button>
  );
}

/**
 * Botão de segurar: o check-in só vale depois de 1,5 s de pressão contínua.
 * Soltar antes zera. Teclado: segurar Espaço ou Enter funciona igual.
 */
export function HoldButton({ onDone, label, sublabel, durationMs = 1500, disabled, done, icon }: {
  onDone: () => void; label: string; sublabel?: string; durationMs?: number; disabled?: boolean; done?: boolean;
  icon?: ComponentChildren;
}) {
  const [p, setP] = useState(done ? 1 : 0);
  const raf = useRef<number | null>(null);
  const t0 = useRef(0);
  const fired = useRef(false);

  useEffect(() => () => { if (raf.current) cancelAnimationFrame(raf.current); }, []);
  useEffect(() => { if (done) setP(1); }, [done]);

  const tick = (now: number) => {
    const v = Math.min(1, (now - t0.current) / durationMs);
    setP(v);
    if (v >= 1) {
      if (!fired.current) { fired.current = true; navigator.vibrate?.(30); onDone(); }
      raf.current = null;
      return;
    }
    raf.current = requestAnimationFrame(tick);
  };
  const start = () => {
    if (disabled || done) return;
    fired.current = false;
    t0.current = performance.now();
    raf.current = requestAnimationFrame(tick);
  };
  const stop = () => {
    if (raf.current) cancelAnimationFrame(raf.current);
    raf.current = null;
    if (!fired.current && !done) setP(0);
  };

  const R = 50, C = 2 * Math.PI * R;
  const state = done ? 'done' : p > 0 ? 'holding' : 'default';
  return (
    <button type="button" class="g-hold" data-state={state} disabled={disabled}
      aria-label={`${label}, ${(sublabel ?? 'segure').toLowerCase()} por ${String(durationMs / 1000).replace('.', ',')} segundos`}
      onPointerDown={start} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop}
      onKeyDown={(e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); start(); } }}
      onKeyUp={(e) => { if (e.key === ' ' || e.key === 'Enter') stop(); }}
      onContextMenu={(e) => e.preventDefault()}>
      <svg class="g-hold__ring" viewBox="0 0 112 112" aria-hidden="true">
        <circle class="g-hold__track" cx="56" cy="56" r={R} fill="none" stroke-width="4" />
        <circle class="g-hold__fill" cx="56" cy="56" r={R} fill="none" stroke-width="4" stroke-linecap="round"
          stroke-dasharray={C} stroke-dashoffset={C * (1 - p)} />
      </svg>
      <span class="g-hold__label">{icon}<span>{label}</span>{' '}{sublabel && <span class="g-muted" style={{ fontWeight: 500 }}>{sublabel}</span>}</span>
    </button>
  );
}
