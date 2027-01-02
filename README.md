# Empresas e vagas no mapa

Duas abas, só para o Rio Grande do Sul: **Empresas** e **Vagas de emprego**.

## Empresas

Encontra empresas do Rio Grande do Sul sem site, sem Instagram ou qualquer combinação disso, para oferecer páginas e sites.

1. Procure uma cidade ou clique no mapa, escolha o raio e busque.
2. Filtre por site, Instagram, telefone e ramo. O Relevo 3D mostra onde há mais empresas.
3. Abra a empresa, confira no Google e no Instagram, e marque a situação. A lista pode ser baixada como planilha.

## Vagas

Vagas públicas da Gupy e da Sólides, com link para a candidatura no site original. A busca sugere cargos, corrige erros de digitação e traz trabalhos parecidos.

O local é procurado nesta ordem: endereço da vaga, unidade da empresa no mapa, bairro e, por fim, só a cidade. A ficha diz qual foi usado. Endereço de agência nunca é tratado como local do emprego.

`node coleta/index.mjs public/dados` baixa as vagas. No GitHub, isso roda todo dia (`.github/workflows/vagas.yml`) e publica o site. O GitHub pode pausar tarefas agendadas de repositórios sem atividade por 60 dias; é só reativar na aba Actions. `coleta/lugares.mjs` e `coleta/unidades.mjs` refazem as bases de cidades, bairros e empresas do mapa.

InfoJobs e Indeed ficaram de fora: o primeiro proíbe robôs no aviso legal e o segundo os bloqueia.

## Limites

- Os dados vêm do OpenStreetMap, que é aberto e incompleto. "Sem site" quer dizer que não há site **cadastrado**.
- As marcações ficam salvas só no navegador em que foram feitas.
- As buscas usam servidores públicos e gratuitos (Overpass, em três endereços, e Photon), que às vezes ficam ocupados. Áreas já buscadas ficam guardadas por 7 dias no navegador.

## Rodar

`npm ci`, depois `npm run dev`. Testes: `npm test`. Versão final: `npm run build`, na pasta `dist/`.

Mapa: OpenFreeMap, © OpenMapTiles, dados © colaboradores do OpenStreetMap. Contorno do estado: IBGE.
