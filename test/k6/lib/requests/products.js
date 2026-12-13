// Requests de catálogo: categorias, produtos e busca
import { check } from 'k6';
import { request } from './client.js';
import { produtosCadastrados } from '../utils/metrics.js';

export function listarCategorias() {
  const res = request('GET', '/categories', { nome: 'GET /categories' });
  check(res, {
    'categorias: status 200': (r) => r.status === 200,
    'categorias: lista não vazia': (r) => r.status === 200 && r.json('items').length > 0,
  });
  return res;
}

export function listarProdutos({ categoria, minPrice, maxPrice, page = 1, limit = 10 }) {
  const qs = `category=${encodeURIComponent(categoria)}&minPrice=${minPrice}&maxPrice=${maxPrice}&page=${page}&limit=${limit}`;
  const res = request('GET', `/products?${qs}`, { nome: 'GET /products' });
  check(res, {
    'produtos: status 200': (r) => r.status === 200,
    'produtos: resposta paginada': (r) => r.status === 200 && Array.isArray(r.json('items')),
  });
  return res;
}

export function buscarProdutos({ termo, page = 1, limit = 10 }) {
  const res = request('GET', `/search/products?q=${encodeURIComponent(termo)}&page=${page}&limit=${limit}`, {
    nome: 'GET /search/products',
  });
  check(res, {
    'busca: status 200': (r) => r.status === 200,
    'busca: retorna itens': (r) => r.status === 200 && Array.isArray(r.json('items')),
  });
  return res;
}

export function detalharProduto(id) {
  const res = request('GET', `/products/${id}`, { nome: 'GET /products/:id' });
  check(res, {
    'produto: status 200': (r) => r.status === 200,
    'produto: id correto': (r) => r.status === 200 && r.json('id') === id,
  });
  return res;
}

export function consultarEstoque(id) {
  const res = request('GET', `/products/${id}/stock`, { nome: 'GET /products/:id/stock' });
  check(res, {
    'estoque: status 200': (r) => r.status === 200,
    'estoque: valor numérico': (r) => r.status === 200 && typeof r.json('stock') === 'number',
  });
  return res;
}

// Usa o token do ADMIN gerado na função setup()
export function cadastrarProduto(token, produto) {
  const res = request('POST', '/products', { body: produto, token, nome: 'POST /products' });
  const ok = check(res, {
    'cadastro produto: status 201': (r) => r.status === 201,
    'cadastro produto: nome único gravado': (r) => r.status === 201 && r.json('name') === produto.name,
  });
  if (ok) produtosCadastrados.add(1);
  return res;
}
