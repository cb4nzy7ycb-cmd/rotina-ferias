// Painel do Sistema: fechamento do dia, penalidade, sequência (S18), abertura do dia,
// trecho além do teto. Depois, a celebração de nível e de rank (S14).
import { useEffect, useRef, useState } from 'preact/hooks';
import { Trophy } from 'lucide-preact';
import { useEstado, todosEventos } from '../dados/store';
import { lerKv, gravarKv } from '../dados/db';
import type { Estado, MissaoDoDia } from '../regras/derivar';
import { Modal, SistemaPanel } from '../ui/Overlay';
import { Button } from '../ui/Button';
import { Field, TimeField } from '../ui/Form';
import { RankBadge } from '../ui/Status';
import { StreakBadge } from '../ui/Day';
import { avisar } from '../app/estado-ui';
import { executar } from '../app/executar';
import { corrigirSessao } from '../dados/comandos';
import { tituloAlvo, fmtXp } from '../app/util';
import { dataNumerica, fmtMin, horaLocal, horaParaMin, meiaNoiteDoDia, somaDias } from '../regras/tempo';
import { REGRAS } from '../regras/constantes';
import { titulos } from '../regras/titulos';
import { Award } from 'lucide-preact';

const STATUS_DIA: Record<string, string> = {
  cumprido: 'cumprido', cumprido_com_banco: 'cumprido com banco', passe: 'dispensado com passe', falhou: 'não cumprido', em_andamento: 'em andamento',
};

type Fila = { tipo: 'teto'; inicioId: string } | { tipo: 'dia'; desde: string | null } | { tipo: 'nivel'; nivel: number; rank: string; rankSubiu: boolean } | { tipo: 'titulos'; ids: string[] };

function PainelTeto({ e, inicioId, onFim }: { e: Estado; inicioId: string; onFim: () => void }) {
  const ini = todosEventos().find((x) => x.id === inicioId);
  const fimTeto = ini ? ini.em + REGRAS.cronometro.tetoPorTrechoMin * 60_000 : 0;
  const [hora, setHora] = useState(ini ? horaLocal(fimTeto, e.programa.tz) : '00:00');
  if (!ini || ini.tipo !== 'cronometro_iniciado') { onFim(); return null; }
  const titulo = tituloAlvo(e, ini.p.alvo);
  const salvar = async () => {
    const dia = e.diaDe(ini.em);
    let fim = meiaNoiteDoDia(dia, e.programa.tz) + horaParaMin(hora) * 60_000;
    while (fim < ini.em) fim += 86_400_000;
    if (Math.abs(fim - fimTeto) > 30_000) await executar(() => corrigirSessao(inicioId, fim), 'Fim do trecho ajustado');
    onFim();
  };
  return (
    <Modal title="Cronômetro além do teto">
      <SistemaPanel title={`${titulo} passou de 4 h`} tone="warning">
        <p class="t-sm" style={{ margin: 0, textAlign: 'left' }}>
          O trecho começou às {horaLocal(ini.em, e.programa.tz)} e foi encerrado no teto, às {horaLocal(fimTeto, e.programa.tz)}. Se parou antes, informe o horário real.
        </p>
        <Field label="Horário de fim">{(id, desc) => <TimeField id={id} value={hora} describedBy={desc} onChange={setHora} />}</Field>
      </SistemaPanel>
      <Button block onClick={salvar}>Confirmar</Button>
    </Modal>
  );
}

function PainelDia({ e, desde, onFim }: { e: Estado; desde: string | null; onFim: () => void }) {
  const hoje = e.dias.get(e.hoje);
  const ontem = e.dias.get(somaDias(e.hoje, -1));
  const fechados = desde ? [...e.dias.values()].filter((d) => d.fechado && d.dia >= desde) : ontem ? [ontem] : [];
  const ultimo = fechados[fechados.length - 1];
  const varios = fechados.length > 1;
  if (!hoje) { onFim(); return null; }
  const metaTxt = (m: MissaoDoDia) =>
    m.def.modo === 'checkin' ? `até ${m.def.alvoHora}` : fmtMin(m.def.metaMin ?? 0);
  return (
    <Modal title={`Dia ${hoje.n} aberto`} onClose={onFim}>
      <div class="g-stack" style={{ width: '100%', textAlign: 'left' }}>
        {ultimo && (
          <SistemaPanel kicker="Sistema" title={varios ? `${fechados.length} dias fechados` : `Dia ${ultimo.n} ${STATUS_DIA[ultimo.status]}`}
            tone={fechados.some((d) => d.status === 'falhou') ? 'warning' : undefined}
            aside={<StreakBadge dias={e.sequencia.atual} state={e.sequencia.estado} size={16} />}>
            <ul class="g-sistema__list">
              {varios
                ? fechados.map((d) => <li key={d.dia}><span>Dia {d.n} · {dataNumerica(d.dia)}</span><span>{STATUS_DIA[d.status]}</span></li>)
                : ultimo.missoes.map((m) => (
                  <li key={m.id}>
                    <span>{m.def.titulo}</span>
                    {m.dispensaMedica
                      ? <span class="g-muted">dispensa médica</span>
                      : <span class={m.cumprida ? 's-success' : 's-danger'}>{m.def.modo === 'checkin' ? (m.checkin ? m.checkin.hora : 'sem check-in') : fmtMin(m.realMin)}{m.bancoMin ? ' + banco' : ''}</span>}
                  </li>
                ))}
            </ul>
            <p class="g-sistema__reward">{fmtXp(fechados.reduce((s, d) => s + d.xp, 0))}{!varios && ultimo.xpBonus ? ` (Missão Diária ${fmtXp(ultimo.xpBonus)})` : ''}</p>
          </SistemaPanel>
        )}
        {hoje.penalidade && !hoje.penalidade.cumprida && (
          <SistemaPanel kicker="Hard Mode" title="Missão de Penalidade" tone="warning">
            <p class="t-sm" style={{ margin: 0 }}>
              {hoje.penalidade.titulo} até a virada. {hoje.penalidade.detalhe} Se não cumprir, {fmtXp(REGRAS.penalidade.xpSeFalhar)}.
            </p>
          </SistemaPanel>
        )}
        {e.sequencia.estado === 'perdida' && ultimo?.status === 'falhou' && (
          <p class="t-sm g-muted" style={{ margin: 0 }}>Sequência zerada. O recorde continua em {e.sequencia.recorde} {e.sequencia.recorde === 1 ? 'dia' : 'dias'}.</p>
        )}
        <SistemaPanel kicker="Missão Diária" title={`Dia ${hoje.n}/${e.totalDias} · Semana ${hoje.semana}/${e.totalSemanas}`}>
          <ul class="g-sistema__list">
            {hoje.missoes.map((m) => <li key={m.id}><span>{m.def.titulo}</span><span class="g-muted">{metaTxt(m)}</span></li>)}
          </ul>
          <p class="g-sistema__reward">Completo sem banco: {fmtXp(hoje.bonusPossivel)}</p>
        </SistemaPanel>
      </div>
      <Button block size="lg" onClick={onFim}>Começar</Button>
    </Modal>
  );
}

function ModalNivel({ nivel, rank, rankSubiu, onFim }: { nivel: number; rank: string; rankSubiu: boolean; onFim: () => void }) {
  return (
    <Modal title={rankSubiu ? `Rank ${rank}` : `Nível ${nivel}`} onClose={onFim}
      labelledIcon={rankSubiu ? <RankBadge rank={rank as 'E'} large /> : <Trophy size={40} aria-hidden="true" class="s-success" />}>
      <p class="t-sm g-muted" style={{ margin: 0 }}>
        {rankSubiu ? `O Sistema reconhece o rank ${rank}. Nível ${nivel}.` : `Subiu para o nível ${nivel}. A constância rende mais que o pico.`}
      </p>
      <Button block onClick={onFim}>Continuar</Button>
    </Modal>
  );
}

const ORDEM_RANK = ['E', 'D', 'C', 'B', 'A', 'S'];

async function marcarTitulos(ids: string[]) {
  const vistos = await lerKv<string[]>('ui.titulosVistos', []);
  await gravarKv('ui.titulosVistos', [...new Set([...vistos, ...ids])]);
}

export function PainelHost() {
  const e = useEstado();
  const [fila, setFila] = useState<Fila | null>(null);
  const verificando = useRef(false);
  // BUG-v14-1: se o estado muda (ex.: a virada) durante uma verificação, ela é refeita ao terminar
  const pendente = useRef(false);
  const [rodada, setRodada] = useState(0);

  useEffect(() => {
    if (fila) return;
    if (verificando.current) { pendente.current = true; return; }
    verificando.current = true;
    (async () => {
      const teto = await lerKv<string | null>('aviso.teto', null);
      if (teto) return setFila({ tipo: 'teto', inicioId: teto });
      const visto = await lerKv<string | null>('ui.ultimoDiaVisto', null);
      if (!e.antesDoInicio && !e.depoisDoFim && e.dias.has(e.hoje) && (visto == null || visto < e.hoje)) {
        return setFila({ tipo: 'dia', desde: visto && visto >= e.programa.inicio ? visto : null });
      }
      const nivelVisto = await lerKv<number | null>('ui.nivelVisto', null);
      const rankVisto = await lerKv<string | null>('ui.rankVisto', null);
      if (nivelVisto == null || rankVisto == null) {
        await gravarKv('ui.nivelVisto', e.nivel); await gravarKv('ui.rankVisto', e.rank);
      } else if (e.nivel > nivelVisto || ORDEM_RANK.indexOf(e.rank) > ORDEM_RANK.indexOf(rankVisto)) {
        return setFila({ tipo: 'nivel', nivel: e.nivel, rank: e.rank, rankSubiu: ORDEM_RANK.indexOf(e.rank) > ORDEM_RANK.indexOf(rankVisto) });
      } else if (e.nivel < nivelVisto || ORDEM_RANK.indexOf(e.rank) < ORDEM_RANK.indexOf(rankVisto)) {
        // Hard Mode: nível e rank podem descer; registra sem celebrar
        await gravarKv('ui.nivelVisto', e.nivel); await gravarKv('ui.rankVisto', e.rank);
        // estender ou recomeçar também mudam o XP (passes guardados, programa novo): aí o aviso é neutro
        const progVisto = await lerKv<string | null>('ui.programaVisto', null);
        const mudouPrograma = progVisto != null && progVisto !== e.programaId;
        avisar({ texto: mudouPrograma || e.antesDoInicio || e.diaDoPrograma <= 1 ? `Nível ${e.nivel}, rank ${e.rank}` : `Nível ${e.nivel}, rank ${e.rank}: o Hard Mode tirou XP` });
      }
      await gravarKv('ui.programaVisto', e.programaId);
      // títulos novos (v1.1): na primeira vez, só registra os que já existem, sem anunciar
      const ganhos = titulos(e).filter((t) => t.conquistado).map((t) => t.id);
      const vistos = await lerKv<string[] | null>('ui.titulosVistos', null);
      if (vistos == null) await gravarKv('ui.titulosVistos', ganhos);
      else {
        const novos = ganhos.filter((id) => !vistos.includes(id));
        if (novos.length) return setFila({ tipo: 'titulos', ids: novos });
      }
    })().finally(() => {
      verificando.current = false;
      if (pendente.current) { pendente.current = false; setRodada((r) => r + 1); }
    });
  }, [e.hoje, e.nivel, e.rank, e.eventosVivos, fila, rodada]);

  if (!fila) return null;
  if (fila.tipo === 'teto') return <PainelTeto e={e} inicioId={fila.inicioId} onFim={async () => { await gravarKv('aviso.teto', null); setFila(null); }} />;
  if (fila.tipo === 'titulos') {
    const lista = titulos(e).filter((t) => fila.ids.includes(t.id) && t.conquistado);
    if (!lista.length) { void marcarTitulos(fila.ids).then(() => setFila(null)); return null; }
    return (
      <Modal title={lista.length === 1 ? `Título: ${lista[0].nome}` : `${lista.length} títulos novos`} onClose={async () => { await marcarTitulos(fila.ids); setFila(null); }}
        labelledIcon={<Award size={40} aria-hidden="true" class="s-success" />}>
        <ul class="g-sistema__list" style={{ width: '100%' }}>
          {lista.map((t) => <li key={t.id}><span>{t.nome}</span><span class="g-muted">{t.feito}</span></li>)}
        </ul>
        <p class="t-sm g-muted" style={{ margin: 0 }}>O Sistema reconhece o feito. Você pode exibir um título no Perfil.</p>
        <Button block onClick={async () => { await marcarTitulos(fila.ids); setFila(null); }}>Continuar</Button>
      </Modal>
    );
  }
  if (fila.tipo === 'dia') return <PainelDia e={e} desde={fila.desde} onFim={async () => { await gravarKv('ui.ultimoDiaVisto', e.hoje); setFila(null); }} />;
  // nível e rank ao vivo: se mais XP chegar com o modal aberto (restauração, sync), mostra o valor final, uma vez só
  const rankSubiu = fila.rankSubiu || ORDEM_RANK.indexOf(e.rank) > ORDEM_RANK.indexOf(fila.rank);
  return <ModalNivel nivel={e.nivel} rank={e.rank} rankSubiu={rankSubiu} onFim={async () => { await gravarKv('ui.nivelVisto', e.nivel); await gravarKv('ui.rankVisto', e.rank); setFila(null); }} />;
}

/** Toasts de transição: missão cumprida e dia completo, enquanto o app está aberto. */
export function TransicoesHost() {
  const e = useEstado();
  const prev = useRef<{ dia: string; cumpridas: Set<string>; status: string } | null>(null);
  useEffect(() => {
    const d = e.dias.get(e.hoje);
    if (!d) return;
    const cumpridas = new Set(d.missoes.filter((m) => m.cumprida).map((m) => m.id));
    const p = prev.current;
    if (p && p.dia === d.dia) {
      const novas = d.missoes.filter((m) => m.cumprida && !p.cumpridas.has(m.id));
      if (d.status === 'cumprido' && p.status !== 'cumprido') avisar({ texto: `Dia ${d.n} completo · Missão Diária`, xp: d.xpBonus });
      else if (novas.length === 1) avisar({ texto: `${novas[0].def.titulo} cumprida`, xp: novas[0].xp });
    }
    prev.current = { dia: d.dia, cumpridas, status: d.status };
  }, [e]);
  return null;
}
