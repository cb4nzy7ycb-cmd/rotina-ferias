import type { ComponentChildren } from 'preact';
import { Minus, Plus, CircleAlert } from 'lucide-preact';

let uid = 0;
const nextId = () => `g-f${++uid}`;

export function Field({ label, hint, error, children, id }: { label: string; hint?: string; error?: string; children: (id: string, describedBy?: string) => ComponentChildren; id?: string }) {
  const fid = id ?? nextId();
  const hid = hint ? `${fid}-h` : undefined;
  const eid = error ? `${fid}-e` : undefined;
  const describedBy = [hid, eid].filter(Boolean).join(' ') || undefined;
  return (
    <div class="g-field">
      <label class="g-field__label" for={fid}>{label}</label>
      {children(fid, describedBy)}
      {hint && !error && <span id={hid} class="g-field__hint">{hint}</span>}
      {error && <span id={eid} class="g-field__error" role="alert"><CircleAlert size={14} aria-hidden="true" />{error}</span>}
    </div>
  );
}

export function Stepper({ value, onChange, step = 5, min = 0, max = 600, unit = 'min', label }: {
  value: number; onChange: (v: number) => void; step?: number; min?: number; max?: number; unit?: string; label: string;
}) {
  return (
    <div class="g-stepper" role="group" aria-label={label}>
      <button type="button" class="g-btn g-btn--secondary g-btn--icon" aria-label={`Menos ${step} ${unit}`} disabled={value <= min} onClick={() => onChange(Math.max(min, value - step))}><Minus size={18} aria-hidden="true" /></button>
      <output aria-live="polite">{value} {unit}</output>
      <button type="button" class="g-btn g-btn--secondary g-btn--icon" aria-label={`Mais ${step} ${unit}`} disabled={value >= max} onClick={() => onChange(Math.min(max, value + step))}><Plus size={18} aria-hidden="true" /></button>
    </div>
  );
}

export function Toggle({ label, hint, checked, onChange, disabled }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <label class="g-toggle">
      <span><span class="t-base" style={{ display: 'block' }}>{label}</span>{hint && <span class="g-field__hint">{hint}</span>}</span>
      <input type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={(e) => onChange((e.target as HTMLInputElement).checked)} />
      <span class="g-toggle__track" aria-hidden="true" />
    </label>
  );
}

export function Segmented<T extends string>({ label, options, value, onChange }: { label: string; options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div class="g-seg" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={o.value === value} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  );
}

const DOW = [['S', 'segunda'], ['T', 'terça'], ['Q', 'quarta'], ['Q', 'quinta'], ['S', 'sexta'], ['S', 'sábado'], ['D', 'domingo']] as const;

/** Dias ISO, segunda = 1. */
export function WeekdayPicker({ value, onChange, label }: { value: number[]; onChange: (v: number[]) => void; label: string }) {
  const toggle = (d: number) => onChange(value.includes(d) ? value.filter((x) => x !== d) : [...value, d].sort());
  return (
    <div class="g-weekdays" role="group" aria-label={label}>
      {DOW.map(([l, nome], i) => (
        <button key={nome} type="button" aria-pressed={value.includes(i + 1)} aria-label={nome} onClick={() => toggle(i + 1)}>{l}</button>
      ))}
    </div>
  );
}

/** Campo de hora nativo: no iPhone abre a roleta do sistema. */
export function TimeField({ id, value, onChange, describedBy }: { id: string; value: string; onChange: (v: string) => void; describedBy?: string }) {
  return <input id={id} class="g-input" type="time" value={value} aria-describedby={describedBy} onInput={(e) => onChange((e.target as HTMLInputElement).value)} />;
}
