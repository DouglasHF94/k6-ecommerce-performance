// Requests de autenticação e usuários
import { check } from 'k6';
import { request } from './client.js';
import { usuariosCadastrados } from '../utils/metrics.js';

export function cadastrarUsuario(usuario) {
  const res = request('POST', '/auth/register', { body: usuario, nome: 'POST /auth/register' });
  const ok = check(res, {
    'cadastro: status 201': (r) => r.status === 201,
    'cadastro: retorna id do usuário': (r) => r.json('user.id') !== undefined,
    'cadastro: e-mail igual ao enviado': (r) => r.json('user.email') === usuario.email.toLowerCase(),
  });
  if (ok) usuariosCadastrados.add(1);
  return res;
}

// Retorna o TOKEN JWT, que será reaproveitado pelas próximas requests
export function login(email, password) {
  const res = request('POST', '/auth/login', { body: { email, password }, nome: 'POST /auth/login' });
  check(res, {
    'login: status 200': (r) => r.status === 200,
    'login: token gerado': (r) => typeof r.json('token') === 'string' && r.json('token').length > 20,
  });
  return { res, token: res.status === 200 ? res.json('token') : null };
}

export function consultarUsuarioLogado(token) {
  const res = request('GET', '/auth/me', { token, nome: 'GET /auth/me' });
  check(res, { 'auth/me: status 200': (r) => r.status === 200 });
  return res;
}
