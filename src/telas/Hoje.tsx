// S11 Hoje e S15 dias passados (mesma tela; passado em leitura, futuro bloqueado).
import { ChevronLeft, ChevronRight, Plus, Briefcase, Play, Pause, CalendarClock, Ticket, Stethoscope, TriangleAlert as TriangleIcon, Settings as SettingsIcon, Star, Check, Undo2 } from 'lucide-preact';
import { useEstado } from '../dados/store';
import type { Estado, DiaDerivado } from '../regras/derivar';
import { DayHeader, DayStrip, type DiaStrip, type DiaEstado } from '../ui/Day';
import { TaskRow } from '../ui/TaskRow';
import { SistemaPanel } from '../ui/Overlay';
import { Button } from '../ui/Button';
import { abrir, ir } from '../app/estado-ui';
import { executar } from '../app/executar';
import { iniciarCronometro, pararCronometro, concluirBonus, desfazer } from '../dados/comandos';
import { Fechamento } from './Fechamento';
import { ATRIBUTOS } from '../ui/icons';
import { propsTaskRow, fmtXp, fmtReps } from '../app/util';
import { dataCurta, dataNumerica, difDias, fmtMin, nomeDiaSemana, numDia, segundaDaSemana, somaDias } from '../regras/tempo';
import { MISSAO_PENALIDADE, CATEGORIAS } from '../regras/constantes';
import type { Alvo } from '../dados/tipos';

/** v1.8: a linha de estado do cartão do dia. */
function linhaDoDia(e: Estado, d: DiaDerivado, leitura: boolean): string {
  if (leitura) {
    return d.status === 'passe' ? 'Dia dispensado com passe' : d.status === 'falhou' ? 'Dia não cumprido' : d.status === 'cumprido_com_banco' ? 'Dia cumprido com banco' : 'Dia cumprido';
  }
  const faltam = d.programadas - d.cumpridas;
  const pen = d.penalidade && !d.penalidade.cumprida ? ' · penalidade pendente' : '';
  const txt = d.passe ? 'Passe de descanso usado' : faltam <= 0 ? 'Missões do dia cumpridas' : faltam === 1 ? 'Falta 1 missão' : `Faltam ${faltam} missões`;
  return `${txt}${pen} · vira às ${e.viradaDe(somaDias(d.dia, 1))}`;
}

function estadoNoStrip(e: Estado, dia: string): DiaEstado {
  if (dia < e.programa.inicio || dia > e.programa.fim) return 'antes';
  if (dia === e.hoje) return 'hoje';
  if (dia > e.hoje) return 'futuro';
  const s = e.dias.get(dia)?.status;
  return s === 'passe' ? 'passe' : s === 'falhou' ? 'falho' : 'cumprido';
}

function Semana({ e, dia }: { e: Estado; dia: string }) {
  const seg = segundaDaSemana(dia);
  const dias: DiaStrip[] = Array.from({ length: 7 }, (_, i) => {
    const iso = somaDias(seg, i);
    return { iso, dow: nomeDiaSemana(iso).slice(0, 3), num: numDia(iso), estado: estadoNoStrip(e, iso) };
  });
  const ultimo = e.hoje < e.programa.fim ? e.hoje : e.programa.fim;
  const podeVoltar = seg > e.programa.inicio;
  const podeAvancar = somaDias(seg, 7) <= ultimo;
  const irPara = (d: string) => ir(d === e.hoje ? 'hoje' : `hoje/${d}`);
  const n = Math.floor(difDias(e.programa.inicio, seg) / 7) + 1;
  return (
    <div class="a-weeknav">
      <Button variant="ghost" iconOnly label={`Semana ${n - 1}`} disabled={!podeVoltar}
        onClick={() => irPara(somaDias(seg, -1) < e.programa.inicio ? e.programa.inicio : somaDias(seg, -1))}>
        <ChevronLeft size={20} aria-hidden="true" />
      </Button>
      <DayStrip dias={dias} selecionado={dia} onSelect={irPara} />
      <Button variant="ghost" iconOnly label={`Semana ${n + 1}`} disabled={!podeAvancar}
        onClick={() => { const alvo = somaDias(seg, 7); irPara(alvo > ultimo ? ultimo : alvo); }}>
        <ChevronRight size={20} aria-hidden="true" />
      </Button>
    </div>
  );
}

function alternar(e: Estado, alvo: Alvo, chave: string, titulo: string, extra: Parameters<typeof iniciarCronometro>[1] = {}) {
  if (e.cronometro?.chave === chave) {
    const min = Math.round(e.cronometro.decorridoMs / 60_000);
    return executar(() => pararCronometro('pausa'), `${titulo}: pausado após ${fmtMin(min)}`);
  }
  return executar(() => iniciarCronometro(alvo, extra));
}

function Penalidade({ e, d, leitura }: { e: Estado; d: DiaDerivado; leitura: boolean }) {
  const p = d.penalidade!;
  const status = p.cumprida ? 'cumprida' : p.andamento ? 'andamento' : d.fechado ? 'perdida' : 'penalidade';
  return (
    <TaskRow titulo={`Penalidade: ${p.titulo}`} icon={TriangleIcon} esforco="medio" status={status}
      feitoMin={p.feitoMin} metaMin={p.metaMin} somenteLeitura={leitura}
      onOpen={() => abrir({ tipo: 'penalidade', dia: d.dia })}
      onAction={() => alternar(e, { missao: MISSAO_PENALIDADE }, MISSAO_PENALIDADE, 'Penalidade')} />
  );
}

function Bonus({ d, leitura }: { d: DiaDerivado; leitura: boolean }) {
  if (!d.bonus.length) return null;
  const feitas = d.bonus.filter((b) => b.cumprida).length;
  return (
    <section aria-labelledby="h-bonus" class="g-stack">
      <div class="a-secao">
        <h2 id="h-bonus" class="t-label g-muted">Missões bônus · {feitas}/{d.bonus.length}{d.xpExtras ? ` · ${fmtXp(d.xpExtras)}` : ''}</h2>
      </div>
      <ul class="a-bonus" data-leitura={leitura ? 'true' : 'false'}>
        {d.bonus.map((b) => (
          <li key={b.def.id} data-feita={b.cumprida ? 'true' : 'false'}>
            <span class="a-bonus__icone" aria-hidden="true">{b.cumprida ? <Check size={18} /> : <Star size={18} />}</span>
            <span class="a-bonus__txt">
              {b.def.titulo}
              <small>
                {ATRIBUTOS[b.def.atributo].nome} · {fmtXp(b.def.xp)}
                {b.def.tipo === 'minutos' && b.alvoMin != null ? ` · ${fmtMin(b.feitoMin ?? 0)} de ${fmtMin(b.alvoMin)}, conta sozinha` : ''}
              </small>
            </span>
            {!leitura && b.def.tipo === 'feito' && (
              b.cumprida && b.eventoId
                ? <Button variant="ghost" size="sm" iconOnly label={`Desfazer: ${b.def.titulo}`} onClick={() => executar(() => desfazer(b.eventoId!), 'Bônus desfeita')}><Undo2 size={18} aria-hidden="true" /></Button>
                : !b.cumprida && <Button variant="secondary" size="sm" onClick={() => executar(() => concluirBonus(b.def.id), `${b.def.titulo}`)}>Concluí</Button>
            )}
          </li>
        ))}
      </ul>
      <p class="t-xs g-muted" style={{ margin: 0 }}>Opcionais: não contam para a Missão Diária, a sequência ou a penalidade.</p>
    </section>
  );
}

function Avulsas({ e, d, leitura }: { e: Estado; d: DiaDerivado; leitura: boolean }) {
  return (
    <section aria-labelledby="h-avulsas" class="g-stack">
      <div class="a-secao">
        <h2 id="h-avulsas" class="t-label g-muted">Avulsas{d.avulsasMin ? ` · ${fmtMin(d.avulsasMin)}` : ''}{d.avulsasReps ? ` · ${fmtReps(d.avulsasReps)}` : ''}</h2>
        {!leitura && <Button variant="ghost" size="sm" onClick={() => abrir({ tipo: 'avulsa' })}><Plus size={16} aria-hidden="true" />Registrar</Button>}
      </div>
      {d.avulsas.length === 0 && <p class="t-sm g-muted" style={{ margin: 0 }}>{leitura ? 'Nenhuma atividade avulsa neste dia.' : 'Faculdade, PIBIC, Legal Tech: fora das metas, com XP próprio.'}</p>}
      {d.avulsas.map((a) => {
        const ativa = e.cronometro?.chave === a.chave && !leitura;
        const alvo: Alvo = { avulsa: { titulo: a.titulo, categoria: a.categoria, atributo: a.atributo } };
        // v1.3: avulsa com tempo ou repetições lançados, e sem cronômetro rodando, conta como feita e fica verde como as bônus
        const feita = !ativa && (a.minutos > 0 || (a.reps ?? 0) > 0);
        return (
          <div class="a-avulsa" data-ativa={ativa ? 'true' : 'false'} data-feita={feita ? 'true' : 'false'} key={a.chave}>
            <span class="a-avulsa__icone" aria-hidden="true">{feita ? <Check size={20} /> : <Briefcase size={20} />}</span>
            <div style={{ minWidth: 0 }}>
              <div class="a-avulsa__titulo">{a.titulo}</div>
              <div class="a-avulsa__meta">{[CATEGORIAS[a.categoria], a.minutos > 0 || !a.reps ? fmtMin(a.minutos) + (a.manual ? ' · manual' : '') : null, a.reps ? fmtReps(a.reps) : null, fmtXp(a.xp)].filter(Boolean).join(' · ')}</div>
            </div>
            {!leitura && a.atributo === 'forca' && !ativa && (
              <Button variant="secondary" iconOnly label={`Lançar mais repetições de ${a.titulo}`}
                onClick={() => abrir({ tipo: 'avulsa', inicial: alvo.avulsa })}>
                <Plus size={20} aria-hidden="true" />
              </Button>
            )}
            {!leitura && (a.atributo !== 'forca' || ativa) && (
              <Button variant={ativa ? 'primary' : 'secondary'} iconOnly label={ativa ? `Pausar ${a.titulo}` : `Continuar ${a.titulo}`}
                aria-pressed={ativa} onClick={() => alternar(e, alvo, a.chave, a.titulo)}>
                {ativa ? <Pause size={20} aria-hidden="true" /> : <Play size={20} aria-hidden="true" />}
              </Button>
            )}
          </div>
        );
      })}
    </section>
  );
}

function AntesDoInicio({ e }: { e: Estado }) {
  const faltam = difDias(e.hoje, e.programa.inicio);
  const missoes = e.missoesDoDia(e.programa.inicio);
  return (
    <div class="g-stack" style={{ gap: 'var(--s-4)' }}>
      <div class="g-row" style={{ justifyContent: 'space-between' }}>
        <span class="t-label g-muted">{dataCurta(e.hoje)}</span>
        <Button variant="ghost" iconOnly label="Ajustes" onClick={() => ir('ajustes')} style={{ color: 'var(--c-text-muted)' }}><SettingsIcon size={20} aria-hidden="true" /></Button>
      </div>
      <SistemaPanel title={faltam === 1 ? 'O programa começa amanhã' : `O programa começa em ${faltam} dias`}
        aside={<span class="g-tag g-tag--accent">Hard</span>}>
        <p class="t-sm" style={{ margin: 0 }}>
          Dia 1 de {e.totalDias}: {nomeDiaSemana(e.programa.inicio, true)}, {dataNumerica(e.programa.inicio)}. Fim em {dataNumerica(e.programa.fim)}.
        </p>
        <ul class="g-sistema__list">
          <li><span>Antes de começar</span><span class="g-muted">checklist</span></li>
          <li><span>Instalar na tela de início e abrir por lá</span></li>
          <li><span>Configurar o sync nos Ajustes</span></li>
          <li><span>Lembretes de 06:00 e 22:30 no iPhone</span></li>
        </ul>
      </SistemaPanel>
      <section aria-labelledby="h-previa" class="g-stack">
        <h2 id="h-previa" class="t-label g-muted" style={{ margin: 0 }}>Missões do dia 1</h2>
        {missoes.map((def) => (
          <TaskRow key={def.missao} {...propsTaskRow(e, { id: def.missao, def, status: 'futura', realMin: 0, bancoMin: 0, manual: false, cumprida: false, andamento: false, checkin: null, janelaAberta: false, xp: 0, excedenteMin: 0 }, e.programa.inicio, true)}
            status="futura" onOpen={() => ir(`missao/${def.missao}`)} />
        ))}
        <Button variant="ghost" onClick={() => ir('missao/nova')}><Plus size={18} aria-hidden="true" />Nova missão</Button>
      </section>
    </div>
  );
}

export function Hoje({ dia: param }: { dia?: string }) {
  const e = useEstado();
  if (e.antesDoInicio) return <AntesDoInicio e={e} />;
  const ultimo = e.hoje < e.programa.fim ? e.hoje : e.programa.fim;
  const dia = param && e.dias.has(param) ? param : ultimo;
  const d = e.dias.get(dia)!;
  const leitura = dia !== e.hoje;
  const leituraParam = !!param && param !== e.hoje;
  const ordenadas = d.missoes;

  return (
    <div class="g-stack" style={{ gap: 'var(--s-4)' }}>
      <DayHeader dia={d.n} total={e.totalDias} semana={d.semana} semanas={e.totalSemanas} data={dataCurta(dia)}
        progresso={d.programadas ? d.cumpridas / d.programadas : 0} cumpridas={d.cumpridas} programadas={d.programadas}
        sequencia={{ dias: e.sequencia.atual, state: e.sequencia.estado }} hardMode passe={!!d.passe} dispensa={!!d.dispensa}
        trilha={Array.from({ length: e.totalDias }, (_, i) => estadoNoStrip(e, somaDias(e.programa.inicio, i)))} trilhaSel={d.n - 1}
        linha={linhaDoDia(e, d, leitura)}
        onSettings={() => ir('ajustes')} />
      <Semana e={e} dia={dia} />

      {e.depoisDoFim && !leituraParam && <Fechamento />}

      {leitura && (
        <div class="a-banner" role="note">
          <span><CalendarClock size={16} aria-hidden="true" style={{ verticalAlign: 'text-bottom' }} /> Dia {d.n}, {dataCurta(dia)} · só leitura</span>
          {!e.depoisDoFim && <Button variant="ghost" size="sm" onClick={() => ir('hoje')}>Ir para hoje</Button>}
        </div>
      )}

      {d.passe && (
        <div class="a-banner" role="note"><span><Ticket size={16} aria-hidden="true" style={{ verticalAlign: 'text-bottom' }} /> Passe de descanso usado. O dia conta para a sequência.</span></div>
      )}

      {d.dispensa && (
        <div class="a-banner" role="note"><span><Stethoscope size={16} aria-hidden="true" style={{ verticalAlign: 'text-bottom' }} /> Dispensa médica: as missões físicas {leitura ? 'deste dia ficaram' : 'de hoje estão'} dispensadas. Estudo, leitura e check-ins seguem valendo.</span></div>
      )}

      <section aria-labelledby="h-missoes" class="g-stack">
        <div class="a-secao">
          <h2 id="h-missoes" class="t-label g-muted">Missões do dia</h2>
          <span class="g-mono t-xs g-muted g-num" aria-hidden="true">{d.cumpridas}/{d.programadas}</span>
        </div>
        {ordenadas.map((m) => (
          <TaskRow key={m.id} {...propsTaskRow(e, m, dia, leitura)}
            onOpen={() => abrir({ tipo: 'opcoes', missao: m.id, dia })}
            onAction={() => {
              if (m.def.modo === 'checkin') return abrir({ tipo: 'checkin', missao: m.id });
              const extra = m.id === 'forca' ? { variante: d.variante } : {};
              return alternar(e, { missao: m.id }, m.id, m.def.titulo, extra);
            }} />
        ))}
        {d.penalidade && <Penalidade e={e} d={d} leitura={leitura} />}
        {ordenadas.length === 0 && <div class="g-empty"><p style={{ margin: 0 }}>Nenhuma missão programada para este dia.</p></div>}
      </section>

      <div class="a-resumo-xp" aria-live="polite">
        <span>XP do dia</span>
        <span>
          <strong>{fmtXp(d.xp)}</strong>
          {!leitura && d.status !== 'cumprido' && d.status !== 'passe' && <span> · completo vale {fmtXp(d.bonusPossivel)}</span>}
          {d.xpBonus > 0 && <span> · Missão Diária {fmtXp(d.xpBonus)}</span>}
        </span>
      </div>

      <Bonus d={d} leitura={leitura} />

      <Avulsas e={e} d={d} leitura={leitura} />

      {!leitura && <Button variant="ghost" onClick={() => ir('missao/nova')}><Plus size={18} aria-hidden="true" />Nova missão</Button>}
    </div>
  );
}
