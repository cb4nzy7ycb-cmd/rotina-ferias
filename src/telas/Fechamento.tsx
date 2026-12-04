// S21 fechamento do programa e S22 estender ou recomeçar (v1.1).
import { useState } from 'preact/hooks';
import { Flag, RotateCcw, CalendarPlus } from 'lucide-preact';
import { useEstado } from '../dados/store';
import { SistemaPanel } from '../ui/Overlay';
import { Button } from '../ui/Button';
import { Field } from '../ui/Form';
import { RankBadge, StatTile } from '../ui/Status';
import { abrir } from '../app/estado-ui';
import { executar } from '../app/executar';
import { estenderPrograma, podeEstender, recomecarPrograma } from '../dados/comandos';
import { dataNumerica, fmtMin, somaDias } from '../regras/tempo';
import { titulos } from '../regras/titulos';
import { iconeMissao, tituloMissao, fmtXp } from '../app/util';
import { Horarios } from './Horarios';
import { REGRAS } from '../regras/constantes';

/** Formulário de estender (até o dia seguinte ao fim) e de recomeçar (depois do fim). */
export function ProgramaAcoes() {
  const e = useEstado();
  const estender = podeEstender(e);
  const [modo, setModo] = useState<'estender' | 'recomecar' | null>(null);
  const [fim, setFim] = useState(somaDias(e.programa.fim, 28));
  const [inicio, setInicio] = useState(e.hoje);
  const [fimNovo, setFimNovo] = useState(somaDias(e.hoje, 90));
  if (!estender && !e.depoisDoFim) return null;
  return (
    <div class="g-stack">
      <div class="g-row" style={{ flexWrap: 'wrap' }}>
        {estender && <Button variant={modo === 'estender' ? 'primary' : 'secondary'} onClick={() => setModo(modo === 'estender' ? null : 'estender')}><CalendarPlus size={16} aria-hidden="true" />Estender</Button>}
        {e.depoisDoFim && <Button variant={modo === 'recomecar' ? 'primary' : 'secondary'} onClick={() => setModo(modo === 'recomecar' ? null : 'recomecar')}><RotateCcw size={16} aria-hidden="true" />Recomeçar</Button>}
      </div>
      {modo === 'estender' && (
        <div class="g-stack">
          <Field label="Nova data de fim" hint={`Hoje o fim é ${dataNumerica(e.programa.fim)}. XP, nível, sequência e passes continuam.`}>
            {(id, d) => <input id={id} class="g-input" type="date" value={fim} min={somaDias(e.programa.fim, 1)} aria-describedby={d} onInput={(x) => setFim((x.target as HTMLInputElement).value)} onChange={(x) => setFim((x.target as HTMLInputElement).value)} />}
          </Field>
          <Button onClick={() => abrir({
            tipo: 'confirmar', titulo: 'Estender o programa?', acao: 'Estender',
            texto: `O programa passa a terminar em ${dataNumerica(fim)}. As missões, o Hard Mode e os passes que restam continuam valendo.${e.depoisDoFim && e.passesRestantes ? ` Os ${e.passesRestantes * REGRAS.passe.xpPorPasseNaoUsado} XP dos passes guardados saem agora e voltam no novo último dia, se os passes continuarem guardados.` : ''}`,
            onSim: () => executar(() => estenderPrograma(fim), `Programa até ${dataNumerica(fim)}`),
          })}>Salvar nova data</Button>
        </div>
      )}
      {modo === 'recomecar' && (
        <div class="g-stack">
          <Field label="Início do novo programa">{(id, d) => <input id={id} class="g-input" type="date" value={inicio} min={e.hoje} aria-describedby={d} onInput={(x) => setInicio((x.target as HTMLInputElement).value)} onChange={(x) => setInicio((x.target as HTMLInputElement).value)} />}</Field>
          <Field label="Fim do novo programa" hint="Mínimo de 7 dias, máximo de um ano.">{(id, d) => <input id={id} class="g-input" type="date" value={fimNovo} min={somaDias(inicio, 6)} aria-describedby={d} onInput={(x) => setFimNovo((x.target as HTMLInputElement).value)} onChange={(x) => setFimNovo((x.target as HTMLInputElement).value)} />}</Field>
          <Button onClick={() => abrir({
            tipo: 'confirmar', titulo: 'Recomeçar do zero?', acao: 'Recomeçar', perigo: true,
            texto: `Um programa novo de ${dataNumerica(inicio)} a ${dataNumerica(fimNovo)}, com as mesmas missões. XP, nível, rank, títulos, sequência e passes recomeçam; o histórico destas férias continua guardado no GitHub e na exportação.`,
            onSim: () => executar(() => recomecarPrograma(inicio, fimNovo), 'Novo programa criado'),
          })}>Criar novo programa</Button>
        </div>
      )}
    </div>
  );
}

export function Fechamento() {
  const e = useEstado();
  const dias = [...e.dias.values()];
  const cumpridos = dias.filter((d) => d.status !== 'falhou' && d.status !== 'em_andamento').length;
  const tts = titulos(e);
  const conquistados = tts.filter((t) => t.conquistado);
  const ids = Object.keys(e.totaisMin).filter((k) => k !== 'avulsas').sort((a, b) => (e.totaisMin[b] ?? 0) - (e.totaisMin[a] ?? 0));
  return (
    <div class="g-stack" style={{ gap: 'var(--s-4)' }}>
      <SistemaPanel kicker="Sistema" title={`Programa encerrado em ${dataNumerica(e.programa.fim)}`} aside={<RankBadge rank={e.rank} />}>
        <p class="t-sm" style={{ margin: 0 }}>
          <Flag size={14} aria-hidden="true" style={{ verticalAlign: 'text-bottom' }} /> {e.totalDias} dias, de {dataNumerica(e.programa.inicio)} a {dataNumerica(e.programa.fim)}. Rank final {e.rank}, nível {e.nivel}, {fmtXp(e.xpTotal).replace('+', '')}.
        </p>
      </SistemaPanel>
      <div class="g-stats">
        <StatTile value={`${cumpridos}/${e.totalDias}`} label="dias cumpridos" tone="success" />
        <StatTile value={`${e.sequencia.recorde}`} label="maior sequência" tone="accent" />
        <StatTile value={`${e.passesRestantes}/${e.programa.passes}`} label="passes guardados" />
        <StatTile value={`${conquistados.length}/${tts.length}`} label="títulos" />
      </div>
      <section aria-labelledby="h-fech-horas" class="g-card g-stack">
        <h2 id="h-fech-horas" class="t-label g-muted" style={{ margin: 0 }}>Horas por missão</h2>
        <ul class="a-hist">
          {ids.map((k) => { const Icon = iconeMissao(e, k); return <li key={k}><span><Icon size={16} /> {tituloMissao(e, k)}</span><span class="g-num">{fmtMin(e.totaisMin[k] ?? 0)}</span></li>; })}
          {e.avulsasTotalMin > 0 && <li><span>Avulsas</span><span class="g-num">{fmtMin(e.avulsasTotalMin)}</span></li>}
        </ul>
        {ids.length === 0 && e.avulsasTotalMin === 0 && <p class="t-sm g-muted" style={{ margin: 0 }}>Nenhum minuto registrado no programa.</p>}
      </section>
      <Horarios e={e} />
      <section aria-labelledby="h-fech-prox" class="g-card g-stack">
        <h2 id="h-fech-prox" class="t-label g-muted" style={{ margin: 0 }}>E agora</h2>
        <p class="t-sm g-muted" style={{ margin: 0 }}>
          Estender mantém tudo e muda só a data de fim (vale até {dataNumerica(somaDias(e.programa.fim, 1))}). Recomeçar cria um programa novo, por exemplo para o semestre.
        </p>
        <ProgramaAcoes />
      </section>
    </div>
  );
}
