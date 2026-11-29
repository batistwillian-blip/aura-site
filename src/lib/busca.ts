// Busca de cursos tolerante a erros: ignora acentos, maiúsculas e palavras vazias,
// entende abreviações e sinônimos (adm, rh, ti, supletivo...) e aceita erros de digitação
// (ex.: "adiministraçao", "psicopedagoja", "logistca"). Roda no navegador, sem dependências.

export const normaliza = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

const VAZIAS = new Set([
  'de', 'da', 'do', 'das', 'dos', 'em', 'e', 'a', 'o', 'as', 'os', 'na', 'no', 'nas', 'nos', 'para', 'pra', 'com', 'um', 'uma',
  'curso', 'cursos', 'quero', 'fazer', 'faculdade', 'sobre', 'area', 'ensino', 'online', 'ead',
]);

/** Palavras que a pessoa digita → palavra que existe no catálogo. */
const SINONIMOS: Record<string, string[]> = {
  supletivo: ['eja'], supletiva: ['eja'],
  adm: ['administracao'], admin: ['administracao'], administrar: ['administracao'],
  rh: ['humanos', 'pessoas'], ti: ['informacao', 'tecnologia'], ia: ['inteligencia'],
  ads: ['sistemas'], programacao: ['sistemas', 'software'], programador: ['sistemas', 'software'], informatica: ['tecnologia', 'sistemas'],
  contador: ['contabeis', 'contabil'], contabilidade: ['contabeis', 'contabil'],
  corretor: ['imobiliarias', 'imobiliarios'], imoveis: ['imobiliarias', 'imobiliarios'], creci: ['imobiliarias'], tti: ['imobiliarias'],
  professor: ['licenciatura', 'docencia'], professora: ['licenciatura', 'docencia'], dar: ['docencia'],
  psicologo: ['psicologia'], psico: ['psicologia', 'psicopedagogia'], psicopedagoga: ['psicopedagogia'],
  fisio: ['fisioterapia'], nutri: ['nutricao'], nutricionista: ['nutricao'], farmaceutico: ['farmacia'],
  advogado: ['direito'], juridico: ['direito', 'juridico'], concurso: ['publica', 'publico'],
  ingles: ['ingles'], portugues: ['portugues'], mestrado: ['mestrado'], pos: ['especializacao', 'mba', 'pos'],
  tecnico: ['tecnico'], tecnologo: ['tecnologo'], marketing: ['marketing'], vendas: ['comercial', 'vendas'],
  beleza: ['estetica'], esteticista: ['estetica'], academia: ['fisica', 'fitness'], personal: ['fisica', 'fitness'],
  guia: ['turismo', 'guia'], turismo: ['turismo'], design: ['design', 'interiores'], decoracao: ['interiores'],
  seguranca: ['seguranca'], policia: ['seguranca', 'publica'], logistica: ['logistica'], porto: ['logistica'],
  medio: ['medio'], fundamental: ['fundamental'], teologia: ['teologia'], pastor: ['teologia'],
};

/** Apelidos que se juntam ao texto do curso para ele ser achado por abreviação. */
const APELIDOS: [RegExp, string][] = [
  [/administracao/, 'adm'], [/recursos humanos|gestao de pessoas/, 'rh'], [/tecnologia da informacao|\bti\b/, 'ti informatica'],
  [/analise e desenvolvimento de sistemas/, 'ads programacao'], [/inteligencia artificial/, 'ia'],
  [/transacoes imobiliarias/, 'tti corretor creci'], [/negocios imobiliarios/, 'corretor imoveis'],
  [/educacao fisica/, 'edfisica'], [/\beja\b/, 'supletivo'], [/psicopedagogia/, 'psico'], [/ciencias contabeis|contabil/, 'contador'],
];

interface Token { t: string; peso: number }
export interface Indexado { tokens: Token[] }

/** Prepara o texto de um curso. `principal` (nome) pesa mais que `extra` (área, nível...). */
export function indexa(principal: string, extra = ''): Indexado {
  const p = normaliza(principal), e = normaliza(extra);
  const apelidos = APELIDOS.filter(([re]) => re.test(p)).map(([, a]) => a).join(' ');
  const tokens: Token[] = [];
  const add = (txt: string, peso: number) => txt.split(' ').forEach((t) => t && !VAZIAS.has(t) && tokens.push({ t, peso }));
  add(p, 1); add(apelidos, .9); add(e, .6);
  return { tokens };
}

// distância de edição (com troca de letras vizinhas)
function distancia(a: string, b: string, limite: number): number {
  if (Math.abs(a.length - b.length) > limite) return limite + 1;
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    let min = Infinity;
    for (let j = 1; j <= b.length; j++) {
      const c = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      min = Math.min(min, d[i][j]);
    }
    if (min > limite) return limite + 1;
  }
  return d[a.length][b.length];
}

const tolerancia = (n: number) => (n <= 3 ? 0 : n <= 8 ? 1 : 2);

/** Quanto a palavra digitada `q` combina com a palavra do curso `t` (0 = nada). */
function combina(q: string, t: string): number {
  if (q === t) return 3;
  if (q.length >= 2 && t.startsWith(q)) return 2.6;          // digitando: "admin" → administração
  if (t.length >= 4 && q.startsWith(t)) return 2;             // "administrativo" → administração? não; "psicologas" → psicologia
  const tol = tolerancia(q.length);
  if (!tol || q[0] !== t[0]) return 0;                       // erro de digitação quase nunca é na 1ª letra
  const inteira = distancia(q, t, tol);
  if (inteira <= tol) return 2.2 - .5 * inteira;              // erro de digitação na palavra toda
  if (t.length > q.length) {                                  // erro de digitação numa palavra incompleta
    const pre = distancia(q, t.slice(0, q.length), tol);
    if (pre <= tol) return 1.8 - .5 * pre;
  }
  return 0;
}

export interface Resultado<T> { item: T; score: number }

/**
 * Busca `consulta` nos itens. Primeiro exige que todas as palavras combinem; se nada combinar,
 * aceita os cursos que combinam com a maioria das palavras ("resultados parecidos").
 */
export function busca<T>(consulta: string, itens: { item: T; idx: Indexado }[]): { lista: Resultado<T>[]; aproximado: boolean; vazia: boolean } {
  const palavras = normaliza(consulta).split(' ').filter((w) => w && !VAZIAS.has(w));
  if (!palavras.length) return { lista: itens.map(({ item }) => ({ item, score: 0 })), aproximado: false, vazia: true };
  const variantes = palavras.map((w) => [w, ...(SINONIMOS[w] ?? [])]);

  const pontua = (idx: Indexado) => variantes.map((vs) => {
    let melhor = 0;
    for (const v of vs) for (const { t, peso } of idx.tokens) {
      const s = combina(v, t) * peso * (v === vs[0] ? 1 : .95);
      if (s > melhor) melhor = s;
    }
    return melhor;
  });

  const todos = itens.map(({ item, idx }) => { const ps = pontua(idx); return { item, ps, score: ps.reduce((a, b) => a + b, 0) }; });
  let lista = todos.filter((r) => r.ps.every((p) => p > 0));
  let aproximado = false;
  if (!lista.length && palavras.length > 1) {
    const minimo = Math.ceil(palavras.length / 2);
    lista = todos.filter((r) => r.ps.filter((p) => p > 0).length >= minimo);
    aproximado = lista.length > 0;
  }
  if (lista.length && lista.every((r) => r.ps.every((p) => p < 2.5))) aproximado = true; // só achou com correção
  lista.sort((a, b) => b.score - a.score);
  return { lista: lista.map(({ item, score }) => ({ item, score })), aproximado, vazia: false };
}
