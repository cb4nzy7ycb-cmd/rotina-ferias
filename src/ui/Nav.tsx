import { House, ChartNoAxesColumn, User } from 'lucide-preact';

export type Aba = 'hoje' | 'insights' | 'perfil';

export function TabBar({ atual, onChange, inline }: { atual: Aba; onChange: (a: Aba) => void; inline?: boolean }) {
  const abas: [Aba, string, typeof House][] = [['hoje', 'Hoje', House], ['insights', 'Insights', ChartNoAxesColumn], ['perfil', 'Perfil', User]];
  return (
    <nav class={`g-tabbar${inline ? ' g-tabbar--static' : ''}`} aria-label="Principal">
      <div class="g-tabbar__inner">
        {abas.map(([id, nome, Icon]) => (
          <button key={id} type="button" aria-current={atual === id ? 'page' : undefined} onClick={() => onChange(id)}>
            <Icon size={22} aria-hidden="true" />{nome}
          </button>
        ))}
      </div>
    </nav>
  );
}

/**
 * Barras por semana: missão (carmim claro) e avulsas (cinza), com a linha tracejada da meta.
 * Desenho em SVG puro, sem biblioteca de gráficos. Tabela oculta para leitor de tela.
 */
/** Retângulo com só os cantos de cima arredondados (barras empilhadas sem vão). */
function topoRedondo(x: number, y: number, w: number, h: number, r: number) {
  if (h <= 0) return '';
  const rr = Math.min(r, w / 2, h);
  return `M${x},${y + h}V${y + rr}Q${x},${y} ${x + rr},${y}H${x + w - rr}Q${x + w},${y} ${x + w},${y + rr}V${y + h}Z`;
}

export function WeekBars({ semanas, meta, titulo }: { semanas: { rotulo: string; missao: number; avulsa: number }[]; meta: number; titulo: string }) {
  const W = 340, H = 160, pad = { l: 28, r: 4, t: 8, b: 20 };
  const max = Math.ceil(Math.max(meta * 1.2, ...semanas.map((s) => s.missao + s.avulsa), 1) / 20) * 20;
  const bw = (W - pad.l - pad.r) / semanas.length;
  const y = (v: number) => pad.t + (H - pad.t - pad.b) * (1 - v / max);
  return (
    <figure style={{ margin: 0 }}>
      <svg class="g-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={titulo}>
        {[0, max / 2, max].map((v) => <line key={`g${v}`} class="g-chart__grid" x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} />)}
        {[0, max / 2, max].map((v) => <text key={v} class="g-chart__axis" x={0} y={y(v) + 4}>{Math.round(v)}h</text>)}
        {semanas.map((s, i) => {
          const w = Math.min(bw * 0.64, 40), x = pad.l + i * bw + (bw - w) / 2;
          return (
            <g key={s.rotulo}>
              {/* v1.8: só a semana atual leva o carmim; as anteriores ficam no neutro */}
              <path class={`g-chart__bar${i === semanas.length - 1 ? ' g-chart__bar--atual' : ''}`} d={topoRedondo(x, y(s.missao), w, y(0) - y(s.missao), s.avulsa > 0 ? 0 : 6)} />
              {s.avulsa > 0 && <path class="g-chart__bar--extra" d={topoRedondo(x, y(s.missao + s.avulsa), w, y(s.missao) - y(s.missao + s.avulsa), 6)} />}
              <text class="g-chart__axis" x={x + w / 2} y={H - 4} text-anchor="middle">{s.rotulo}</text>
            </g>
          );
        })}
        <line class="g-chart__goal" x1={pad.l} x2={W - pad.r} y1={y(meta)} y2={y(meta)} />
      </svg>
      <figcaption class="g-legend" style={{ marginTop: 'var(--s-2)' }}>
        <span><i style={{ background: 'var(--c-accent-strong)' }} />Missões, semana atual</span>
        {semanas.length > 1 && <span><i style={{ background: 'var(--c-text)', opacity: 0.55 }} />Semanas anteriores</span>}
        <span><i style={{ background: 'var(--c-text-muted)', opacity: 0.35 }} />Avulsas</span>
        <span><i style={{ background: 'none', borderTop: '2px dashed var(--c-text-muted)', height: 0 }} />Meta</span>
      </figcaption>
      <table class="g-sr">
        <caption>{titulo}</caption>
        <thead><tr><th>Semana</th><th>Missões (h)</th><th>Avulsas (h)</th></tr></thead>
        <tbody>{semanas.map((s) => <tr key={s.rotulo}><td>{s.rotulo}</td><td>{s.missao}</td><td>{s.avulsa}</td></tr>)}</tbody>
      </table>
    </figure>
  );
}

/**
 * Horário de um check-in por dia (v1.1): pontos ligados, lacuna no dia sem check-in,
 * faixa do eixo vertical fixa (de, ate) e linha tracejada do alvo. Minutos podem passar de 1440.
 */
export function TimeChart({ pontos, de, ate, alvo, titulo }: {
  pontos: { rotulo: string; min: number | null }[]; de: number; ate: number; alvo: number; titulo: string;
}) {
  const W = 340, H = 140, pad = { l: 46, r: 18, t: 8, b: 18 };
  const n = Math.max(1, pontos.length);
  const x = (i: number) => pad.l + (n === 1 ? (W - pad.l - pad.r) / 2 : (i * (W - pad.l - pad.r)) / (n - 1));
  const lim = (v: number) => Math.min(ate, Math.max(de, v));
  const y = (v: number) => pad.t + ((lim(v) - de) / (ate - de)) * (H - pad.t - pad.b);
  const hh = (v: number) => { const m = ((Math.round(v) % 1440) + 1440) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
  const segs: string[] = [];
  let atual = '';
  pontos.forEach((p, i) => {
    if (p.min == null) { if (atual) segs.push(atual); atual = ''; return; }
    atual += `${atual ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.min).toFixed(1)}`;
  });
  if (atual) segs.push(atual);
  const marcas = [de, alvo, ate];
  const passo = Math.max(1, Math.ceil(n / 7));
  return (
    <figure style={{ margin: 0 }}>
      <svg class="g-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={titulo}>
        {marcas.map((v) => <text key={v} class="g-chart__axis" x={0} y={y(v) + 4}>{hh(v)}</text>)}
        <line class="g-chart__goal" x1={pad.l} x2={W - pad.r} y1={y(alvo)} y2={y(alvo)} />
        {segs.map((d) => <path key={d} d={d} fill="none" stroke="rgba(245,242,237,.28)" stroke-width={1.5} />)}
        {pontos.map((p, i) => p.min == null ? null : (
          <circle key={i} cx={x(i)} cy={y(p.min)} r={pontos.length > 40 ? 2 : 3} fill={p.min <= alvo ? 'var(--c-success)' : 'var(--c-accent-strong)'} />
        ))}
        {pontos.map((p, i) => (i % passo === 0 ? <text key={`r${i}`} class="g-chart__axis" x={x(i)} y={H - 3} text-anchor="middle">{p.rotulo}</text> : null))}
      </svg>
      <figcaption class="g-legend" style={{ marginTop: 'var(--s-2)' }}>
        <span><i style={{ background: 'var(--c-success)' }} />No alvo ou antes</span>
        <span><i style={{ background: 'var(--c-accent-strong)' }} />Depois do alvo</span>
        <span><i style={{ background: 'none', borderTop: '2px dashed var(--c-text-muted)', height: 0 }} />Alvo {hh(alvo)}</span>
      </figcaption>
      <table class="g-sr">
        <caption>{titulo}</caption>
        <thead><tr><th>Dia</th><th>Horário</th></tr></thead>
        <tbody>{pontos.map((p, i) => <tr key={i}><td>{p.rotulo}</td><td>{p.min == null ? 'sem check-in' : hh(p.min)}</td></tr>)}</tbody>
      </table>
    </figure>
  );
}
