// S13 Editor de missão: criar, editar (vale a partir de amanhã) e arquivar mantendo o histórico.
import { useState } from 'preact/hooks';
import { ArrowLeft, Archive } from 'lucide-preact';
import { useEstado } from '../dados/store';
import { Button } from '../ui/Button';
import { Field, Stepper, Segmented, WeekdayPicker, TimeField } from '../ui/Form';
import { EffortDots } from '../ui/Progress';
import { abrir, voltar, ir } from '../app/estado-ui';
import { executar } from '../app/executar';
import { definirMissao, arquivarMissao } from '../dados/comandos';
import { ATRIBUTOS } from '../ui/icons';
import type { Atributo, DiaSemana, Esforco, ModoMissao } from '../dados/tipos';
import { REGRAS } from '../regras/constantes';
import { janelaCabeNoDia } from '../regras/derivar';
import { dataNumerica, somaDias } from '../regras/tempo';

export function Editor({ id }: { id?: string }) {
  const e = useEstado();
  const nova = !id || id === 'nova';
  const def = nova ? null : e.defAtual(id!);
  const [titulo, setTitulo] = useState(def?.titulo ?? '');
  const [modo, setModo] = useState<ModoMissao>(def?.modo ?? 'cronometro');
  const [meta, setMeta] = useState(def?.metaMin ?? 60);
  const [alvo, setAlvo] = useState(def?.alvoHora ?? '06:00');
  const [de, setDe] = useState(def?.janela?.de ?? '05:00');
  const [ate, setAte] = useState(def?.janela?.ate ?? '07:00');
  const [dias, setDias] = useState<number[]>(def?.dias ?? [1, 2, 3, 4, 5, 6, 7]);
  const [esforco, setEsforco] = useState<Esforco>(def?.esforco ?? 'medio');
  const [atributo, setAtributo] = useState<Atributo>(def?.atributo ?? 'disciplina');
  const [erros, setErros] = useState<Record<string, string>>({});

  if (!nova && !def) {
    return (
      <div class="g-empty">
        <p style={{ margin: 0 }}>Missão não encontrada ou arquivada.</p>
        <Button variant="secondary" onClick={() => ir('hoje')}>Voltar para hoje</Button>
      </div>
    );
  }

  const vigencia = nova || e.antesDoInicio ? (e.antesDoInicio ? `vale desde o dia 1 (${dataNumerica(e.programa.inicio)})` : 'vale já hoje')
    : `vale a partir de amanhã, ${dataNumerica(somaDias(e.hoje, 1))}; hoje continua como está`;

  const salvar = async (ev: Event) => {
    ev.preventDefault();
    const er: Record<string, string> = {};
    if (!titulo.trim()) er.titulo = 'Dê um nome à missão.';
    if (titulo.trim().length > 60) er.titulo = 'No máximo 60 caracteres.';
    if (!dias.length) er.dias = 'Escolha pelo menos um dia.';
    if (modo === 'checkin') {
      const min = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3));
      let a = min(alvo), d = min(de), t = min(ate);
      if (t <= d) t += 1440;
      if (a < d) a += 1440;
      if (a > t) er.alvo = 'O alvo precisa ficar dentro da janela.';
      else if (!janelaCabeNoDia({ de, ate }, e.programa.virada)) er.alvo = `A janela precisa caber num dia só: abrir a partir das ${e.programa.virada} (virada do dia) e fechar até a virada seguinte.`;
    }
    setErros(er);
    if (Object.keys(er).length) return;
    const ok = await executar(() => definirMissao({
      missao: nova ? undefined : id, titulo: titulo.trim(), modo,
      ...(modo === 'cronometro' ? { metaMin: meta } : { alvoHora: alvo, janela: { de, ate } }),
      dias: dias as DiaSemana[], esforco, atributo,
    }), nova ? `${titulo.trim()} criada` : `${titulo.trim()}: mudanças valem a partir de amanhã`);
    if (ok) voltar();
  };

  return (
    <form class="g-stack" style={{ gap: 'var(--s-4)' }} onSubmit={salvar} noValidate>
      <div class="a-topo">
        <Button variant="ghost" iconOnly label="Voltar" onClick={() => voltar()}><ArrowLeft size={20} aria-hidden="true" /></Button>
        <h1 class="t-lg">{nova ? 'Nova missão' : 'Editar missão'}</h1><span />
      </div>
      <p class="t-xs g-muted" style={{ margin: 0 }}>{vigencia}.</p>

      <Field label="Nome" error={erros.titulo}>
        {(fid, desc) => <input id={fid} class="g-input" maxLength={60} value={titulo} aria-describedby={desc} aria-invalid={erros.titulo ? 'true' : undefined}
          onInput={(x) => setTitulo((x.target as HTMLInputElement).value)} />}
      </Field>

      {nova ? (
        <div class="g-field">
          <span class="g-field__label">Tipo</span>
          <Segmented label="Tipo" value={modo} onChange={setModo} options={[{ value: 'cronometro', label: 'Cronômetro' }, { value: 'checkin', label: 'Check-in com horário' }]} />
        </div>
      ) : <p class="t-sm g-muted" style={{ margin: 0 }}>Tipo: {modo === 'cronometro' ? 'cronômetro' : 'check-in com horário'} (não muda depois de criada).</p>}

      {modo === 'cronometro' ? (
        <div class="g-field">
          <span class="g-field__label">Meta diária</span>
          <Stepper label="Meta diária em minutos" value={meta} onChange={setMeta} step={15} min={15} max={600} />
          <span class="g-field__hint">Tempo acima da meta rende XP com rendimento decrescente e vai para o banco.</span>
        </div>
      ) : (
        <>
          <Field label="Horário alvo" error={erros.alvo} hint="No alvo ou antes: XP cheio. Cada 15 min de atraso tira XP; com 60 min, falha.">
            {(fid, desc) => <TimeField id={fid} value={alvo} describedBy={desc} onChange={setAlvo} />}
          </Field>
          <div class="g-row" style={{ alignItems: 'flex-start' }}>
            <div style={{ flex: 1 }}><Field label="Janela abre">{(fid, desc) => <TimeField id={fid} value={de} describedBy={desc} onChange={setDe} />}</Field></div>
            <div style={{ flex: 1 }}><Field label="Janela fecha">{(fid, desc) => <TimeField id={fid} value={ate} describedBy={desc} onChange={setAte} />}</Field></div>
          </div>
        </>
      )}

      <div class="g-field">
        <span class="g-field__label">Dias</span>
        <WeekdayPicker label="Dias da semana" value={dias} onChange={setDias} />
        {erros.dias && <span class="g-field__error" role="alert">{erros.dias}</span>}
      </div>

      <div class="g-field">
        <span class="g-field__label">Esforço <EffortDots level={esforco} /></span>
        <Segmented label="Esforço" value={esforco} onChange={setEsforco}
          options={[{ value: 'leve', label: `Leve · ${REGRAS.xpBase.leve}` }, { value: 'medio', label: `Médio · ${REGRAS.xpBase.medio}` }, { value: 'pesado', label: `Pesado · ${REGRAS.xpBase.pesado}` }]} />
        <span class="g-field__hint">XP ao cumprir a meta.</span>
      </div>

      <div class="g-field">
        <span class="g-field__label" id="lbl-attr">Atributo</span>
        <div class="a-grid-attr" role="radiogroup" aria-labelledby="lbl-attr">
          {(Object.keys(ATRIBUTOS) as Atributo[]).map((a) => {
            const Icon = ATRIBUTOS[a].icon;
            return <button key={a} type="button" role="radio" aria-checked={atributo === a} onClick={() => setAtributo(a)}><Icon size={16} aria-hidden="true" />{ATRIBUTOS[a].nome}</button>;
          })}
        </div>
      </div>

      <Button type="submit" block size="lg">{nova ? 'Criar missão' : 'Salvar'}</Button>
      {!nova && (
        <Button variant="danger" block onClick={() => abrir({
          tipo: 'confirmar', titulo: `Arquivar ${def!.titulo}?`, acao: 'Arquivar', perigo: true,
          texto: 'A missão deixa de aparecer a partir de amanhã. O histórico e os totais continuam.',
          onSim: async () => { if (await executar(() => arquivarMissao(id!), `${def!.titulo} arquivada`)) ir('hoje'); },
        })}><Archive size={18} aria-hidden="true" />Arquivar missão</Button>
      )}
    </form>
  );
}
