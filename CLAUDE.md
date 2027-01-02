# Empresas e vagas no mapa: como o site funciona

Documento para retomar o projeto em outra sessão. Descreve o código do commit `44b821f` (1º de janeiro de 2027).

- **Site:** https://alandavddd.github.io/empresas-no-mapa/
- **Código:** https://github.com/Alandavddd/empresas-no-mapa (público; código em `main`, site pronto em `gh-pages`)
- **Atualização diária:** https://github.com/Alandavddd/empresas-no-mapa/actions

## Para que serve

Só para o Rio Grande do Sul, com duas abas:

1. **Empresas:** acha empresas sem site e/ou sem Instagram, para oferecer páginas e sites a elas.
2. **Vagas de emprego:** junta vagas públicas, mostra em lista e no mapa, com o local do trabalho quando dá para saber.

É um site estático: não tem servidor próprio, login, banco de dados nem custo. Tudo o que a pessoa marca fica no navegador dela.

## Preferências do dono

- Escrever em português do Brasil, em linguagem simples.
- Tema escuro como padrão, com opção clara. Cor azul (antes era verde).
- Mapa com relevo 3D nas duas abas.
- Precisa funcionar bem no celular.
- Perguntar antes de publicar.

## Aba Empresas

1. A pessoa procura cidade, bairro ou rua, ou clica no mapa. O ponto precisa estar no RS.
2. Escolhe o raio (500 m, 1, 2 ou 5 km) e toca em **Buscar empresas aqui**.
3. Filtra por site e Instagram (sem, com, tanto faz), só com telefone, esconder grandes redes, e ramo. Começa em "sem site", "sem Instagram" e redes escondidas.
4. Abre a ficha: telefones, WhatsApp, Google Maps, Facebook e e-mail, quando cadastrados.
5. Confere no Google se tem site ou Instagram e marca "Tem" ou "Não tem". **O que a pessoa marcou vale mais que o cadastro.**
6. Define a situação (Interesse, Contatada, Descartada) e escreve uma anotação. Isso forma a "Minha lista". Descartadas somem dos resultados.
7. Baixa a lista em CSV, que abre no Excel.

Cores dos pontos: azul = sem os dois; amarelo = só um deles; cinza = tem site e Instagram.

**"Sem site" quer dizer que não há site cadastrado no OpenStreetMap.** Links de Instagram, Facebook, WhatsApp, iFood, Linktree e parecidos não contam como site próprio.

### De onde vêm os dados

- **Empresas:** OpenStreetMap, por três servidores Overpass gratuitos: `overpass-api.de`, `overpass.private.coffee` e `maps.mail.ru`. Se um falha ou passa de 5 s, o próximo também é chamado, e vale a primeira resposta. Se todos falham, há mais uma rodada depois de 3 s.
- **Limite:** 6.000 empresas por busca. Acima disso, o site pede um raio menor.
- **Guardado por 7 dias** no navegador. Se os servidores falharem, usa até uma busca mais velha.
- **Cidades e bairros:** vêm da base do próprio site. O Photon só acrescenta ruas; sem ele, a busca por cidade e bairro continua.

## Aba Vagas de emprego

Começa mostrando todas as vagas abertas; busca e filtros vão diminuindo a lista.

- **Sugestões enquanto digita:** cargos, trabalhos parecidos, empresas, cidades e áreas, com a quantidade de vagas.
- **Palavras parecidas:** "operador" também acha "auxílio operacional" e produção. As famílias de palavras estão em `FAMILIAS`, em `src/vagas.ts`.
- **Erros de digitação:** "cozinhera" vira "cozinheira".
- **Ordem:** palavra no cargo, variação da palavra, trabalho parecido, citada só na descrição; depois, a mais recente.
- **Filtros:** cidade, área, contrato, data (7 ou 30 dias), presencial ou híbrido, só com endereço ou unidade no mapa, esconder agências e confidenciais, incluir banco de talentos (escondido por padrão).
- **Mapa:** tocar num grupo aproxima; tocar num ponto com várias vagas mostra só as daquele ponto.
- **Ficha:** contrato, salário quando há, trecho curto, local e link para a candidatura no site original. Dá para salvar a vaga no navegador.

### De onde vêm as vagas

- **Gupy e Sólides**, páginas públicas.
- **Ficaram de fora:** InfoJobs (o aviso legal proíbe robôs), Indeed e Jooble (bloqueiam) e Adzuna (exige chave). Os sites próprios da Adecco e da GNX não estão incluídos.
- Publicamos só um trecho de até cerca de 220 letras, palavras para a busca e o link. Telefones e e-mails são retirados do trecho.

### Como o local é descoberto

Nesta ordem (`coleta/local.mjs`):

1. Endereço escrito na descrição.
2. Endereço cadastrado na vaga (nunca o de agências).
3. Shopping citado no título. Se o shopping não estiver no mapa, não chuta a loja.
4. Unidade da empresa no mapa. Com várias unidades, só escolhe se souber o bairro.
5. Centro do bairro.
6. Centro da cidade.

O endereço de agência (Adecco, GNX e outras) ou de empresa confidencial **nunca** é usado como local do emprego; vale só o que a descrição disser. A ficha sempre explica qual caso foi usado.

Cores dos pontos: azul = endereço ou rua; amarelo = aproximado (unidade ou bairro); cinza = só a cidade.

Números de 1º/1/2027: 6.207 vagas (3.923 Gupy, 2.284 Sólides), 703 delas de banco de talentos. Local: 289 no endereço, 887 na rua, 814 na unidade, 308 no bairro e 3.909 só na cidade.

## Mapa, tema e telas

- MapLibre GL com o mapa do OpenFreeMap e o contorno do RS do IBGE (`src/rs.json`).
- **Relevo 3D:** junta os itens em hexágonos; coluna mais alta = mais empresas ou vagas. Na aba de vagas, o tamanho do hexágono acompanha o zoom.
- **Computador:** filtros à esquerda, lista ou ficha à direita. **Celular (menos de 860 px):** painel que sobe de baixo, com abas.
- As cores ficam em `src/tema.css` (telas) e em `CORES`, em `src/estilo.ts` (mapa). Mude nos dois.

### O que fica salvo no navegador

`localStorage`: `tema`, `modo` (aba), `centro`, `marcas` (Minha lista) e `vagas-salvas`. Cache: `empresas-1` (buscas). Nada passa de um aparelho ou endereço para outro.

## Atualização diária

`.github/workflows/vagas.yml` roda todo dia às 9h20 UTC (6h20 em Brasília), a cada envio para `main` e pelo botão manual na aba Actions:

1. Instala e roda os testes.
2. Recupera a última coleta do `gh-pages`.
3. Baixa as vagas e procura só endereços novos no Nominatim, no máximo um por 1,2 s, por até 25 min.
4. Compila e substitui o `gh-pages` por um único commit.

Se uma fonte falhar ou trouxer 40% ou menos do que tinha antes, ficam as vagas antigas dela. A primeira execução, em 2/1/2027 (UTC), levou 49 s e deu certo. Ela foi disparada pelo envio do código; a execução pelo horário ainda não tinha acontecido quando este texto foi escrito.

**Atenção:** enviar para `main` já publica o site.

## Arquivos

| Onde | O que faz |
|---|---|
| `src/App.tsx` | Monta as telas de computador e celular |
| `src/Mapa.tsx`, `estilo.ts`, `geo.ts` | Mapa, cores, hexágonos, limites do RS |
| `src/Paineis.tsx`, `Busca.tsx` | Telas da aba Empresas, controles e legenda |
| `src/PaineisVagas.tsx` | Telas da aba Vagas |
| `src/empresas.ts`, `vagas.ts` | Regras puras: filtros, busca, telefone, planilha |
| `src/rede.ts`, `lugares.ts` | Servidores do mapa; busca de cidade e bairro |
| `src/estado.ts`, `estadoVagas.ts`, `resultado.ts` | Estado das telas e resultados filtrados |
| `src/Folha.tsx` | Painel deslizante do celular |
| `coleta/index.mjs` | Coleta: baixa, localiza e grava os dados |
| `coleta/fontes.mjs`, `local.mjs`, `texto.mjs` | Gupy e Sólides; local do emprego; leitura dos textos |
| `coleta/lugares.json`, `unidades.json` | 497 cidades e 4.727 bairros; 40.270 empresas do mapa |
| `public/dados/` | Saída da coleta (`vagas`, `termos`, `locais`); fora do Git |
| `testes/` | 30 testes |

Feito com React 19, TypeScript, Vite, Zustand, TanStack Query e Virtual, cmdk e Motion.

## Comandos

```
npm ci                               # instalar
npm run dev                          # abrir em http://127.0.0.1:5180
npm test                             # testes
npm run build                        # versão final em dist/
node coleta/index.mjs public/dados   # baixar vagas (necessário para ver a aba Vagas localmente)
node coleta/lugares.mjs              # refazer cidades e bairros
node coleta/unidades.mjs             # refazer empresas do mapa
```

A primeira coleta local, sem `locais.json`, procura centenas de endereços e demora. Para aproveitar os já achados, baixe antes `dados/locais.json` do site para `public/dados/`.

## Problemas conhecidos

- **Bairros sem acento:** parte dos nomes aparece como "Nossa Senhora das Gracas". Rode `node coleta/lugares.mjs` quando os servidores Overpass responderem, confira e publique. Não afeta a busca nem as posições.
- **Servidores gratuitos ocupados:** a busca de empresas pode falhar em alguns momentos. Foi a causa do erro visto na cópia do Netlify, não o Netlify em si.
- **Cópia no Netlify:** não recebe as vagas novas; o dono pretendia removê-la.
- **Pausa do GitHub:** tarefas agendadas podem ser desligadas após 60 dias sem atividade no repositório; religue na aba Actions.
- **Mudança nas páginas da Gupy ou da Sólides:** exige ajuste em `coleta/fontes.mjs`.
- **Não testado:** celular de verdade (só tamanho simulado).
