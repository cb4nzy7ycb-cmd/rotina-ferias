// Sincronização com o repositório privado do GitHub (Contents API), direto do navegador.
// Envia os arquivos marcados como sujos; conflito de sha vira união de eventos por id.
// O token fica só no aparelho (kv 'github.token') e só vai para api.github.com.
import { useEffect, useState } from 'preact/hooks';
import type { ArquivoConfig, ArquivoDia, Evento } from './tipos';
import { TIPOS_DE_CONFIG } from './tipos';
import { db, gravarKv, lerKv } from './db';
import { MODO, agora } from './relogio';
import { estadoAtual, todosEventos } from './store';
import { marcarSujos, unirEventos } from './comandos';
import { README_DADOS, resumoDia, resumoGeral } from '../regras/resumo';
import type { SyncState } from '../ui/Status';

export interface ConfigSync { token: string; dono: string; repo: string }
export interface EstadoSync { estado: SyncState; detalhe?: string; ultimo: number | null; pendentes: number }

let atual: EstadoSync = { estado: 'desligado', ultimo: null, pendentes: 0 };
const ouv = new Set<() => void>();
const publicar = (p: Partial<EstadoSync>) => { atual = { ...atual, ...p }; ouv.forEach((f) => f()); };
export function useSync(): EstadoSync {
  const [, s] = useState(0);
  useEffect(() => { const f = () => s((x) => x + 1); ouv.add(f); return () => { ouv.delete(f); }; }, []);
  return atual;
}

export async function lerConfig(): Promise<ConfigSync | null> {
  const [token, dono, repo] = await Promise.all([lerKv('github.token', ''), lerKv('github.dono', ''), lerKv('github.repo', '')]);
  return token && dono && repo ? { token, dono, repo } : null;
}
export async function salvarConfig(c: ConfigSync) {
  await gravarKv('github.token', c.token.trim());
  await gravarKv('github.dono', c.dono.trim());
  await gravarKv('github.repo', c.repo.trim());
}
export async function apagarToken() { await gravarKv('github.token', ''); publicar({ estado: 'desligado', detalhe: undefined }); }

// ---------------------------------------------------------------------------
// HTTP

class ErroGitHub extends Error { constructor(public status: number, msg: string) { super(msg); } }

function mensagem(status: number): string {
  if (status === 401) return 'token inválido ou expirado';
  if (status === 403) return 'token sem permissão (Contents: leitura e escrita) ou limite atingido';
  if (status === 404) return 'repositório não encontrado ou fora do alcance do token';
  if (status === 409 || status === 422) return 'conflito de versão';
  return `GitHub respondeu ${status}`;
}

async function api(c: ConfigSync, caminho: string, init: RequestInit = {}) {
  let r: Response;
  try {
    r = await fetch(`https://api.github.com/repos/${encodeURIComponent(c.dono)}/${encodeURIComponent(c.repo)}${caminho}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${c.token}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      },
      cache: 'no-store',
    });
  } catch {
    throw new ErroGitHub(0, 'sem conexão');
  }
  if (!r.ok) throw new ErroGitHub(r.status, mensagem(r.status));
  return r.status === 204 ? null : r.json();
}

function paraBase64(s: string) {
  const bytes = new TextEncoder().encode(s);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
function deBase64(b: string) {
  const bin = atob(b.replace(/\s/g, ''));
  const bytes = Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

async function lerArquivo(c: ConfigSync, path: string): Promise<{ sha: string; texto: string } | null> {
  try {
    const j = await api(c, `/contents/${path}`);
    return { sha: j.sha, texto: deBase64(j.content ?? '') };
  } catch (e) {
    if (e instanceof ErroGitHub && e.status === 404) return null;
    throw e;
  }
}

async function gravarArquivo(c: ConfigSync, path: string, texto: string, sha: string | null, msg: string, keepalive = false): Promise<string> {
  const j = await api(c, `/contents/${path}`, {
    method: 'PUT', keepalive,
    body: JSON.stringify({ message: msg, content: paraBase64(texto), ...(sha ? { sha } : {}) }),
  });
  return j.content.sha;
}

/** Confere o repositório antes de salvar: só um repositório privado, com escrita, é aceito. */
export async function testarAcesso(c: ConfigSync): Promise<{ ok: boolean; msg: string }> {
  try {
    const j = await api(c, '');
    if (!j.private) return { ok: false, msg: 'O repositório é público: os dados não foram enviados. Use um repositório privado.' };
    if (j.permissions && !j.permissions.push) return { ok: false, msg: 'O token lê, mas não grava. Dê a permissão Contents: leitura e escrita.' };
    return { ok: true, msg: 'Acesso ok: repositório privado, leitura e escrita.' };
  } catch (e) {
    return { ok: false, msg: `Falhou: ${e instanceof Error ? e.message : String(e)}.` };
  }
}

// ---------------------------------------------------------------------------
// Conteúdo dos arquivos

const ordenar = (evs: Evento[]) => [...evs].sort((a, b) => (a.id < b.id ? -1 : 1));

function conteudo(path: string, resumoRemoto?: ArquivoDia['resumo'] | null): string {
  const evs = todosEventos();
  const e = estadoAtual();
  if (path === 'config/eventos.json') {
    const o: ArquivoConfig = { formato: 1, eventos: ordenar(evs.filter((x) => TIPOS_DE_CONFIG.has(x.tipo))) };
    return JSON.stringify(o, null, 1);
  }
  if (path === 'resumo.json') return JSON.stringify(resumoGeral(e), null, 1);
  if (path === 'README.md') return README_DADOS;
  const dia = path.replace(/^dias\//, '').replace(/\.json$/, '');
  const o: ArquivoDia = {
    formato: 1, dia,
    eventos: ordenar(evs.filter((x) => x.dia === dia && !TIPOS_DE_CONFIG.has(x.tipo))),
    resumo: resumoDia(e, dia) ?? resumoRemoto ?? { diaDoPrograma: 0, semana: 0, status: 'em_andamento', minutosPorMissao: {}, bancoUsado: {}, checkins: {}, avulsasMin: 0, xp: 0, penalidade: null },
  };
  return JSON.stringify(o, null, 1);
}

/** Dia fora do programa atual (depois de recomeçar): mantém o resumo que já está no GitHub. */
async function conteudoSeguro(c: NonNullable<Awaited<ReturnType<typeof lerConfig>>>, path: string, remotoTexto?: string): Promise<string> {
  if (!path.startsWith('dias/')) return conteudo(path);
  const dia = path.replace(/^dias\//, '').replace(/\.json$/, '');
  if (resumoDia(estadoAtual(), dia)) return conteudo(path);
  let texto = remotoTexto;
  if (texto == null) { const r = await lerArquivo(c, path); texto = r?.texto; }
  let resumo: ArquivoDia['resumo'] | null = null;
  try { resumo = texto ? (JSON.parse(texto).resumo ?? null) : null; } catch { resumo = null; }
  return conteudo(path, resumo);
}

/** Lê os eventos de um arquivo remoto (dia ou config). */
function eventosDoTexto(texto: string): Evento[] {
  try { const j = JSON.parse(texto); return Array.isArray(j.eventos) ? j.eventos : []; } catch { return []; }
}

// ---------------------------------------------------------------------------
// Envio

let rodando: Promise<void> | null = null;
let timer: number | null = null;

export function agendarSync(ms = 60_000) {
  if (timer != null) clearTimeout(timer);
  timer = window.setTimeout(() => { timer = null; void sincronizar(); }, ms);
}

async function contarPendentes() {
  const n = await db.sync.where('sujo').equals(1).count();
  publicar({ pendentes: n });
  return n;
}

export function sincronizar(keepalive = false): Promise<void> {
  if (rodando) return rodando;
  rodando = (async () => {
    if (MODO.demo) { publicar({ estado: 'desligado', detalhe: 'modo demonstração' }); return; }
    const c = await lerConfig();
    const pend = await contarPendentes();
    if (!c) { publicar({ estado: 'desligado', detalhe: undefined }); return; }
    if (!navigator.onLine) { publicar({ estado: 'offline' }); return; }
    if (!pend) { publicar({ estado: 'ok', ultimo: await lerKv<number | null>('sync.ultimo', null) }); return; }
    publicar({ estado: 'enviando', detalhe: undefined });
    try {
      if (!(await lerKv('sync.readme', false))) {
        const r = await lerArquivo(c, 'README.md');
        if (!r) await gravarArquivo(c, 'README.md', README_DADOS, null, 'gradus: README');
        await gravarKv('sync.readme', true);
      }
      const sujos = await db.sync.where('sujo').equals(1).toArray();
      // resumo.json por último, depois dos dias e da config
      sujos.sort((a, b) => (a.path === 'resumo.json' ? 1 : b.path === 'resumo.json' ? -1 : a.path < b.path ? -1 : 1));
      for (const s of sujos) {
        const msg = `gradus: ${s.path.replace(/\.json$/, '')}`;
        let sha: string | null = s.sha;
        try {
          sha = await gravarArquivo(c, s.path, await conteudoSeguro(c, s.path), sha, msg, keepalive);
        } catch (e) {
          if (!(e instanceof ErroGitHub) || (e.status !== 409 && e.status !== 422)) throw e;
          // conflito: lê o remoto, une os eventos por id e grava de novo
          const remoto = await lerArquivo(c, s.path);
          if (remoto && s.path !== 'resumo.json') await unirEventos(eventosDoTexto(remoto.texto));
          sha = await gravarArquivo(c, s.path, await conteudoSeguro(c, s.path, remoto?.texto), remoto?.sha ?? null, msg, keepalive);
        }
        const agoraReg = await db.sync.get(s.path);
        const mexeu = (agoraReg?.rev ?? 0) !== (s.rev ?? 0);
        await db.sync.put({ path: s.path, sha, sujo: mexeu ? 1 : 0, enviadoEm: agora(), rev: agoraReg?.rev ?? s.rev });
      }
      const t = agora();
      await gravarKv('sync.ultimo', t);
      const resta = await contarPendentes();
      publicar({ estado: resta ? 'pendente' : 'ok', ultimo: t, detalhe: undefined });
      if (resta) agendarSync(5_000);
    } catch (e) {
      const m = e instanceof Error ? e.message : String(e);
      publicar(e instanceof ErroGitHub && e.status === 0 ? { estado: 'offline' } : { estado: 'erro', detalhe: m });
    }
  })().finally(() => { rodando = null; });
  return rodando;
}

/** Baixa config/ e dias/ do repositório e une os eventos por id. */
export async function restaurar(): Promise<number> {
  const c = await lerConfig();
  if (!c) throw new Error('Configure o repositório e o token primeiro.');
  let n = 0;
  const cfg = await lerArquivo(c, 'config/eventos.json');
  if (cfg) n += await unirEventos(eventosDoTexto(cfg.texto));
  let lista: { name: string; path: string; sha: string }[] = [];
  try { lista = await api(c, '/contents/dias'); } catch (e) { if (!(e instanceof ErroGitHub && e.status === 404)) throw e; }
  for (const f of lista.filter((x) => x.name.endsWith('.json'))) {
    const r = await lerArquivo(c, f.path);
    if (!r) continue;
    n += await unirEventos(eventosDoTexto(r.texto));
    const loc = await db.sync.get(f.path);
    await db.sync.put({ path: f.path, sha: r.sha, sujo: loc?.sujo ?? 0, enviadoEm: loc?.enviadoEm ?? null, rev: loc?.rev ?? 0 });
  }
  if (cfg) {
    const loc = await db.sync.get('config/eventos.json');
    await db.sync.put({ path: 'config/eventos.json', sha: cfg.sha, sujo: loc?.sujo ?? 0, enviadoEm: loc?.enviadoEm ?? null, rev: loc?.rev ?? 0 });
  }
  // os dias locais que não existiam no remoto continuam sujos e sobem no próximo envio
  if (n) await marcarSujos([]);
  return n;
}

export function iniciarSync() {
  if (MODO.demo) { publicar({ estado: 'desligado', detalhe: 'modo demonstração' }); return; }
  window.addEventListener('gradus:mudou', () => {
    publicar({ estado: atual.estado === 'desligado' ? 'desligado' : navigator.onLine ? 'pendente' : 'offline' });
    agendarSync();
  });
  window.addEventListener('online', () => void sincronizar());
  window.addEventListener('offline', () => publicar({ estado: 'offline' }));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') void sincronizar(true); });
  void (async () => {
    const c = await lerConfig();
    if (!c) { await contarPendentes(); publicar({ estado: 'desligado' }); return; }
    // banco local só com o seed e token configurado: restaura antes de enviar
    if (todosEventos().every((e) => e.origem === 'seed')) { try { await restaurar(); } catch { /* segue com o local */ } }
    setTimeout(() => void sincronizar(), 2_000);
  })();
}
