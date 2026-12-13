// =============================================================================
// CLIENTE HTTP BASE (modularização)
// Centraliza: URL base (variável de ambiente), headers, token Bearer e a tag
// "name", que agrupa URLs dinâmicas (/products/123 -> "GET /products/:id")
// para que os thresholds e o dashboard mostrem as métricas POR ENDPOINT.
// =============================================================================
import http from 'k6/http';
import { ENV } from '../../config/env.js';
import { registrarErro5xx } from '../utils/metrics.js';

function params(nome, token) {
  const headers = { 'Content-Type': 'application/json' };
  // REAPROVEITAMENTO DE DADOS: o token gerado no login é enviado aqui
  if (token) headers.Authorization = `Bearer ${token}`;
  return { headers, tags: { name: nome } };
}

export function request(metodo, rota, { body = null, token = null, nome } = {}) {
  const url = `${ENV.BASE_URL}${rota}`;
  const payload = body ? JSON.stringify(body) : null;
  const res = http.request(metodo, url, payload, params(nome, token));
  registrarErro5xx(res, nome);
  return res;
}
