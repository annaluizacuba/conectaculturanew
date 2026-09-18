# Conecta Cultura

Landing page para descoberta de eventos culturais na cidade de São Paulo — shows, teatro, musicais, concertos, dança, exposições, cinema, literatura, festivais e programação infantil, gratuitos e pagos.

Projeto estático, sem dependências, sem build. HTML + CSS + JavaScript puro.

## Funcionalidades

Além da busca, filtros, mapa esquemático e favoritos da primeira versão:

- **Letreiro de marquise**: faixa escura com os títulos em cartaz rolando continuamente, no estilo do letreiro de um teatro. Pausa ao passar o mouse e para de rolar automaticamente quando o sistema pede movimento reduzido.
- **Painel de números no hero**: total de eventos, gratuitos, categorias e regiões — contado a partir dos próprios dados de demonstração, nunca um número fixo.
- **Seção "Como funciona"**: os três passos reais do fluxo (descobrir, comparar, ir).
- **Selo de tempo nos cards**: "Ao vivo agora", "Começa em Xh", "Amanhã" ou "Em N dias", recalculado a cada carregamento a partir da hora atual.
- **Favoritos com painel dedicado**: ícone de coração no header com contador; abre um painel lateral com os eventos salvos, cada um com atalho para os detalhes e para remover.
- **Adicionar à agenda**: o modal de detalhes gera um arquivo `.ics` de verdade, no navegador, a partir da própria data do evento — sem depender de serviço externo.
- **Atalho de teclado `/`**: foca o campo de busca visível na tela.
- **Botão voltar ao topo**: aparece depois de rolar a página.

## Como executar

Abra `index.html` no navegador.

Para ver a fonte correta e evitar bloqueios do protocolo `file://`, prefira um servidor local:

```bash
# Python 3
python -m http.server 5173

# ou Node
npx serve .
```

Depois acesse `http://localhost:5173`.

## Estrutura

```
conecta-cultura/
├── index.html              # marcação de todas as seções
├── assets/
│   ├── css/styles.css      # tokens, componentes e responsividade
│   └── js/
│       ├── data.js         # dados de DEMONSTRAÇÃO (fictícios)
│       └── app.js          # filtros, busca, cards, modal, mapa, favoritos
└── README.md
```

## Aviso sobre os dados

**Todos os eventos, endereços, preços, datas, organizadores e links são fictícios.** Servem só para demonstrar a interface e aparecem marcados como "Demonstração" nos cards e no modal. Nenhum link externo é inventado: quando `ticketUrl`, `directionsUrl` ou `sourceUrl` estão nulos, a interface avisa que o link ainda precisa ser configurado, em vez de abrir algo falso.

## Modelo de dados

Cada evento em `assets/js/data.js` segue este formato:

| Campo | Tipo | Observação |
|---|---|---|
| `id` | string | identificador único |
| `title` | string | nome do evento |
| `category` | string | um dos ids de `CATEGORIES` |
| `description` | string | resumo curto, usado no card |
| `longDescription` | string | texto completo, usado no modal |
| `image` | string \| null | quando nulo, a capa é gerada em CSS por categoria |
| `startDate` / `endDate` | ISO 8601 | data e hora |
| `venue` | string | espaço cultural |
| `address` | string | endereço completo |
| `neighborhood` / `region` | string | bairro e zona (`REGIONS`) |
| `price` | número | em reais; `0` quando gratuito |
| `isFree` | boolean | destaque de gratuidade |
| `rating` | string | classificação indicativa |
| `ticketUrl` | string \| null | somente link oficial |
| `directionsUrl` | string \| null | link de serviço de mapas |
| `latitude` / `longitude` | número | posição no mapa |
| `accessibility` | array | ids de `ACCESSIBILITY_OPTIONS` |
| `transport` | string | metrô, trem, ônibus, bicicleta, estacionamento |
| `organizer` | string | responsável pela realização |
| `sourceUrl` | string \| null | fonte da informação |
| `lastUpdated` | ISO 8601 | última atualização do registro |
| `distanceKm` | número | fictício; calcule pela geolocalização real |
| `curation` | array | listas editoriais: `hoje`, `gratuitos`, `fimdesemana`, `novidades`, `perto` |

## O que ainda precisa ser configurado

1. **Mapa real.** A função `initMap()` em `app.js` está vazia e marcada como ponto de integração. O esquema atual posiciona os marcadores por proporção de latitude/longitude. Troque por Leaflet + OpenStreetMap, Mapbox ou Google Maps mantendo `renderMapa(lista)` como fonte dos dados filtrados.
2. **API de eventos.** Em `iniciar()`, substitua o `setTimeout` por `fetch` da sua API. Os estados de carregamento (skeletons), vazio e erro já existem.
3. **Distância real.** Hoje `distanceKm` vem do dado fictício. Com a geolocalização autorizada, calcule a distância entre as coordenadas do usuário e as do evento (fórmula de Haversine).
4. **Newsletter.** O formulário valida e dá retorno, mas não envia nada. Conecte ao seu serviço de e-mail.
5. **Links institucionais.** Redes sociais, contato, privacidade, termos, sugerir e corrigir evento estão com `data-config` e mostram um aviso ao serem clicados.
6. **Imagens de capa.** Quando houver imagem oficial licenciada, preencha `image` e ajuste `cardHTML()` para usá-la; sem imagem, a capa em gradiente por categoria continua valendo.
7. **SEO.** Ajuste a URL canônica, a imagem de Open Graph e gere um bloco `schema.org/Event` por evento no back-end.
8. **Envio por organizadores e moderação.** A estrutura de dados já prevê `organizer`, `sourceUrl` e `lastUpdated` para um fluxo de submissão e revisão.

## Acessibilidade

- Link "pular para o conteúdo", navegação completa por teclado e foco visível.
- `aria-pressed` em favoritos e chips, `aria-live` na contagem de resultados e nas mensagens de formulário, `role="dialog"` com `Esc` para fechar.
- Contraste conferido nos textos sobre fundo claro e sobre o gradiente.
- `prefers-reduced-motion` respeitado: as transições são desligadas.
- Filtro dedicado a Libras, audiodescrição, acessibilidade física e legendas descritivas.
