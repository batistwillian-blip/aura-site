# AURA Hub Educacional · site

Site institucional de **aurasc.com.br**. É gerado em [Astro](https://astro.build) como site estático e servido por um servidor Node mínimo, sem dependências.

## Rodar localmente

```bash
npm ci
npm run dev        # desenvolvimento em http://localhost:4321
npm run build      # gera a pasta dist/
npm start          # serve dist/ em 0.0.0.0:${PORT:-3000}
```

Requer Node 20 ou mais recente.

## Publicar (Easypanel + Nixpacks)

| Item | Valor |
|---|---|
| Repositório | `batistwillian-blip/aura-site`, branch `main` |
| Instalação | `npm ci` |
| Build | `npm run build` |
| Início | `npm start` (escuta em `0.0.0.0` na porta `PORT`, padrão 3000) |
| Porta | 3000 |
| Health check | `GET /healthz` |

### Variáveis de ambiente (todas públicas, lidas no **build**)

| Nome | Exemplo | Uso |
|---|---|---|
| `PUBLIC_WHATSAPP_NUMBER` | `554735148552` | Número dos botões de WhatsApp (55 + DDD + número, só dígitos) |
| `PUBLIC_GTM_ID` | `GTM-XXXXXXX` | Google Tag Manager (opcional) |
| `PUBLIC_META_PIXEL_ID` | `1234567890` | Pixel da Meta (opcional) |

Por serem lidas no build, qualquer mudança nelas exige um novo deploy. Nunca coloque senhas ou tokens no repositório: ele é público.

Os cliques no WhatsApp enviam o evento `whatsapp_click` para o dataLayer e `Contact` para o Pixel.

## Editar cursos

- EJA, técnicos e mestrados: `src/data/cursos.ts`
- Graduações UNIFAEL (36): `src/data/graduacao.ts`. O polo não vende as Engenharias (Produção, Civil, Elétrica, Mecânica), Terapia Ocupacional nem Gestão Hospitalar.
- Pós-graduações UNIFAEL (263): `src/data/pos.ts`, com os valores em `src/data/pos-unifael.csv` e o conteúdo (sobre, objetivos, disciplinas e público) em `src/data/pos-conteudo.json`

Cada curso gera uma página em `/cursos/<slug>/`. As páginas por nível são `/eja-e-tecnicos/`, `/graduacao/`, `/pos-graduacao/` e `/mestrado/`.

**Regra:** o site nunca linka para páginas de inscrição ou matrícula das parceiras. Todo contato vai direto para o WhatsApp. Graduação e pós mostram valores (oferta do site, boleto até o dia 8). EJA, técnicos e mestrado ficam com a Aurora.

### Atualizar os valores da pós (todo mês)

1. Exporte o CSV do simulador do mês (o mesmo da Aurora, separado por `;`).
2. Rode `node scripts/atualizar-pos.mjs "<caminho do csv>"`. O script grava só as colunas que o site mostra: o valor cheio e o % de desconto não vão para o repositório, que é público.
3. Faça commit, push e o deploy no Easypanel.

O site mostra a mensalidade no boleto/Pix com pagamento até o dia 8, o cartão (sempre **12x**, calculado pelo script: total do boleto ÷ 0,9 ÷ 12) e o mês de vigência. Não publicar a pós AO VIVO nem os descontos extras (SGP), que são da Thalia no fechamento. Um curso novo no CSV ganha página automaticamente, com um texto padrão da área enquanto não houver conteúdo dele em `pos-conteudo.json`.

## Fotos

Cada curso tem uma `area` (veja `src/data/areas.ts`), e a foto do card vem de `src/assets/areas/<area>.jpg`. Para trocar uma foto, substitua o arquivo, mantendo o mesmo nome. O build gera versões WebP otimizadas, com cerca de 25 KB em média, e elas carregam só quando aparecem na tela. Sem foto, o card usa o gradiente da área. As origens estão em `src/assets/areas/CREDITOS.md`.

## Pendências

- Trocar os blocos de cor por fotos reais (polo, equipe, alunos).
- Confirmar valores e condições com as parceiras antes de anunciar.
- Conferir as regras de uso das marcas UNIFAEL, CEFE Educa e AGTU.

## Teste vocacional

Fica em `public/teste-vocacional/index.html`, uma página única servida como está, e é gerado por `node scripts/vocacional/gerar.mjs scripts/vocacional/original-unifael.html`. O gerador parte da versão original e troca só o visual (`scripts/vocacional/aura.css`) e os textos de marca. As perguntas, os pesos, o Pixel, os webhooks do n8n e o WhatsApp ficam idênticos.

- No site: `/teste-vocacional/`. A home e o rodapé apontam para lá, com UTM.
- **Não confundir** com `vocacional.aurasc.com.br`: aquela é a LP da UNIFAEL, feita só para o tráfego pago da UNIFAEL, servida pelo app "vocacional" no Easypanel. Ela não faz parte deste repositório e não deve ser mexida.
- O lead e o Pixel só disparam em `*.aurasc.com.br`. Em localhost aparece a faixa de pré-visualização.

### Atualizar os valores da graduação (todo mês)

1. Baixe o `1. SIMULADOR DE PREÇOS - GRADUAÇÃO_<MÊS>_<ANO>.xlsx`.
2. Rode `node scripts/atualizar-graduacao.mjs "<caminho do xlsx>"`. O script lê as abas EAD e Semipresencial (bloco UNIFAEL) e grava `src/data/graduacao-precos.csv` só com a oferta do site: 1ª e 2ª parcelas fixas e as demais parcelas. Os cupons de desconto ficam de fora.
3. Faça commit, push e o deploy no Easypanel.

## Imagens de marca e desempenho

- **Prévia de compartilhamento e ícones:** `public/og.png` (1200x630), `public/apple-touch-icon.png`, `public/icon-192.png` e `public/icon-512.png` saem de `scripts/imagens/*.html`. Para refazer, rode `node scripts/imagens/gerar.mjs`, que usa o Chrome instalado.
- **Fontes:** Plus Jakarta Sans e JetBrains Mono são servidas pelo próprio site (pacotes `@fontsource`), sem Google Fonts.
- **Compressão:** o `server.mjs` envia HTML, CSS, JS, JSON e SVG em Brotli ou gzip.

## Fotos por curso

Cada card usa `src/assets/cursos/<slug>.jpg` quando existe. Sem ela, usa a foto da área (`src/assets/areas/<area>.jpg`).
As fotos são **cenas da profissão** (não retratos), do Openverse, só com licença CC0 ou domínio público. Para buscar opções use `node scripts/fotos-banco.mjs <grupo> --opcoes=4 --so=<slug> --saida=<pasta>`, com as buscas definidas em `scripts/fotos-temas.mjs`. Detalhes em `src/assets/cursos/CREDITOS.md`.
