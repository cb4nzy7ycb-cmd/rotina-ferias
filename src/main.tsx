// Ponto de entrada do Gradus.
import { render } from 'preact';
import './styles/tokens.css';
import './styles/ui.css';
import './styles/app.css';
import './styles/v18.css';
import { App } from './app/App';
import { iniciarDados } from './dados/iniciar';
import { iniciarSync } from './dados/sync';

const raiz = document.getElementById('app')!;
render(<div class="a-carregando" role="status">Carregando…</div>, raiz);

iniciarDados()
  .then(() => {
    render(<App />, raiz);
    iniciarSync();
  })
  .catch((err) => {
    console.error(err);
    render(
      <main class="a-erro-geral"><div role="alert">
        <h1 class="t-xl">Não foi possível abrir os dados</h1>
        <p class="g-muted">O armazenamento do aparelho recusou o acesso. Feche e abra o app pela tela de início. Se persistir, restaure do GitHub nos Ajustes.</p>
        <pre class="t-xs g-muted" style={{ whiteSpace: 'pre-wrap' }}>{String(err)}</pre>
      </div></main>,
      raiz,
    );
  });
