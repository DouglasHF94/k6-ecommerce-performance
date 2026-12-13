// Requests de carrinho e pedidos (todas exigem o token JWT do usuário)
import { check } from 'k6';
import { request } from './client.js';
import { pedidosCriadosComSucesso } from '../utils/metrics.js';

export function adicionarItemCarrinho(token, productId, quantity) {
  const res = request('POST', '/cart/items', { body: { productId, quantity }, token, nome: 'POST /cart/items' });
  check(res, {
    'carrinho: item adicionado (201)': (r) => r.status === 201,
    'carrinho: produto está no carrinho': (r) => r.status === 201 && r.json('items').some((i) => i.productId === productId),
  });
  return res;
}

export function consultarCarrinho(token) {
  const res = request('GET', '/cart', { token, nome: 'GET /cart' });
  check(res, { 'carrinho: status 200': (r) => r.status === 200 });
  return res;
}

export function criarPedido(token) {
  const res = request('POST', '/orders', { token, nome: 'POST /orders' });
  const ok = check(res, {
    'pedido: criado (201)': (r) => r.status === 201,
    'pedido: status PENDING': (r) => r.status === 201 && r.json('status') === 'PENDING',
  });
  pedidosCriadosComSucesso.add(ok); // métrica customizada (Rate)
  return res;
}

export function listarPedidos(token) {
  const res = request('GET', '/orders', { token, nome: 'GET /orders' });
  check(res, { 'pedidos: status 200': (r) => r.status === 200 });
  return res;
}

export function consultarPedido(token, id) {
  const res = request('GET', `/orders/${id}`, { token, nome: 'GET /orders/:id' });
  check(res, {
    'pedido: consulta 200': (r) => r.status === 200,
    'pedido: id correto': (r) => r.status === 200 && r.json('id') === id,
  });
  return res;
}
