// Rota /design.html: todos os primitivos isolados, com dados de exemplo. É a conferência do sistema visual.
import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { Timer, PiggyBank, Ticket, Pencil, Archive, Sunrise, Plus, TrendingUp, Award } from 'lucide-preact';
import tokens from '../styles/tokens.json';
import { Button, HoldButton } from '../ui/Button';
import { TaskRow, LiveTimer } from '../ui/TaskRow';
import { DayHeader, DayStrip, StreakBadge, type DiaStrip } from '../ui/Day';
import { LevelBlock, AttributeBar, StatTile, RankBadge, SyncIndicator, type SyncState } from '../ui/Status';
import { BottomSheet, SheetItem, Modal, SistemaPanel, Toast } from '../ui/Overlay';
import { Field, Stepper, Toggle, Segmented, WeekdayPicker, TimeField } from '../ui/Form';
import { TabBar, WeekBars, type Aba } from '../ui/Nav';
import { ICONE_MISSAO, type Atributo } from '../ui/icons';
import { ProgressBar, ProgressRing } from '../ui/Progress';

function Sec({ id, title, note, children }: { id: string; title: string; note?: string; children: ComponentChildren }) {
  return (
    <section id={id} class="g-stack" style={{ gap: 'var(--s-3)', marginTop: 'var(--s-8)' }}>
      <div>
        <h2 class="t-label s-accent" style={{ margin: 0 }}>{title}</h2>
        {note && <p class="t-sm g-muted" style={{ margin: 'var(--s-1) 0 0' }}>{note}</p>}
      </div>
      {children}
    </section>
  );
}

const SEMANA: DiaStrip[] = [
  { iso: '2026-12-14', dow: 'Seg', num: 14, estado: 'cumprido' },
  { iso: '2026-12-15', dow: 'Ter', num: 15, estado: 'falho' },
  { iso: '2026-12-16', dow: 'Qua', num: 16, estado: 'passe' },
  { iso: '2026-12-17', dow: 'Qui', num: 17, estado: 'cumprido' },
  { iso: '2026-12-18', dow: 'Sex', num: 18, estado: 'hoje' },
  { iso: '2026-12-19', dow: 'Sáb', num: 19, estado: 'futuro' },
  { iso: '2026-12-20', dow: 'Dom', num: 20, estado: 'futuro' },
];

export function DesignPage() {
  const [dia, setDia] = useState('2026-12-18');
  const [held, setHeld] = useState(false);
  const [resp, setResp] = useState('');
  const [min, setMin] = useState(45);
  const [tog, setTog] = useState(true);
  const [variante, setVariante] = useState<'academia' | 'casa'>('academia');
  const [dias, setDias] = useState([1, 2, 3, 4, 5, 6]);
  const [hora, setHora] = useState('03:00');
  const [aba, setAba] = useState<Aba>('hoje');
  const [loading, setLoading] = useState(false);

  const cores = Object.entries(tokens.color) as [string, string][];
  const attrs: [Atributo, number, number?][] = [['forca', 31], ['vigor', 18, 1], ['inteligencia', 64, 2], ['linguagem', 58, 2], ['sabedoria', 37], ['disciplina', 42, 1]];

  return (
    <main class="g-screen" style={{ paddingBottom: 'var(--s-16, 64px)' }}>
      <header class="g-row" style={{ gap: 'var(--s-4)' }}>
        <img src={`${import.meta.env.BASE_URL}icons/icon-192.png`} width={64} height={64} alt="" style={{ borderRadius: 14 }} />
        <div>
          <h1 class="t-xl" style={{ margin: 0 }}>Gradus</h1>
          <p class="t-sm g-muted" style={{ margin: 0 }}>Sistema visual v1 · tema escuro · 03/12/2026</p>
        </div>
      </header>

      <Sec id="cores" title="Cores (papéis)" note="Carmim cheio só como fundo de botão e selo. Texto, ícone, anel e foco em carmim claro.">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 'var(--s-2)' }}>
          {cores.map(([k, v]) => (
            <div key={k} class="g-stack" style={{ gap: '4px' }}>
              <div style={{ height: 40, borderRadius: 'var(--r-sm)', background: v, border: '1px solid var(--c-border)' }} />
              <span class="t-xs">{k}</span>
              <span class="t-xs g-muted g-mono">{v}</span>
            </div>
          ))}
        </div>
      </Sec>

      <Sec id="tipo" title="Tipografia" note="Fonte do sistema (SF no iPhone). Números tabulares.">
        <div class="g-card g-stack" style={{ gap: 'var(--s-2)' }}>
          <span class="t-display">Dia 12</span>
          <span class="t-timer">1:24:07</span>
          <span class="t-xl">Nível 9</span>
          <span class="t-lg">Missões de hoje</span>
          <span class="t-base">Texto corrido, 16 px, o mínimo para o Safari não dar zoom num campo.</span>
          <span class="t-sm g-muted">Meta e apoio, 14 px.</span>
          <span class="t-xs g-muted">Legenda, 12 px.</span>
          <span class="t-label s-accent">[ Sistema ]</span>
        </div>
      </Sec>

      <Sec id="hoje" title="S11 Hoje (composição)">
        <DayHeader dia={12} total={91} semana={2} semanas={13} data="sex · 18 dez" progresso={3 / 7} cumpridas={3} programadas={7}
          sequencia={{ dias: 4, state: 'ativa' }} hardMode onSettings={() => {}} />
        <DayStrip dias={SEMANA} selecionado={dia} onSelect={setDia} />
        <SistemaPanel title="Dia 12 aberto" aside={<span class="t-xs g-num">7 missões</span>}
          actions={<Button block>Começar</Button>}>
          <ul class="g-sistema__list">
            <li><span>Despertar até 06:00</span><span class="g-muted g-num">30 XP</span></li>
            <li><span>Direito · 3 h</span><span class="g-muted g-num">90 XP</span></li>
            <li><span>Inglês · 3 h</span><span class="g-muted g-num">90 XP</span></li>
            <li><span>e mais 4</span><span /></li>
          </ul>
          <p class="g-sistema__reward" style={{ margin: 0 }}>Dia completo: +70 XP (sequência de 4)</p>
        </SistemaPanel>
      </Sec>

      <Sec id="taskrow" title="TaskRow, todos os estados" note="Toque no corpo ou toque longo abre as opções. O botão à direita é a ação do momento.">
        <div class="g-stack" style={{ gap: 'var(--s-2)' }}>
          <TaskRow titulo="Despertar" icon={ICONE_MISSAO.despertar} esforco="leve" status="cumprida" alvoHora="06:00" checkinHora="05:41" checkinPct={110} />
          <TaskRow titulo="Direito" icon={ICONE_MISSAO.direito} esforco="pesado" status="andamento" feitoMin={85} metaMin={180} onAction={() => {}} />
          <TaskRow titulo="Inglês" icon={ICONE_MISSAO.ingles} esforco="pesado" status="afazer" feitoMin={40} metaMin={180} manual onAction={() => {}} />
          <TaskRow titulo="Leitura" icon={ICONE_MISSAO.leitura} esforco="medio" status="cumprida" feitoMin={165} metaMin={120} onAction={() => {}} />
          <TaskRow titulo="Cardio" icon={ICONE_MISSAO.cardio} esforco="medio" status="banco" feitoMin={20} metaMin={30} bancoMin={10} />
          <TaskRow titulo="Treino de força" icon={ICONE_MISSAO.forca} esforco="pesado" status="perdida" feitoMin={25} metaMin={60} somenteLeitura />
          <TaskRow titulo="Penalidade: +30 min de leitura" icon={ICONE_MISSAO.leitura} esforco="medio" status="penalidade" feitoMin={0} metaMin={30} onAction={() => {}} />
          <TaskRow titulo="Treino A · Abdômen" icon={ICONE_MISSAO.abdomen} esforco="pesado" status="afazer" feitoMin={0} metaMin={10} reposicao="Reposição de segunda" onAction={() => {}} />
          <TaskRow titulo="Recolher" icon={ICONE_MISSAO.recolher} esforco="leve" status="afazer" alvoHora="23:00" janelaFechada="Abre às 22:00" />
          <TaskRow titulo="Leitura" icon={ICONE_MISSAO.leitura} esforco="medio" status="dispensada" feitoMin={0} metaMin={120} somenteLeitura />
          <TaskRow titulo="Direito" icon={ICONE_MISSAO.direito} esforco="pesado" status="futura" feitoMin={0} metaMin={180} somenteLeitura />
        </div>
        <LiveTimer inline titulo="Direito" decorrido="0:42:18" feitoMin={85} metaMin={180} />
      </Sec>

      <Sec id="botoes" title="Button e HoldButton">
        <div class="g-row" style={{ flexWrap: 'wrap' }}>
          <Button>Primário</Button>
          <Button variant="secondary">Secundário</Button>
          <Button variant="ghost">Fantasma</Button>
          <Button variant="danger">Arquivar</Button>
        </div>
        <div class="g-row" style={{ flexWrap: 'wrap' }}>
          <Button size="sm" variant="secondary"><Plus size={16} aria-hidden="true" />Avulsa</Button>
          <Button size="lg" loading={loading} onClick={() => { setLoading(true); setTimeout(() => setLoading(false), 1500); }}>Sincronizar agora</Button>
          <Button disabled>Sem passes</Button>
        </div>
        <div class="g-row" style={{ gap: 'var(--s-8)', justifyContent: 'center', padding: 'var(--s-4) 0' }}>
          <HoldButton label="Acordei" sublabel="segure" icon={<Sunrise size={22} aria-hidden="true" />} done={held} onDone={() => setHeld(true)} />
          <HoldButton label="Feito" done onDone={() => {}} />
          <HoldButton label="Fechado" disabled onDone={() => {}} />
        </div>
      </Sec>

      <Sec id="checkin" title="Check-in: desafio" note="Depois de segurar, uma soma curta para provar que está acordado.">
        <Modal inline title="Quanto é 47 + 38?">
          <p class="t-sm g-muted" style={{ margin: 0 }}>Despertar às 05:41, 19 min antes do alvo.</p>
          <div style={{ width: '100%' }}>
            <Field label="Resposta" error={resp && resp !== '85' ? 'Não é isso. Outra conta abaixo.' : undefined}>
              {(id, d) => <input id={id} class="g-input g-input--center" inputMode="numeric" pattern="[0-9]*" autocomplete="off" value={resp}
                aria-invalid={resp !== '' && resp !== '85'} aria-describedby={d} onInput={(e) => setResp((e.target as HTMLInputElement).value)} />}
            </Field>
          </div>
          <Button block disabled={!resp}>Confirmar</Button>
        </Modal>
      </Sec>

      <Sec id="sheet" title="S12 Opções da missão (BottomSheet)">
        <BottomSheet inline title="Inglês · 40 de 180 min">
          <ul class="g-list">
            <SheetItem icon={<Timer size={20} />} label="Lançar tempo à mão" hint="Fica marcado como manual no histórico" />
            <SheetItem icon={<PiggyBank size={20} />} label="Compensar com banco" hint="Cobre até 90 min hoje · saldo vence em 12/12" end="45 min" />
            <SheetItem icon={<Ticket size={20} />} label="Usar passe de descanso" hint="Dispensa o dia inteiro" end="2 de 3" />
            <SheetItem icon={<Pencil size={20} />} label="Editar missão" hint="Vale a partir de amanhã" />
            <SheetItem icon={<Archive size={20} />} label="Arquivar missão" hint="O histórico fica" danger />
          </ul>
        </BottomSheet>
        <div class="g-card g-stack">
          <span class="t-lg">Lançar tempo</span>
          <Stepper label="Minutos" value={min} onChange={setMin} />
          <Button block>Lançar {min} min</Button>
        </div>
      </Sec>

      <Sec id="sistema" title="Painel do Sistema: fechamento, penalidade, nível">
        <SistemaPanel kicker="Dia 11 fechado" title="Cumprido" aside={<StreakBadge dias={4} state="ativa" />}>
          <ul class="g-sistema__list">
            <li><span>Missões</span><span class="g-num">7/7</span></li>
            <li><span>Tempo</span><span class="g-num">10 h 05</span></li>
            <li><span>XP do dia</span><span class="g-num s-accent">+612</span></li>
          </ul>
        </SistemaPanel>
        <SistemaPanel tone="warning" kicker="Penalidade" title="Dia 10 não cumprido" actions={<Button variant="secondary" block>Entendi</Button>}>
          <p class="t-sm" style={{ margin: 0 }}>Treino ficou em 25 de 60 min. Hoje entra uma missão extra: 30 min de cardio até as 03:00. Se ficar sem fazer, −100 XP.</p>
        </SistemaPanel>
        <Modal inline title="Nível 10" labelledIcon={<RankBadge rank="D" large />}>
          <p class="t-sm g-muted" style={{ margin: 0 }}>Rank D alcançado com 5.012 XP. Próximo rank, C, em 12.000 XP.</p>
          <Button block>Continuar</Button>
        </Modal>
      </Sec>

      <Sec id="toast" title="Toast">
        <Toast inline xp={45}>Direito: bloco de 45 min</Toast>
        <Toast inline xp={33} onUndo={() => {}}>Despertar registrado</Toast>
        <Toast inline xp={-100}>Penalidade não cumprida</Toast>
      </Sec>

      <Sec id="perfil" title="S16 Perfil">
        <div class="g-card"><LevelBlock nivel={9} xpNoNivel={612} xpParaProximo={900} xpTotal={4212} rank="E" proximoRank={{ rank: 'D', faltam: 788 }} /></div>
        <div class="g-row" style={{ gap: 'var(--s-3)' }}>
          {(['E', 'D', 'C', 'B', 'A', 'S'] as const).map((r) => <RankBadge key={r} rank={r} />)}
        </div>
        <div class="g-card g-stack" style={{ gap: 'var(--s-4)' }}>
          {attrs.map(([a, v, g]) => <AttributeBar key={a} atributo={a} valor={v} max={70} ganho={g} />)}
        </div>
        <div class="g-stats">
          <StatTile value="4" label="Sequência atual" tone="accent" />
          <StatTile value="9" label="Recorde" />
          <StatTile value="2/3" label="Passes restantes" />
          <StatTile value="45 min" label="Banco de horas" tone="success" />
        </div>
        <div class="g-row" style={{ gap: 'var(--s-6)' }}>
          <StreakBadge dias={4} state="ativa" /><StreakBadge dias={4} state="risco" /><StreakBadge dias={4} state="perdida" />
        </div>
      </Sec>

      <Sec id="insights" title="S17 Insights">
        <div class="g-card g-stack">
          <span class="t-lg">Horas por semana</span>
          <WeekBars titulo="Horas por semana, missões e avulsas" meta={66.5}
            semanas={[{ rotulo: 'S1', missao: 61, avulsa: 4 }, { rotulo: 'S2', missao: 66, avulsa: 2 }, { rotulo: 'S3', missao: 70, avulsa: 6 }, { rotulo: 'S4', missao: 0, avulsa: 0 }]} />
        </div>
        <div class="g-card g-empty">
          <TrendingUp size={28} aria-hidden="true" />
          <span class="t-base" style={{ color: 'var(--c-text)' }}>Os gráficos começam amanhã</span>
          <span class="t-sm">O dia 1 ainda está em curso.</span>
        </div>
      </Sec>

      <Sec id="form" title="S13 Editor e S23 Ajustes (formulários)">
        <div class="g-card g-stack" style={{ gap: 'var(--s-4)' }}>
          <Field label="Nome da missão" error="Dê um nome à missão.">{(id, d) => <input id={id} class="g-input" aria-invalid="true" aria-describedby={d} placeholder="Ex.: Inglês" />}</Field>
          <Field label="Meta diária" hint="60 cumpre; o que passar disso rende bônus.">{() => <Stepper label="Meta diária" value={60} onChange={() => {}} step={15} />}</Field>
          <Field label="Dias">{() => <WeekdayPicker label="Dias da missão" value={dias} onChange={setDias} />}</Field>
          <Field label="Variante do treino">{() => <Segmented label="Variante do treino" value={variante} onChange={setVariante} options={[{ value: 'academia', label: 'Academia' }, { value: 'casa', label: 'Em casa' }]} />}</Field>
          <Field label="Virada do dia" hint="O dia lógico termina nesta hora.">{(id, d) => <TimeField id={id} describedBy={d} value={hora} onChange={setHora} />}</Field>
          <Toggle label="Academia em recesso" hint="Troca o treino para Em casa" checked={tog} onChange={setTog} />
          <Toggle label="Hard Mode" hint="Sempre ativo na v1" checked disabled onChange={() => {}} />
          <div class="g-stack" style={{ gap: 'var(--s-2)' }}>
            {(['ok', 'pendente', 'enviando', 'offline', 'erro', 'desligado'] as SyncState[]).map((s) => <SyncIndicator key={s} state={s} detalhe={s === 'ok' ? 'há 2 min' : s === 'erro' ? 'token recusado (401)' : undefined} />)}
          </div>
        </div>
      </Sec>

      <Sec id="extra" title="Anel e barras">
        <div class="g-row" style={{ gap: 'var(--s-6)' }}>
          <ProgressRing value={0} label="0%"><span class="g-num">0/7</span></ProgressRing>
          <ProgressRing value={0.57} label="57%"><span class="g-num">4/7</span></ProgressRing>
          <ProgressRing value={1} label="100%"><Award size={24} class="s-success" aria-hidden="true" /></ProgressRing>
        </div>
        <ProgressBar value={0.47} label="47%" />
        <ProgressBar value={1} over={0.375} label="Leitura com excedente" />
      </Sec>

      <Sec id="tabbar" title="TabBar">
        <TabBar inline atual={aba} onChange={setAba} />
      </Sec>
    </main>
  );
}
