import type { ComponentChildren } from 'preact';
import { useEffect, useId, useRef } from 'preact/hooks';

/** Foco preso dentro do diálogo, Esc fecha, foco volta ao gatilho ao fechar. */
function useDialog(onClose?: () => void, enabled = true) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!enabled) return;
    const prev = document.activeElement as HTMLElement | null;
    const el = ref.current;
    const focusables = () => Array.from(el?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), [href], [tabindex]:not([tabindex="-1"])') ?? []);
    focusables()[0]?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); onClose?.(); }
      if (e.key === 'Tab') {
        const f = focusables(); if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); prev?.focus?.(); };
  }, [enabled]);
  return ref;
}

export function BottomSheet({ title, onClose, children, inline }: { title: string; onClose?: () => void; children: ComponentChildren; inline?: boolean }) {
  const ref = useDialog(onClose, !inline);
  return (
    <>
      {!inline && <div class="g-scrim" onClick={onClose} aria-hidden="true" />}
      <div ref={ref} class={`g-sheet${inline ? ' g-sheet--inline' : ''}`} role="dialog" aria-modal={inline ? undefined : 'true'} aria-label={title}>
        <div class="g-sheet__grip" aria-hidden="true" />
        <h2 class="t-lg" style={{ margin: '0 0 var(--s-2)' }}>{title}</h2>
        {children}
      </div>
    </>
  );
}

export function SheetItem({ icon, label, hint, onClick, danger, disabled, end }: {
  icon: ComponentChildren; label: string; hint?: string; onClick?: () => void; danger?: boolean; disabled?: boolean; end?: ComponentChildren;
}) {
  return (
    <li>
      <button type="button" class={`g-list__item${danger ? ' g-list__item--danger' : ''}`} onClick={onClick} disabled={disabled}>
        <span aria-hidden="true" style={{ display: 'grid', placeItems: 'center' }}>{icon}</span>
        <span>{label}{hint && <small>{hint}</small>}</span>
        {end && <span class="t-sm g-muted g-num">{end}</span>}
      </button>
    </li>
  );
}

export function Modal({ title, onClose, children, inline, labelledIcon }: {
  title: string; onClose?: () => void; children: ComponentChildren; inline?: boolean; labelledIcon?: ComponentChildren;
}) {
  const ref = useDialog(onClose, !inline);
  // id único: o Painel do Sistema e uma confirmação podem estar abertos ao mesmo tempo
  const idTitulo = `g-modal-title-${useId()}`;
  return (
    <>
      {!inline && <div class="g-scrim" aria-hidden="true" />}
      <div ref={ref} class={`g-modal${inline ? ' g-modal--inline' : ''}`} role="dialog" aria-modal={inline ? undefined : 'true'} aria-labelledby={idTitulo}>
        {labelledIcon}
        <h2 id={idTitulo} class="t-xl" style={{ margin: 0 }}>{title}</h2>
        {children}
      </div>
    </>
  );
}

/**
 * Painel do Sistema: a janela que abre o dia, fecha o dia, anuncia penalidade, nível e rank.
 * tone="warning" para penalidade e sequência em risco.
 */
export function SistemaPanel({ kicker = 'Sistema', title, children, actions, tone, aside, plain }: {
  kicker?: string; title: string; children?: ComponentChildren; actions?: ComponentChildren; tone?: 'warning'; aside?: ComponentChildren;
  /** v1.7: painel informativo, com cara de cartão (Regras). */
  plain?: boolean;
}) {
  return (
    <section class="g-sistema" data-tone={tone} data-variant={plain ? 'plain' : undefined} aria-label={`${kicker}: ${title}`}>
      <div class="g-sistema__head"><span class="t-label">[ {kicker} ]</span>{aside}</div>
      <h2 class="g-sistema__title">{title}</h2>
      {children}
      {actions && <div class="g-stack" style={{ gap: 'var(--s-2)', marginTop: 'var(--s-1)' }}>{actions}</div>}
    </section>
  );
}

export function Toast({ children, xp, onUndo, inline }: { children: ComponentChildren; xp?: number; onUndo?: () => void; inline?: boolean }) {
  return (
    <div class={`g-toast${inline ? ' g-toast--static' : ''}`} role="status" aria-live="polite">
      {xp != null && <span class="g-toast__xp" data-neg={xp < 0 ? 'true' : 'false'}>{xp > 0 ? '+' : ''}{xp} XP</span>}
      <span>{children}</span>
      {onUndo && <button type="button" class="g-btn g-btn--ghost g-btn--sm" onClick={onUndo}>Desfazer</button>}
    </div>
  );
}
