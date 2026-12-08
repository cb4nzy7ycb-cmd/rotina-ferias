// Abertura do app: seed (ou demo), carga dos eventos, persistência e trecho além do teto.
import { db, gravarKv, lerKv } from './db';
import { MODO, agora } from './relogio';
import { gerarDemo } from './demo';
import { fecharNoTeto, garantirMigracoes, garantirSeed } from './comandos';
import { carregarEventos, estadoAtual, recalcular } from './store';

export async function iniciarDados() {
  if (MODO.demo) {
    const params = new URLSearchParams(location.search);
    await db.transaction('rw', db.eventos, db.kv, db.sync, async () => {
      await db.eventos.clear(); await db.kv.clear(); await db.sync.clear();
      await db.eventos.bulkAdd(gerarDemo(MODO.demo!, agora()));
    });
    await carregarEventos();
    const e = estadoAtual();
    // na demo, o Painel e o modal de nível só aparecem se pedidos (?painel, ?nivel)
    if (!params.has('painel')) await gravarKv('ui.ultimoDiaVisto', e.hoje);
    if (!params.has('nivel')) { await gravarKv('ui.nivelVisto', e.nivel); await gravarKv('ui.rankVisto', e.rank); }
    else { await gravarKv('ui.nivelVisto', e.nivel - 1); await gravarKv('ui.rankVisto', 'E'); }
  } else {
    await garantirSeed();
    await garantirMigracoes();
    await carregarEventos();
    if (navigator.storage?.persist && !(await lerKv('persistencia', false))) {
      try { await gravarKv('persistencia', await navigator.storage.persist()); } catch { /* Safari antigo */ }
    }
  }
  await fecharNoTeto();
  // recalcula ao voltar ao app (a virada pode ter passado com o app em segundo plano)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') { recalcular(); void fecharNoTeto(); }
  });
}
