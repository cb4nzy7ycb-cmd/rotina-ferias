// Exportar e importar todos os eventos em JSON (cópia de segurança fora do GitHub).
// O token nunca entra no arquivo: só eventos.
import type { Evento } from './tipos';
import { todosEventos, estadoAtual } from './store';
import { marcarSujos, unirEventos } from './comandos';
import { agora } from './relogio';

export async function exportar(): Promise<'compartilhado' | 'baixado'> {
  const e = estadoAtual();
  const nome = `gradus-${e.hoje}.json`;
  const texto = JSON.stringify({ formato: 1, app: 'gradus', exportadoEm: agora(), eventos: todosEventos() }, null, 1);
  const arquivo = new File([texto], nome, { type: 'application/json' });
  if (navigator.canShare?.({ files: [arquivo] })) {
    try {
      await navigator.share({ files: [arquivo], title: 'Cópia do Gradus' });
      return 'compartilhado';
    } catch (err) {
      if ((err as DOMException)?.name === 'AbortError') return 'compartilhado';
    }
  }
  const url = URL.createObjectURL(arquivo);
  const a = document.createElement('a');
  a.href = url; a.download = nome; a.rel = 'noopener';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return 'baixado';
}

export async function importar(arquivo: File): Promise<number> {
  const texto = await arquivo.text();
  let j: { app?: string; eventos?: Evento[] };
  try { j = JSON.parse(texto); } catch { throw new Error('O arquivo não é um JSON válido.'); }
  if (!Array.isArray(j.eventos)) throw new Error('O arquivo não tem a lista de eventos do Gradus.');
  const validos = j.eventos.filter((e) => typeof e?.id === 'string' && typeof e?.tipo === 'string' && typeof e?.dia === 'string' && typeof e?.em === 'number');
  const existentes = new Set(todosEventos().map((e) => e.id));
  const novos = validos.filter((e) => !existentes.has(e.id));
  const n = await unirEventos(validos, 'restauracao');
  // só os dias dos eventos realmente novos sobem de novo
  if (n) await marcarSujos(novos);
  return n;
}
