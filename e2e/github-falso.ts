// GitHub falso para os testes de sync: intercepta api.github.com no navegador e guarda os arquivos em memória.
// Imita o que importa da Contents API: sha obrigatório para sobrescrever (422 sem ele, 409 com sha velho).
import type { Page, Route } from '@playwright/test';
import { createHash } from 'node:crypto';

export interface Arquivo { sha: string; texto: string }

export class GitHubFalso {
  arquivos = new Map<string, Arquivo>();
  pedidos: { metodo: string; url: string; auth: string | null }[] = [];
  repo = { private: true, permissions: { push: true } };
  statusForcado: number | null = null;
  constructor(public dono = 'luca', public nome = 'rotina-ferias-dados') {}

  static sha(texto: string) { return createHash('sha1').update(texto + Math.random()).digest('hex'); }

  colocar(path: string, texto: string) { this.arquivos.set(path, { sha: GitHubFalso.sha(texto), texto }); }
  json(path: string) { const a = this.arquivos.get(path); return a ? JSON.parse(a.texto) : null; }

  async instalar(page: Page) {
    await page.context().route('https://api.github.com/**', (r) => this.responder(r));
    void page;
  }

  private async responder(route: Route) {
    const req = route.request();
    const url = new URL(req.url());
    this.pedidos.push({ metodo: req.method(), url: req.url(), auth: req.headers()['authorization'] ?? null });
    const json = (status: number, body: unknown) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body), headers: { 'access-control-allow-origin': '*' } });
    if (req.method() === 'OPTIONS') {
      return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,PUT,OPTIONS' } });
    }
    if (this.statusForcado) return json(this.statusForcado, { message: 'forçado' });
    const base = `/repos/${this.dono}/${this.nome}`;
    if (!url.pathname.startsWith(base)) return json(404, { message: 'Not Found' });
    const resto = url.pathname.slice(base.length);
    if (resto === '' || resto === '/') return json(200, { full_name: `${this.dono}/${this.nome}`, ...this.repo });
    const path = decodeURIComponent(resto.replace(/^\/contents\//, ''));
    if (req.method() === 'GET') {
      const a = this.arquivos.get(path);
      if (a) return json(200, { path, sha: a.sha, content: Buffer.from(a.texto, 'utf8').toString('base64'), encoding: 'base64' });
      const filhos = [...this.arquivos.entries()].filter(([p]) => p.startsWith(`${path}/`));
      if (filhos.length) return json(200, filhos.map(([p, x]) => ({ name: p.split('/').pop(), path: p, sha: x.sha, type: 'file' })));
      return json(404, { message: 'Not Found' });
    }
    if (req.method() === 'PUT') {
      const body = JSON.parse(req.postData() ?? '{}') as { content: string; sha?: string };
      const atual = this.arquivos.get(path);
      if (atual && !body.sha) return json(422, { message: 'Invalid request. "sha" wasn\'t supplied.' });
      if (atual && body.sha !== atual.sha) return json(409, { message: 'is at X but expected Y' });
      const texto = Buffer.from(body.content, 'base64').toString('utf8');
      const sha = GitHubFalso.sha(texto);
      this.arquivos.set(path, { sha, texto });
      return json(atual ? 200 : 201, { content: { path, sha } });
    }
    return json(405, { message: 'Method Not Allowed' });
  }
}
