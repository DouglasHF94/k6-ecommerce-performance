// =============================================================================
// PONTO DE ENTRADA DO TESTE
//   k6 run test/k6/main.js
// Este arquivo apenas junta os módulos: options (cenários + thresholds),
// setup() e as funções de cada cenário.
// =============================================================================
import { fail } from 'k6';
import http from 'k6/http';
import { ENV } from './config/env.js';
import { login } from './lib/requests/auth.js';

// options: modelo fechado + modelo aberto, stages e thresholds
export { options } from './config/options.js';

// funções executadas pelos cenários (propriedade "exec" em options.js)
export { jornadaDeCompra } from './scenarios/jornada-compra.js';
export { navegacaoCatalogo } from './scenarios/navegacao-catalogo.js';

// =============================================================================
// SETUP: roda UMA vez, antes de todos os VUs. O retorno é entregue como
// parâmetro "data" para as funções dos cenários.
//  1. Verifica se a API está no ar (se não estiver, aborta o teste)
//  2. Faz login com o ADMIN e guarda o token
//  3. Busca os ids das categorias existentes (usados no cadastro de produto)
// =============================================================================
export function setup() {
  const status = http.get(`${ENV.BASE_URL}/status`, { tags: { name: 'GET /status (setup)' } });
  if (status.status !== 200) {
    fail(`API indisponível em ${ENV.BASE_URL} (status ${status.status}). Suba a API antes de rodar o teste.`);
  }

  const { token } = login(ENV.ADMIN_EMAIL, ENV.ADMIN_PASSWORD);
  if (!token) fail('Não foi possível autenticar o administrador no setup.');

  const categorias = http.get(`${ENV.BASE_URL}/categories`, { tags: { name: 'GET /categories (setup)' } });
  const categoryIds = categorias.json('items').map((c) => c.id);

  console.log(`setup(): API OK em ${ENV.BASE_URL} | token admin gerado | ${categoryIds.length} categorias`);
  return { adminToken: token, categoryIds };
}
