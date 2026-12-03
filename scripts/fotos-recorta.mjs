// Recorta a foto (lado direito, sem textos) dos posts da UNIFAEL para os cards do site.
// node recorta.mjs <pasta-media> <pasta-saida> <aura-site>
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const [media, saida, site] = process.argv.slice(2);
const sharp = createRequire(path.join(site, 'package.json'))('sharp');

// imagem do post -> slug do curso no site (só cursos que o polo vende)
const MAPA = {
  1: 'administracao', 2: 'analise-e-desenvolvimento-de-sistemas', 3: 'ciencias-contabeis', 4: 'gestao-comercial',
  5: 'gestao-da-qualidade', 6: 'gestao-de-recursos-humanos', 7: 'logistica', 8: 'marketing', 9: 'teologia',
  10: 'pedagogia', 11: 'biomedicina', 12: 'educacao-fisica', 17: 'farmacia', 18: 'fisioterapia', 20: 'nutricao',
  22: 'educacao-especial', 24: 'letras-ingles', 25: 'letras-portugues',
};
// recorte padrão (post 1080x1350): faixa do rosto/ombros da pessoa, à direita; ajustes finos por imagem
const PADRAO = { left: 540, top: 340, width: 540, height: 270 };
const AJUSTE = JSON.parse(fs.existsSync(path.join(saida, 'ajustes.json')) ? fs.readFileSync(path.join(saida, 'ajustes.json'), 'utf8') : '{}');

fs.mkdirSync(saida, { recursive: true });
for (const [n, slug] of Object.entries(MAPA)) {
  const box = { ...PADRAO, ...(AJUSTE[n] || {}) };
  await sharp(path.join(media, `image${n}.png`)).extract(box).resize(960, 480).jpeg({ quality: 82, mozjpeg: true })
    .toFile(path.join(saida, `${slug}.jpg`));
}
console.log(Object.keys(MAPA).length, 'recortes em', saida);
