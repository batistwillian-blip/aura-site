// Atualiza os preços da graduação a partir do SIMULADOR DE PREÇOS da UNIFAEL (.xlsx do mês).
//
//   node scripts/atualizar-graduacao.mjs "C:\...\1. SIMULADOR DE PREÇOS - GRADUAÇÃO_<MES>_<ANO>.xlsx"
//
// Lê as abas "GRADUAÇÃO ➜ EAD" e "GRADUAÇÃO ➜ SEMIPRESENCIAL", só o 1º bloco (UNIFAEL) e só a oferta
// do SITE: 1ª e 2ª parcelas fixas (R$ 59) + demais parcelas. Cupons (MANGA, OBSTINADO, BLACK...) ficam
// de fora: são negociação interna. Grava src/data/graduacao-precos.csv.

import { readFileSync, writeFileSync } from 'node:fs';
import ExcelJS from 'exceljs';

// As graduações do site, lidas de src/data/graduacao.ts: g('slug', 'Nome', 'Grau', 'Modalidade', ...)
const graduacaoSlugs = [...readFileSync(new URL('../src/data/graduacao.ts', import.meta.url), 'utf8')
  .matchAll(/g\('([^']+)', '([^']+)', '[^']+', '([^']+)'/g)].map(([, slug, nome, modalidade]) => ({ slug, nome, modalidade }));

const arq = process.argv[2];
if (!arq) { console.error('Uso: node scripts/atualizar-graduacao.mjs <simulador.xlsx>'); process.exit(1); }

const val = (c) => (c && typeof c === 'object' ? (c.result ?? c.text ?? c.richText?.map((r) => r.text).join('')) : c);
const chave = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/^superior de tecnologia em /, '').replace(/\s+-\s+licenciatura$/, '').replace(/[–-]/g, ' ')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const brl = (n) => Number(n).toFixed(2).replace('.', ',');
const MESES = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

const wb = new ExcelJS.Workbook();
await wb.xlsx.readFile(arq);
const linhas = [];
let vigencia = '';
for (const ws of wb.worksheets) {
  if (!/GRADUA/i.test(ws.name)) continue;
  const mod = /SEMI/i.test(ws.name) ? 'Semipresencial' : 'EAD';
  const cab = ws.getRow(3).values.map(val);
  const c0 = cab.findIndex((x) => x === 'NOME CURSO');
  if (c0 < 0) throw new Error(`Aba "${ws.name}": coluna NOME CURSO não encontrada.`);
  if (!vigencia) {
    const t = String(ws.getRow(2).values.map(val).find((x) => /20\d\d/.test(String(x ?? ''))) ?? '');
    const m = MESES.findIndex((mm) => chave(t).includes(mm));
    const a = t.match(/20\d\d/)?.[0];
    if (m >= 0 && a) vigencia = `${String(m + 1).padStart(2, '0')}/${a}`;
  }
  for (let i = 4; i <= ws.rowCount; i++) {
    const r = ws.getRow(i).values.map(val);
    const nome = r[c0];
    if (!nome || typeof nome !== 'string' || r[c0 + 1] !== 'COM OFERTA' || !r[c0 + 9]) continue;
    linhas.push({ mod, nome: nome.trim(), k: chave(nome), parcelas: r[c0 + 6], primeiras: r[c0 + 7], mensalidade: r[c0 + 9] });
  }
}
if (!vigencia) throw new Error('Não achei o mês/ano no topo da planilha (ex.: "▶ DEZEMBRO 2026").');

// Cursos que o polo NÃO vende: nunca entram no site, mesmo que estejam na planilha.
const NAO_VENDE = /engenharia|terapia ocupacional|gestao hospitalar/;

// Casa com as graduações do site (pelo nome); Educação Física do site é o Bacharelado.
const saida = ['slug;modalidade;parcelas;primeiras;mensalidade;vigencia'];
const faltam = [];
for (const g of graduacaoSlugs) {
  if (NAO_VENDE.test(chave(g.nome).replace(/-/g, ' '))) { console.log('Ignorado (o polo não vende):', g.nome); continue; }
  const k = g.slug === 'educacao-fisica' ? 'educacao-fisica-bacharelado' : chave(g.nome);
  const l = linhas.find((x) => x.k === k && x.mod === g.modalidade) ?? linhas.find((x) => x.k === k);
  if (!l) { faltam.push(g.nome); continue; }
  saida.push([g.slug, l.mod, l.parcelas, brl(l.primeiras), brl(l.mensalidade), vigencia].join(';'));
}
writeFileSync(new URL('../src/data/graduacao-precos.csv', import.meta.url), saida.join('\n') + '\n', 'utf8');
console.log(`OK: ${saida.length - 1} graduações com preço de ${vigencia} em src/data/graduacao-precos.csv.`);
if (faltam.length) console.log('Sem preço na planilha (o site mostra sem valor):', faltam.join(', '));
