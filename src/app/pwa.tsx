/// <reference types="vite-plugin-pwa/preact" />
// Atualização do app: o service worker só troca de versão quando o Luca toca em "Atualizar",
// para não trocar a versão no meio de um cronômetro.
import { useRegisterSW } from 'virtual:pwa-register/preact';
import { Toast } from '../ui/Overlay';
import { MODO } from '../dados/relogio';

export function AtualizacaoPWA() {
  if (MODO.demo || import.meta.env.DEV) return null;
  return <Registro />;
}

function Registro() {
  const { needRefresh: [precisa, setPrecisa], updateServiceWorker } = useRegisterSW({
    onRegisteredSW(_url, reg) {
      // confere atualização a cada hora com o app aberto
      if (reg) setInterval(() => { void reg.update(); }, 60 * 60 * 1000);
    },
  });
  if (!precisa) return null;
  return (
    <Toast>
      <span>Nova versão do Gradus</span>
      <button type="button" class="g-btn g-btn--primary g-btn--sm" onClick={() => updateServiceWorker(true)}>Atualizar</button>
      <button type="button" class="g-btn g-btn--ghost g-btn--sm" onClick={() => setPrecisa(false)}>Depois</button>
    </Toast>
  );
}
