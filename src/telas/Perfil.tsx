// S16 Perfil: nível, XP, rank, seis atributos, sequência, passes, banco de horas.
import { useState } from 'preact/hooks';
import { ChevronRight, Settings, ShieldAlert, PiggyBank, Award, Dumbbell } from 'lucide-preact';
import { useEstado } from '../dados/store';
import { useSync } from '../dados/sync';
import { LevelBlock, AttributeBar, StatTile, SyncIndicator } from '../ui/Status';
import { Button } from '../ui/Button';
import { ir } from '../app/estado-ui';
import { tituloMissao } from '../app/util';
import { dataNumerica, fmtMin } from '../regras/tempo';
import type { Atributo } from '../dados/tipos';
import { ATRIBUTOS } from '../ui/icons';
import { executar } from '../app/executar';
import { distribuirPontos } from '../dados/comandos';
import { titulos } from '../regras/titulos';
import { CALISTENIA } from '../regras/treinoCasa';
import { PONTOS_POR_NIVEL } from '../regras/derivar';

function haQuanto(t: number | null, agora: number) {
  if (!t) return undefined;
  const m = Math.round((agora - t) / 60_000);
  return m < 1 ? 'agora' : m < 60 ? `há ${m} min` : m < 1440 ? `há ${Math.round(m / 60)} h` : `há ${Math.round(m / 1440)} d`;
}

export function Perfil() {
  const e = useEstado();
  const s = useSync();
  const attrs = Object.keys(ATRIBUTOS) as Atributo[];
  const max = Math.max(10, ...attrs.map((a) => e.atributos[a]));
  const diasFechados = [...e.dias.values()].filter((d) => d.fechado);
  const cumpridos = diasFechados.filter((d) => d.status !== 'falhou').length;
  const banco = Object.entries(e.banco).filter(([, b]) => b.saldoMin > 0);
  const tts = titulos(e);
  const equipado = tts.find((t) => t.id === e.tituloEquipado && t.conquistado);
  const nTitulos = tts.filter((t) => t.conquistado).length;
  const pa = e.pontosAtributo;
  const [ocupado, setOcupado] = useState(false);
  return (
    <div class="g-stack" style={{ gap: 'var(--s-5)' }}>
      <header class="g-row" style={{ justifyContent: 'space-between' }}>
        <h1 class="t-xl" style={{ margin: 0 }}>Perfil</h1>
        <div class="g-row">
          <SyncIndicator state={s.estado} detalhe={s.estado === 'ok' ? haQuanto(s.ultimo, e.agora) : undefined} />
          <Button variant="ghost" iconOnly label="Ajustes" onClick={() => ir('ajustes')} style={{ color: 'var(--c-text-muted)' }}><Settings size={20} aria-hidden="true" /></Button>
        </div>
      </header>

      <div class="g-stack" style={{ gap: 'var(--s-2)' }}>
        <LevelBlock nivel={e.nivel} xpNoNivel={e.xpNoNivel} xpParaProximo={e.xpParaProximo} xpTotal={e.xpTotal} rank={e.rank}
          proximoRank={e.proximoRank ?? undefined} />
        {equipado && <p class="a-titulo-equipado"><Award size={14} aria-hidden="true" style={{ verticalAlign: 'text-bottom' }} /> {equipado.nome}</p>}
      </div>

      <div class="g-stats">
        <StatTile value={`${e.sequencia.atual}`} label={`sequência · recorde ${e.sequencia.recorde}`} tone={e.sequencia.estado === 'risco' ? 'warning' : undefined} />
        <StatTile value={`${e.passesRestantes}/${e.programa.passes}`} label="passes de descanso" />
        <StatTile value={`${cumpridos}/${diasFechados.length}`} label="dias cumpridos" tone={cumpridos === diasFechados.length ? 'success' : undefined} />
        <StatTile value={e.antesDoInicio ? '0' : `${e.diaDoPrograma}/${e.totalDias}`} label="dia do programa" />
      </div>

      <section aria-labelledby="h-attr" class="g-stack">
        <h2 id="h-attr" class="t-label g-muted" style={{ margin: 0 }}>Atributos</h2>
        <div class="g-card g-stack">
          {attrs.map((a) => <AttributeBar key={a} atributo={a} valor={e.atributos[a]} max={max} ganho={e.atributosHoje[a]} />)}
        </div>
        {pa.livres > 0 && (
          <div class="g-card g-stack">
            <p class="t-sm" style={{ margin: 0 }}><strong>{pa.livres} {pa.livres === 1 ? 'ponto livre' : 'pontos livres'}</strong> para distribuir</p>
            <div class="a-chips" role="group" aria-label="Dar 1 ponto a um atributo">
              {attrs.map((a) => <button key={a} type="button" disabled={ocupado} onClick={async () => { setOcupado(true); try { await executar(() => distribuirPontos(a, 1), `+1 em ${ATRIBUTOS[a].nome}`); } finally { setOcupado(false); } }}>+1 {ATRIBUTOS[a].nome}</button>)}
            </div>
          </div>
        )}
        <p class="t-xs g-muted" style={{ margin: 0 }}>Cada 100 XP de uma missão ligada vale 1 ponto. Cada nível acima do 1 dá {PONTOS_POR_NIVEL} pontos para distribuir{pa.ganhos ? ` (${pa.ganhos - pa.livres} de ${pa.ganhos} usados)` : ''}. Se o Hard Mode tirar um nível, os últimos pontos dados deixam de valer até o nível voltar.</p>
      </section>

      <section aria-labelledby="h-cal" class="g-stack">
        <h2 id="h-cal" class="t-label g-muted" style={{ margin: 0 }}>Calistenia</h2>
        <div class="g-card g-stack" style={{ gap: 'var(--s-2)' }}>
          <p class="t-sm" style={{ margin: 0 }}><Dumbbell size={16} aria-hidden="true" style={{ verticalAlign: 'text-bottom' }} /> Nível <strong class="g-num">{e.calistenia.nivel}</strong> de {CALISTENIA.nivelMax}{e.calistenia.faltam ? ` · ${e.calistenia.faltam === 1 ? 'falta 1 ponto' : `faltam ${e.calistenia.faltam} pontos`} para o próximo` : ' · nível máximo'}</p>
          <p class="t-xs g-muted" style={{ margin: 0 }}>{e.calistenia.sessoesAcademia} {e.calistenia.sessoesAcademia === 1 ? 'treino' : 'treinos'} na academia e {e.calistenia.sessoesCasa} em casa já contam. Cada treino de força cumprido vale 1 ponto; em casa, fácil +1 e pesado −2; {CALISTENIA.pontosPorNivel} pontos por nível.</p>
        </div>
      </section>

      <section aria-labelledby="h-banco" class="g-stack">
        <h2 id="h-banco" class="t-label g-muted" style={{ margin: 0 }}>Banco de horas</h2>
        {banco.length === 0
          ? <div class="g-card t-sm g-muted"><PiggyBank size={16} aria-hidden="true" style={{ verticalAlign: 'text-bottom' }} /> Sem saldo. O excedente de cada missão entra aqui no dia seguinte e vale por 7 dias.</div>
          : (
            <ul class="g-card a-hist">
              {banco.map(([id, b]) => (
                <li key={id}><span>{tituloMissao(e, id)}<small>{b.venceEm ? `o mais antigo vence em ${dataNumerica(b.venceEm)}` : ''}</small></span><span class="g-num">{fmtMin(b.saldoMin)}</span></li>
              ))}
            </ul>
          )}
      </section>

      <ul class="g-list g-card" style={{ padding: '0 var(--s-3)' }}>
        <li><button type="button" class="g-list__item" onClick={() => ir('titulos')}><Award size={20} aria-hidden="true" /><span>Títulos<small>{nTitulos} de {tts.length} conquistados</small></span><ChevronRight size={18} aria-hidden="true" /></button></li>
        <li><button type="button" class="g-list__item" onClick={() => ir('regras')}><ShieldAlert size={20} aria-hidden="true" /><span>Regras do Hard Mode<small>penalidade, passes, banco</small></span><ChevronRight size={18} aria-hidden="true" /></button></li>
        <li><button type="button" class="g-list__item" onClick={() => ir('ajustes')}><Settings size={20} aria-hidden="true" /><span>Ajustes<small>sync, virada do dia, recesso, dados</small></span><ChevronRight size={18} aria-hidden="true" /></button></li>
      </ul>
    </div>
  );
}
