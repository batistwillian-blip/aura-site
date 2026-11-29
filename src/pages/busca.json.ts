// Índice leve para as sugestões da busca da home (carregado só quando a pessoa clica na caixa).
import { cursos } from '../data/cursos';
import { textoExtra, rotuloNivel } from '../data/indice';

export function GET() {
  const itens = cursos.map((c) => ({ n: c.nome, s: c.slug, v: c.nivel, l: rotuloNivel(c), x: textoExtra(c), d: c.duracao }));
  return new Response(JSON.stringify(itens), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}
