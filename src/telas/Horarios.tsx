// Gráficos de despertar e de recolher (v1.1), usados nos Insights e no fechamento do programa.
import type { Estado } from '../regras/derivar';
import { TimeChart } from '../ui/Nav';
import { dataNumerica, horaParaMin, minutoNoDia } from '../regras/tempo';

function serie(e: Estado, missao: string) {
  const pontos: { rotulo: string; min: number | null }[] = [];
  let alvo: string | undefined, de: string | undefined, ate: string | undefined;
  for (const d of e.dias.values()) {
    const m = d.missoes.find((x) => x.id === missao && x.def.modo === 'checkin');
    if (!m) continue;
    alvo = m.def.alvoHora; de = m.def.janela?.de; ate = m.def.janela?.ate;
    if (!d.fechado && !m.checkin) continue; // hoje, ainda sem check-in: não aparece como lacuna
    pontos.push({ rotulo: dataNumerica(d.dia), min: m.checkin ? minutoNoDia(m.checkin.em, d.dia, e.programa.tz) : null });
  }
  if (!alvo || !de || !ate) return null;
  const vDe = horaParaMin(de);
  let vAte = horaParaMin(ate); if (vAte <= vDe) vAte += 1440;
  let vAlvo = horaParaMin(alvo); if (vAlvo < vDe) vAlvo += 1440;
  return { pontos, de: vDe, ate: vAte, alvo: vAlvo };
}

export function Horarios({ e }: { e: Estado }) {
  const acordar = serie(e, 'despertar');
  const deitar = serie(e, 'recolher');
  const temA = !!acordar?.pontos.some((p) => p.min != null);
  const temD = !!deitar?.pontos.some((p) => p.min != null);
  if (!temA && !temD) return null;
  return (
    <section aria-labelledby="h-horarios" class="g-card g-stack">
      <h2 id="h-horarios" class="t-label g-muted" style={{ margin: 0 }}>Despertar e recolher</h2>
      {acordar && temA && <TimeChart {...acordar} titulo="Horário do check-in de Despertar por dia" />}
      {deitar && temD && <TimeChart {...deitar} titulo="Horário do check-in de Recolher por dia" />}
      <p class="t-xs g-muted" style={{ margin: 0 }}>Dia sem check-in aparece como lacuna na linha.</p>
    </section>
  );
}
