// Preços da graduação (oferta do site da UNIFAEL, polo BC). Atualize todo mês com:
//   node scripts/atualizar-graduacao.mjs "<SIMULADOR DE PREÇOS - GRADUAÇÃO_<MES>.xlsx>"
import tabela from './graduacao-precos.csv?raw';

export interface PrecoGrad { parcelas: number; primeiras: string; mensalidade: string; vigencia: string }

const meses = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const mesAnoTexto = (v: string) => { const [m, a] = v.split('/'); return m && a ? `${meses[Number(m) - 1]} de ${a}` : v; };

export const precosGrad = new Map<string, PrecoGrad>(
  tabela.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim()).slice(1).map((l) => {
    const [slug, , parcelas, primeiras, mensalidade, vigencia] = l.split(';').map((x) => x.trim());
    return [slug, { parcelas: Number(parcelas), primeiras, mensalidade, vigencia }];
  }),
);

const reais = (v: string) => Number(v.replace(/\./g, '').replace(',', '.'));
const valores = [...precosGrad.values()];
export const vigenciaGradTexto = valores[0] ? mesAnoTexto(valores[0].vigencia) : '';
export const primeirasGrad = valores[0]?.primeiras ?? '59,00';
export const menorMensalidadeGrad = valores.reduce((m, p) => (reais(p.mensalidade) < reais(m) ? p.mensalidade : m), valores[0]?.mensalidade ?? '0');
