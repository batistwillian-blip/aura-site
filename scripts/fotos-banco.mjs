// Baixa uma foto de CENA da profissão para cada curso pela API pública do Openverse (openverse.org),
// só com licença CC0 ou domínio público: uso comercial livre, sem obrigação de crédito, sem chave de API.
//
//   node scripts/fotos-banco.mjs [grupo] [--so=slug1,slug2] [--trocar=slug:N] [--saida=pasta]
//
// --trocar=slug:N  pula as N primeiras opções daquele curso (para trocar uma foto que não ficou boa)
// --saida=pasta    grava em outra pasta (para revisar antes de aplicar no site)
// Saída padrão: src/assets/cursos/<slug>.jpg (1000x500) + CREDITOS.md na mesma pasta.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { TEMAS } from './fotos-temas.mjs';

const args = process.argv.slice(2);
const opt = (n) => (args.find((a) => a.startsWith(`--${n}=`)) || '').slice(n.length + 3);
const grupo = args.find((a) => !a.startsWith('--')) || 'graduacao';
const so = opt('so').split(',').filter(Boolean);
const trocas = Object.fromEntries(opt('trocar').split(',').filter(Boolean).map((t) => { const [s, n] = t.split(':'); return [s, Number(n) || 1]; }));
const opcoes = Number(opt('opcoes')) || 0;
const destino = opt('saida') || fileURLToPath(new URL('../src/assets/cursos/', import.meta.url));
fs.mkdirSync(destino, { recursive: true });

const temas = TEMAS[grupo];
if (!temas) { console.error('Grupo desconhecido:', grupo); process.exit(1); }

// fotos que não servem para um site de educação (governo, militares, eventos oficiais, logos...)
const EVITAR = /\b(navy|army|military|soldier|marine|airman|sailor|secretary|president|minister|senator|governor|congress|usda|nasa|logo|icon|illustration|vector|clipart|drawing|poster|sticker|cartoon|pattern|mockup|template|png)\b/i;

const credPath = path.join(destino, 'CREDITOS.md');
const creditos = new Map();
if (fs.existsSync(credPath)) for (const l of fs.readFileSync(credPath, 'utf8').split('\n')) {
  const m = l.match(/^\| (\S+) \| (\S+) \| (.*) \| (\S+) \|$/); if (m && m[1] !== 'curso') creditos.set(m[1], { id: m[2], titulo: m[3], url: m[4] });
}
const usados = new Set([...creditos.values()].map((c) => c.id));

const espera = (ms) => new Promise((r) => setTimeout(r, ms));
async function busca(q) {
  const u = `https://api.openverse.org/v1/images/?q=${encodeURIComponent(q)}&license=cc0,pdm&category=photograph&aspect_ratio=wide&mature=false&page_size=20`;
  for (let t = 0; t < 3; t++) {
    const r = await fetch(u, { headers: { 'User-Agent': 'aura-site-fotos/1.0' } });
    if (r.status === 429) { await espera(20000); continue; }
    if (!r.ok) throw new Error(`Openverse respondeu ${r.status}`);
    return (await r.json()).results || [];
  }
  throw new Error('Limite do Openverse: tente de novo em alguns minutos.');
}

const achadas = {};
for (const [slug, consultas] of Object.entries(temas)) {
  if (so.length && !so.includes(slug)) continue;
  if (creditos.has(slug) && !trocas[slug] && !so.includes(slug)) continue;
  const antigo = creditos.get(slug); if (antigo) usados.delete(antigo.id);
  let pular = trocas[slug] || 0, ok = false;
  for (const q of consultas) {
    const palavras = q.toLowerCase().split(/\s+/).filter((w) => w.length > 3);
    const lista = (await busca(q))
      .filter((r) => !usados.has(r.id) && !EVITAR.test(`${r.title} ${(r.tags || []).map((t) => t.name).join(' ')}`))
      .filter((r) => r.width >= 1000 && r.width / r.height >= 1.2)
      .map((r) => ({ r, nota: palavras.filter((w) => `${r.title} ${(r.tags || []).map((t) => t.name).join(' ')}`.toLowerCase().includes(w)).length }))
      .sort((a, b) => b.nota - a.nota);
    for (const { r } of lista) {
      if (pular-- > 0) continue;
      if (opcoes && (achadas[slug] = (achadas[slug] || 0)) >= opcoes) break;
      try {
        const resp = await fetch(r.url, { headers: { 'User-Agent': 'aura-site-fotos/1.0' }, signal: AbortSignal.timeout(60000) });
        if (!resp.ok) continue;
        const buf = Buffer.from(await resp.arrayBuffer());
        await sharp(buf).rotate().resize(1000, 500, { fit: 'cover', position: 'attention' }).jpeg({ quality: 80, mozjpeg: true })
          .toFile(path.join(destino, opcoes ? `${slug}__${++achadas[slug]}.jpg` : `${slug}.jpg`));
        usados.add(r.id);
        if (opcoes) { console.log('  opção', achadas[slug], slug, (r.title || '').slice(0, 50), r.id); if (achadas[slug] < opcoes) continue; }
        creditos.set(slug, { id: r.id, titulo: (r.title || '').replace(/\|/g, '/').slice(0, 80), url: r.foreign_landing_url || r.url });
        console.log('OK', slug.padEnd(42), (r.title || '').slice(0, 60));
        ok = true; break;
      } catch { /* tenta a próxima */ }
    }
    if (ok || (opcoes && achadas[slug] >= opcoes)) break;
  }
  if (!ok) console.log('SEM FOTO:', slug);
  await espera(1500);
}

const linhas = ['# Fotos dos cursos', '', 'Fotos via Openverse (https://openverse.org), licença CC0 ou domínio público: uso comercial livre, sem obrigação de crédito.', '',
  '| curso | id | título | origem |', '|---|---|---|---|',
  ...[...creditos.entries()].sort().map(([s, c]) => `| ${s} | ${c.id} | ${c.titulo} | ${c.url} |`)];
fs.writeFileSync(credPath, linhas.join('\n') + '\n');
