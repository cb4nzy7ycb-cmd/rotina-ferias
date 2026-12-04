// Títulos por feitos (v1.1): conquistados e em progresso; um pode ser exibido no Perfil.
import { ArrowLeft, Award, Lock } from 'lucide-preact';
import { useEstado } from '../dados/store';
import { Button } from '../ui/Button';
import { ProgressBar } from '../ui/Progress';
import { voltar } from '../app/estado-ui';
import { executar } from '../app/executar';
import { equiparTitulo } from '../dados/comandos';
import { titulos } from '../regras/titulos';

export function Titulos() {
  const e = useEstado();
  const lista = titulos(e);
  const ok = lista.filter((t) => t.conquistado);
  const falta = lista.filter((t) => !t.conquistado);
  return (
    <div class="g-stack" style={{ gap: 'var(--s-5)' }}>
      <div class="a-topo">
        <Button variant="ghost" iconOnly label="Voltar" onClick={() => voltar('perfil')}><ArrowLeft size={20} aria-hidden="true" /></Button>
        <h1 class="t-lg">Títulos</h1><span />
      </div>
      <p class="t-sm g-muted" style={{ margin: 0 }}>{ok.length} de {lista.length} conquistados. Um título conquistado fica, mesmo que o número caia depois. Só estender ou recomeçar o programa muda os títulos ligados ao fim dele.</p>
      {ok.length > 0 && (
        <section aria-labelledby="h-tit-ok" class="g-stack">
          <h2 id="h-tit-ok" class="t-label g-muted" style={{ margin: 0 }}>Conquistados</h2>
          <ul class="a-titulos">
            {ok.map((t) => {
              const eq = e.tituloEquipado === t.id;
              return (
                <li key={t.id} data-ok="true" data-equipado={eq ? 'true' : 'false'}>
                  <span><Award size={16} aria-hidden="true" style={{ verticalAlign: 'text-bottom', color: 'var(--c-accent-strong)' }} /> <strong>{t.nome}</strong><small>{t.feito}</small></span>
                  <Button variant={eq ? 'primary' : 'secondary'} size="sm" aria-pressed={eq}
                    onClick={() => executar(() => equiparTitulo(eq ? null : t.id), eq ? 'Título removido do perfil' : `${t.nome} no perfil`)}>
                    {eq ? 'Exibindo' : 'Exibir'}
                  </Button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      <section aria-labelledby="h-tit-falta" class="g-stack">
        <h2 id="h-tit-falta" class="t-label g-muted" style={{ margin: 0 }}>Em progresso</h2>
        <ul class="a-titulos">
          {falta.map((t) => (
            <li key={t.id} data-ok="false">
              <span style={{ display: 'grid', gap: 'var(--s-1)' }}>
                <span><Lock size={14} aria-hidden="true" style={{ verticalAlign: 'text-bottom' }} /> <strong>{t.nome}</strong><small>{t.feito}</small></span>
                <ProgressBar thin value={t.atual / t.meta} label={`${t.nome}: ${t.atual} de ${t.meta}`} />
              </span>
              <span class="g-num t-xs g-muted">{t.atual}/{t.meta}{t.unidade ? ` ${t.unidade}` : ''}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
