# Relatório de Evidências – Endpoints fora do SLO

**Projeto:** Teste de performance com k6 – API eCommerce Performance Lab  
**Data da execução:** 13/12/2026  
**Ferramenta:** Grafana k6 v1.4.2  
**API testada:** https://github.com/tiagotaq/ecommerce_performance_lab_api (rodando localmente em `http://localhost:3000`)

---

## 1. Resumo

| | |
|---|---|
| **SLO esperado** | Latência média ≤ 400 ms e taxa de erros da aplicação ≤ 1% em todos os endpoints |
| **Carga aplicada** | 2 cenários simultâneos por 3 min: modelo fechado (até 10 VUs) + modelo aberto (até 15 iterações/s) → média de **54 req/s**, picos de ~70 req/s, 10.094 requests |
| **Resultado** | **4 endpoints fora do SLO** (2 por latência, 2 por erros) |

| # | Endpoint | Métrica violada | Valor medido | SLO | Fator |
|---|---|---|---|---|---|
| 1 | `GET /search/products` | Latência média | **1.144 ms** (mediana 2.000 ms) | ≤ 400 ms | 2,9× |
| 2 | `GET /products` | Latência média | **615 ms** (mediana 801 ms) | ≤ 400 ms | 1,5× |
| 3 | `POST /orders` | Taxa de erros | **84,61%** (88 de 104 – HTTP 503) | ≤ 1% | 84× |
| 4 | `GET /orders` | Taxa de erros | **24,03%** (25 de 104 – HTTP 503) | ≤ 1% | 24× |

Todos os demais 10 endpoints testados ficaram dentro do SLO (média ≤ 52 ms e 0% de erros).

---

## 2. Como o teste foi executado

```bash
# terminal 1 – API
npm start

# terminal 2 – teste
K6_WEB_DASHBOARD=true K6_WEB_DASHBOARD_EXPORT=test/k6/reports/dashboard.html \
  k6 run --summary-export test/k6/reports/summary.json test/k6/main.js
```

Arquivos gerados nessa execução (no repositório):

- `test/k6/reports/dashboard.html` – web dashboard
- `test/k6/reports/summary.json` – métricas agregadas
- `test/k6/reports/terminal-output.txt` – saída completa do terminal

### Como o teste mede o SLO por endpoint

Cada request recebe a tag `name` (ex.: `GET /products/:id`), e há um threshold de SLO para
cada endpoint (`test/k6/config/options.js`):

```js
for (const nome of ENDPOINTS) {
  thresholds[`http_req_duration{name:${nome}}`] = ['avg<400'];   // latência média
  thresholds[`http_req_failed{name:${nome}}`]   = ['rate<0.01']; // erros ≤ 1%
}
```

---

## 3. Evidência 1 – Thresholds reprovados no k6

O k6 marca com ✗ exatamente os 4 endpoints que violaram o SLO:

![Thresholds no terminal](evidencias/04-thresholds-terminal.png)

Trecho da saída (`test/k6/reports/terminal-output.txt`):

```
{name:GET /products}
✗ 'avg<400' avg=615.38ms
{name:GET /search/products}
✗ 'avg<400' avg=1.14s
{name:GET /orders}
✗ 'rate<0.01' rate=24.03%
{name:POST /orders}
✗ 'rate<0.01' rate=84.61%

level=error msg="thresholds on metrics '... http_req_duration{name:GET /products},
http_req_duration{name:GET /search/products}, ... http_req_failed{name:GET /orders},
http_req_failed{name:POST /orders}, pedidos_criados_com_sucesso' have been crossed"
```

---

## 4. Evidência 2 – Latência média por endpoint

![Latência média por endpoint](evidencias/02-latencia-media-por-endpoint.png)

| Endpoint | avg | med | p(90) | p(95) | max |
|---|---|---|---|---|---|
| `GET /search/products` | **1.14 s** | 2.00 s | 2.00 s | 2.00 s | 2.02 s |
| `GET /products` | **615 ms** | 801 ms | 802 ms | 806 ms | 2.51 s |
| `POST /orders` | 52 ms | 52 ms | 53 ms | 53 ms | 72 ms |
| `GET /orders` | 52 ms | 51 ms | 53 ms | 53 ms | 58 ms |
| `POST /auth/register` | 23 ms | 22 ms | 26 ms | 28 ms | 45 ms |

Observação: a **mediana** de `GET /search/products` é 2 s e a de `GET /products` é 800 ms.
A média só não é maior porque durante o ramp-up e o ramp-down (carga baixa) esses endpoints
respondem em ~50 ms.

## 5. Evidência 3 – Taxa de erros por endpoint

![Taxa de erros por endpoint](evidencias/03-taxa-erro-por-endpoint.png)

Métrica customizada `erros_aplicacao_5xx` = **113** erros 5xx no total
(88 em `POST /orders` + 25 em `GET /orders`) – exatamente o mesmo número de falhas em
`http_req_failed` (113 de 10.094 = 1,11%). Ou seja, **100% das falhas foram erros 503 da
aplicação**; o teste não provocou nenhum erro 4xx.

Checks que falharam:
```
✗ pedido: criado (201)       ↳ 15% — ✓ 16 / ✗ 88
✗ pedidos: status 200        ↳ 75% — ✓ 79 / ✗ 25
```

## 6. Evidência 4 – Web dashboard

Gráfico "HTTP Performance overview" do `dashboard.html`: quando a taxa de requests passa de
~60 req/s (após o ramp-up, ~00:15:10), o **p(95) da duração sobe de ~50 ms para 2 s**, e
volta a cair só no ramp-down.

![Web dashboard](evidencias/01-dashboard-overview.png)

---

## 7. Evidência 5 – Requests isoladas: sem carga × sob carga

As mesmas requests foram executadas com `curl` com a API ociosa e depois com o k6 gerando
carga em paralelo.

**Sem carga** – tudo em ~50 ms e sem erros:

![curl sem carga](evidencias/05-curl-sem-carga.png)

**Sob carga** – `/search/products` leva **2 s**, `/products` passa a **200 ms+** e os
endpoints de pedidos retornam **503**:

![curl sob carga](evidencias/06-curl-sob-carga.png)

Requests usadas:

```bash
# 1) Busca de produtos (latência)
curl -w "HTTP %{http_code} | tempo total: %{time_total}s\n" -o /dev/null \
  "http://localhost:3000/search/products?q=notebook&limit=10"

# 2) Listagem de produtos (latência)
curl -w "HTTP %{http_code} | tempo total: %{time_total}s\n" -o /dev/null \
  "http://localhost:3000/products?category=Computers&minPrice=100&maxPrice=5000&page=1&limit=10"

# 3) Criar pedido (erros) – carrinho preenchido antes com POST /cart/items
curl -X POST http://localhost:3000/orders -H "Authorization: Bearer <TOKEN>"
# -> {"error":"Falha temporária ao processar a solicitação"}  HTTP 503

# 4) Listar pedidos (erros)
curl http://localhost:3000/orders -H "Authorization: Bearer <TOKEN>"
# -> 1 em cada ~4 tentativas: HTTP 503
```

Requests equivalentes no teste k6:

```js
// test/k6/lib/requests/products.js
request('GET', `/search/products?q=${encodeURIComponent(termo)}&page=${page}&limit=${limit}`, { nome: 'GET /search/products' });
request('GET', `/products?category=...&minPrice=...&maxPrice=...&page=...&limit=10`, { nome: 'GET /products' });

// test/k6/lib/requests/orders.js
request('POST', '/orders', { token, nome: 'POST /orders' });
request('GET', '/orders', { token, nome: 'GET /orders' });
```

## 8. Evidência 6 – Log da API

O log da API registra os 503 durante a execução (`docs/evidencias/log-api-503.txt`):

![Log da API](evidencias/07-log-api-503.png)

---

## 9. Causa raiz (análise do código-fonte da API)

O arquivo `src/utils/performance.js` da API aplica um "perfil" de degradação conforme a
**quantidade de requests recebidas no último segundo** (medida por
`src/services/requestRateMonitor.js`, para a API inteira):

```js
if (profile === 'gradual-latency') delay = rate <= 30 ? 50 : rate <= 60 ? 200 : rate <= 100 ? 800 : 2500;
if (profile === 'abrupt-latency')  delay = rate <= 60 ? 50 : 2000;
if (profile === 'gradual-errors') { errorChance = rate <= 30 ? 0 : rate <= 60 ? .15 : rate <= 100 ? .30 : .80; }
if (profile === 'abrupt-errors')  { errorChance = rate <= 10 ? 0 : .90; }
```

E em `src/app.js` cada endpoint problemático usa um perfil:

| Endpoint | Perfil | Comportamento sob carga | Medido no teste |
|---|---|---|---|
| `GET /products` | `gradual-latency` | 50 ms → 200 ms (>30 req/s) → 800 ms (>60) → 2,5 s (>100) | mediana 801 ms, máx. 2,51 s |
| `GET /search/products` | `abrupt-latency` | 50 ms → **2 s** acima de 60 req/s | mediana 2,00 s |
| `GET /orders` | `gradual-errors` | 0% → 15% (>30 req/s) → 30% (>60) → 80% (>100) de 503 | 24% de 503 |
| `POST /orders` | `abrupt-errors` | 0% → **90%** de 503 acima de 10 req/s | 84,6% de 503 |

Os valores medidos pelo k6 batem com o comportamento programado, o que confirma que o
problema está na aplicação e não no teste.

## 10. Conclusão

Sob uma carga moderada (~54 req/s em média), a API **não atende ao SLO** em 4 endpoints:

- **`GET /search/products`** e **`GET /products`** – latência média de 1.144 ms e 615 ms
  (SLO 400 ms). A busca degrada de forma abrupta (50 ms → 2 s); a listagem, de forma gradual.
- **`POST /orders`** e **`GET /orders`** – 84,6% e 24% de erros HTTP 503 (SLO 1%).
  O fechamento de pedido, a operação mais crítica do negócio, teve só 15% de sucesso
  (métrica `pedidos_criados_com_sucesso`).

Recomendações: investigar o gargalo da busca/listagem (índice, cache, paginação no banco),
tratar a falha que gera 503 nos pedidos e repetir o teste após a correção para validar o SLO.
