// Shell: rota atual, TabBar, cronômetro preso acima da TabBar, camadas, toasts e Painel do Sistema.
import { useEstado } from '../dados/store';
import { TabBar, type Aba } from '../ui/Nav';
import { LiveTimer } from '../ui/TaskRow';
import { Toast } from '../ui/Overlay';
import { ir, useAvisos, useRota, tirarAviso } from './estado-ui';
import { executar } from './executar';
import { desfazer, pararCronometro } from '../dados/comandos';
import { fmtCronometro, fmtMin } from '../regras/tempo';
import { tituloAlvo } from './util';
import { MISSAO_PENALIDADE, REGRAS } from '../regras/constantes';
import { Hoje } from '../telas/Hoje';
import { Insights } from '../telas/Insights';
import { Perfil } from '../telas/Perfil';
import { Ajustes } from '../telas/Ajustes';
import { Regras } from '../telas/Regras';
import { Titulos } from '../telas/Titulos';
import { Editor } from '../telas/Editor';
import { Camadas } from '../telas/Camadas';
import { PainelHost, TransicoesHost } from '../telas/Painel';
import { AtualizacaoPWA } from './pwa';

function CronometroFixo() {
  const e = useEstado();
  const c = e.cronometro;
  if (!c) return null;
  const titulo = tituloAlvo(e, c.alvo);
  const meta = 'missao' in c.alvo
    ? c.alvo.missao === MISSAO_PENALIDADE ? (e.dias.get(e.hoje)?.penalidade?.metaMin ?? REGRAS.penalidade.minutos) : e.dias.get(e.hoje)?.missoes.find((m) => m.id === c.chave)?.def.metaMin
    : undefined;
  return (
    <LiveTimer titulo={titulo} decorrido={fmtCronometro(c.decorridoMs)} feitoMin={c.totalHojeMin} metaMin={meta}
      onPause={() => executar(() => pararCronometro('pausa'), `${titulo}: pausado após ${fmtMin(c.decorridoMs / 60_000)}`)}
      onStop={() => executar(() => pararCronometro('fim'), `${titulo}: ${fmtMin(c.totalHojeMin)} hoje`)} />
  );
}

function Toasts() {
  const avisos = useAvisos();
  const a = avisos[avisos.length - 1];
  if (!a) return null;
  return (
    <Toast key={a.id} xp={a.xp} onUndo={a.desfazerId ? async () => { tirarAviso(a.id); await executar(() => desfazer(a.desfazerId!), 'Desfeito'); } : undefined}>
      {a.erro ? <span class="s-danger">{a.texto}</span> : a.texto}
    </Toast>
  );
}

export function App() {
  const rota = useRota();
  const e = useEstado();
  const aba = (['hoje', 'insights', 'perfil'] as const).includes(rota.tela as Aba) ? (rota.tela as Aba) : null;
  let tela;
  switch (rota.tela) {
    case 'insights': tela = <Insights />; break;
    case 'perfil': tela = <Perfil />; break;
    case 'ajustes': tela = <Ajustes />; break;
    case 'regras': tela = <Regras />; break;
    case 'titulos': tela = <Titulos />; break;
    case 'missao': tela = <Editor id={rota.param} />; break;
    default: tela = <Hoje dia={rota.param} />;
  }
  const comTimer = !!e.cronometro && !!aba;
  return (
    <>
      <main class={`g-screen${comTimer ? ' a-screen--timer' : ''}${aba ? '' : ' a-screen--sub'}`} id="conteudo">{tela}</main>
      {comTimer && <CronometroFixo />}
      {aba && <TabBar atual={aba} onChange={(a) => ir(a)} />}
      <Camadas />
      <PainelHost />
      <TransicoesHost />
      <Toasts />
      <AtualizacaoPWA />
    </>
  );
}
