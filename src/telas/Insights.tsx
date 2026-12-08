// S17 Insights: horas por semana com avulsas separadas, despertar e recolher (v1.1), totais por missão.
import { ChartNoAxesColumn } from 'lucide-preact';
import { useEstado } from '../dados/store';
import { WeekBars } from '../ui/Nav';
import { StatTile } from '../ui/Status';
import { ProgressBar } from '../ui/Progress';
import { iconeMissao } from '../app/util';
import { fmtMin, somaDias } from '../regras/tempo';
import { Horarios } from './Horarios';

export function Insights() {
  const e = useEstado();
  const fechados = [...e.dias.values()];
  const temDados = fechados.some((d) => Object.keys(d.minutosPorMissao).length || d.avulsasMin);
  const semanaAtual = Math.max(1, e.semana);
  // horas por semana até a atual; meta = soma das metas de cronômetro programadas na semana
  const semanas = e.totaisPorSemana.slice(0, semanaAtual).map((s, i) => {
    const missao = Object.entries(s).filter(([k]) => k !== 'avulsas').reduce((t, [, v]) => t + v, 0);
    return { rotulo: `S${i + 1}`, missao: Math.round(missao / 6) / 10, avulsa: Math.round((s.avulsas ?? 0) / 6) / 10 };
  });
  const metaSemana = (() => {
    let t = 0;
    const seg = somaDias(e.programa.inicio, (semanaAtual - 1) * 7);
    for (let i = 0; i < 7; i++) for (const m of e.missoesDoDia(somaDias(seg, i))) t += m.metaMin ?? 0;
    return Math.round(t / 6) / 10;
  })();
  const ativas = e.missoesAtivas(e.antesDoInicio ? e.programa.inicio : e.hoje).filter((m) => m.modo === 'cronometro');
  const ids = new Set([...ativas.map((m) => m.missao), ...Object.keys(e.totaisMin).filter((k) => k !== 'avulsas')]);
  const totalMissoes = [...ids].reduce((s, k) => s + (e.totaisMin[k] ?? 0), 0);
  const maior = Math.max(1, ...[...ids].map((k) => e.totaisMin[k] ?? 0));
  const estaSemana = e.totaisPorSemana[semanaAtual - 1] ?? {};
  const horasSemana = Object.entries(estaSemana).filter(([k]) => k !== 'avulsas').reduce((s, [, v]) => s + v, 0);

  return (
    <div class="g-stack" style={{ gap: 'var(--s-5)' }}>
      <h1 class="t-xl" style={{ margin: 0 }}>Insights</h1>
      {!temDados ? (
        <div class="g-empty">
          <ChartNoAxesColumn size={28} aria-hidden="true" />
          <p class="t-base" style={{ margin: 0, color: 'var(--c-text)' }}>Os gráficos começam com o primeiro registro</p>
          <p class="t-sm" style={{ margin: 0 }}>Cada minuto de cronômetro ou lançado à mão entra aqui, por semana e por missão.</p>
        </div>
      ) : (
        <>
          <div class="g-stats">
            <StatTile value={fmtMin(totalMissoes)} label="em missões no programa" tone="accent" />
            <StatTile value={fmtMin(horasSemana)} label={`na semana ${semanaAtual}`} />
            <StatTile value={fmtMin(e.avulsasTotalMin)} label="em avulsas" />
            <StatTile value={`${[...e.dias.values()].filter((d) => d.xpBonus > 0).length}`} label="Missões Diárias completas" tone="success" />
          </div>
          <section aria-labelledby="h-semanas" class="g-card g-stack">
            <h2 id="h-semanas" class="t-label g-muted" style={{ margin: 0 }}>Horas por semana</h2>
            <WeekBars semanas={semanas} meta={metaSemana} titulo={`Horas por semana; meta da semana ${metaSemana} h`} />
          </section>
          <Horarios e={e} />
          <section aria-labelledby="h-totais" class="g-stack">
            <h2 id="h-totais" class="t-label g-muted" style={{ margin: 0 }}>Totais por missão</h2>
            <ul class="a-totais g-card">
              {[...ids].sort((a, b) => (e.totaisMin[b] ?? 0) - (e.totaisMin[a] ?? 0)).map((k) => {
                const Icon = iconeMissao(e, k);
                const def = e.defAtual(k) ?? ativas.find((m) => m.missao === k);
                return (
                  <li key={k}>
                    <span class="a-totais__icone" aria-hidden="true"><Icon size={18} /></span>
                    <span class="a-totais__nome">{def?.titulo ?? k}</span>
                    <span class="a-totais__valor g-num">
                      <span class="a-totais__total">{fmtMin(e.totaisMin[k] ?? 0)}</span>
                      <span class="a-totais__semana">{fmtMin(estaSemana[k] ?? 0)} na semana</span>
                    </span>
                    <ProgressBar thin value={(e.totaisMin[k] ?? 0) / maior} label={`${def?.titulo ?? k}: ${fmtMin(e.totaisMin[k] ?? 0)}`} />
                  </li>
                );
              })}
            </ul>
            <p class="t-xs g-muted" style={{ margin: 0 }}>Só minutos reais: o banco de horas não soma aqui. A Missão de Penalidade conta na missão de referência.</p>
          </section>
        </>
      )}
    </div>
  );
}
