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
export function WeekBars({ semanas, meta, titulo }: { semanas: { rotulo: string; missao: number; avulsa: number }[]; meta: number; titulo: string }) {
  const W = 340, H = 160, pad = { l: 28, r: 4, t: 8, b: 20 };
  const max = Math.max(meta * 1.2, ...semanas.map((s) => s.missao + s.avulsa), 1);
  const bw = (W - pad.l - pad.r) / semanas.length;
  const y = (v: number) => pad.t + (H - pad.t - pad.b) * (1 - v / max);
  return (
    <figure style={{ margin: 0 }}>
      <svg class="g-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={titulo}>
        {[0, max / 2, max].map((v) => <text key={v} class="g-chart__axis" x={0} y={y(v) + 4}>{Math.round(v)}h</text>)}
        {semanas.map((s, i) => {
          const x = pad.l + i * bw + bw * 0.18, w = bw * 0.64;
          return (
            <g key={s.rotulo}>
              <rect class="g-chart__bar" x={x} y={y(s.missao)} width={w} height={y(0) - y(s.missao)} rx={2} />
              {s.avulsa > 0 && <rect class="g-chart__bar--extra" x={x} y={y(s.missao + s.avulsa)} width={w} height={y(0) - y(s.avulsa)} rx={2} />}
              <text class="g-chart__axis" x={x + w / 2} y={H - 4} text-anchor="middle">{s.rotulo}</text>
            </g>
          );
        })}
        <line class="g-chart__goal" x1={pad.l} x2={W - pad.r} y1={y(meta)} y2={y(meta)} />
      </svg>
      <figcaption class="g-legend" style={{ marginTop: 'var(--s-2)' }}>
        <span><i style={{ background: 'var(--c-accent-strong)' }} />Missões</span>
        <span><i style={{ background: 'var(--c-text-muted)' }} />Avulsas</span>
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
