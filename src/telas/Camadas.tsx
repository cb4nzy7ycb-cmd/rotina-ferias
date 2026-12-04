// Folhas e modais: S12 opções da missão, check-in com desafio, lançar tempo, banco, histórico,
// treino do dia, registro de avulsa e confirmação destrutiva.
import { useMemo, useState } from 'preact/hooks';
import {
  Play, Pause, PenLine, PiggyBank, Ticket, Pencil, Archive, History, Dumbbell, Sunrise, Moon, Undo2, Clock, Check,
} from 'lucide-preact';
import { useEstado, todosEventos } from '../dados/store';
import type { Estado } from '../regras/derivar';
import type { Alvo, Atributo, CategoriaAvulsa, GrupoTreino } from '../dados/tipos';
import { BottomSheet, SheetItem, Modal } from '../ui/Overlay';
import { Button, HoldButton } from '../ui/Button';
import { Field, Stepper, Segmented, TimeField } from '../ui/Form';
import { abrir, fechar, ir, useCamada, type Camada } from '../app/estado-ui';
import { executar } from '../app/executar';
import {
  bancoPossivel, checkIn, corrigirSessao, desfazer, iniciarCronometro, lancarTempo, pararCronometro, registrarTreino, usarBanco, usarPasse, arquivarMissao,
} from '../dados/comandos';
import { tituloMissao, NOME_VARIANTE, fmtXp } from '../app/util';
import { dataNumerica, diaSemana, fmtMin, horaLocal, horaParaMin, meiaNoiteDoDia } from '../regras/tempo';
import { CATEGORIAS, MISSAO_PENALIDADE, REGRAS } from '../regras/constantes';
import { TREINO_CASA, GRUPOS } from '../regras/treinoCasa';
import { ATRIBUTOS } from '../ui/icons';
import { chaveAlvo } from '../regras/derivar';

const STATUS_TXT: Record<string, string> = {
  afazer: 'a fazer', andamento: 'em andamento', cumprida: 'cumprida', banco: 'cumprida com banco', perdida: 'perdida',
  dispensada: 'dispensada', futura: 'ainda não',
};

// ---------------------------------------------------------------------------
// S12 opções da missão

function Opcoes({ e, missao, dia }: { e: Estado; missao: string; dia: string }) {
  const d = e.dias.get(dia);
  const m = d?.missoes.find((x) => x.id === missao);
  if (!d || !m) return null;
  const hoje = dia === e.hoje;
  const rodando = e.cronometro?.chave === missao;
  const timer = m.def.modo === 'cronometro';
  const b = hoje && timer ? bancoPossivel(missao) : { max: 0, motivo: '' };
  const saldo = e.banco[missao];
  const titulo = m.def.titulo;
  return (
    <BottomSheet title={`${titulo} · ${STATUS_TXT[m.status]}`} onClose={fechar}>
      <ul class="g-list">
        {hoje && timer && (
          <SheetItem icon={rodando ? <Pause size={20} /> : <Play size={20} />} label={rodando ? 'Pausar cronômetro' : 'Iniciar cronômetro'}
            hint={rodando ? undefined : e.cronometro ? 'pausa o que está rodando' : undefined}
            onClick={async () => {
              fechar();
              if (rodando) await executar(() => pararCronometro('pausa'), `${titulo}: pausado`);
              else await executar(() => iniciarCronometro({ missao }, missao === 'forca' ? { variante: d.variante } : {}));
            }} />
        )}
        {hoje && !timer && !m.checkin && (
          <SheetItem icon={missao === 'recolher' ? <Moon size={20} /> : <Sunrise size={20} />} label="Fazer check-in"
            hint={m.janelaAberta ? `alvo ${m.def.alvoHora}` : `janela ${m.def.janela?.de} a ${m.def.janela?.ate}`}
            disabled={!m.janelaAberta} onClick={() => abrir({ tipo: 'checkin', missao })} />
        )}
        {hoje && timer && (
          <SheetItem icon={<PenLine size={20} />} label="Lançar tempo à mão" hint="estudo longe do celular; fica marcado como manual"
            onClick={() => abrir({ tipo: 'lancar', alvo: { missao }, titulo })} />
        )}
        {hoje && timer && (
          <SheetItem icon={<PiggyBank size={20} />} label="Compensar com banco"
            hint={b.max > 0 ? `cobre até ${b.max} min hoje` : b.motivo}
            end={saldo?.saldoMin ? `${fmtMin(saldo.saldoMin)}${saldo.venceEm ? ` · vence ${dataNumerica(saldo.venceEm)}` : ''}` : undefined}
            disabled={b.max <= 0} onClick={() => abrir({ tipo: 'banco', missao })} />
        )}
        {hoje && missao === 'forca' && (
          <SheetItem icon={<Dumbbell size={20} />} label="Treino do dia" hint={NOME_VARIANTE[d.variante]} onClick={() => abrir({ tipo: 'treino' })} />
        )}
        <SheetItem icon={<History size={20} />} label="Histórico do dia" hint={hoje ? 'desfazer ou ajustar registros' : 'só leitura'}
          onClick={() => abrir({ tipo: 'historico', missao, dia, titulo })} />
        {hoje && (
          <SheetItem icon={<Ticket size={20} />} label="Usar passe de descanso" hint="dispensa o dia inteiro, sem penalidade"
            end={`${e.passesRestantes} de ${e.programa.passes}`} disabled={e.passesRestantes <= 0 || !!d.passe}
            onClick={() => abrir({
              tipo: 'confirmar', titulo: 'Usar passe de descanso?', acao: 'Usar passe',
              texto: `O dia ${d.n} fica dispensado: conta para a sequência, sem penalidade e sem o bônus da Missão Diária. Restam ${e.passesRestantes} de ${e.programa.passes}; cada passe guardado vale ${REGRAS.passe.xpPorPasseNaoUsado} XP no dia ${e.totalDias}.`,
              onSim: () => executar(() => usarPasse(), 'Passe de descanso usado'),
            })} />
        )}
        <SheetItem icon={<Pencil size={20} />} label="Editar missão" hint="vale a partir de amanhã" onClick={() => { fechar(); ir(`missao/${missao}`); }} />
        <SheetItem icon={<Archive size={20} />} label="Arquivar missão" hint="some a partir de amanhã; o histórico fica" danger
          onClick={() => abrir({
            tipo: 'confirmar', titulo: `Arquivar ${titulo}?`, acao: 'Arquivar', perigo: true,
            texto: 'A missão deixa de aparecer a partir de amanhã. O que já foi feito continua nos totais e no histórico.',
            onSim: () => executar(() => arquivarMissao(missao), `${titulo} arquivada`),
          })} />
      </ul>
    </BottomSheet>
  );
}

function OpcoesPenalidade({ e, dia }: { e: Estado; dia: string }) {
  const p = e.dias.get(dia)?.penalidade;
  if (!p) return null;
  const hoje = dia === e.hoje;
  const rodando = e.cronometro?.chave === MISSAO_PENALIDADE;
  return (
    <BottomSheet title="Missão de Penalidade" onClose={fechar}>
      <p class="t-sm g-muted" style={{ margin: '0 0 var(--s-2)' }}>
        O dia {dataNumerica(p.origem)} não foi cumprido. Faça +{p.metaMin} min de {p.tipo === 'cardio' ? 'cardio' : 'estudo'} até a virada, ou perca {Math.abs(REGRAS.penalidade.xpSeFalhar)} XP.
        Este tempo não conta para a meta regular nem para o banco.
      </p>
      <ul class="g-list">
        {hoje && (
          <SheetItem icon={rodando ? <Pause size={20} /> : <Play size={20} />} label={rodando ? 'Pausar cronômetro' : 'Iniciar cronômetro'}
            onClick={async () => { fechar(); await executar(() => (rodando ? pararCronometro('pausa') : iniciarCronometro({ missao: MISSAO_PENALIDADE }))); }} />
        )}
        {hoje && <SheetItem icon={<PenLine size={20} />} label="Lançar tempo à mão" onClick={() => abrir({ tipo: 'lancar', alvo: { missao: MISSAO_PENALIDADE }, titulo: 'Penalidade' })} />}
        <SheetItem icon={<History size={20} />} label="Histórico do dia" onClick={() => abrir({ tipo: 'historico', missao: MISSAO_PENALIDADE, dia, titulo: 'Penalidade' })} />
      </ul>
    </BottomSheet>
  );
}

// ---------------------------------------------------------------------------
// Check-in: segurar 1,5 s e resolver uma soma

const novaConta = () => {
  const a = 10 + Math.floor(Math.random() * 90), b = 10 + Math.floor(Math.random() * 90);
  return { a, b };
};

function CheckinModal({ e, missao }: { e: Estado; missao: string }) {
  const [etapa, setEtapa] = useState<'segurar' | 'conta'>('segurar');
  const [conta, setConta] = useState(novaConta);
  const [resp, setResp] = useState('');
  const [erro, setErro] = useState<string>();
  const m = e.dias.get(e.hoje)?.missoes.find((x) => x.id === missao);
  if (!m) return null;
  const recolher = missao === 'recolher';
  const enviar = async (ev: Event) => {
    ev.preventDefault();
    if (Number(resp) !== conta.a + conta.b) {
      setErro('Resposta errada. Outra conta.');
      setConta(novaConta()); setResp('');
      return;
    }
    fechar();
    await executar(() => checkIn(missao, 'soma'), (evs) => `${m.def.titulo} às ${evs[0] ? horaLocal(evs[0].em, e.programa.tz) : ''}`);
  };
  return (
    <Modal title={m.def.titulo} onClose={fechar} labelledIcon={recolher ? <Moon size={28} aria-hidden="true" /> : <Sunrise size={28} aria-hidden="true" />}>
      {etapa === 'segurar' ? (
        <>
          <p class="t-sm g-muted" style={{ margin: 0 }}>Alvo {m.def.alvoHora}. Segure o botão para confirmar que está {recolher ? 'indo deitar' : 'acordado'}.</p>
          <HoldButton label={recolher ? 'Fui deitar' : 'Acordei'} sublabel="segure" onDone={() => setEtapa('conta')}
            icon={recolher ? <Moon size={22} aria-hidden="true" /> : <Sunrise size={22} aria-hidden="true" />} />
          <Button variant="ghost" onClick={fechar}>Cancelar</Button>
        </>
      ) : (
        <form onSubmit={enviar} class="g-stack" style={{ width: '100%' }}>
          <p class="a-desafio" style={{ margin: 0 }} aria-hidden="true">{conta.a} + {conta.b}</p>
          <Field label={`Quanto é ${conta.a} mais ${conta.b}?`} error={erro}>
            {(id, desc) => (
              <input id={id} class="g-input g-input--center" inputMode="numeric" pattern="[0-9]*" autoComplete="off" value={resp}
                aria-describedby={desc} aria-invalid={erro ? 'true' : undefined} autoFocus
                onInput={(x) => { setResp((x.target as HTMLInputElement).value.replace(/\D/g, '')); setErro(undefined); }} />
            )}
          </Field>
          <Button type="submit" block size="lg" disabled={!resp}>Confirmar</Button>
          <Button variant="ghost" onClick={fechar}>Cancelar</Button>
        </form>
      )}
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Lançar tempo e banco

function Lancar({ alvo, titulo }: { alvo: Alvo; titulo: string }) {
  const [min, setMin] = useState(30);
  const [nota, setNota] = useState('');
  return (
    <BottomSheet title={`Lançar tempo: ${titulo}`} onClose={fechar}>
      <div class="g-stack">
        <Stepper label="Minutos" value={min} onChange={setMin} step={5} min={5} max={600} />
        <Field label="Nota (opcional)" hint="Fica no histórico, marcado como manual.">
          {(id, desc) => <input id={id} class="g-input" maxLength={80} value={nota} aria-describedby={desc} onInput={(x) => setNota((x.target as HTMLInputElement).value)} />}
        </Field>
        <Button block size="lg" onClick={async () => { fechar(); await executar(() => lancarTempo(alvo, min, nota.trim() || undefined), `${titulo}: ${fmtMin(min)} lançados`); }}>
          Lançar {fmtMin(min)}
        </Button>
      </div>
    </BottomSheet>
  );
}

function Banco({ e, missao }: { e: Estado; missao: string }) {
  const b = bancoPossivel(missao);
  const [min, setMin] = useState(b.max);
  const titulo = tituloMissao(e, missao);
  return (
    <BottomSheet title={`Compensar ${titulo} com banco`} onClose={fechar}>
      <div class="g-stack">
        <p class="t-sm g-muted" style={{ margin: 0 }}>
          Saldo {fmtMin(e.banco[missao]?.saldoMin ?? 0)}. O banco cobre até metade da meta; o dia mantém a sequência e não tem penalidade, mas fica sem o bônus da Missão Diária.
        </p>
        <Stepper label="Minutos do banco" value={min} onChange={setMin} step={5} min={Math.min(5, b.max)} max={b.max} />
        <Button block size="lg" disabled={b.max <= 0} onClick={async () => { fechar(); await executar(() => usarBanco(missao, min), `${titulo}: ${fmtMin(min)} do banco`); }}>
          Usar {fmtMin(min)}
        </Button>
      </div>
    </BottomSheet>
  );
}

// ---------------------------------------------------------------------------
// Histórico do dia de uma missão (ou avulsa), com desfazer e ajuste de fim

function Historico({ e, missao, dia, titulo }: { e: Estado; missao: string; dia: string; titulo: string }) {
  const d = e.dias.get(dia);
  const [ajuste, setAjuste] = useState<{ inicioId: string; hora: string } | null>(null);
  if (!d) return null;
  const hoje = dia === e.hoje;
  const tz = e.programa.tz;
  const itens: { id: string; em: number; texto: string; detalhe?: string; desfazer?: string; ajustar?: { inicioId: string; fim: number } }[] = [];
  const vistos = new Set<string>();
  const diaDoInicio = new Map(todosEventos().filter((x) => x.tipo === 'cronometro_iniciado').map((x) => [x.id, x.dia]));
  for (const t of d.trechos) {
    if (t.chave !== missao || vistos.has(t.inicioId + t.inicio)) continue;
    vistos.add(t.inicioId + t.inicio);
    // trecho que começou antes da virada: o registro é do dia anterior e não se desfaz daqui
    const deOntem = diaDoInicio.get(t.inicioId) !== dia;
    itens.push({
      id: t.inicioId + t.inicio, em: t.inicio,
      texto: `${horaLocal(t.inicio, tz)} a ${t.aberto ? 'agora' : horaLocal(t.fim, tz)} · ${fmtMin(t.minutos)}`,
      detalhe: [t.aberto ? 'rodando' : null, deOntem ? 'começou no dia anterior' : null, t.motivo === 'teto' ? 'encerrado no teto de 4 h' : null, t.corrigido ? 'fim ajustado' : null, t.variante ? NOME_VARIANTE[t.variante] : null].filter(Boolean).join(' · ') || 'cronômetro',
      desfazer: hoje && !deOntem ? t.inicioId : undefined,
      ajustar: hoje && !t.aberto ? { inicioId: t.inicioId, fim: t.fim } : undefined,
    });
  }
  for (const x of d.manuais) if (chaveAlvo(x.p.alvo) === missao) itens.push({ id: x.id, em: x.em, texto: `${fmtMin(x.p.minutos)} lançados às ${horaLocal(x.em, tz)}`, detalhe: `manual${x.p.nota ? ` · ${x.p.nota}` : ''}`, desfazer: hoje ? x.id : undefined });
  for (const x of d.checkins) if (x.p.missao === missao) {
    const pct = d.missoes.find((m) => m.id === missao)?.checkin?.pct;
    itens.push({ id: x.id, em: x.em, texto: `Check-in às ${horaLocal(x.em, tz)}`, detalhe: pct != null ? `${Math.round(pct * 100)}% do XP` : undefined, desfazer: hoje ? x.id : undefined });
  }
  for (const x of d.bancos) if (x.p.missao === missao) itens.push({ id: x.id, em: x.em, texto: `${fmtMin(x.p.minutos)} do banco`, detalhe: `às ${horaLocal(x.em, tz)}`, desfazer: hoje ? x.id : undefined });
  itens.sort((a, b) => a.em - b.em);

  return (
    <BottomSheet title={`Histórico: ${titulo}`} onClose={fechar}>
      <p class="t-xs g-muted" style={{ margin: '0 0 var(--s-2)' }}>Dia {d.n}, {dataNumerica(dia)}{hoje ? '' : ' · só leitura'}</p>
      {itens.length === 0 && <div class="g-empty" style={{ padding: 'var(--s-6) 0' }}><Clock size={28} aria-hidden="true" /><span>Nada registrado neste dia.</span></div>}
      <ul class="a-hist">
        {itens.map((it) => (
          <li key={it.id}>
            <span>{it.texto}{it.detalhe && <small>{it.detalhe}</small>}</span>
            <span class="g-row">
              {it.ajustar && <Button variant="ghost" size="sm" onClick={() => setAjuste({ inicioId: it.ajustar!.inicioId, hora: horaLocal(it.ajustar!.fim, tz) })}>Ajustar fim</Button>}
              {it.desfazer && (
                <Button variant="ghost" size="sm" iconOnly label={`Desfazer: ${it.texto}`}
                  onClick={async () => { await executar(() => desfazer(it.desfazer!), 'Registro desfeito'); }}>
                  <Undo2 size={18} aria-hidden="true" />
                </Button>
              )}
            </span>
          </li>
        ))}
      </ul>
      {ajuste && (
        <form class="g-stack" style={{ marginTop: 'var(--s-3)' }} onSubmit={async (ev) => {
          ev.preventDefault();
          const ini = todosEventos().find((x) => x.id === ajuste.inicioId)!;
          let fim = meiaNoiteDoDia(dia, tz) + horaParaMin(ajuste.hora) * 60_000;
          if (fim < ini.em) fim += 86_400_000; // passou da meia-noite
          if (await executar(() => corrigirSessao(ajuste.inicioId, fim), 'Fim do trecho ajustado')) setAjuste(null);
        }}>
          <Field label="Novo horário de fim">{(id, desc) => <TimeField id={id} value={ajuste.hora} describedBy={desc} onChange={(h) => setAjuste({ ...ajuste, hora: h })} />}</Field>
          <div class="g-row"><Button type="submit">Salvar</Button><Button variant="ghost" onClick={() => setAjuste(null)}>Cancelar</Button></div>
        </form>
      )}
    </BottomSheet>
  );
}

// ---------------------------------------------------------------------------
// Treino do dia: grupos na academia, treino fixo em casa

function Treino({ e }: { e: Estado }) {
  const d = e.dias.get(e.hoje);
  const [grupos, setGrupos] = useState<GrupoTreino[]>([]);
  if (!d) return null;
  const dow = diaSemana(e.hoje);
  const casa = d.variante === 'casa';
  const plano = dow !== 7 ? TREINO_CASA[dow as 1] : null;
  const feitos = d.treinos;
  return (
    <BottomSheet title={`Treino de hoje · ${NOME_VARIANTE[d.variante]}`} onClose={fechar}>
      <div class="g-stack">
        {feitos.length > 0 && (
          <p class="t-sm s-success" style={{ margin: 0, display: 'flex', gap: 'var(--s-2)', alignItems: 'center' }}>
            <Check size={16} aria-hidden="true" />Registrado: {feitos.map((t) => (t.p.variante === 'casa' ? 'treino em casa' : t.p.grupos.map((g) => GRUPOS.find((x) => x.valor === g)?.nome).join(', ') || 'academia')).join(' · ')}
          </p>
        )}
        {casa && plano && (
          <>
            <p class="t-sm" style={{ margin: 0 }}><strong>{plano.foco}</strong><br /><span class="g-muted">Aquecimento: {plano.aquecimento}</span></p>
            <ul class="a-exercicios">
              {plano.blocos.map((x) => <li key={x.nome}><span>{x.nome}{x.nota && <small>{x.nota}</small>}</span><span class="g-num g-muted">{x.series} × {x.reps}</span></li>)}
            </ul>
            <p class="t-xs g-muted" style={{ margin: 0 }}>{plano.descanso}. A meta segue no cronômetro: {fmtMin(d.missoes.find((m) => m.id === 'forca')?.def.metaMin ?? 60)}.</p>
            <Button block onClick={async () => { fechar(); await executar(() => registrarTreino('casa', []), 'Treino em casa registrado'); }}>Marcar treino em casa feito</Button>
          </>
        )}
        {casa && !plano && <p class="t-sm g-muted" style={{ margin: 0 }}>Domingo sem treino programado.</p>}
        {!casa && (
          <>
            <p class="t-sm g-muted" style={{ margin: 0 }}>Quais grupos você treinou hoje?</p>
            <div class="a-chips" role="group" aria-label="Grupos treinados">
              {GRUPOS.map((g) => (
                <button key={g.valor} type="button" aria-pressed={grupos.includes(g.valor)}
                  onClick={() => setGrupos(grupos.includes(g.valor) ? grupos.filter((x) => x !== g.valor) : [...grupos, g.valor])}>{g.nome}</button>
              ))}
            </div>
            <Button block disabled={!grupos.length} onClick={async () => { fechar(); await executar(() => registrarTreino('academia', grupos), 'Treino registrado'); }}>Registrar grupos</Button>
          </>
        )}
        <p class="t-xs g-muted" style={{ margin: 0 }}>Recesso da academia: nos Ajustes. Durante o recesso, o treino vira Em casa sozinho.</p>
      </div>
    </BottomSheet>
  );
}

// ---------------------------------------------------------------------------
// Registrar avulsa

function Avulsa({ e }: { e: Estado }) {
  const recentes = useMemo(() => {
    const m = new Map<string, Extract<Alvo, { avulsa: unknown }>['avulsa']>();
    for (const x of [...todosEventos()].reverse()) {
      if ((x.tipo === 'cronometro_iniciado' || x.tipo === 'tempo_manual') && 'avulsa' in x.p.alvo && !m.has(x.p.alvo.avulsa.titulo)) m.set(x.p.alvo.avulsa.titulo, x.p.alvo.avulsa);
      if (m.size >= 4) break;
    }
    return [...m.values()];
  }, []);
  const [titulo, setTitulo] = useState('');
  const [cat, setCat] = useState<CategoriaAvulsa>('faculdade');
  const [attr, setAttr] = useState<Atributo>(REGRAS.atributoAvulsa.faculdade);
  const [min, setMin] = useState(30);
  const [erro, setErro] = useState<string>();
  const alvo = (): Alvo | null => {
    const t = titulo.trim();
    if (!t) { setErro('Dê um título à atividade.'); return null; }
    return { avulsa: { titulo: t.slice(0, 60), categoria: cat, atributo: attr } };
  };
  return (
    <BottomSheet title="Registrar avulsa" onClose={fechar}>
      <div class="g-stack">
        {recentes.length > 0 && (
          <div class="a-chips" role="group" aria-label="Recentes">
            {recentes.map((r) => <button key={r.titulo} type="button" onClick={() => { setTitulo(r.titulo); setCat(r.categoria); setAttr(r.atributo); setErro(undefined); }}>{r.titulo}</button>)}
          </div>
        )}
        <Field label="Atividade" error={erro} hint="Fica fora das metas das missões e rende XP próprio.">
          {(id, desc) => <input id={id} class="g-input" maxLength={60} value={titulo} aria-describedby={desc} aria-invalid={erro ? 'true' : undefined}
            onInput={(x) => { setTitulo((x.target as HTMLInputElement).value); setErro(undefined); }} />}
        </Field>
        <Segmented label="Categoria" value={cat} onChange={(c) => { setCat(c); setAttr(REGRAS.atributoAvulsa[c]); }}
          options={(Object.keys(CATEGORIAS) as CategoriaAvulsa[]).map((c) => ({ value: c, label: CATEGORIAS[c] }))} />
        <div class="g-field">
          <span class="g-field__label" id="lbl-attr-avulsa">Atributo</span>
          <div class="a-grid-attr" role="radiogroup" aria-labelledby="lbl-attr-avulsa">
            {(Object.keys(ATRIBUTOS) as Atributo[]).map((a) => (
              <button key={a} type="button" role="radio" aria-checked={attr === a} onClick={() => setAttr(a)}>{ATRIBUTOS[a].nome}</button>
            ))}
          </div>
        </div>
        <Button block size="lg" onClick={async () => { const a = alvo(); if (!a) return; fechar(); await executar(() => iniciarCronometro(a)); }}>
          <Play size={18} aria-hidden="true" />Iniciar cronômetro
        </Button>
        <Stepper label="Minutos para lançar" value={min} onChange={setMin} step={15} min={5} max={600} />
        <Button block variant="secondary" onClick={async () => { const a = alvo(); if (!a) return; fechar(); await executar(() => lancarTempo(a, min), `${titulo.trim()}: ${fmtMin(min)}`); }}>
          <PenLine size={18} aria-hidden="true" />Lançar {fmtMin(min)} à mão
        </Button>
        <p class="t-xs g-muted" style={{ margin: 0 }}>{fmtXp(min * REGRAS.avulsaXpPorMin)} por {fmtMin(min)}, em {ATRIBUTOS[attr].nome}. {e.cronometro ? 'Iniciar pausa o cronômetro que está rodando.' : ''}</p>
      </div>
    </BottomSheet>
  );
}

// ---------------------------------------------------------------------------

function Confirmar({ c }: { c: Extract<Camada, { tipo: 'confirmar' }> }) {
  return (
    <Modal title={c.titulo} onClose={fechar}>
      <p class="t-sm g-muted" style={{ margin: 0 }}>{c.texto}</p>
      <div class="g-stack" style={{ width: '100%' }}>
        {/* o botão seguro vem primeiro e recebe o foco */}
        <Button variant="secondary" block onClick={fechar}>Cancelar</Button>
        <Button variant={c.perigo ? 'danger' : 'primary'} block onClick={async () => { fechar(); await c.onSim(); }}>{c.acao}</Button>
      </div>
    </Modal>
  );
}

export function Camadas() {
  const c = useCamada();
  const e = useEstado();
  if (!c) return null;
  switch (c.tipo) {
    case 'opcoes': return <Opcoes e={e} missao={c.missao} dia={c.dia} />;
    case 'penalidade': return <OpcoesPenalidade e={e} dia={c.dia} />;
    case 'checkin': return <CheckinModal e={e} missao={c.missao} />;
    case 'lancar': return <Lancar alvo={c.alvo} titulo={c.titulo} />;
    case 'banco': return <Banco e={e} missao={c.missao} />;
    case 'historico': return <Historico e={e} missao={c.missao} dia={c.dia} titulo={c.titulo} />;
    case 'treino': return <Treino e={e} />;
    case 'avulsa': return <Avulsa e={e} />;
    case 'confirmar': return <Confirmar c={c} />;
  }
}
