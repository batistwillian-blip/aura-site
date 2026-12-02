// Atualiza a tabela de pós-graduações do site a partir do CSV do simulador (o mesmo da Aurora).
//
//   node scripts/atualizar-pos.mjs "C:\caminho\pos_unifael_<mes>.csv"
//
// Grava src/data/pos-unifael.csv SOMENTE com as colunas que o site mostra.
// Valor cheio, % de desconto e descontos extras (SGP) ficam de fora de propósito: o repositório é público
// e esses valores são só da Thalia no fechamento. A pós AO VIVO também não entra (não vendemos).

import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const origem = process.argv[2];
const destino = new URL('../src/data/pos-unifael.csv', import.meta.url);
if (!origem) {
  console.error('Uso: node scripts/atualizar-pos.mjs <arquivo.csv>');
  process.exit(1);
}

const linhas = readFileSync(origem, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim());
const cab = linhas.shift().split(';').map((c) => c.trim());
// Aceita os nomes de coluna das planilhas já usadas (simulador e backup da Aurora).
const col = (...nomes) => {
  const i = cab.findIndex((c) => nomes.includes(c));
  if (i < 0) throw new Error(`Coluna "${nomes[0]}" não encontrada no CSV. Colunas: ${cab.join(', ')}`);
  return i;
};
const iCurso = col('curso', 'nome');
const iArea = col('area');
const iDur = col('duracao_meses', 'duracao');
const iParc = col('parcelas', 'parcelas_boleto');
const iBoleto = col('mensalidade_boleto_ate_dia8', 'boleto', 'mensalidade_boleto', 'mensalidade_por');
const iVig = col('vigencia');

const saida = ['curso;area;duracao_meses;parcelas;boleto;cartao;vigencia'];
for (const l of linhas) {
  const c = l.split(';').map((x) => x.trim());
  if (/ao vivo/i.test(l)) continue;
  // Regra da UNIFAEL: no cartão a pós é SEMPRE 12x, valor = total do boleto ÷ 0,9 ÷ 12
  // (ex.: 18x R$ 112,38 no boleto = 12x R$ 187,30 no cartão). Por isso o cartão é calculado aqui.
  const num = (v) => Number(String(v).replace(/[^\d,.-]/g, '').replace(/\./g, '').replace(',', '.'));
  const parcelas = Number(String(c[iParc]).replace(/\D/g, ''));
  const boleto = num(c[iBoleto]);
  const cartao = (Math.round((parcelas * boleto) / 0.9 / 12 * 100) / 100).toFixed(2).replace('.', ',');
  const dur = String(c[iDur]).replace(/\D/g, '');
  saida.push([c[iCurso], c[iArea], dur, parcelas, boleto.toFixed(2).replace('.', ','), cartao, c[iVig]].join(';'));
}

const antes = existsSync(destino) ? readFileSync(destino, 'utf8').split('\n').filter(Boolean).length - 1 : 0;
writeFileSync(destino, saida.join('\n') + '\n', 'utf8');
console.log(`OK: ${saida.length - 1} cursos gravados em src/data/pos-unifael.csv (antes: ${antes}).`);
console.log('Agora faça commit/push e o deploy no Easypanel.');
