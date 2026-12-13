# Teste de Performance com K6 – API de eCommerce

Projeto de teste de carga, feito com **[Grafana k6](https://k6.io/)**, para a API
[ecommerce_performance_lab_api](https://github.com/tiagotaq/ecommerce_performance_lab_api).

O teste simula dois tipos de tráfego ao mesmo tempo:

| Cenário | Modelo de carga | O que faz |
|---|---|---|
| `jornada_compra_modelo_fechado` | **Fechado** (`ramping-vus`, por quantidade de VUs) | Usuário novo se cadastra → faz login → admin cadastra um produto → navega → adiciona no carrinho → fecha pedido → consulta pedidos |
| `navegacao_catalogo_modelo_aberto` | **Aberto** (`ramping-arrival-rate`, por throughput) | Visitante anônimo busca produtos, filtra o catálogo, consulta estoque e categorias |

---

## 📁 Estrutura do projeto

```
k6-ecommerce-performance/
├── README.md                        ← este arquivo
├── docs/
│   ├── EVIDENCIAS.md                ← documento bônus (endpoints fora do SLO)
│   ├── EVIDENCIAS.pdf               ← mesmo documento em PDF
│   └── evidencias/                  ← prints, gráficos e logs
└── test/
    └── k6/
        ├── main.js                  ← ponto de entrada: options, setup() e cenários
        ├── config/
        │   ├── env.js               ← variáveis de ambiente
        │   └── options.js           ← cenários (modelo fechado/aberto), stages e thresholds
        ├── data/
        │   ├── buscas.json          ← massa de dados: termos de busca e filtros
        │   └── produtos.csv         ← massa de dados: produtos e quantidades p/ carrinho
        ├── lib/
        │   ├── requests/            ← uma função por endpoint, com seus checks
        │   │   ├── client.js        ← cliente HTTP base (URL, headers, token, tag name)
        │   │   ├── auth.js          ← cadastro, login, /auth/me
        │   │   ├── products.js      ← categorias, produtos, busca, estoque
        │   │   └── orders.js        ← carrinho e pedidos
        │   └── utils/
        │       ├── data.js          ← SharedArray (leitura da massa externa)
        │       ├── generators.js    ← geração de dados únicos
        │       ├── metrics.js       ← métricas customizadas
        │       └── think-time.js    ← sleep aleatório (think time)
        ├── scenarios/
        │   ├── jornada-compra.js    ← fluxo do modelo fechado
        │   └── navegacao-catalogo.js← fluxo do modelo aberto
        └── reports/
            ├── dashboard.html       ← web dashboard exportado de uma execução
            ├── summary.json         ← resumo da execução em JSON
            └── terminal-output.txt  ← saída completa do terminal
```

---

## ▶️ Como executar

### 1. Pré-requisitos
- **Node.js 18+** (para rodar a API)
- **k6** instalado ([instruções](https://grafana.com/docs/k6/latest/set-up/install-k6/))
  - Windows: `winget install k6 --source winget` ou `choco install k6`
  - macOS: `brew install k6`
  - Linux: veja o link acima

### 2. Subir a API (em um terminal separado)
```bash
git clone https://github.com/tiagotaq/ecommerce_performance_lab_api.git
cd ecommerce_performance_lab_api
npm install
npm start          # API em http://localhost:3000
```

### 3. Rodar o teste (na pasta raiz deste projeto)
```bash
k6 run test/k6/main.js
```

### 4. Rodar gerando o Web Dashboard em HTML

**Linux / macOS / Git Bash**
```bash
K6_WEB_DASHBOARD=true K6_WEB_DASHBOARD_EXPORT=test/k6/reports/dashboard.html k6 run test/k6/main.js
```

**Windows (PowerShell)**
```powershell
$env:K6_WEB_DASHBOARD="true"
$env:K6_WEB_DASHBOARD_EXPORT="test/k6/reports/dashboard.html"
k6 run test/k6/main.js
```
Durante a execução o dashboard ao vivo fica em http://localhost:5665. Ao final, o arquivo
`test/k6/reports/dashboard.html` é gerado.

### 5. Variáveis de ambiente disponíveis

| Variável | Padrão | Descrição |
|---|---|---|
| `BASE_URL` | `http://localhost:3000` | URL da API |
| `ADMIN_EMAIL` | `admin@ecommerce.local` | E-mail do admin usado no `setup()` |
| `ADMIN_PASSWORD` | `123456` | Senha do admin |
| `CENARIO` | `todos` | `todos`, `fechado` ou `aberto` |
| `VUS` | `10` | VUs no platô do modelo fechado |
| `RATE` | `15` | Iterações/segundo no platô do modelo aberto |
| `DURACAO` | `2m` | Duração do platô |
| `THINK_TIME_MIN` / `THINK_TIME_MAX` | `1` / `3` | Faixa do think time (segundos) |

Exemplo: `k6 run -e VUS=20 -e RATE=10 -e DURACAO=5m -e CENARIO=fechado test/k6/main.js`

> ⚠️ **O k6 termina com "thresholds have been crossed" (exit code 99). Isso é esperado:**
> os thresholds representam o SLO, e a API tem endpoints que propositalmente não cumprem o SLO
> sob carga. Ver a seção [Endpoints fora do SLO](#-endpoints-fora-do-slo-bônus).

---

## ✅ Onde cada conceito foi aplicado

### 1. Rampup e Rampdown (stages)
**Arquivo:** `test/k6/config/options.js`

Os dois cenários têm `stages` com subida, platô e descida:
```js
// Modelo fechado (VUs)
stages: [
  { duration: '30s', target: ENV.VUS },     // RAMP-UP: 0 -> VUS
  { duration: ENV.DURACAO, target: ENV.VUS }, // PLATÔ
  { duration: '30s', target: 0 },           // RAMP-DOWN: VUS -> 0
],
```
```js
// Modelo aberto (throughput)
stages: [
  { duration: '30s', target: ENV.RATE },    // RAMP-UP: 0 -> RATE it/s
  { duration: ENV.DURACAO, target: ENV.RATE },
  { duration: '30s', target: 0 },           // RAMP-DOWN
],
```
No modelo fechado o `target` é número de VUs; no aberto, é número de iterações por segundo.

### 2. Think Time (sleep)
**Arquivo:** `test/k6/lib/utils/think-time.js` – usado em `scenarios/jornada-compra.js` e `scenarios/navegacao-catalogo.js`

```js
export function thinkTime(min = ENV.THINK_TIME_MIN, max = ENV.THINK_TIME_MAX) {
  sleep(min + Math.random() * (max - min));
}
```
Simula o tempo que o usuário leva entre uma ação e outra (ex.: entre o cadastro e o login,
entre ver a lista e abrir o produto). O valor é aleatório para não gerar um padrão
artificial, e a faixa vem de variáveis de ambiente.

### 3. Checks
**Arquivos:** `test/k6/lib/requests/auth.js`, `products.js`, `orders.js`

Cada função de request valida a resposta com `check()`: status code e conteúdo do corpo.
```js
check(res, {
  'login: status 200': (r) => r.status === 200,
  'login: token gerado': (r) => typeof r.json('token') === 'string' && r.json('token').length > 20,
});
```
Outros exemplos: `'cadastro: e-mail igual ao enviado'`, `'produto: id correto'`,
`'carrinho: produto está no carrinho'`, `'pedido: status PENDING'`.
Há também um threshold sobre os checks (`checks: ['rate>0.95']`).

### 4. Thresholds
**Arquivo:** `test/k6/config/options.js`

São os critérios de aceite do teste, configurados com o **SLO da atividade**
(latência média ≤ 400 ms e no máximo 1% de erros):
```js
const thresholds = {
  http_req_duration: ['avg<400', 'p(95)<1500'],   // SLO global
  http_req_failed: ['rate<0.01'],
  checks: ['rate>0.95'],
  pedidos_criados_com_sucesso: ['rate>0.99'],      // sobre métricas customizadas
  jornada_compra_duracao: ['avg<8000'],
  erros_aplicacao_5xx: ['count<10'],
};
// SLO POR ENDPOINT (usando a tag "name")
for (const nome of ENDPOINTS) {
  thresholds[`http_req_duration{name:${nome}}`] = ['avg<400'];
  thresholds[`http_req_failed{name:${nome}}`] = ['rate<0.01'];
}
```
Como existe um threshold para **cada endpoint**, o resumo do k6 aponta exatamente quais
endpoints violaram o SLO (com ✗).

### 5. Geração dinâmica de dados únicos
**Arquivo:** `test/k6/lib/utils/generators.js` – usado em `scenarios/jornada-compra.js`

A API retorna **409** se o e-mail já existir. Para não causar erros provocados pelo próprio
teste, cada cadastro gera dados que nunca se repetem:
```js
export function idUnico() {
  const vu = exec.vu.idInTest;                   // id do VU
  const iter = exec.vu.iterationInScenario;      // nº da iteração
  return `${Date.now()}${vu}${iter}${sufixoAleatorio()}`;
}
export function gerarUsuario() {   // usado em POST /auth/register
  const id = idUnico();
  return { name: `... ${id.slice(-5)}`, email: `qa.k6.${id}@teste.com`, password: `Senha@${sufixoAleatorio(8)}` };
}
```
- **Usuário:** `gerarUsuario()` → `POST /auth/register` (e-mail único por iteração)
- **Produto:** `gerarProduto()` → `POST /products` (nome único, preço/estoque/categoria aleatórios)

### 6. Reaproveitamento de dados de outra request
**Arquivos:** `test/k6/scenarios/jornada-compra.js` e `test/k6/lib/requests/client.js`

Três reaproveitamentos encadeados:
1. O **e-mail e a senha gerados** no cadastro são usados no `POST /auth/login`.
2. O **token JWT** retornado pelo login é guardado e enviado em todas as requests
   protegidas (`/auth/me`, `/cart/items`, `/cart`, `/orders`...):
   ```js
   const resultado = login(usuario.email, usuario.password);
   token = resultado.token;
   ...
   adicionarItemCarrinho(token, item.produtoId, item.quantidade);
   ```
   e no `client.js`: ``headers.Authorization = `Bearer ${token}` ``
3. O **id do pedido** retornado por `POST /orders` é usado em `GET /orders/:id`:
   ```js
   const resPedido = criarPedido(token);
   if (resPedido.status === 201) consultarPedido(token, resPedido.json('id'));
   ```
Além disso, o **token do admin gerado no `setup()`** é reaproveitado por todos os VUs no
`POST /products` (ver item 9).

### 7. Variáveis de ambiente
**Arquivo:** `test/k6/config/env.js` (usado por `options.js`, `client.js`, `think-time.js`, `main.js`)

```js
export const ENV = {
  BASE_URL: __ENV.BASE_URL || 'http://localhost:3000',
  ADMIN_EMAIL: __ENV.ADMIN_EMAIL || 'admin@ecommerce.local',
  CENARIO: (__ENV.CENARIO || 'todos').toLowerCase(),
  VUS: Number(__ENV.VUS || 10),
  RATE: Number(__ENV.RATE || 15),
  DURACAO: __ENV.DURACAO || '2m',
  ...
};
```
Permitem trocar URL, credenciais, cenário, volume de carga, duração e think time sem alterar
código (`k6 run -e VUS=20 ...`). Também usamos as variáveis de ambiente
`K6_WEB_DASHBOARD` e `K6_WEB_DASHBOARD_EXPORT` para gerar o dashboard HTML.

### 8. Massa de dados de arquivo externo com SharedArray (Data Driven Test)
**Arquivo:** `test/k6/lib/utils/data.js` – massa em `test/k6/data/`

```js
export const buscas = new SharedArray('buscas', function () {
  return JSON.parse(open('../../data/buscas.json'));
});
export const produtos = new SharedArray('produtos', function () {
  const linhas = open('../../data/produtos.csv').trim().split(/\r?\n/);
  linhas.shift(); // remove cabeçalho
  return linhas.map((l) => { const [produtoId, quantidade] = l.split(','); return { produtoId: Number(produtoId), quantidade: Number(quantidade) }; });
});
```
- `buscas.json` (12 linhas): termo, categoria, preço mínimo e máximo → usados em
  `GET /search/products` e `GET /products?category=...&minPrice=...&maxPrice=...`
- `produtos.csv` (60 linhas): id do produto e quantidade → usados em `GET /products/:id`,
  `GET /products/:id/stock` e `POST /cart/items`

O `SharedArray` lê o arquivo uma única vez e compartilha a mesma cópia (somente leitura)
entre todos os VUs, economizando memória. A cada iteração uma linha aleatória é usada.

### 9. Uso da função `setup`
**Arquivo:** `test/k6/main.js`

Roda **uma única vez antes da carga** e o retorno é recebido por parâmetro (`data`) nos VUs:
```js
export function setup() {
  const status = http.get(`${ENV.BASE_URL}/status`);   // 1. API está no ar? senão aborta
  if (status.status !== 200) fail('API indisponível ...');
  const { token } = login(ENV.ADMIN_EMAIL, ENV.ADMIN_PASSWORD); // 2. token do admin
  const categorias = http.get(`${ENV.BASE_URL}/categories`);     // 3. ids das categorias
  return { adminToken: token, categoryIds: categorias.json('items').map((c) => c.id) };
}
```
Uso em `scenarios/jornada-compra.js`:
```js
export function jornadaDeCompra(data) {
  ...
  cadastrarProduto(data.adminToken, gerarProduto(data.categoryIds));
```

### 10. Métricas customizadas
**Arquivo:** `test/k6/lib/utils/metrics.js`

| Métrica | Tipo | Onde é alimentada | O que mede |
|---|---|---|---|
| `usuarios_cadastrados` | Counter | `requests/auth.js` → `cadastrarUsuario()` | Nº de usuários criados |
| `produtos_cadastrados` | Counter | `requests/products.js` → `cadastrarProduto()` | Nº de produtos criados |
| `pedidos_criados_com_sucesso` | Rate | `requests/orders.js` → `criarPedido()` | % de pedidos criados com sucesso |
| `jornada_compra_duracao` | Trend | `scenarios/jornada-compra.js` | Soma do tempo das requests da jornada de compra (sem think time) |
| `erros_aplicacao_5xx` | Counter | `requests/client.js` → `registrarErro5xx()` | Nº de erros 5xx (erro da aplicação), com tag do endpoint |

Todas aparecem no resumo do terminal (seção **CUSTOM**) e no web dashboard, e
três delas têm thresholds.

### 11. Carga com modelo FECHADO (baseada em quantidade de VUs)
**Arquivo:** `test/k6/config/options.js` → `cenarioFechado`

```js
const cenarioFechado = {
  executor: 'ramping-vus',
  exec: 'jornadaDeCompra',
  stages: [ ... ],   // até ENV.VUS usuários virtuais
};
```
No modelo fechado o k6 controla **quantos usuários** existem. Cada VU só inicia uma nova
iteração quando termina a anterior; logo, se a API ficar lenta, o número de requests por
segundo **cai** (o sistema "segura" a carga).

### 12. Carga com modelo ABERTO (baseada em throughput)
**Arquivo:** `test/k6/config/options.js` → `cenarioAberto`

```js
const cenarioAberto = {
  executor: 'ramping-arrival-rate',
  exec: 'navegacaoCatalogo',
  timeUnit: '1s',
  preAllocatedVUs: 50,
  maxVUs: 300,
  stages: [ ... ],   // até ENV.RATE iterações por segundo
};
```
No modelo aberto o k6 controla a **taxa de chegada** (iterações iniciadas por segundo),
independentemente do tempo de resposta. Se a API ficar lenta, o k6 aloca mais VUs (até
`maxVUs`) para manter o throughput – como acontece com visitantes reais chegando num site.

### 13. Modularização dos testes
**Pasta:** `test/k6/`

| Camada | Arquivos | Responsabilidade |
|---|---|---|
| Entrada | `main.js` | Junta tudo: exporta `options`, `setup()` e as funções dos cenários |
| Configuração | `config/env.js`, `config/options.js` | Variáveis de ambiente, cenários, stages e thresholds |
| Requests | `lib/requests/*.js` | Uma função por endpoint (com seus checks), reutilizável em qualquer cenário |
| Utilitários | `lib/utils/*.js` | Massa de dados, geradores, métricas, think time |
| Cenários | `scenarios/*.js` | Fluxos de negócio montados a partir das requests |
| Massa | `data/*` | Dados externos (JSON e CSV) |

Exemplo: `main.js` só importa e re-exporta os módulos:
```js
export { options } from './config/options.js';
export { jornadaDeCompra } from './scenarios/jornada-compra.js';
export { navegacaoCatalogo } from './scenarios/navegacao-catalogo.js';
```

---

## 🚨 Endpoints fora do SLO (bônus)

SLO: latência média ≤ **400 ms** e taxa de erros ≤ **1%**.
Resultado da execução registrada em `test/k6/reports/` (carga de ~54 req/s em média,
com picos de ~70 req/s, durante 3 minutos):

| Endpoint | Latência média | Taxa de erros | Violação |
|---|---|---|---|
| `GET /search/products` | **1.144 ms** | 0,00% | Latência 2,9× acima do SLO |
| `GET /products` | **615 ms** | 0,00% | Latência 1,5× acima do SLO |
| `POST /orders` | 52 ms | **84,61%** (HTTP 503) | Erros 84× acima do SLO |
| `GET /orders` | 52 ms | **24,03%** (HTTP 503) | Erros 24× acima do SLO |

Todos os outros endpoints ficaram dentro do SLO (≤ 52 ms e 0% de erro).
Os erros contados são **erros da aplicação (HTTP 503 "Falha temporária ao processar a
solicitação")**, e não erros causados pelo teste: os dados enviados são válidos (e-mails
únicos, produtos existentes, carrinho preenchido antes do pedido). Sem carga, as mesmas
requests retornam 200/201 em ~50 ms.

📄 Evidências completas (prints, gráficos, requests, logs e código):
[docs/EVIDENCIAS.md](docs/EVIDENCIAS.md)
