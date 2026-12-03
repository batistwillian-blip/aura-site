// Monta a foto do card (1000x500) a partir dos posts oficiais da UNIFAEL (1080x1350, com texto à esquerda).
// Pega só a faixa da direita, onde está a pessoa (da cabeça à cintura, com os objetos da profissão),
// e coloca sobre o fundo da marca AURA (Noite + brilho roxo), sem nenhum texto da arte.
//
//   node scripts/fotos-recorta.mjs <pasta com imageN.png> <pasta de saída>
// Ajustes por post em scripts/fotos-ajustes-graduacao.json: { "N": { "left": x, "top": y, "height": h } }
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const [media, saida] = process.argv.slice(2);
if (!media || !saida) { console.error('Uso: node scripts/fotos-recorta.mjs <media> <saida>'); process.exit(1); }

// post -> curso do site (só os que o polo vende)
const MAPA = {
  1: 'administracao', 2: 'analise-e-desenvolvimento-de-sistemas', 3: 'ciencias-contabeis', 4: 'gestao-comercial',
  5: 'gestao-da-qualidade', 6: 'gestao-de-recursos-humanos', 7: 'logistica', 8: 'marketing', 9: 'teologia',
  10: 'pedagogia', 11: 'biomedicina', 12: 'educacao-fisica', 17: 'farmacia', 18: 'fisioterapia', 20: 'nutricao',
  22: 'educacao-especial', 24: 'letras-ingles', 25: 'letras-portugues',
};
const W = 1000, H = 500;
const PADRAO = { left: 650, top: 280, height: 600 }; // faixa: da cabeça à cintura
const AJUSTES = JSON.parse(fs.readFileSync(new URL('./fotos-ajustes-graduacao.json', import.meta.url), 'utf8'));

fs.mkdirSync(saida, { recursive: true });
for (const [n, slug] of Object.entries(MAPA)) {
  const a = { ...PADRAO, ...(AJUSTES[n] || {}) };
  const src = path.join(media, `image${n}.png`);
  const faixa = { left: a.left, top: a.top, width: 1080 - a.left, height: Math.min(a.height, 1240 - a.top) };
  const pessoa = await sharp(src).extract(faixa).resize({ height: H }).toBuffer({ resolveWithObject: true });
  const wp = pessoa.info.width;
  // fundo da marca (Manual v1.0): Noite + brilho roxo + grade de pontos sutil
  const fundo = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <defs>
      <radialGradient id="b" cx="0.62" cy="0.1" r="0.75"><stop offset="0" stop-color="#6411E8" stop-opacity=".85"/><stop offset=".55" stop-color="#2A0A6B" stop-opacity=".5"/><stop offset="1" stop-color="#0D0820" stop-opacity="0"/></radialGradient>
      <pattern id="p" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.3" fill="#fff" fill-opacity=".09"/></pattern>
      <linearGradient id="f" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset=".6" stop-color="#000" stop-opacity="1"/></linearGradient>
      <mask id="mk"><rect width="${W}" height="${H}" fill="url(#f)"/></mask>
    </defs>
    <rect width="${W}" height="${H}" fill="#0D0820"/><rect width="${W}" height="${H}" fill="url(#b)"/>
    <rect width="${W}" height="${H}" fill="url(#p)" mask="url(#mk)"/></svg>`);
  // borda esquerda da pessoa se dissolve no fundo
  const mascara = Buffer.from(`<svg width="${wp}" height="${H}"><defs><linearGradient id="m"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".3" stop-color="#fff" stop-opacity="1"/></linearGradient></defs><rect width="${wp}" height="${H}" fill="url(#m)"/></svg>`);
  const pessoaSuave = await sharp(pessoa.data).ensureAlpha().composite([{ input: mascara, blend: 'dest-in' }]).png().toBuffer();
  await sharp(fundo).composite([{ input: pessoaSuave, left: W - wp, top: 0 }])
    .jpeg({ quality: 82, mozjpeg: true }).toFile(path.join(saida, `${slug}.jpg`));
}
console.log(Object.keys(MAPA).length, 'fotos em', saida);
