// S23 Ajustes: sync com o GitHub, instalação, virada do dia, recesso da academia, dados.
import { useEffect, useRef, useState } from 'preact/hooks';
import { ArrowLeft, ShieldAlert, ChevronRight, Download, Upload, RefreshCw, CloudDownload, TriangleAlert } from 'lucide-preact';
import { useEstado } from '../dados/store';
import { useSync, lerConfig, salvarConfig, testarAcesso, sincronizar, restaurar, apagarToken } from '../dados/sync';
import { exportar, importar } from '../dados/backup';
import { lerKv } from '../dados/db';
import { MODO } from '../dados/relogio';
import { Button } from '../ui/Button';
import { Field, TimeField, Toggle } from '../ui/Form';
import { SyncIndicator } from '../ui/Status';
import { abrir, avisar, ir, voltar } from '../app/estado-ui';
import { executar } from '../app/executar';
import { alterarVirada, definirRecesso, encerrarRecesso } from '../dados/comandos';
import { dataNumerica, horaLocal, somaDias } from '../regras/tempo';
import { faixaVirada } from '../regras/derivar';
import { ProgramaAcoes } from './Fechamento';
import { podeEstender } from '../dados/comandos';

function Secao({ id, titulo, children }: { id: string; titulo: string; children: preact.ComponentChildren }) {
  return (
    <section aria-labelledby={id} class="g-stack">
      <h2 id={id} class="t-label g-muted" style={{ margin: 0 }}>{titulo}</h2>
      <div class="g-card g-stack">{children}</div>
    </section>
  );
}

function SecaoSync() {
  const s = useSync();
  const e = useEstado();
  const [dono, setDono] = useState('');
  const [repo, setRepo] = useState('rotina-ferias-dados');
  const [token, setToken] = useState('');
  const [temToken, setTemToken] = useState(false);
  const [teste, setTeste] = useState<{ ok: boolean; msg: string }>();
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => {
    void lerConfig().then((c) => { if (c) { setDono(c.dono); setRepo(c.repo); setTemToken(true); } });
    void lerKv('github.dono', '').then((d) => d && setDono(d));
  }, []);
  const tokenFinal = async () => token.trim() || (temToken ? (await lerConfig())?.token ?? '' : '');
  const salvar = async () => {
    const t = await tokenFinal();
    if (!dono.trim() || !repo.trim() || !t) { setTeste({ ok: false, msg: 'Preencha usuário, repositório e token.' }); return; }
    setOcupado(true);
    try {
      const r = await testarAcesso({ dono, repo, token: t });
      setTeste(r);
      if (!r.ok) return;
      await salvarConfig({ dono, repo, token: t });
      setTemToken(true); setToken('');
      // aparelho novo ou reinstalado: traz o histórico antes do primeiro envio, para não subir um resumo vazio
      try {
        const n = await restaurar();
        if (n) setTeste({ ok: true, msg: `${r.msg} ${n} ${n === 1 ? 'registro trazido' : 'registros trazidos'} do GitHub.` });
      } catch (err) {
        setTeste({ ok: false, msg: `Acesso ok, mas a leitura do histórico falhou: ${err instanceof Error ? err.message : String(err)}. Tente "Restaurar do GitHub".` });
        return;
      }
      await sincronizar();
    } finally {
      setOcupado(false);
    }
  };
  return (
    <Secao id="h-sync" titulo="Sincronização com o GitHub">
      <SyncIndicator state={s.estado} detalhe={s.estado === 'ok' && s.ultimo ? `último às ${horaLocal(s.ultimo, e.programa.tz)}` : s.detalhe ?? (s.pendentes ? `${s.pendentes} ${s.pendentes === 1 ? 'arquivo' : 'arquivos'} na fila` : undefined)} />
      {MODO.demo && <p class="t-sm g-muted" style={{ margin: 0 }}>Modo demonstração: dados fictícios, nada é enviado.</p>}
      <p class="t-xs g-muted" style={{ margin: 0 }}>
        Os dados ficam primeiro neste iPhone e são espelhados num repositório privado. O token fica só aqui e só é enviado ao api.github.com. Crie um token refinado com acesso apenas ao repositório de dados e a permissão Contents: leitura e escrita.
      </p>
      <Field label="Usuário do GitHub">{(id, d) => <input id={id} class="g-input" autoCapitalize="off" autoCorrect="off" spellcheck={false} value={dono} aria-describedby={d} onInput={(x) => setDono((x.target as HTMLInputElement).value)} />}</Field>
      <Field label="Repositório de dados" hint="Privado.">{(id, d) => <input id={id} class="g-input" autoCapitalize="off" autoCorrect="off" spellcheck={false} value={repo} aria-describedby={d} onInput={(x) => setRepo((x.target as HTMLInputElement).value)} />}</Field>
      <Field label="Token de acesso" hint={temToken ? 'Já há um token salvo. Preencha só para trocar.' : 'Começa com github_pat_.'}>
        {(id, d) => <input id={id} class="g-input" type="password" autoComplete="off" autoCapitalize="off" spellcheck={false} value={token} aria-describedby={d} onInput={(x) => setToken((x.target as HTMLInputElement).value)} />}
      </Field>
      {teste && <p class={`t-sm ${teste.ok ? 's-success' : 's-danger'}`} role="status" style={{ margin: 0 }}>{teste.msg}</p>}
      <Button block loading={ocupado} disabled={!!MODO.demo} onClick={salvar}>Testar e salvar</Button>
      <div class="g-row" style={{ flexWrap: 'wrap' }}>
        <Button variant="secondary" disabled={!temToken || s.estado === 'enviando'} onClick={() => void sincronizar()}><RefreshCw size={16} aria-hidden="true" />Sincronizar agora</Button>
        <Button variant="secondary" disabled={!temToken} onClick={async () => {
          try { const n = await restaurar(); avisar({ texto: n ? `${n} ${n === 1 ? 'registro trazido' : 'registros trazidos'} do GitHub` : 'Nada novo no GitHub' }); }
          catch (err) { avisar({ texto: err instanceof Error ? err.message : 'Falhou', erro: true }); }
        }}><CloudDownload size={16} aria-hidden="true" />Restaurar do GitHub</Button>
      </div>
      {temToken && <Button variant="ghost" onClick={async () => { await apagarToken(); setTemToken(false); setTeste({ ok: true, msg: 'Token apagado deste aparelho.' }); }}>Apagar token deste aparelho</Button>}
    </Secao>
  );
}

function SecaoInstalacao() {
  const instalado = typeof matchMedia !== 'undefined' && (matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);
  const [persist, setPersist] = useState<boolean | null>(null);
  useEffect(() => { void navigator.storage?.persisted?.().then(setPersist); }, []);
  return (
    <Secao id="h-inst" titulo="Instalação">
      {instalado
        ? <p class="t-sm s-success" style={{ margin: 0 }}>Aberto pela tela de início.</p>
        : <p class="a-aviso" style={{ margin: 0 }}><TriangleAlert size={16} aria-hidden="true" />Aberto no navegador. No Safari: Compartilhar, Adicionar à Tela de Início, e use sempre por lá. O Safari e o app instalado guardam dados separados.</p>}
      <p class="t-xs g-muted" style={{ margin: 0 }}>Armazenamento persistente: {persist == null ? 'verificando' : persist ? 'sim' : 'não garantido; o GitHub é a cópia de segurança'}.</p>
      <p class="t-xs g-muted" style={{ margin: 0 }}>Lembretes de 06:00 e 22:30 ficam no app Lembretes e no Despertador do iPhone.</p>
    </Secao>
  );
}

function SecaoDia() {
  const e = useEstado();
  const [virada, setVirada] = useState(e.programa.virada);
  const desde = e.antesDoInicio ? e.programa.inicio : somaDias(e.hoje, 1);
  const faixa = faixaVirada(e.missoesAtivas(desde));
  const vigente = e.viradaDe(somaDias(e.hoje, 1));
  const pendente = !e.antesDoInicio && e.programa.virada !== vigente;
  return (
    <Secao id="h-dia" titulo="Dia e programa">
      <p class="t-sm" style={{ margin: 0 }}>Programa: {dataNumerica(e.programa.inicio)} a {dataNumerica(e.programa.fim)} · {e.totalDias} dias · fuso de Cuiabá.</p>
      <Field label="Virada do dia"
        hint={`Até este horário, a madrugada ainda conta para o dia anterior.${faixa ? ` Fora das janelas de check-in: de ${faixa.de} a ${faixa.ate}.` : ''} ${e.antesDoInicio ? 'Vale desde o dia 1.' : pendente ? `Hoje o dia vira às ${vigente}; a nova virada vale a partir de amanhã.` : 'A mudança vale a partir de amanhã; os dias passados não mudam.'}`}>
        {(id, d) => <TimeField id={id} value={virada} describedBy={d} onChange={setVirada} />}
      </Field>
      <Button variant="secondary" disabled={virada === e.programa.virada} onClick={() => executar(() => alterarVirada(virada), `Virada às ${virada}`)}>Salvar virada</Button>
      {podeEstender(e) || e.depoisDoFim
        ? <><p class="t-xs g-muted" style={{ margin: 0 }}>{podeEstender(e) ? `Reta final: dá para estender a data de fim até ${dataNumerica(somaDias(e.programa.fim, 1))}${e.depoisDoFim ? ', ou recomeçar com um programa novo' : ''}.` : 'O programa terminou: dá para recomeçar com um programa novo.'}</p><ProgramaAcoes /></>
        : <p class="t-xs g-muted" style={{ margin: 0 }}>Estender a data de fim fica disponível a partir de {dataNumerica(somaDias(e.programa.fim, -7))}.</p>}
    </Secao>
  );
}

function SecaoRecesso() {
  const e = useEstado();
  const base = e.antesDoInicio ? e.programa.inicio : e.hoje;
  const ativo = e.recessos.find((r) => r.fim == null || r.fim >= base);
  const [inicio, setInicio] = useState(base);
  const [fim, setFim] = useState('');
  const [ligado, setLigado] = useState(false);
  return (
    <Secao id="h-recesso" titulo="Academia em recesso">
      {ativo ? (
        <>
          <p class="t-sm" style={{ margin: 0 }}>
            Em recesso desde {dataNumerica(ativo.inicio)}{ativo.fim ? ` até ${dataNumerica(ativo.fim)}` : ', sem data de fim'}. O Treino de força está na variante Em casa.
          </p>
          <Button variant="secondary" onClick={() => executar(() => encerrarRecesso(ativo.id, somaDias(base, -1)), 'Recesso encerrado: volta a Academia hoje')}>
            Encerrar recesso (volta à academia hoje)
          </Button>
        </>
      ) : (
        <>
          <Toggle label="Academia em recesso" hint="O treino troca sozinho para Em casa, com a mesma meta e o mesmo XP." checked={ligado} onChange={setLigado} />
          {ligado && (
            <>
              <Field label="Início">{(id, d) => <input id={id} class="g-input" type="date" value={inicio} min={e.programa.inicio} max={e.programa.fim} aria-describedby={d} onInput={(x) => setInicio((x.target as HTMLInputElement).value)} />}</Field>
              <Field label="Fim (opcional)" hint="Deixe em branco e encerre depois.">{(id, d) => <input id={id} class="g-input" type="date" value={fim} min={inicio} max={e.programa.fim} aria-describedby={d} onInput={(x) => setFim((x.target as HTMLInputElement).value)} />}</Field>
              <Button onClick={async () => { if (await executar(() => definirRecesso(inicio, fim || null), 'Recesso definido')) setLigado(false); }}>Salvar recesso</Button>
            </>
          )}
        </>
      )}
    </Secao>
  );
}

function SecaoDados() {
  const arquivo = useRef<HTMLInputElement>(null);
  return (
    <Secao id="h-dados" titulo="Dados">
      <p class="t-xs g-muted" style={{ margin: 0 }}>Cópia em JSON de todos os registros, pela folha de compartilhar. O token não vai junto.</p>
      <div class="g-row" style={{ flexWrap: 'wrap' }}>
        <Button variant="secondary" onClick={async () => { const r = await exportar(); avisar({ texto: r === 'baixado' ? 'Arquivo baixado' : 'Cópia pronta' }); }}><Download size={16} aria-hidden="true" />Exportar</Button>
        <Button variant="secondary" onClick={() => arquivo.current?.click()}><Upload size={16} aria-hidden="true" />Importar</Button>
      </div>
      <input ref={arquivo} type="file" accept="application/json,.json" class="g-sr" tabIndex={-1} aria-hidden="true"
        onChange={async (x) => {
          const f = (x.target as HTMLInputElement).files?.[0];
          (x.target as HTMLInputElement).value = '';
          if (!f) return;
          abrir({
            tipo: 'confirmar', titulo: 'Importar registros?', acao: 'Importar',
            texto: `Os registros de ${f.name} serão unidos aos deste aparelho, sem duplicar e sem apagar nada.`,
            onSim: async () => {
              try { const n = await importar(f); avisar({ texto: n ? `${n} ${n === 1 ? 'registro importado' : 'registros importados'}` : 'Nada novo no arquivo' }); }
              catch (err) { avisar({ texto: err instanceof Error ? err.message : 'Falhou', erro: true }); }
            },
          });
        }} />
    </Secao>
  );
}

export function Ajustes() {
  return (
    <div class="g-stack" style={{ gap: 'var(--s-5)' }}>
      <div class="a-topo">
        <Button variant="ghost" iconOnly label="Voltar" onClick={() => voltar()}><ArrowLeft size={20} aria-hidden="true" /></Button>
        <h1 class="t-lg">Ajustes</h1><span />
      </div>
      <SecaoSync />
      <SecaoInstalacao />
      <SecaoDia />
      <SecaoRecesso />
      <SecaoDados />
      <ul class="g-list g-card" style={{ padding: '0 var(--s-3)' }}>
        <li><button type="button" class="g-list__item" onClick={() => ir('regras')}><ShieldAlert size={20} aria-hidden="true" /><span>Regras do Hard Mode<small>sempre ativo</small></span><ChevronRight size={18} aria-hidden="true" /></button></li>
      </ul>
      <p class="t-xs g-muted" style={{ margin: 0, textAlign: 'center' }}>Gradus v1.1 · {MODO.demo ? `demonstração (${MODO.demo})` : 'dados neste aparelho'}</p>
    </div>
  );
}
