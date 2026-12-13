// =============================================================================
// OPTIONS DO K6: cenários (modelo fechado e aberto), stages e thresholds
// =============================================================================
import { ENV } from './env.js';

// -----------------------------------------------------------------------------
// MODELO FECHADO (closed model) - carga baseada em QUANTIDADE DE USUÁRIOS (VUs)
// Executor "ramping-vus": o k6 mantém N usuários virtuais; um VU só começa a
// próxima iteração quando a anterior termina.
// Os "stages" fazem o RAMP-UP (subida), o platô e o RAMP-DOWN (descida).
// -----------------------------------------------------------------------------
const cenarioFechado = {
  executor: 'ramping-vus',
  exec: 'jornadaDeCompra', // função exportada em main.js
  startVUs: 0,
  stages: [
    { duration: '30s', target: ENV.VUS }, // RAMP-UP: 0 -> VUS
    { duration: ENV.DURACAO, target: ENV.VUS }, // PLATÔ: carga estável
    { duration: '30s', target: 0 }, // RAMP-DOWN: VUS -> 0
  ],
  gracefulRampDown: '10s',
  tags: { modelo: 'fechado' },
};

// -----------------------------------------------------------------------------
// MODELO ABERTO (open model) - carga baseada em THROUGHPUT
// Executor "ramping-arrival-rate": o k6 inicia X iterações por segundo,
// independentemente de quanto tempo a API demora para responder.
// Se a API ficar lenta, o k6 aloca mais VUs (até maxVUs) para manter a taxa.
// Também usa stages para RAMP-UP e RAMP-DOWN do throughput.
// -----------------------------------------------------------------------------
const cenarioAberto = {
  executor: 'ramping-arrival-rate',
  exec: 'navegacaoCatalogo', // função exportada em main.js
  startRate: 0,
  timeUnit: '1s', // RATE iterações a cada 1 segundo
  preAllocatedVUs: 50,
  maxVUs: 300,
  stages: [
    { duration: '30s', target: ENV.RATE }, // RAMP-UP: 0 -> RATE it/s
    { duration: ENV.DURACAO, target: ENV.RATE }, // PLATÔ: RATE it/s
    { duration: '30s', target: 0 }, // RAMP-DOWN: RATE -> 0 it/s
  ],
  tags: { modelo: 'aberto' },
};

const cenarios = {};
if (ENV.CENARIO === 'todos' || ENV.CENARIO === 'fechado') cenarios.jornada_compra_modelo_fechado = cenarioFechado;
if (ENV.CENARIO === 'todos' || ENV.CENARIO === 'aberto') cenarios.navegacao_catalogo_modelo_aberto = cenarioAberto;

// -----------------------------------------------------------------------------
// THRESHOLDS = critérios de aceite (SLO) do teste.
// SLO da disciplina: latência MÉDIA <= 400ms e no máximo 1% de erros.
// Além do total, criamos um threshold POR ENDPOINT (usando a tag "name"),
// assim o relatório mostra exatamente qual endpoint violou o SLO.
// -----------------------------------------------------------------------------
export const ENDPOINTS = [
  'POST /auth/register',
  'POST /auth/login',
  'GET /auth/me',
  'GET /categories',
  'GET /products',
  'GET /products/:id',
  'GET /products/:id/stock',
  'POST /products',
  'GET /search/products',
  'POST /cart/items',
  'GET /cart',
  'POST /orders',
  'GET /orders',
  'GET /orders/:id',
];

const thresholds = {
  // SLO global
  http_req_duration: ['avg<400', 'p(95)<1500'],
  http_req_failed: ['rate<0.01'],
  checks: ['rate>0.95'],

  // Thresholds das MÉTRICAS CUSTOMIZADAS (ver lib/utils/metrics.js)
  pedidos_criados_com_sucesso: ['rate>0.99'],
  jornada_compra_duracao: ['avg<8000'],
  erros_aplicacao_5xx: ['count<10'],
};

// SLO por endpoint
for (const nome of ENDPOINTS) {
  thresholds[`http_req_duration{name:${nome}}`] = ['avg<400'];
  thresholds[`http_req_failed{name:${nome}}`] = ['rate<0.01'];
}

export const options = {
  scenarios: cenarios,
  thresholds,
  // Estatísticas exibidas no resumo do terminal
  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)'],
};
