# Teste de Performance com K6 - API eCommerce

Trabalho de teste de carga usando o k6 na API
[ecommerce_performance_lab_api](https://github.com/tiagotaq/ecommerce_performance_lab_api).

O teste tem dois cenários rodando juntos:

- **Jornada de compra (modelo fechado):** o usuário se cadastra, faz login, navega pelos produtos, adiciona no carrinho e fecha o pedido.
- **Navegação no catálogo (modelo aberto):** visitante que busca produtos, filtra a lista, consulta estoque e categorias.

## Como rodar

Pré-requisitos: Node.js 18+ e k6 instalado.

1) Subir a API em um terminal:

```
git clone https://github.com/tiagotaq/ecommerce_performance_lab_api.git
cd ecommerce_performance_lab_api
npm install
npm start
```

2) Em outro terminal, na pasta deste projeto, rodar o teste:

```
k6 run test/k6/main.js
```

3) Para gerar o web dashboard em HTML (PowerShell):

```
$env:K6_WEB_DASHBOARD="true"
$env:K6_WEB_DASHBOARD_EXPORT="test/k6/reports/dashboard.html"
k6 run test/k6/main.js
```

No Linux/Mac:

```
K6_WEB_DASHBOARD=true K6_WEB_DASHBOARD_EXPORT=test/k6/reports/dashboard.html k6 run test/k6/main.js
```

Obs: no final o k6 mostra que alguns thresholds falharam. Isso é esperado, porque a API tem endpoints que não atendem o SLO (explicado no final deste README).

## Onde cada conceito foi usado

### Rampup e Rampdown (stages)
Arquivo `test/k6/config/options.js`. Nos dois cenários a carga sobe em 30s, fica estável e depois desce em 30s.

```js
stages: [
  { duration: '30s', target: ENV.VUS },        // rampup
  { duration: ENV.DURACAO, target: ENV.VUS },  // carga estável
  { duration: '30s', target: 0 },              // rampdown
],
```

### Think Time (sleep)
Arquivo `test/k6/lib/utils/think-time.js`. Faz uma pausa aleatória entre as ações do usuário, como acontece na vida real. É usado nos dois cenários.

```js
export function thinkTime(min = ENV.THINK_TIME_MIN, max = ENV.THINK_TIME_MAX) {
  sleep(min + Math.random() * (max - min));
}
```

### Checks
Arquivos em `test/k6/lib/requests/`. Cada request valida o status e o conteúdo da resposta.

```js
check(res, {
  'login: status 200': (r) => r.status === 200,
  'login: token gerado': (r) => typeof r.json('token') === 'string',
});
```

### Thresholds
Arquivo `test/k6/config/options.js`. Coloquei o SLO pedido (média até 400ms e no máximo 1% de erros) no geral e para cada endpoint, assim dá para ver qual endpoint falhou.

```js
http_req_duration: ['avg<400'],
http_req_failed: ['rate<0.01'],

for (const nome of ENDPOINTS) {
  thresholds[`http_req_duration{name:${nome}}`] = ['avg<400'];
  thresholds[`http_req_failed{name:${nome}}`] = ['rate<0.01'];
}
```

### Geração dinâmica de dados
Arquivo `test/k6/lib/utils/generators.js`. A API não aceita e-mail repetido, então cada usuário é criado com um e-mail único (data/hora + número do VU + iteração + texto aleatório). O mesmo é feito com o nome do produto cadastrado.

```js
email: `qa.k6.${id}@teste.com`
```

### Reaproveitamento de dados de outra request
Arquivo `test/k6/scenarios/jornada-compra.js`. O e-mail e a senha do cadastro são usados no login. O token que o login retorna é usado no carrinho e nos pedidos. O id do pedido criado é usado para consultar o pedido.

```js
const resultado = login(usuario.email, usuario.password);
token = resultado.token;
adicionarItemCarrinho(token, item.produtoId, item.quantidade);
```

### Variáveis de ambiente
Arquivo `test/k6/config/env.js`. Dá para mudar a URL, a quantidade de usuários, o throughput e o tempo de teste sem mexer no código.

```
k6 run -e BASE_URL=http://localhost:3000 -e VUS=20 -e RATE=10 -e DURACAO=5m test/k6/main.js
```

| Variável | Padrão |
|---|---|
| BASE_URL | http://localhost:3000 |
| VUS | 10 |
| RATE | 15 |
| DURACAO | 2m |
| CENARIO | todos (ou fechado / aberto) |
| THINK_TIME_MIN / THINK_TIME_MAX | 1 / 3 |

### Massa de dados externa com SharedArray (Data Driven Test)
Arquivo `test/k6/lib/utils/data.js`. Os arquivos `buscas.json` e `produtos.csv` são lidos com SharedArray, que carrega o arquivo uma vez só e divide entre todos os VUs. Cada iteração pega uma linha aleatória.

```js
export const buscas = new SharedArray('buscas', function () {
  return JSON.parse(open('../../data/buscas.json'));
});
```

### Função setup
Arquivo `test/k6/main.js`. Roda uma vez antes do teste: verifica se a API está no ar, faz login com o admin e busca as categorias. O token do admin é usado depois para cadastrar produtos.

```js
export function setup() {
  // verifica /status, faz login do admin e busca categorias
  return { adminToken: token, categoryIds };
}
```

### Métricas customizadas
Arquivo `test/k6/lib/utils/metrics.js`.

| Métrica | Tipo | O que mede |
|---|---|---|
| usuarios_cadastrados | Counter | quantidade de usuários criados |
| produtos_cadastrados | Counter | quantidade de produtos criados |
| pedidos_criados_com_sucesso | Rate | % de pedidos criados com sucesso |
| jornada_compra_duracao | Trend | tempo total das requests da jornada de compra |
| erros_aplicacao_5xx | Counter | quantidade de erros 5xx da API |

### Modelo fechado (quantidade de usuários)
Arquivo `test/k6/config/options.js`. O cenário de compra usa o executor `ramping-vus`, onde a carga é definida pela quantidade de usuários virtuais.

```js
executor: 'ramping-vus',
exec: 'jornadaDeCompra',
```

### Modelo aberto (throughput)
Arquivo `test/k6/config/options.js`. O cenário de catálogo usa o executor `ramping-arrival-rate`, onde a carga é definida por iterações por segundo, mesmo que a API fique lenta.

```js
executor: 'ramping-arrival-rate',
exec: 'navegacaoCatalogo',
timeUnit: '1s',
```

### Modularização
O teste foi separado em pastas: `config` (configurações), `data` (massa), `lib/requests` (uma função para cada endpoint), `lib/utils` (funções de apoio) e `scenarios` (os fluxos). O `main.js` só junta tudo.

```js
export { options } from './config/options.js';
export { jornadaDeCompra } from './scenarios/jornada-compra.js';
export { navegacaoCatalogo } from './scenarios/navegacao-catalogo.js';
```

## Resultado - endpoints fora do SLO

SLO: média de até 400ms e até 1% de erros.

| Endpoint | Latência média | Erros | Problema |
|---|---|---|---|
| GET /search/products | 1144 ms | 0% | lentidão |
| GET /products | 615 ms | 0% | lentidão |
| POST /orders | 52 ms | 84,6% (503) | erros |
| GET /orders | 52 ms | 24% (503) | erros |

Os erros são da própria API (HTTP 503 "Falha temporária ao processar a solicitação"), não do teste.

![Thresholds](docs/evidencias/04-thresholds-terminal.png)

![Latência por endpoint](docs/evidencias/02-latencia-media-por-endpoint.png)

![Erros por endpoint](docs/evidencias/03-taxa-erro-por-endpoint.png)

O dashboard da execução está em `test/k6/reports/dashboard.html` e as evidências completas estão em [docs/EVIDENCIAS.md](docs/EVIDENCIAS.md).
