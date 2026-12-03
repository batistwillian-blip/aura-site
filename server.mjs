// Servidor estático mínimo para a pasta dist/ (sem dependências).
// Escuta em 0.0.0.0 e usa a variável PORT (padrão 3000), como pede o Easypanel/Docker.
import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat, readFile } from 'node:fs/promises';
import zlib, { brotliCompressSync, gzipSync } from 'node:zlib';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)), 'dist');
const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
};

async function findFile(urlPath) {
  const clean = normalize(decodeURIComponent(urlPath)).replace(/^(\.\.[/\\])+/, '');
  const base = join(ROOT, clean);
  if (!base.startsWith(ROOT)) return null;
  for (const candidate of [base, join(base, 'index.html'), base + '.html']) {
    try {
      const s = await stat(candidate);
      if (s.isFile()) return candidate;
    } catch {}
  }
  return null;
}

// Compressão: cada arquivo de dist/ é comprimido uma vez e guardado em memória
// (a chave inclui a data do arquivo, então um build novo nunca serve versão velha).
const COMPRIME = /^(text\/|application\/(json|xml|manifest\+json)|image\/svg\+xml)/;
const cache = new Map();
function escolheCodificacao(aceita = '') {
  if (/\bbr\b/.test(aceita)) return 'br';
  if (/\bgzip\b/.test(aceita)) return 'gzip';
  return null;
}
async function comprimido(file, enc) {
  const { mtimeMs } = await stat(file); // arquivo novo (novo build) = nova entrada no cache
  const chave = enc + ':' + file + ':' + mtimeMs;
  if (!cache.has(chave)) {
    const dados = await readFile(file);
    cache.set(chave, enc === 'br'
      ? brotliCompressSync(dados, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 10, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: dados.length } })
      : gzipSync(dados, { level: 9 }));
  }
  return cache.get(chave);
}

// Cursos que saíram do site: o endereço antigo leva para a lista de graduações.
const REDIRECIONA = {
  '/cursos/engenharia-de-producao/': '/graduacao/',
  '/cursos/terapia-ocupacional/': '/graduacao/',
  '/cursos/gestao-hospitalar/': '/graduacao/',
};

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }
    const destino = REDIRECIONA[url.pathname] || REDIRECIONA[url.pathname + '/'];
    if (destino) {
      res.writeHead(301, { Location: destino }).end();
      return;
    }
    if (url.pathname === '/healthz') {
      res.writeHead(200, { 'Content-Type': 'text/plain' }).end('ok');
      return;
    }
    let file = await findFile(url.pathname);
    let status = 200;
    if (!file) {
      file = join(ROOT, '404.html');
      status = 404;
    }
    const type = TYPES[extname(file).toLowerCase()] || 'application/octet-stream';
    const headers = {
      'Content-Type': type,
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Cache-Control': url.pathname.startsWith('/_astro/')
        ? 'public, max-age=31536000, immutable'
        : type.startsWith('text/html')
          ? 'public, max-age=0, must-revalidate'
          : 'public, max-age=86400',
    };
    // Texto (HTML, CSS, JS, JSON, SVG...) vai comprimido em Brotli ou gzip, com cache em memória.
    const enc = COMPRIME.test(type) ? escolheCodificacao(req.headers['accept-encoding']) : null;
    if (enc) {
      const corpo = await comprimido(file, enc);
      headers['Content-Encoding'] = enc;
      headers['Vary'] = 'Accept-Encoding';
      headers['Content-Length'] = corpo.length;
      res.writeHead(status, headers);
      return res.end(req.method === 'HEAD' ? undefined : corpo);
    }
    res.writeHead(status, headers);
    if (req.method === 'HEAD') return res.end();
    createReadStream(file).on('error', () => res.end()).pipe(res);
  } catch (e) {
    console.error('Erro ao servir', req.url, e);
    if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'text/plain' });
    res.end('Erro interno');
  }
});

server.listen(PORT, HOST, () => {
  console.log(`AURA site em http://${HOST}:${PORT}`);
});
