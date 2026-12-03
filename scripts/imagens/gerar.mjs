// Gera as imagens de marca do site a partir dos HTML desta pasta, usando o Chrome instalado:
//   public/og.png (1200x630, prévia no WhatsApp/redes)
//   public/icon-512.png, public/icon-192.png e public/apple-touch-icon.png (180)
//
//   node scripts/imagens/gerar.mjs ["caminho do chrome.exe"]
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const chrome = process.argv[2] || [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
].find(existsSync);
if (!chrome) throw new Error('Chrome não encontrado: passe o caminho do chrome.exe.');

// As fontes entram embutidas (data URI): o Chrome em modo headless não carrega woff2 de outra pasta.
const tmp = mkdtempSync(join(tmpdir(), 'aura-img-'));
const aqui = (f) => {
  const html = readFileSync(new URL(f, import.meta.url), 'utf8').replace(/url\((\.\.\/\.\.\/node_modules\/[^)]+\.woff2)\)/g,
    (_, rel) => `url(data:font/woff2;base64,${readFileSync(new URL(rel, import.meta.url)).toString('base64')})`);
  const saida = join(tmp, f);
  writeFileSync(saida, html);
  return saida;
};
const pub = (f) => fileURLToPath(new URL('../../public/' + f, import.meta.url));
function foto(html, saida, w, h) {
  execFileSync(chrome, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files',
    '--force-device-scale-factor=1', `--window-size=${w},${h}`, `--screenshot=${saida}`, '--virtual-time-budget=3000',
    pathToFileURL(aqui(html)).href], { stdio: 'ignore' });
  console.log('OK', saida);
}
foto('og.html', pub('og.png'), 1200, 630);
for (const [n, s] of [['icon-512.png', 512], ['icon-192.png', 192], ['apple-touch-icon.png', 180]]) {
  // o HTML do ícone é 512x512; para os menores, o Chrome reduz a escala
  execFileSync(chrome, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files',
    `--force-device-scale-factor=${s / 512}`, '--window-size=512,512', `--screenshot=${pub(n)}`, '--virtual-time-budget=3000',
    pathToFileURL(aqui('icone.html')).href], { stdio: 'ignore' });
  console.log('OK', pub(n));
}
