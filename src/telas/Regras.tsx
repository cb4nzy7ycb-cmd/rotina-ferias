// S19 Regras do Hard Mode (só leitura: sempre ativo).
import { ArrowLeft } from 'lucide-preact';
import { useEstado } from '../dados/store';
import { Button } from '../ui/Button';
import { Toggle } from '../ui/Form';
import { SistemaPanel } from '../ui/Overlay';
import { voltar } from '../app/estado-ui';
import { REGRAS, PENALIDADES_V18 } from '../regras/constantes';
import { somaDias } from '../regras/tempo';
import { BONUS_POR_DIA, BONUS_XP } from '../regras/bonus';
import { CALISTENIA } from '../regras/treinoCasa';
import { PONTOS_POR_NIVEL } from '../regras/derivar';

export function Regras() {
  const e = useEstado();
  const r = REGRAS;
  return (
    <div class="g-stack" style={{ gap: 'var(--s-4)' }}>
      <div class="a-topo">
        <Button variant="ghost" iconOnly label="Voltar" onClick={() => voltar('perfil')}><ArrowLeft size={20} aria-hidden="true" /></Button>
        <h1 class="t-lg">Regras do jogo</h1><span />
      </div>
      <Toggle label="Hard Mode" hint="Sempre ativo. Não há como desligar para escapar de uma penalidade." checked disabled onChange={() => {}} />
      <SistemaPanel kicker="Hard Mode" title="Dia não cumprido" tone="warning">
        <ol class="a-regras">
          <li>No dia seguinte o Sistema sorteia uma Missão de Penalidade, sem repetir a da véspera: {PENALIDADES_V18.map((p) => p.titulo + (p.dias ? ' (só de segunda a sexta)' : '')).join(', ')}.</li>
          <li>Desde 18/12, por recomendação médica, não há cardio extra de penalidade e nada físico no sábado e no domingo.</li>
          <li>Treino A (abdômen) e Treino B (panturrilha e antebraço) se revezam de segunda a sexta. O que não for feito volta no próximo dia de treino, junto com o do dia; sábado e domingo não contam.</li>
          <li>Penalidade não cumprida até a virada: {r.penalidade.xpSeFalhar} XP. Não gera outra penalidade.</li>
          <li>O XP total nunca fica abaixo de zero, mas nível e rank podem descer.</li>
        </ol>
      </SistemaPanel>
      <SistemaPanel plain title="Dia cumprido e sequência">
        <ol class="a-regras">
          <li>Dia cumprido: todas as missões programadas, com ou sem banco, ou um passe de descanso.</li>
          <li>Dispensa médica: nas opções de uma missão física, de segunda a sexta. Treino de força, cardio e treinos A e B do dia ficam dispensados, sem falha, reposição nem XP; o resto do dia segue valendo, e uma penalidade de calistenia vira estudo. Não gasta passe e pode ser desfeita até a virada.</li>
          <li>Missão Diária completa, sem banco: +{r.missaoDiaria.base} XP + {r.missaoDiaria.porDiaDeSequencia} por dia de sequência, até {r.missaoDiaria.teto}.</li>
          <li>O dia vira às {e.viradaDe(somaDias(e.hoje, 1))} (fuso de Cuiabá). Recolher até 00:30 e estudo depois da meia-noite contam para o dia que termina.</li>
        </ol>
      </SistemaPanel>
      <SistemaPanel plain title="XP">
        <ol class="a-regras">
          <li>Por esforço: leve {r.xpBase.leve}, médio {r.xpBase.medio}, pesado {r.xpBase.pesado}. Cronômetro rende proporcional até a meta; o parcial nunca vale zero.</li>
          <li>Excedente: XP cheio até +50% da meta, metade até +100%, um quarto acima disso.</li>
          <li>Check-in no alvo: 100%, +10% a cada 15 min de antecedência (até +30%). Atraso: 75%, 50%, 25% e 10% em degraus de 15 min; com 60 min, falha.</li>
          <li>Avulsas: {r.avulsaXpPorMin.toLocaleString('pt-BR')} XP por minuto, no atributo escolhido, sem cumprir metas.</li>
          <li>Ranks: {r.ranks.map((x) => `${x.rank} ${x.xp.toLocaleString('pt-BR')}`).join(' · ')}.</li>
        </ol>
      </SistemaPanel>
      <SistemaPanel plain title="Banco de horas e passes">
        <ol class="a-regras">
          <li>O excedente de cada missão vira saldo daquela missão no dia seguinte e vence em {r.banco.validadeDias} dias.</li>
          <li>Compensar com banco cobre até {r.banco.coberturaMaxima * 100}% da meta do dia. Mantém a sequência, sem bônus diário.</li>
          <li>{e.programa.passes} passes de descanso em {e.totalDias} dias, usados no próprio dia. Cada um guardado vale +{r.passe.xpPorPasseNaoUsado} XP no último dia.</li>
          <li>Cronômetro: um por vez, sobrevive ao app fechado, teto de {r.cronometro.tetoPorTrechoMin / 60} h por trecho.</li>
        </ol>
      </SistemaPanel>
      <SistemaPanel plain title="Bônus, atributos e títulos">
        <ol class="a-regras">
          <li>Missões bônus: {BONUS_POR_DIA} por dia, em rodízio, {BONUS_XP} XP cada, no atributo ligado. Opcionais: não contam para a Missão Diária, a sequência nem a penalidade. As de minutos se cumprem sozinhas pelo cronômetro.</li>
          <li>Cada nível acima do 1 dá {PONTOS_POR_NIVEL} pontos de atributo para distribuir no Perfil.</li>
          <li>Títulos por feitos ficam para sempre e um deles pode ser exibido no Perfil.</li>
          <li>Calistenia: cada treino de força cumprido, na academia ou em casa, vale 1 ponto; em casa, fácil +{CALISTENIA.ajuste.facil} e pesado {CALISTENIA.ajuste.pesado}. {CALISTENIA.pontosPorNivel} pontos por nível, de 1 a {CALISTENIA.nivelMax}.</li>
          <li>Check-in: primeiro a palavra do dia em inglês; errou, mostra a resposta e pede uma conta.</li>
        </ol>
      </SistemaPanel>
    </div>
  );
}
